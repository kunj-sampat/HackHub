// ============================================================
// HackHub — Auth & Navbar Hydration v3.0
// ============================================================

const Auth = {
  getToken() { return localStorage.getItem('hh-token'); },
  getUser() {
    try {
      const t = this.getToken();
      if (!t) return null;
      const payload = JSON.parse(atob(t.split('.')[1]));
      if (payload.exp && payload.exp * 1000 < Date.now()) {
        this.logout(false);
        return null;
      }
      return payload;
    } catch {
      return null;
    }
  },
  isLoggedIn() { return !!this.getUser(); },

  setSession(token, user) {
    localStorage.setItem('hh-token', token);
    localStorage.setItem('hh-user', JSON.stringify(user));
  },

  logout(redirect = true) {
    localStorage.removeItem('hh-token');
    localStorage.removeItem('hh-user');
    if (redirect) window.location.href = '/index.html';
  },

  guardAccountUrl() {
    const user = this.getUser();
    if (!user) return true;
    const params = new URLSearchParams(window.location.search);
    const suspectKeys = ['user', 'uid', 'id', 'userId', 'user_id', 'participant', 'participant_id', 'account', 'accountId'];
    let tampered = false;
    for (const key of suspectKeys) {
      if (params.has(key)) {
        const val = String(params.get(key) || '').trim();
        if (val && val !== String(user.id)) tampered = true;
        params.delete(key);
      }
    }
    if (tampered) {
      const qs = params.toString();
      window.history.replaceState({}, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
      if (typeof Toast !== 'undefined') {
        Toast.error("Access denied: you can only view your own account.");
      }
      return false;
    }
    return true;
  },

  requireAuth() {
    const user = this.getUser();
    if (!user) {
      window.location.href = '/login.html';
      return false;
    }
    this.guardAccountUrl();
    return true;
  },

  updateNav() {
    const user = this.getUser();
    const actions = document.getElementById('nav-actions');
    if (!actions) return;

    const theme = Utils.getTheme();
    const themeBtnHtml = `
      <button id="theme-toggle" class="icon-btn" type="button" title="${theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}" aria-label="Toggle theme">
        ${theme === 'dark' ? Icons.sun : Icons.moon}
      </button>`;

    const syncPillHtml = `
      <a href="/hackathons.html" class="sync-nav-pill" id="nav-sync-pill" title="Auto-refreshes every 5 hours from 5 platforms">
        <span class="sync-dot"></span>
        <span id="nav-sync-text">Synced · 5h</span>
      </a>`;

    if (user) {
      actions.innerHTML = `
        ${syncPillHtml}
        ${themeBtnHtml}
        <div class="nav-user" id="nav-user-wrap">
          <button class="nav-user-btn" id="nav-user-btn" type="button" aria-expanded="false">
            <img src="${user.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=09090b&color=fafafa&size=64`}" alt="${Utils.sanitize(user.name)}" class="nav-avatar">
            <span>${Utils.sanitize(user.name.split(' ')[0])}</span>
            ${Icons.chevronDown}
          </button>
          <div class="nav-dropdown" id="nav-dropdown">
            <div class="nav-dropdown-header">
              <div class="nav-dropdown-name">${Utils.sanitize(user.name)}</div>
              <div class="nav-dropdown-email">${Utils.sanitize(user.email)}</div>
            </div>
            <a href="/participant-dashboard.html" class="nav-dropdown-item">${Icons.layoutGrid} Dashboard</a>
            <a href="/bookmarks.html" class="nav-dropdown-item">${Icons.bookmark(false)} Saved Events</a>
            <a href="/certificates.html" class="nav-dropdown-item">${Icons.award} Certificates</a>
            <a href="/participant-dashboard.html#profile" class="nav-dropdown-item">${Icons.user} Profile</a>
            <div class="nav-dropdown-divider"></div>
            <div class="nav-dropdown-item danger" id="nav-logout-btn">${Icons.logOut} Sign Out</div>
          </div>
        </div>
      `;

      const wrap = document.getElementById('nav-user-wrap');
      const btn = document.getElementById('nav-user-btn');
      btn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = wrap.classList.toggle('open');
        btn.setAttribute('aria-expanded', open);
      });
      document.addEventListener('click', (e) => {
        if (wrap && !wrap.contains(e.target)) wrap.classList.remove('open');
      });
      document.getElementById('nav-logout-btn')?.addEventListener('click', () => Auth.logout());
    } else {
      actions.innerHTML = `
        ${syncPillHtml}
        ${themeBtnHtml}
        <a href="/login.html" class="btn btn-ghost btn-sm">Sign In</a>
        <a href="/register.html" class="btn btn-primary btn-sm btn-pill">Get Started &rarr;</a>
      `;
    }

    document.getElementById('theme-toggle')?.addEventListener('click', () => Utils.toggleTheme());

    // Ensure mobile nav drawer always has Sign In / Dashboard access
    const navLinks = document.getElementById('nav-links');
    if (navLinks && !navLinks.querySelector('.nav-mobile-only')) {
      if (user) {
        navLinks.insertAdjacentHTML('beforeend', `<a href="/participant-dashboard.html" class="nav-link nav-mobile-only">Workspace</a>`);
      } else {
        navLinks.insertAdjacentHTML('beforeend', `<a href="/login.html" class="nav-link nav-mobile-only">Sign In</a>`);
      }
    }

    hydrateNavSyncPill();
  },
};

async function hydrateNavSyncPill() {
  const txt = document.getElementById('nav-sync-text');
  if (!txt || typeof API === 'undefined') return;
  try {
    const s = await API.getSyncStatus();
    if (s?.lastSyncAt) {
      txt.textContent = `Synced · ${Utils.timeFromNow(s.lastSyncAt)}`;
    }
  } catch {}
}

async function initLoginPage() {
  const form = document.getElementById('login-form');
  if (!form) return;
  if (Auth.isLoggedIn()) {
    window.location.href = '/participant-dashboard.html';
    return;
  }

  initPwToggle('password', 'pw-toggle');
  const errorEl = document.getElementById('form-error');
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = form.querySelector('#email').value.trim();
    const password = form.querySelector('#password').value;
    if (errorEl) { errorEl.textContent = ''; errorEl.classList.remove('show'); }

    submitBtn.classList.add('btn-loading');
    submitBtn.disabled = true;

    try {
      const data = await API.post('/auth/login', { email, password }, { silent: true });
      Auth.setSession(data.token, data.user);
      Toast.success(`Welcome back, ${data.user.name.split(' ')[0]}`);
      setTimeout(() => { window.location.href = '/participant-dashboard.html'; }, 400);
    } catch (err) {
      if (errorEl) { errorEl.textContent = err.message; errorEl.classList.add('show'); }
    } finally {
      submitBtn.classList.remove('btn-loading');
      submitBtn.disabled = false;
    }
  });
}

async function initRegisterPage() {
  const form = document.getElementById('register-form');
  if (!form) return;
  if (Auth.isLoggedIn()) {
    window.location.href = '/participant-dashboard.html';
    return;
  }

  initPwToggle('password', 'pw-toggle');
  initPwToggle('confirm-pw', 'cpw-toggle');

  const pwInput = document.getElementById('password');
  const strength = document.getElementById('pw-strength');
  if (pwInput && strength) {
    pwInput.addEventListener('input', () => {
      const v = pwInput.value;
      const score = [v.length >= 8, /[A-Z]/.test(v), /[0-9]/.test(v), /[^A-Za-z0-9]/.test(v)].filter(Boolean).length;
      const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
      const colors = ['', '#e11d48', '#d97706', '#2563eb', '#059669'];
      strength.textContent = v.length ? labels[score] : '';
      strength.style.color = colors[score];
    });
  }

  const errorEl = document.getElementById('form-error');
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = form.querySelector('#name').value.trim();
    const email = form.querySelector('#email').value.trim();
    const password = form.querySelector('#password').value;
    const confirm = form.querySelector('#confirm-pw').value;
    const college = form.querySelector('#college')?.value.trim() || '';

    if (errorEl) { errorEl.textContent = ''; errorEl.classList.remove('show'); }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      if (errorEl) {
        errorEl.textContent = 'Password must be at least 8 characters and include letters and numbers.';
        errorEl.classList.add('show');
      }
      return;
    }
    if (password !== confirm) {
      if (errorEl) { errorEl.textContent = 'Passwords do not match.'; errorEl.classList.add('show'); }
      return;
    }

    submitBtn.classList.add('btn-loading');
    submitBtn.disabled = true;

    try {
      const data = await API.post('/auth/register', { name, email, password, college }, { silent: true });
      Auth.setSession(data.token, data.user);
      Toast.success('Account created.');
      setTimeout(() => { window.location.href = '/participant-dashboard.html'; }, 400);
    } catch (err) {
      if (errorEl) { errorEl.textContent = err.message; errorEl.classList.add('show'); }
    } finally {
      submitBtn.classList.remove('btn-loading');
      submitBtn.disabled = false;
    }
  });
}

function initPwToggle(inputId, btnId) {
  const input = document.getElementById(inputId);
  const btn = document.getElementById(btnId);
  if (!input || !btn) return;
  btn.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.innerHTML = show
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
  });
}

window.Auth = Auth;
window.initLoginPage = initLoginPage;
window.initRegisterPage = initRegisterPage;
