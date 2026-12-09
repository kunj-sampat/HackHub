// ============================================================
// HackHub — Main JS & Home Page Hydration v3.0
// ============================================================

const CATEGORIES = [
  { id: 'ai-ml',      label: 'AI & ML',         icon: Icons.cpu },
  { id: 'web3',       label: 'Web3 & Onchain',  icon: Icons.layers },
  { id: 'fintech',    label: 'FinTech',         icon: Icons.landmark },
  { id: 'healthtech', label: 'HealthTech',      icon: Icons.heartPulse },
  { id: 'edtech',     label: 'EdTech',          icon: Icons.bookOpen },
  { id: 'climate',    label: 'Climate Tech',    icon: Icons.leaf },
  { id: 'gaming',     label: 'Gaming & XR',     icon: Icons.gamepad },
  { id: 'cybersec',   label: 'Cybersecurity',   icon: Icons.shield },
  { id: 'iot',        label: 'IoT & Hardware',  icon: Icons.wrench },
  { id: 'social',     label: 'Social Impact',   icon: Icons.compass },
];

document.addEventListener('DOMContentLoaded', () => {
  Utils.initTheme();
  Utils.initMobileNav();
  Auth.updateNav();
  CompareTray.init();

  const page = document.body.dataset.page;
  if (page === 'home')     initHomePage();
  if (page === 'login')    initLoginPage();
  if (page === 'register') initRegisterPage();
});

// ============================================================
// HOME PAGE
// ============================================================
async function initHomePage() {
  renderCategories();
  initHeroSearch();
  initHomeTabs();
  initManualRefreshBtn();

  await Promise.all([
    loadIndexStatus(),
    loadHomeHackathons({ featured: 'true', limit: 6 }),
  ]);
}

function initHeroSearch() {
  const form = document.getElementById('hero-search-form');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('hero-search-input')?.value.trim();
    window.location.href = q ? `/hackathons.html?search=${encodeURIComponent(q)}` : '/hackathons.html';
  });
}

function initHomeTabs() {
  const tabs = document.querySelectorAll('#home-feed-tabs .tab-btn');
  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabs.forEach((t) => t.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.tab;
      if (filter === 'featured') loadHomeHackathons({ featured: 'true', limit: 6 });
      else if (filter === 'closing') loadHomeHackathons({ status: 'closing-soon', sort: 'deadline', limit: 6 });
      else if (filter === 'india') loadHomeHackathons({ region: 'india', limit: 6 });
      else if (filter === 'global') loadHomeHackathons({ region: 'global', limit: 6 });
    });
  });
}

function initManualRefreshBtn() {
  const btn = document.getElementById('manual-sync-btn');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    btn.classList.add('btn-loading');
    try {
      const res = await API.triggerSync();
      Toast.success(`Synced ${res.totalFetched || 0} hackathons (${res.added || 0} new)`);
      await Promise.all([loadIndexStatus(), loadHomeHackathons({ featured: 'true', limit: 6 })]);
      hydrateNavSyncPill?.();
    } catch {}
    finally {
      btn.disabled = false;
      btn.classList.remove('btn-loading');
    }
  });
}

