// ============================================================
// HackHub — Explore & Hackathon Details JS v3.0
// ============================================================

let currentPage = 1;
let currentFilters = {};
let bookmarkIds = [];
let debounceTimer;

async function initHackathonsPage() {
  if (Auth.isLoggedIn()) {
    const bk = await API.getBookmarkIds().catch(() => null);
    if (bk) bookmarkIds = bk.ids;
  }

  // Read URL params on initial load
  const params = new URLSearchParams(window.location.search);
  ['search', 'category', 'mode', 'status', 'source', 'region', 'sort'].forEach((k) => {
    const v = params.get(k);
    if (v) {
      currentFilters[k] = v;
      const chip = document.querySelector(`.filter-chip[data-group="${k}"][data-value="${v}"]`);
      if (chip) chip.classList.add('active');
    }
  });
  ['free', 'cash', 'solo'].forEach((k) => {
    if (params.get(k) === 'true') {
      currentFilters[k] = 'true';
      document.querySelectorAll(`.filter-chip[data-toggle="${k}"]`).forEach((c) => c.classList.add('active'));
    }
  });
  if (currentFilters.search) {
    const inp = document.getElementById('search-input');
    if (inp) inp.value = currentFilters.search;
  }
  if (currentFilters.sort) {
    const sel = document.getElementById('sort-select');
    if (sel) sel.value = currentFilters.sort;
  }

  initFilters();
  initSearch();
  initSort();
  initViewToggle();
  initSyncBanner();
  await loadHackathons();
}

async function initSyncBanner() {
  const statusEl = document.getElementById('browse-sync-status');
  const btn = document.getElementById('browse-sync-btn');
  if (statusEl) {
    try {
      const s = await API.getSyncStatus();
      if (s?.lastSyncAt) {
        statusEl.textContent = `Last synced ${Utils.timeFromNow(s.lastSyncAt)} · Refreshes every 5h`;
      }
    } catch {}
  }
  if (btn) {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      btn.classList.add('btn-loading');
      try {
        const res = await API.triggerSync();
        Toast.success(`Refreshed: ${res.totalFetched || 0} hackathons (${res.added || 0} new)`);
        if (statusEl) statusEl.textContent = 'Last synced just now · Refreshes every 5h';
        await loadHackathons();
        hydrateNavSyncPill?.();
      } catch {}
      finally {
        btn.disabled = false;
        btn.classList.remove('btn-loading');
      }
    });
  }
}

function initFilters() {
  document.querySelectorAll('.filter-chip[data-group]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const group = chip.dataset.group;
      const wasActive = chip.classList.contains('active');
      document.querySelectorAll(`.filter-chip[data-group="${group}"]`).forEach((c) => c.classList.remove('active'));
      if (!wasActive) chip.classList.add('active');
      currentFilters[group] = wasActive ? '' : chip.dataset.value;
      currentPage = 1;
      loadHackathons();
    });
  });

  // Independent boolean quick filters (Free Only, Cash Prizes, Solo Friendly)
  document.querySelectorAll('.filter-chip[data-toggle]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const key = chip.dataset.toggle;
      const next = currentFilters[key] !== 'true';
      currentFilters[key] = next ? 'true' : '';
      document.querySelectorAll(`.filter-chip[data-toggle="${key}"]`).forEach((c) => c.classList.toggle('active', next));
      currentPage = 1;
      loadHackathons();
    });
  });

  const clearBtn = document.getElementById('clear-filters');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      currentFilters = {};
      currentPage = 1;
      document.querySelectorAll('.filter-chip').forEach((c) => c.classList.remove('active'));
      const inp = document.getElementById('search-input');
      if (inp) inp.value = '';
      history.replaceState(null, '', '/hackathons.html');
      loadHackathons();
    });
  }

  const mobileFilterBtn = document.getElementById('mobile-filter-btn');
  const sidebar = document.getElementById('filter-sidebar');
  if (mobileFilterBtn && sidebar) {
    mobileFilterBtn.addEventListener('click', () => {
      const open = sidebar.classList.toggle('mobile-open');
      mobileFilterBtn.textContent = open ? 'Close Filters' : 'Filters';
    });
  }
}

function initSearch() {
  const input = document.getElementById('search-input');
  if (!input) return;
  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      currentFilters.search = input.value.trim();
      currentPage = 1;
      loadHackathons();
    }, 320);
  });
}

function initSort() {
  const sel = document.getElementById('sort-select');
  if (!sel) return;
  sel.addEventListener('change', () => {
    currentFilters.sort = sel.value;
    currentPage = 1;
    loadHackathons();
  });
}

