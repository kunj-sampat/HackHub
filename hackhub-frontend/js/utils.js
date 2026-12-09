// ============================================================
// HackHub — Utils & Crisp SVG Icons v3.0
// ============================================================

const Icons = {
  brand: `<svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><rect x="3" y="13" width="4" height="8" rx="1.2"/><rect x="10" y="8" width="4" height="13" rx="1.2"/><rect x="17" y="3" width="4" height="18" rx="1.2"/></svg>`,
  pulse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`,
  indiaFlag: `<svg viewBox="0 0 24 18" width="16" height="12" style="border-radius:2px;flex-shrink:0"><rect width="24" height="6" fill="#FF9933"/><rect y="6" width="24" height="6" fill="#FFFFFF"/><rect y="12" width="24" height="6" fill="#138808"/><circle cx="12" cy="9" r="2" fill="none" stroke="#000080" stroke-width="0.9"/></svg>`,
  arrowRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="13" height="13"><path d="M5 12h14M12 5l7 7-7 7"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" fill="currentColor" width="13" height="13"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="14" height="14"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`,
  mapPin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="14" height="14"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="14" height="14"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
  users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="14" height="14"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="14" height="14"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>`,
  bookmark: (filled = false) => `<svg viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.9" width="14" height="14"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
  externalLink: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/></svg>`,
  refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M3 21v-5h5"/></svg>`,
  sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="16" height="16"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="16" height="16"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
  chevronDown: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="m6 9 6 6 6-6"/></svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="15" height="15"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  layoutGrid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="15" height="15"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>`,
  logOut: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="15" height="15"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>`,
  award: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="16" height="16"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>`,
  fileText: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="16" height="16"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="14" height="14"><polyline points="20 6 9 17 4 12"/></svg>`,
  x: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
  globe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/></svg>`,
  cpu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/></svg>`,
  layers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>`,
  landmark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/></svg>`,
  heartPulse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/></svg>`,
  bookOpen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
  leaf: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`,
  gamepad: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><line x1="6" x2="10" y1="12" y2="12"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="15" x2="15.01" y1="13" y2="13"/><line x1="18" x2="18.01" y1="11" y2="11"/><rect width="20" height="12" x="2" y="6" rx="2"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  wrench: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
  compass: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="15"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
  calendarPlus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="14" height="14"><path d="M8 2v4M16 2v4M21 13V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8"/><path d="M3 10h18M19 16v6M16 19h6"/></svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="14" height="14"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>`,
  columns: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" width="14" height="14"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 3v18"/></svg>`,
};