async function loadIndexStatus() {
  try {
    const [stats, sync] = await Promise.all([API.getStats(), API.getSyncStatus()]);
    if (stats) {
      const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      set('stat-total-active', stats.totalHackathons ?? 0);
      set('stat-india-count', stats.indiaHackathons ?? 0);
      set('stat-global-count', stats.globalHackathons ?? 0);
    }
    if (sync) {
      const lastEl = document.getElementById('sync-last-time');
      if (lastEl) {
        lastEl.innerHTML = sync.lastSyncAt
          ? `<span style="display:inline-flex;align-items:center;gap:6px"><span class="sync-dot"></span> Last synced: ${Utils.timeFromNow(sync.lastSyncAt)} · Auto-refresh every 5h</span>`
          : 'Auto-refresh every 5h';
      }

      const activeMap = {};
      (sync.activeBySource || []).forEach((s) => { activeMap[s.source_platform] = s.count; });

      const listEl = document.getElementById('source-status-list');
      if (listEl) {
        const order = ['unstop', 'devfolio', 'devnovate', 'devpost', 'mlh'];
        listEl.innerHTML = order.map((key) => {
          const meta = sync.platforms?.[key] || { label: key, region: 'global' };
          const count = activeMap[key] ?? sync.sources?.[key]?.fetched ?? 0;
          return `
            <a href="/hackathons.html?source=${key}" class="source-status-row">
              <span class="source-row-left">
                <span class="source-dot" style="background:${sourceDotColor(key)}"></span>
                <span>${Utils.sanitize(meta.label)}</span>
                <span class="source-row-region">${meta.region === 'india' ? 'IN' : 'GLOBAL'}</span>
              </span>
              <span class="source-row-count">${Icons.pulse} ${count} Live</span>
            </a>`;
        }).join('');
      }

      // Also update source coverage strip counts
      document.querySelectorAll('[data-source-count]').forEach((el) => {
        const key = el.dataset.sourceCount;
        const count = activeMap[key] ?? sync.sources?.[key]?.fetched ?? 0;
        el.textContent = `${count} active`;
      });
    }
  } catch {}
}

function sourceDotColor(key) {
  return { unstop: '#3b82f6', devfolio: '#22c55e', devnovate: '#f97316', devpost: '#14b8a6', mlh: '#ef4444' }[key] || '#9ca3af';
}

function renderCategories() {
  const el = document.getElementById('categories-grid');
  if (!el) return;
  el.innerHTML = CATEGORIES.map((c) => `
    <a href="/hackathons.html?category=${c.id}" class="category-chip">
      <span class="cat-icon-box">${c.icon}</span>
      <span>${c.label}</span>
    </a>`).join('');
}

async function loadHomeHackathons(params = { featured: 'true', limit: 6 }) {
  const el = document.getElementById('featured-hackathons');
  if (!el) return;
  el.innerHTML = Array(6).fill(`<div class="skeleton skeleton-card"></div>`).join('');

  try {
    let data = await API.getHackathons(params);
    if (!data?.hackathons?.length && params.featured) {
      data = await API.getHackathons({ limit: 6 });
    }
    if (!data?.hackathons?.length) {
      el.innerHTML = `<div class="empty-state col-span-all"><div class="empty-icon">${Icons.search}</div><div class="empty-title">No events match this filter yet</div><div class="empty-desc">Try switching tabs or refreshing the index.</div></div>`;
      return;
    }

    let bookmarkIds = [];
    if (Auth.isLoggedIn()) {
      const bk = await API.getBookmarkIds().catch(() => null);
      if (bk) bookmarkIds = bk.ids;
    }

    el.innerHTML = data.hackathons.map((h) => buildHackathonCard(h, bookmarkIds)).join('');
    el.classList.add('card-stagger');
    attachCardEvents(el);
  } catch {
    el.innerHTML = `<div class="empty-state col-span-all"><div class="empty-title">Unable to load hackathons</div></div>`;
  }
}

// ============================================================
// SHARED HACKATHON CARD BUILDER & COMPARE TRAY
// ============================================================
window.__hackCache = window.__hackCache || new Map();

