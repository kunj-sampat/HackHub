// ============================================================
// HackHub — Calendar, Bookmarks & Certificates (Live API v3.0)
// ============================================================

async function initCalendarPage() {
  const grid = document.getElementById('cal-grid');
  if (!grid) return;

  let allHackathons = [];
  let current = new Date();
  let regionFilter = 'all';

  try {
    const res = await API.getHackathons({ limit: 200, sort: 'upcoming', fields: 'calendar' });
    allHackathons = res?.hackathons || [];
  } catch {}

  function filteredEvents() {
    if (regionFilter === 'all') return allHackathons;
    return allHackathons.filter((h) => h.source_region === regionFilter);
  }

  function render() {
    const list = filteredEvents();
    const year = current.getFullYear();
    const month = current.getMonth();
    const monthName = current.toLocaleString('en-US', { month: 'long', year: 'numeric' });

    const headerEl = document.getElementById('cal-header');
    if (headerEl) headerEl.textContent = monthName;

    const startsInMonth = list.filter((h) => {
      if (!h.start_date) return false;
      const d = new Date(`${h.start_date}T00:00:00`);
      return d.getFullYear() === year && d.getMonth() === month;
    });
    const deadlinesInMonth = list.filter((h) => {
      if (!h.reg_deadline) return false;
      const d = new Date(`${h.reg_deadline}T00:00:00`);
      return d.getFullYear() === year && d.getMonth() === month;
    });

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();

    let html = '<div class="cal-days-header">';
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach((d) => {
      html += `<div class="cal-day-name">${d}</div>`;
    });
    html += '</div><div class="cal-cells">';

    for (let i = 0; i < firstDay; i++) {
      html += '<div class="cal-cell empty"></div>';
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const isToday = today.getDate() === day && today.getMonth() === month && today.getFullYear() === year;
      const dayStarts = startsInMonth.filter((h) => new Date(`${h.start_date}T00:00:00`).getDate() === day);
      const dayDeadlines = deadlinesInMonth.filter((h) => new Date(`${h.reg_deadline}T00:00:00`).getDate() === day);

      html += `
        <div class="cal-cell ${isToday ? 'today' : ''}" onclick="showDayPanel(${day}, ${month}, ${year})">
          <span class="cal-day-num">${day}</span>
          <div class="cal-event-dots">
            ${dayStarts.slice(0, 4).map(() => '<span class="event-dot dot-start"></span>').join('')}
            ${dayDeadlines.slice(0, 4).map(() => '<span class="event-dot dot-deadline"></span>').join('')}
          </div>
        </div>`;
    }
    html += '</div>';
    grid.innerHTML = html;

    renderUpcomingSidebar(list);
  }

  window.showDayPanel = (day, month, year) => {
    const panel = document.getElementById('day-panel');
    if (!panel) return;
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const matches = filteredEvents().filter((h) =>
      (h.start_date || '').startsWith(dateStr) || (h.reg_deadline || '').startsWith(dateStr)
    );

    panel.innerHTML = `
      <h3 class="day-panel-title">${new Date(year, month, day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h3>
      ${!matches.length
        ? '<p style="font-size:0.875rem;color:var(--text-muted)">No hackathon starts or deadlines on this date.</p>'
        : matches.map((h) => {
            window.__hackCache?.set(Number(h.id), h);
            const isStart = (h.start_date || '').startsWith(dateStr);
            return `
              <div class="day-event-card">
                <div class="day-event-color" style="background:${isStart ? 'var(--signal)' : 'var(--amber)'}"></div>
                <div style="flex:1">
                  <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.25rem;flex-wrap:wrap">
                    ${Utils.sourcePill(h.source_platform, h.source_label)}
                    <span class="badge ${isStart ? 'badge-green' : 'badge-orange'}">${isStart ? 'Event Starts' : 'Reg. Deadline'}</span>
                  </div>
                  <div class="day-event-title">${Utils.sanitize(h.title)}</div>
                  <div class="day-event-type">${Utils.sanitize(h.location || 'Online')} · ${Utils.sanitize(h.prize || 'Prizes')}</div>
                  <div style="display:flex;gap:0.4rem;margin-top:0.55rem;flex-wrap:wrap">
                    <a href="/hackathon-details.html?id=${h.id}" class="btn btn-outline btn-xs">Details</a>
                    <a href="${Utils.sanitize(h.external_url || '#')}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">Apply ${Icons.externalLink}</a>
                    <a href="${Utils.sanitize(CalendarExport.googleUrl(h))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-xs">${Icons.calendarPlus} Google Cal</a>
                    <button type="button" class="btn btn-outline btn-xs" onclick="CalendarExport.downloadIcs(window.__hackCache.get(${h.id}))">${Icons.download} .ics</button>
                  </div>
                </div>
              </div>`;
          }).join('')}
    `;
    panel.classList.add('active');
  };

  function renderUpcomingSidebar(list) {
    const sidebar = document.getElementById('upcoming-events-list');
    if (!sidebar) return;
    const todayIso = new Date().toISOString().split('T')[0];
    const upcoming = list
      .filter((h) => h.start_date && h.start_date >= todayIso)
      .sort((a, b) => a.start_date.localeCompare(b.start_date))
      .slice(0, 7);

    if (!upcoming.length) {
      sidebar.innerHTML = '<p style="font-size:0.84rem;color:var(--text-muted)">No upcoming start dates found.</p>';
      return;
    }

    sidebar.innerHTML = upcoming.map((h) => {
      const d = new Date(`${h.start_date}T00:00:00`);
      return `
        <a href="/hackathon-details.html?id=${h.id}" class="upcoming-event-item">
          <div class="upcoming-event-date">
            <span class="ue-month">${d.toLocaleString('en-US', { month: 'short' })}</span>
            <span class="ue-day">${d.getDate()}</span>
          </div>
          <div style="min-width:0">
            <div class="upcoming-event-title">${Utils.sanitize(h.title)}</div>
            <div class="upcoming-event-meta">${Utils.sanitize(h.source_label)} · ${Utils.sanitize(h.mode || 'online')}</div>
          </div>
        </a>`;
    }).join('');
  }

  document.getElementById('cal-prev')?.addEventListener('click', () => { current.setMonth(current.getMonth() - 1); render(); });
  document.getElementById('cal-next')?.addEventListener('click', () => { current.setMonth(current.getMonth() + 1); render(); });
  document.getElementById('cal-today')?.addEventListener('click', () => { current = new Date(); render(); });
  document.querySelectorAll('#cal-region-tabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#cal-region-tabs .tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      regionFilter = btn.dataset.region;
      render();
    });
  });

  render();
}