function initViewToggle() {
  const btns = document.querySelectorAll('.view-btn');
  const grid = document.getElementById('hackathons-grid');
  if (!btns.length || !grid) return;
  btns.forEach((btn) => {
    btn.addEventListener('click', () => {
      btns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const view = btn.dataset.view;
      grid.className = view === 'list' ? 'cards-list card-stagger' : 'cards-grid card-stagger';
    });
  });
}

async function loadHackathons() {
  const grid = document.getElementById('hackathons-grid');
  const countEl = document.getElementById('results-count');
  if (!grid) return;

  grid.innerHTML = Array(6).fill(`<div class="skeleton skeleton-card"></div>`).join('');

  try {
    const params = { ...currentFilters, page: currentPage, limit: 12 };
    const data = await API.getHackathons(params);
    const { hackathons = [], total = 0, pages = 1 } = data || {};

    if (countEl) countEl.innerHTML = `<strong class="mono">${total}</strong> hackathon${total !== 1 ? 's' : ''} indexed`;

    if (!hackathons.length) {
      grid.innerHTML = `
        <div class="empty-state col-span-all">
          <div class="empty-icon">${Icons.search}</div>
          <div class="empty-title">No hackathons matched</div>
          <div class="empty-desc">Try clearing a filter or broadening your search term.</div>
          <button class="btn btn-outline btn-sm" onclick="document.getElementById('clear-filters')?.click()">Reset Filters</button>
        </div>`;
      renderPagination(0, 0);
      return;
    }

    grid.innerHTML = hackathons.map((h) => buildHackathonCard(h, bookmarkIds)).join('');
    grid.classList.add('card-stagger');
    attachCardEvents(grid);
    renderPagination(currentPage, pages);
  } catch {
    grid.innerHTML = `<div class="empty-state col-span-all"><div class="empty-title">Failed to load hackathons.</div><button class="btn btn-outline btn-sm" onclick="loadHackathons()">Retry</button></div>`;
  }
}

function renderPagination(current, total) {
  const el = document.getElementById('pagination');
  if (!el) return;
  if (total <= 1) { el.innerHTML = ''; return; }

  let html = `<button class="page-btn" ${current <= 1 ? 'disabled' : ''} onclick="changePage(${current - 1})">Prev</button>`;
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || (i >= current - 1 && i <= current + 1)) {
      html += `<button class="page-btn ${i === current ? 'active' : ''}" onclick="changePage(${i})">${i}</button>`;
    } else if (i === current - 2 || i === current + 2) {
      html += `<span class="page-btn" style="cursor:default;opacity:0.45">...</span>`;
    }
  }
  html += `<button class="page-btn" ${current >= total ? 'disabled' : ''} onclick="changePage(${current + 1})">Next</button>`;
  el.innerHTML = html;
}

function changePage(p) {
  currentPage = p;
  loadHackathons();
  window.scrollTo({ top: 120, behavior: 'smooth' });
}

// ============================================================
// HACKATHON DETAILS PAGE
// ============================================================
async function initDetailsPage() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  if (!id) { window.location.href = '/hackathons.html'; return; }

  const container = document.getElementById('details-container');
  try {
    const data = await API.getHackathon(id);
    if (!data?.hackathon) throw new Error('Not found');
    const h = data.hackathon;

    document.title = `${h.title} — HackHub`;

    let isBookmarked = false;
    let isTracked = false;
    if (Auth.isLoggedIn()) {
      const [bk, apps] = await Promise.all([
        API.getBookmarkIds().catch(() => null),
        API.getMyApplications().catch(() => null),
      ]);
      if (bk) isBookmarked = bk.ids.includes(h.id);
      if (apps) isTracked = apps.applications.some((a) => a.hackathon_id === h.id);
    }

    renderDetails(h, isBookmarked, isTracked);
  } catch {
    if (container) {
      container.innerHTML = `<div class="container"><div class="empty-state"><div class="empty-title">Hackathon not found.</div><a href="/hackathons.html" class="btn btn-outline btn-sm">Back to Explore</a></div></div>`;
    }
  }
}