const Utils = {
  getTheme() {
    return localStorage.getItem('hh-theme') || 'dark';
  },
  setTheme(t) {
    localStorage.setItem('hh-theme', t);
    document.documentElement.setAttribute('data-theme', t);
    this.updateThemeBtn(t);
  },
  toggleTheme() {
    const next = this.getTheme() === 'dark' ? 'light' : 'dark';
    this.setTheme(next);
  },
  updateThemeBtn(t) {
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.innerHTML = t === 'dark' ? Icons.sun : Icons.moon;
      btn.setAttribute('title', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    }
  },
  initTheme() {
    const t = this.getTheme();
    document.documentElement.setAttribute('data-theme', t);
    this.updateThemeBtn(t);
  },

  formatNumber(n) {
    if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
    const num = Number(n);
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toLocaleString();
  },

  formatDate(str) {
    if (!str) return 'TBD';
    const d = new Date(str);
    if (Number.isNaN(d.getTime())) return str;
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  },

  formatDateLong(str) {
    if (!str) return 'TBD';
    const d = new Date(str);
    if (Number.isNaN(d.getTime())) return str;
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  },

  timeFromNow(str) {
    if (!str) return 'never';
    const diff = Math.floor((Date.now() - new Date(str).getTime()) / 1000);
    if (diff < 60) return 'just now';
    if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
    return Math.floor(diff / 86400) + 'd ago';
  },

  deadlineLabel(str) {
    if (!str) return { text: 'Ongoing', urgent: false };
    const diff = Math.ceil((new Date(str).getTime() - Date.now()) / 86400000);
    if (Number.isNaN(diff)) return { text: str, urgent: false };
    if (diff < 0) return { text: 'Closed', urgent: false };
    if (diff === 0) return { text: 'Closes today', urgent: true };
    if (diff <= 5) return { text: `${diff}d left`, urgent: true };
    return { text: Utils.formatDate(str), urgent: false };
  },

  statusBadge(status) {
    const map = {
      open: 'badge-green',
      'closing-soon': 'badge-orange',
      upcoming: 'badge-blue',
      closed: 'badge-red',
    };
    const labels = {
      open: 'Open',
      'closing-soon': 'Closing Soon',
      upcoming: 'Upcoming',
      closed: 'Closed',
    };
    return `<span class="badge ${map[status] || 'badge-gray'}">${labels[status] || status}</span>`;
  },

  modeBadge(mode) {
    const labels = { online: 'Online', offline: 'In-Person', hybrid: 'Hybrid' };
    return `<span class="badge badge-gray">${labels[mode] || mode || 'Online'}</span>`;
  },

  sourcePill(platform, label) {
    const safePlatform = (platform || 'devpost').toLowerCase();
    return `<span class="source-pill source-${safePlatform}"><span class="source-dot"></span>${Utils.sanitize(label || platform || 'Source')}</span>`;
  },

  appStatusBadge(status) {
    const map = {
      applied: 'badge-blue',
      submitted: 'badge-orange',
      completed: 'badge-green',
    };
    return `<span class="badge ${map[status] || 'badge-gray'}">${Utils.sanitize(status || 'applied')}</span>`;
  },

  initMobileNav() {
    const toggle = document.getElementById('nav-toggle');
    const menu = document.getElementById('nav-links');
    if (!toggle || !menu) return;
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = menu.classList.toggle('open');
      toggle.classList.toggle('active', open);
    });
    document.addEventListener('click', (e) => {
      if (!toggle.contains(e.target) && !menu.contains(e.target)) {
        menu.classList.remove('open');
        toggle.classList.remove('active');
      }
    });
  },

  qs(sel, root = document) { return root.querySelector(sel); },
  qsa(sel, root = document) { return Array.from(root.querySelectorAll(sel)); },

  sanitize(str) {
    const d = document.createElement('div');
    d.textContent = str ?? '';
    return d.innerHTML;
  },

  onEscape(cb) {
    const handler = (e) => {
      if (e.key === 'Escape') {
        cb();
        document.removeEventListener('keydown', handler);
      }
    };
    document.addEventListener('keydown', handler);
  },
};