async function initBookmarksPage() {
  const container = document.getElementById('bookmarks-grid');
  if (!container) return;

  if (!Auth.isLoggedIn()) {
    container.innerHTML = `
      <div class="empty-state col-span-all">
        <div class="empty-icon">${Icons.bookmark(false)}</div>
        <div class="empty-title">Sign in to view your bookmarks</div>
        <div class="empty-desc">Save hackathons from any of the 5 platforms to track them here.</div>
        <a href="/login.html" class="btn btn-primary btn-sm">Sign In</a>
      </div>`;
    return;
  }
  Auth.guardAccountUrl();

  async function render() {
    container.innerHTML = Array(3).fill('<div class="skeleton skeleton-card"></div>').join('');
    try {
      const res = await API.getBookmarks();
      let bks = res?.bookmarks || [];
      const sortVal = document.getElementById('bm-sort')?.value || 'added';
      if (sortVal === 'deadline') {
        bks = [...bks].sort((a, b) => (a.reg_deadline || '9999').localeCompare(b.reg_deadline || '9999'));
      }
      if (!bks.length) {
        container.innerHTML = `
          <div class="empty-state col-span-all">
            <div class="empty-icon">${Icons.bookmark(false)}</div>
            <div class="empty-title">No saved hackathons yet</div>
            <div class="empty-desc">Bookmark events while browsing to build your shortlist.</div>
            <a href="/hackathons.html" class="btn btn-primary btn-sm">Explore Hackathons</a>
          </div>`;
        return;
      }
      const ids = bks.map((b) => b.hackathon_id || b.id);
      container.innerHTML = bks.map((b) => buildHackathonCard(b, ids)).join('');
      attachCardEvents(container);
      container.querySelectorAll('.bookmark-btn').forEach((btn) => {
        btn.addEventListener('click', () => setTimeout(render, 250));
      });
    } catch {
      container.innerHTML = `<div class="empty-state col-span-all"><div class="empty-title">Could not load bookmarks</div></div>`;
    }
  }

  document.getElementById('bm-sort')?.addEventListener('change', render);
  render();
}