function renderDetails(h, isBookmarked, isTracked) {
  const fallbackImg = 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=1200&h=400&fit=crop';
  const heroImg = document.getElementById('details-hero-img');
  const heroTitle = document.getElementById('details-title');
  if (heroImg) {
    heroImg.src = h.banner_url || h.thumbnail_url || fallbackImg;
    heroImg.onerror = () => { heroImg.src = fallbackImg; };
  }
  if (heroTitle) heroTitle.textContent = h.title;

  const badges = document.getElementById('details-badges');
  if (badges) {
    badges.innerHTML = [
      Utils.sourcePill(h.source_platform, h.source_label),
      Utils.statusBadge(h.status),
      Utils.modeBadge(h.mode),
      h.source_region === 'india' ? '<span class="badge badge-gray">India</span>' : '<span class="badge badge-blue">Global</span>',
      h.is_free ? '<span class="badge badge-green">Free Entry</span>' : '',
    ].join('');
  }

  const desc = document.getElementById('details-desc');
  if (desc) desc.innerHTML = Utils.sanitize(h.full_desc || h.short_desc || '').replace(/\n/g, '<br>');

  const orgEl = document.getElementById('details-org');
  if (orgEl) {
    orgEl.innerHTML = `
      <div class="org-chip">
        ${h.organizer_avatar ? `<img src="${Utils.sanitize(h.organizer_avatar)}" alt="${Utils.sanitize(h.organizer_name || '')}" class="org-chip-avatar" onerror="this.style.display='none'">` : ''}
        <div>
          <div class="org-chip-name">${Utils.sanitize(h.organizer_name || h.source_label || 'Host')}</div>
          <div class="org-chip-sub">Indexed from ${Utils.sanitize(h.source_label || h.source_platform)} · Last synced ${Utils.timeFromNow(h.last_synced_at)}</div>
        </div>
      </div>`;
  }

  const fields = {
    'meta-source':       h.source_label || h.source_platform,
    'meta-date':         `${Utils.formatDateLong(h.start_date)} to ${Utils.formatDateLong(h.end_date)}`,
    'meta-deadline':     Utils.formatDateLong(h.reg_deadline),
    'meta-location':     h.location || 'Online',
    'meta-team':         `${h.team_min || 1}–${h.team_max || 4} members`,
    'meta-prize':        h.prize || 'Prizes & Swags',
    'meta-participants': h.participant_count ? Utils.formatNumber(h.participant_count) : 'Open',
  };
  Object.entries(fields).forEach(([fid, val]) => {
    const el = document.getElementById(fid);
    if (el) el.textContent = val;
  });
  const prizeRow = document.getElementById('meta-prize-row');
  if (prizeRow) {
    prizeRow.classList.toggle('details-meta-row--stacked', (fields['meta-prize'] || '').length > 38);
  }

  // External Apply CTA + Calendar & Compare Actions
  const extBtn = document.getElementById('details-external-apply');
  if (extBtn) {
    extBtn.href = h.external_url || '#';
    extBtn.innerHTML = `Register on ${Utils.sanitize(h.source_label || 'Official Site')} ${Icons.externalLink}`;
  }

  window.__hackCache?.set(Number(h.id), h);
  const gcalBtn = document.getElementById('details-gcal');
  if (gcalBtn) {
    gcalBtn.href = CalendarExport.googleUrl(h);
    gcalBtn.innerHTML = `${Icons.calendarPlus} Google Calendar`;
  }
  const icsBtn = document.getElementById('details-ics');
  if (icsBtn) {
    icsBtn.innerHTML = `${Icons.download} .ics`;
    icsBtn.addEventListener('click', () => CalendarExport.downloadIcs(h));
  }
  const cmpBtn = document.getElementById('details-compare');
  if (cmpBtn && typeof CompareTray !== 'undefined') {
    const syncCmp = () => {
      const active = CompareTray.has(h.id);
      cmpBtn.innerHTML = `${Icons.columns} ${active ? 'Comparing' : 'Compare'}`;
      cmpBtn.classList.toggle('btn-primary', active);
      cmpBtn.classList.toggle('btn-outline', !active);
    };
    syncCmp();
    cmpBtn.addEventListener('click', () => {
      CompareTray.toggle(h.id);
      syncCmp();
    });
  }

  // Timeline
  const tl = document.getElementById('details-timeline');
  const tlWrap = document.getElementById('timeline-wrap');
  if (tl && h.timeline?.length) {
    tl.innerHTML = h.timeline.map((t) => `
      <div class="timeline-item">
        <div class="timeline-dot"></div>
        <div>
          <div class="timeline-date">${Utils.sanitize(t.date || '')}</div>
          <div class="timeline-event">${Utils.sanitize(t.event || '')}</div>
        </div>
      </div>`).join('');
  } else if (tlWrap) {
    tlWrap.style.display = 'none';
  }

  // Prizes
  const prizes = document.getElementById('details-prizes');
  const prizesWrap = document.getElementById('prizes-wrap');
  if (prizes && h.prize_breakdown?.length) {
    prizes.innerHTML = `<div class="prize-grid">${h.prize_breakdown.map((p, i) => `
      <div class="prize-card ${i === 0 ? 'first' : ''}">
        <div class="prize-place">${Utils.sanitize(p.place || '')}</div>
        <div class="prize-amount">${Utils.sanitize(p.amount || '')}</div>
        <div class="prize-label">${Utils.sanitize(p.label || '')}</div>
      </div>`).join('')}</div>`;
  } else if (prizesWrap) {
    prizesWrap.style.display = 'none';
  }

  // Rules
  const rules = document.getElementById('details-rules');
  const rulesWrap = document.getElementById('rules-wrap');
  if (rules && h.rules?.length) {
    rules.innerHTML = `<ul style="display:flex;flex-direction:column;gap:0.55rem">${h.rules.map((r) => `
      <li style="display:flex;gap:0.55rem;align-items:flex-start;font-size:0.88rem;color:var(--text-secondary)">
        <span style="color:var(--signal);margin-top:2px">${Icons.check}</span>
        <span>${Utils.sanitize(r)}</span>
      </li>`).join('')}</ul>`;
  } else if (rulesWrap) {
    rulesWrap.style.display = 'none';
  }

  // FAQs
  const faqs = document.getElementById('details-faqs');
  const faqsWrap = document.getElementById('faqs-wrap');
  if (faqs && h.faqs?.length) {
    faqs.innerHTML = h.faqs.map((f) => `
      <div class="faq-item">
        <div class="faq-q">${Utils.sanitize(f.q)}</div>
        <div class="faq-a">${Utils.sanitize(f.a)}</div>
      </div>`).join('');
  } else if (faqsWrap) {
    faqsWrap.style.display = 'none';
  }

  // Bookmark button
  const bkBtn = document.getElementById('details-bookmark');
  if (bkBtn) {
    const syncBkLabel = (active) => {
      bkBtn.innerHTML = active ? `${Icons.bookmark(true)} Saved` : `${Icons.bookmark(false)} Save`;
    };
    syncBkLabel(isBookmarked);
    bkBtn.addEventListener('click', async () => {
      if (!Auth.isLoggedIn()) { window.location.href = '/login.html'; return; }
      try {
        if (isBookmarked) {
          await API.removeBookmark(h.id);
          isBookmarked = false;
          syncBkLabel(false);
          Toast.info('Removed from bookmarks.');
        } else {
          await API.addBookmark(h.id);
          isBookmarked = true;
          syncBkLabel(true);
          Toast.success('Saved to bookmarks.');
        }
      } catch {}
    });
  }

  // Personal Tracker ("Track in Dashboard")
  const trackBtn = document.getElementById('details-track');
  if (trackBtn) {
    if (isTracked) {
      trackBtn.textContent = 'Tracked in Dashboard';
      trackBtn.disabled = true;
    } else {
      trackBtn.addEventListener('click', () => {
        if (!Auth.isLoggedIn()) { window.location.href = '/login.html'; return; }
        document.getElementById('apply-hackathon-id').value = h.id;
        document.getElementById('apply-hackathon-name').textContent = h.title;
        Modal.show('apply-modal');
      });
    }
  }

  // Share links
  const tw = document.getElementById('share-twitter');
  const li = document.getElementById('share-linkedin');
  const urlEnc = encodeURIComponent(window.location.href);
  if (tw) tw.href = `https://twitter.com/intent/tweet?url=${urlEnc}&text=${encodeURIComponent(h.title)}`;
  if (li) li.href = `https://www.linkedin.com/sharing/share-offsite/?url=${urlEnc}`;

  // Track modal submit
  const applyForm = document.getElementById('apply-form');
  if (applyForm) {
    applyForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = applyForm.querySelector('button[type="submit"]');
      btn.classList.add('btn-loading');
      btn.disabled = true;
      try {
        await API.apply({
          hackathon_id: h.id,
          team_name: document.getElementById('apply-team')?.value.trim() || null,
          project_title: document.getElementById('apply-project')?.value.trim() || null,
        });
        Modal.hide('apply-modal');
        Toast.success('Added to your application tracker.');
        if (trackBtn) {
          trackBtn.textContent = 'Tracked in Dashboard';
          trackBtn.disabled = true;
        }
      } catch {}
      finally {
        btn.classList.remove('btn-loading');
        btn.disabled = false;
      }
    });
  }
}

window.initHackathonsPage = initHackathonsPage;
window.initDetailsPage = initDetailsPage;
window.changePage = changePage;