function buildHackathonCard(h, bookmarkIds = []) {
  const hid = h.hackathon_id || h.id;
  window.__hackCache.set(Number(hid), h);

  const isBookmarked = bookmarkIds.includes(hid);
  const isCompared = CompareTray.has(hid);
  const deadline = Utils.deadlineLabel(h.reg_deadline);
  const tags = (h.tags || []).slice(0, 3);
  const fallbackImg = 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=900&h=450&fit=crop';
  const regionBadge = h.source_region === 'india'
    ? '<span class="badge badge-gray">India</span>'
    : '<span class="badge badge-blue">Global</span>';

  return `
  <article class="hack-card" data-id="${hid}">
    <div class="hack-card-thumb">
      <img src="${Utils.sanitize(h.thumbnail_url || fallbackImg)}"
           alt="${Utils.sanitize(h.title)}"
           loading="lazy"
           onerror="this.src='${fallbackImg}'">
      <div class="hack-card-overlay-top">
        <div class="hack-card-badges">
          ${Utils.sourcePill(h.source_platform, h.source_label)}
          ${Utils.statusBadge(h.status)}
        </div>
        <div style="display:flex;gap:0.35rem;align-items:center">
          <button class="bookmark-btn compare-toggle-btn ${isCompared ? 'active' : ''}" data-id="${hid}" title="${isCompared ? 'Remove from compare' : 'Compare hackathon'}" aria-label="Compare">
            ${Icons.columns}
          </button>
          <button class="bookmark-btn ${isBookmarked ? 'active' : ''}" data-id="${hid}" title="${isBookmarked ? 'Remove bookmark' : 'Save hackathon'}" aria-label="Bookmark">
            ${Icons.bookmark(isBookmarked)}
          </button>
        </div>
      </div>
    </div>
    <div class="hack-card-body">
      <div class="hack-card-org">
        <div class="org-info">
          ${h.organizer_avatar ? `<img src="${Utils.sanitize(h.organizer_avatar)}" alt="" class="org-avatar-sm" onerror="this.style.display='none'">` : ''}
          <span class="org-name-sm">${Utils.sanitize(h.organizer_name || h.source_label || 'Partner')}</span>
        </div>
        ${regionBadge}
      </div>

      <h3 class="hack-card-title">
        <a href="/hackathon-details.html?id=${hid}">${Utils.sanitize(h.title)}</a>
      </h3>
      <p class="hack-card-desc">${Utils.sanitize(h.short_desc || '')}</p>

      <div class="hack-card-tags">
        ${Utils.modeBadge(h.mode)}
        ${h.is_free ? '<span class="tag">Free</span>' : ''}
        ${tags.map((t) => `<span class="tag">${Utils.sanitize(String(t))}</span>`).join('')}
      </div>

      <div class="hack-card-meta">
        <div class="meta-row">${Icons.calendar} <strong>${Utils.formatDate(h.start_date)}</strong></div>
        <div class="meta-row">${Icons.mapPin} <strong>${Utils.sanitize(h.location || 'Online')}</strong></div>
        <div class="meta-row">${Icons.trophy} <strong>${Utils.sanitize(h.prize || 'Prizes')}</strong></div>
        <div class="meta-row">${Icons.users} <strong>${h.participant_count ? Utils.formatNumber(h.participant_count) + ' joined' : 'Open entry'}</strong></div>
      </div>

      <div class="hack-card-footer">
        <span class="deadline-label ${deadline.urgent ? 'urgent' : ''}">
          ${Icons.clock} ${Utils.sanitize(deadline.text)}
        </span>
        <div class="card-actions">
          <a href="${Utils.sanitize(CalendarExport.googleUrl(h))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-xs" title="Add to Google Calendar" aria-label="Add to Google Calendar">
            ${Icons.calendarPlus}
          </a>
          <a href="/hackathon-details.html?id=${hid}" class="btn btn-outline btn-xs">Details</a>
          <a href="${Utils.sanitize(h.external_url || `/hackathon-details.html?id=${hid}`)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">
            Apply ${Icons.externalLink}
          </a>
        </div>
      </div>
    </div>
  </article>`;
}

function attachCardEvents(container) {
  container.querySelectorAll('.bookmark-btn:not(.compare-toggle-btn)').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!Auth.isLoggedIn()) {
        Toast.info('Sign in to save hackathons.');
        setTimeout(() => { window.location.href = '/login.html'; }, 500);
        return;
      }
      const id = parseInt(btn.dataset.id, 10);
      const active = btn.classList.contains('active');
      try {
        if (active) {
          await API.removeBookmark(id);
          btn.classList.remove('active');
          btn.innerHTML = Icons.bookmark(false);
          Toast.info('Removed from bookmarks.');
        } else {
          await API.addBookmark(id);
          btn.classList.add('active');
          btn.innerHTML = Icons.bookmark(true);
          Toast.success('Saved to bookmarks.');
        }
      } catch {}
    });
  });

  container.querySelectorAll('.compare-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const id = parseInt(btn.dataset.id, 10);
      CompareTray.toggle(id);
    });
  });
}