async function initCertificatesPage() {
  const container = document.getElementById('certificates-grid');
  const timeline = document.getElementById('participation-timeline');
  if (!container) return;

  if (!Auth.isLoggedIn()) {
    container.innerHTML = `
      <div class="empty-state col-span-all">
        <div class="empty-icon">${Icons.award}</div>
        <div class="empty-title">Sign in to manage certificates</div>
        <div class="empty-desc">Store and organize your hackathon awards and participation certificates.</div>
        <a href="/login.html" class="btn btn-primary btn-sm">Sign In</a>
      </div>`;
    if (timeline) timeline.innerHTML = '<p style="font-size:0.85rem;color:var(--text-muted)">Sign in to view your tracked participation timeline.</p>';
    return;
  }
  Auth.guardAccountUrl();

  try {
    const [certRes, appRes] = await Promise.all([
      API.getCertificates(),
      API.getMyApplications(),
    ]);
    const certs = certRes?.certificates || [];
    const apps = appRes?.applications || [];

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('cert-stat-total', certs.length);
    set('cert-stat-apps', apps.length);
    set('cert-stat-completed', apps.filter((a) => a.status === 'completed').length);

    if (!certs.length) {
      container.innerHTML = `
        <div class="empty-state col-span-all">
          <div class="empty-icon">${Icons.award}</div>
          <div class="empty-title">No certificates uploaded yet</div>
          <div class="empty-desc">Upload certificates in your dashboard to keep a verified archive.</div>
          <a href="/participant-dashboard.html#certificates" class="btn btn-primary btn-sm">Upload in Dashboard</a>
        </div>`;
    } else {
      container.innerHTML = certs.map((c) => {
        const fileSrc = c.file_url || c.image_url;
        const isPdf = c.file_mime === 'application/pdf' || (c.image_url || '').toLowerCase().endsWith('.pdf');
        return `
        <div class="cert-card">
          <div class="cert-thumb">
            ${fileSrc && !isPdf
              ? `<img src="${Utils.sanitize(fileSrc)}" alt="${Utils.sanitize(c.title)}">`
              : `<div style="color:var(--text-muted)">${Icons.award}</div>`}
          </div>
          <div class="cert-body">
            <div class="cert-title">${Utils.sanitize(c.title)}</div>
            ${c.achievement ? `<span class="badge badge-green">${Utils.sanitize(c.achievement)}</span>` : ''}
            <div class="cert-meta">Issued ${Utils.formatDate(c.issued_date)} · ${Utils.sanitize(c.credential_id)}</div>
            ${fileSrc ? `<a href="${Utils.sanitize(fileSrc)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-xs" style="margin-top:0.75rem">View File ${Icons.externalLink}</a>` : ''}
          </div>
        </div>`;
      }).join('');
    }

    if (timeline) {
      if (!apps.length) {
        timeline.innerHTML = '<p style="font-size:0.85rem;color:var(--text-muted)">No tracked hackathons yet.</p>';
      } else {
        timeline.innerHTML = `<div class="timeline-list">${apps.map((a) => `
          <div class="timeline-item">
            <div class="timeline-dot"></div>
            <div>
              <div class="timeline-date">${Utils.formatDate(a.applied_at)} · ${Utils.sanitize(a.source_label || 'HackHub')}</div>
              <div class="timeline-event">${Utils.sanitize(a.hackathon_title)}</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);margin-top:2px">
                Status: ${Utils.sanitize(a.status)} ${a.team_name ? `· Team: ${Utils.sanitize(a.team_name)}` : ''}
              </div>
            </div>
          </div>`).join('')}</div>`;
      }
    }
  } catch {
    container.innerHTML = `<div class="empty-state col-span-all"><div class="empty-title">Failed to load certificates</div></div>`;
  }
}

window.initCalendarPage = initCalendarPage;
window.initBookmarksPage = initBookmarksPage;
window.initCertificatesPage = initCertificatesPage;