const Toast = {
  container: null,
  init() {
    if (this.container) return;
    this.container = document.querySelector('.toast-container') || document.createElement('div');
    this.container.className = 'toast-container';
    if (!this.container.parentElement) document.body.appendChild(this.container);
  },
  show(msg, type = 'info', duration = 3400) {
    this.init();
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span>${Utils.sanitize(msg)}</span>
      <span class="toast-close" onclick="this.parentElement.remove()">Dismiss</span>
    `;
    this.container.appendChild(toast);
    setTimeout(() => toast.remove(), duration);
    return toast;
  },
  success(msg, d) { return this.show(msg, 'success', d); },
  error(msg, d)   { return this.show(msg, 'error', d); },
  info(msg, d)    { return this.show(msg, 'info', d); },
};

const Modal = {
  show(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('show');
    document.body.classList.add('no-scroll');
    Utils.onEscape(() => Modal.hide(id));
  },
  hide(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('show');
    document.body.classList.remove('no-scroll');
  },
};

// ============================================================
// One-Click Google Calendar & .ics Export
// ============================================================
const CalendarExport = {
  _toYmd(str) {
    if (!str) return null;
    const d = new Date(str);
    if (Number.isNaN(d.getTime())) return null;
    return d.toISOString().split('T')[0].replace(/-/g, '');
  },
  _nextDayYmd(str) {
    const base = str ? new Date(str) : new Date();
    const d = Number.isNaN(base.getTime()) ? new Date() : base;
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().split('T')[0].replace(/-/g, '');
  },
  _escapeIcs(str = '') {
    return String(str)
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  },

  googleUrl(h) {
    const startRaw = h.start_date || h.reg_deadline || new Date().toISOString().split('T')[0];
    const endRaw = h.end_date || startRaw;
    const startYmd = this._toYmd(startRaw) || this._toYmd(new Date().toISOString());
    const endYmd = this._nextDayYmd(endRaw);

    const details = [
      h.short_desc || '',
      '',
      `Platform: ${h.source_label || 'HackHub'}`,
      h.prize ? `Prize Pool: ${h.prize}` : '',
      h.reg_deadline ? `Registration Deadline: ${Utils.formatDateLong(h.reg_deadline)}` : '',
      h.external_url ? `Official Link: ${h.external_url}` : '',
    ].filter(Boolean).join('\n');

    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `${h.title} (${h.source_label || 'HackHub'})`,
      dates: `${startYmd}/${endYmd}`,
      details,
      location: h.location || 'Online',
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  },

  buildIcs(h) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const startRaw = h.start_date || h.reg_deadline || new Date().toISOString().split('T')[0];
    const endRaw = h.end_date || startRaw;
    const startYmd = this._toYmd(startRaw);
    const endYmd = this._nextDayYmd(endRaw);

    const desc = [
      h.short_desc || '',
      `Platform: ${h.source_label || 'HackHub'}`,
      h.prize ? `Prize: ${h.prize}` : '',
      h.reg_deadline ? `Registration Deadline: ${h.reg_deadline}` : '',
      h.external_url ? `Register: ${h.external_url}` : '',
    ].filter(Boolean).join('\n');

    const events = [
      [
        'BEGIN:VEVENT',
        `UID:hackhub-event-${h.id || Date.now()}@hackhub`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${startYmd}`,
        `DTEND;VALUE=DATE:${endYmd}`,
        `SUMMARY:${this._escapeIcs(h.title)}`,
        `DESCRIPTION:${this._escapeIcs(desc)}`,
        `LOCATION:${this._escapeIcs(h.location || 'Online')}`,
        h.external_url ? `URL:${h.external_url}` : '',
        'BEGIN:VALARM',
        'TRIGGER:-P1D',
        'ACTION:DISPLAY',
        `DESCRIPTION:${this._escapeIcs(`Reminder: ${h.title} starts tomorrow`)}`,
        'END:VALARM',
        'END:VEVENT',
      ].filter(Boolean).join('\r\n'),
    ];

    if (h.reg_deadline && h.reg_deadline !== startRaw) {
      const dlStart = this._toYmd(h.reg_deadline);
      const dlEnd = this._nextDayYmd(h.reg_deadline);
      if (dlStart) {
        events.push([
          'BEGIN:VEVENT',
          `UID:hackhub-deadline-${h.id || Date.now()}@hackhub`,
          `DTSTAMP:${stamp}`,
          `DTSTART;VALUE=DATE:${dlStart}`,
          `DTEND;VALUE=DATE:${dlEnd}`,
          `SUMMARY:${this._escapeIcs(`Deadline: ${h.title}`)}`,
          `DESCRIPTION:${this._escapeIcs(`Registration closes for ${h.title}.\n${h.external_url || ''}`)}`,
          `LOCATION:${this._escapeIcs(h.location || 'Online')}`,
          'BEGIN:VALARM',
          'TRIGGER:-P1D',
          'ACTION:DISPLAY',
          `DESCRIPTION:${this._escapeIcs(`Registration closes tomorrow for ${h.title}`)}`,
          'END:VALARM',
          'END:VEVENT',
        ].join('\r\n'));
      }
    }

    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//HackHub//Hackathon Index//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      ...events,
      'END:VCALENDAR',
    ].join('\r\n');
  },

  downloadIcs(h) {
    const ics = this.buildIcs(h);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(h.slug || 'hackathon').replace(/[^a-z0-9-_]/gi, '-')}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    Toast.success('Calendar invite (.ics) downloaded.');
  },
};

window.Icons = Icons;
window.Utils = Utils;
window.Toast = Toast;
window.Modal = Modal;
window.CalendarExport = CalendarExport;