// ============================================================
// COMPARE TRAY (UP TO 3 HACKATHONS SIDE-BY-SIDE)
// ============================================================
const CompareTray = {
  KEY: 'hh-compare-ids',
  MAX: 3,

  getIds() {
    try {
      const raw = JSON.parse(sessionStorage.getItem(this.KEY) || '[]');
      return Array.isArray(raw) ? raw.map(Number).filter(Boolean).slice(0, this.MAX) : [];
    } catch { return []; }
  },
  setIds(ids) {
    sessionStorage.setItem(this.KEY, JSON.stringify(ids.slice(0, this.MAX)));
    this.syncButtons();
    this.render();
  },
  has(id) {
    return this.getIds().includes(Number(id));
  },
  toggle(id) {
    const numId = Number(id);
    const ids = this.getIds();
    if (ids.includes(numId)) {
      this.setIds(ids.filter((x) => x !== numId));
      Toast.info('Removed from compare.');
    } else {
      if (ids.length >= this.MAX) {
        Toast.info(`You can compare up to ${this.MAX} hackathons at once.`);
        return;
      }
      this.setIds([...ids, numId]);
      Toast.success('Added to compare tray.');
    }
  },
  clear() {
    this.setIds([]);
  },
  syncButtons() {
    const ids = this.getIds();
    document.querySelectorAll('.compare-toggle-btn').forEach((btn) => {
      const active = ids.includes(Number(btn.dataset.id));
      btn.classList.toggle('active', active);
      btn.title = active ? 'Remove from compare' : 'Compare hackathon';
    });
  },
  init() {
    if (!document.getElementById('compare-tray')) {
      const tray = document.createElement('div');
      tray.id = 'compare-tray';
      tray.className = 'compare-tray';
      document.body.appendChild(tray);
    }
    if (!document.getElementById('compare-modal')) {
      const modal = document.createElement('div');
      modal.id = 'compare-modal';
      modal.className = 'modal-overlay';
      modal.innerHTML = `
        <div class="modal modal-wide anim-scale-in">
          <div class="modal-header">
            <h3 class="modal-title" style="display:flex;align-items:center;gap:0.5rem">${Icons.columns} Side-by-Side Comparison</h3>
            <button class="modal-close" type="button" onclick="Modal.hide('compare-modal')">&times;</button>
          </div>
          <div id="compare-modal-body"></div>
        </div>`;
      modal.addEventListener('click', (e) => { if (e.target.id === 'compare-modal') Modal.hide('compare-modal'); });
      document.body.appendChild(modal);
    }
    this.render();
  },

  async render() {
    const tray = document.getElementById('compare-tray');
    if (!tray) return;
    const ids = this.getIds();
    if (!ids.length) {
      tray.classList.remove('show');
      tray.innerHTML = '';
      return;
    }

    // Hydrate any missing items from API
    const missing = ids.filter((id) => !window.__hackCache.has(id));
    if (missing.length && typeof API !== 'undefined') {
      const res = await API.getHackathonsByIds(missing).catch(() => null);
      (res?.hackathons || []).forEach((h) => window.__hackCache.set(Number(h.id), h));
    }

    const items = ids.map((id) => window.__hackCache.get(id)).filter(Boolean);
    if (!items.length) {
      tray.classList.remove('show');
      return;
    }

    tray.innerHTML = `
      <div class="compare-tray-inner">
        <div class="compare-tray-items">
          <span class="mono" style="font-size:0.74rem;color:var(--text-muted);font-weight:600">Compare (${items.length}/3):</span>
          ${items.map((h) => `
            <span class="compare-chip">
              <span>${Utils.sanitize(h.title.length > 26 ? h.title.slice(0, 26) + '...' : h.title)}</span>
              <button type="button" onclick="CompareTray.toggle(${h.id})" aria-label="Remove">&times;</button>
            </span>`).join('')}
        </div>
        <div style="display:flex;gap:0.5rem;align-items:center;flex-shrink:0">
          <button type="button" class="btn btn-ghost btn-xs" onclick="CompareTray.clear()">Clear</button>
          <button type="button" class="btn btn-primary btn-xs btn-pill" ${items.length < 2 ? 'disabled title="Select at least 2 hackathons"' : ''} onclick="CompareTray.openModal()">
            Compare ${items.length} Events
          </button>
        </div>
      </div>`;
    tray.classList.add('show');
  },

  async openModal() {
    const ids = this.getIds();
    if (ids.length < 2) {
      Toast.info('Select at least 2 hackathons to compare.');
      return;
    }
    const body = document.getElementById('compare-modal-body');
    if (body) body.innerHTML = '<div style="padding:2rem"><div class="loader"></div></div>';
    Modal.show('compare-modal');

    const res = await API.getHackathonsByIds(ids).catch(() => null);
    const items = (res?.hackathons || ids.map((id) => window.__hackCache.get(id)).filter(Boolean));
    if (!items.length || !body) return;

    const rows = [
      { label: 'Source Platform', fn: (h) => Utils.sourcePill(h.source_platform, h.source_label) },
      { label: 'Region', fn: (h) => h.source_region === 'india' ? 'India' : 'Global + India' },
      { label: 'Status', fn: (h) => Utils.statusBadge(h.status) },
      { label: 'Reg. Deadline', fn: (h) => Utils.formatDateLong(h.reg_deadline) },
      { label: 'Event Dates', fn: (h) => `${Utils.formatDate(h.start_date)} – ${Utils.formatDate(h.end_date)}` },
      { label: 'Prize Pool', fn: (h) => `<strong>${Utils.sanitize(h.prize || 'Prizes & Swags')}</strong>` },
      { label: 'Entry Fee', fn: (h) => h.is_free ? '<span class="badge badge-green">Free</span>' : Utils.sanitize(h.reg_fee || 'Paid') },
      { label: 'Team Size', fn: (h) => `${h.team_min || 1}–${h.team_max || 4} members` },
      { label: 'Format', fn: (h) => Utils.modeBadge(h.mode) },
      { label: 'Location', fn: (h) => Utils.sanitize(h.location || 'Online') },
      { label: 'Registrations', fn: (h) => h.participant_count ? Utils.formatNumber(h.participant_count) : 'Open' },
    ];

    body.innerHTML = `
      <div class="table-scroll">
        <table class="data-table compare-table">
          <thead>
            <tr>
              <th style="width:150px">Field</th>
              ${items.map((h) => `
                <th>
                  <a href="/hackathon-details.html?id=${h.id}" style="font-size:0.86rem;font-weight:700;color:var(--text-primary);text-transform:none;letter-spacing:normal">
                    ${Utils.sanitize(h.title)}
                  </a>
                </th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => `
              <tr>
                <td style="font-weight:600;color:var(--text-muted);font-size:0.78rem">${r.label}</td>
                ${items.map((h) => `<td>${r.fn(h)}</td>`).join('')}
              </tr>`).join('')}
            <tr>
              <td style="font-weight:600;color:var(--text-muted);font-size:0.78rem">Actions</td>
              ${items.map((h) => `
                <td>
                  <div style="display:flex;gap:0.35rem;flex-wrap:wrap">
                    <a href="${Utils.sanitize(h.external_url || '#')}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">Apply ${Icons.externalLink}</a>
                    <a href="${Utils.sanitize(CalendarExport.googleUrl(h))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-xs" title="Add to Google Calendar">${Icons.calendarPlus}</a>
                    <button type="button" class="btn btn-outline btn-xs" onclick="CalendarExport.downloadIcs(window.__hackCache.get(${h.id}))" title="Download .ics">.ics</button>
                  </div>
                </td>`).join('')}
            </tr>
          </tbody>
        </table>
      </div>`;
  },
};

window.CATEGORIES = CATEGORIES;
window.buildHackathonCard = buildHackathonCard;
window.attachCardEvents = attachCardEvents;
window.hydrateNavSyncPill = hydrateNavSyncPill;
window.CompareTray = CompareTray;
