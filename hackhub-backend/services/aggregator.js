// ============================================================
// HackHub — 5-Source Hackathon Aggregator & 5-Hour Auto-Sync
// Indian Sources (3): Unstop, Devfolio, Devnovate
// Overseas + Indian Sources (2): Devpost, Major League Hacking (MLH)
// ============================================================

const { run, get, all } = require('../db');

const SYNC_INTERVAL_MS = 5 * 60 * 60 * 1000; // Every 5 hours

const SOURCES_META = {
  unstop:    { label: 'Unstop',    region: 'india',  url: 'https://unstop.com/hackathons' },
  devfolio:  { label: 'Devfolio',  region: 'india',  url: 'https://devfolio.co/hackathons' },
  devnovate: { label: 'Devnovate', region: 'india',  url: 'https://devnovate.co' },
  devpost:   { label: 'Devpost',   region: 'global', url: 'https://devpost.com/hackathons' },
  mlh:       { label: 'MLH',       region: 'global', url: 'https://mlh.io/seasons/2027/events' },
};

const DEFAULT_BANNERS = {
  'ai-ml':      'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=900&h=450&fit=crop',
  'web3':       'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=900&h=450&fit=crop',
  'fintech':    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=900&h=450&fit=crop',
  'healthtech': 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1f?w=900&h=450&fit=crop',
  'edtech':     'https://images.unsplash.com/photo-1501504905252-473c47e087f8?w=900&h=450&fit=crop',
  'climate':    'https://images.unsplash.com/photo-1497435334941-8c899ee9e8e9?w=900&h=450&fit=crop',
  'gaming':     'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=900&h=450&fit=crop',
  'cybersec':   'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=900&h=450&fit=crop',
  'iot':        'https://images.unsplash.com/photo-1518770660439-4636190af475?w=900&h=450&fit=crop',
  'social':     'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=900&h=450&fit=crop',
  'default':    'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=900&h=450&fit=crop',
};

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

let syncTimer = null;
let syncInProgress = false;
let nextSyncAt = null;

// ============================================================
// HELPERS
// ============================================================
function decodeHtml(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function stripHtml(html = '') {
  return decodeHtml(String(html))
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>|<\/li>|<\/h[1-6]>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function makeSlug(platform, title, extId) {
  const base = String(title || 'hackathon')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
  const suffix = String(extId).replace(/[^a-zA-Z0-9]/g, '').slice(-10) || Date.now();
  return `${platform}-${base}-${suffix}`.toLowerCase();
}

function toIsoDate(val) {
  if (!val) return null;
  const str = String(val).trim();
  // DD-MM-YYYY (Devnovate)
  const ddmmyyyy = str.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (ddmmyyyy) {
    return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().split('T')[0];
}

function parseDevpostDates(str = '') {
  // Examples: "Oct 27 - Dec 22, 2026" | "Nov 11, 2026 - Jan 11, 2027"
  if (!str) return { start: null, end: null };
  const parts = str.split(/\s*[-–]\s*/);
  if (parts.length !== 2) {
    const single = toIsoDate(str);
    return { start: single, end: single };
  }
  const endStr = parts[1].trim();
  const yearMatch = endStr.match(/\b(20\d{2})\b/);
  const fallbackYear = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
  let startStr = parts[0].trim();
  if (!/\b20\d{2}\b/.test(startStr)) startStr = `${startStr}, ${fallbackYear}`;
  return { start: toIsoDate(startStr), end: toIsoDate(endStr) };
}

function parseMlhDates(str = '') {
  // Examples: "Jan 8 – 10, 2027" | "Jan 30 – Feb 1, 2027"
  if (!str) return { start: null, end: null };
  const cleaned = str.replace(/\s+/g, ' ').trim();
  const yearMatch = cleaned.match(/\b(20\d{2})\b/);
  const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
  const parts = cleaned.split(/\s*[–-]\s*/);
  if (parts.length !== 2) {
    const d = toIsoDate(cleaned);
    return { start: d, end: d };
  }
  const left = parts[0].trim();
  const right = parts[1].replace(/,?\s*20\d{2}/, '').trim();
  const leftMonth = left.match(/^[A-Za-z]+/)?.[0] || '';
  const rightHasMonth = /^[A-Za-z]+/.test(right);
  const startStr = `${left}, ${year}`;
  const endStr = rightHasMonth ? `${right}, ${year}` : `${leftMonth} ${right}, ${year}`;
  return { start: toIsoDate(startStr), end: toIsoDate(endStr) };
}

function inferCategories(text = '', tags = []) {
  const hay = `${text} ${tags.join(' ')}`.toLowerCase();
  const rules = [
    ['ai-ml', /\b(ai|artificial intelligence|ml|machine learning|llm|agent|agentic|genai|generative|deep learning|nlp|cv|rag|neural|gpt|gemini|openai)\b/],
    ['web3', /\b(web3|blockchain|crypto|ethereum|solana|solidity|defi|nft|dao|smart contract|onchain|zk|sui|aptos|polygon)\b/],
    ['fintech', /\b(fintech|finance|payments|banking|trading|defi|insurtech|upi|commerce)\b/],
    ['healthtech', /\b(health|medical|biotech|clinical|wellness|hospital|diagnostics|mental health|pharma)\b/],
    ['edtech', /\b(education|edtech|learning|student|campus|teaching|literacy)\b/],
    ['climate', /\b(climate|sustainability|green|energy|carbon|clean|environment|agri|agritech|solar|water)\b/],
    ['gaming', /\b(game|gaming|ar\/vr|vr|ar|metaverse|unity|unreal|3d|esports)\b/],
    ['cybersec', /\b(security|cyber|cybersecurity|ctf|privacy|infosec|zero trust|encryption)\b/],
    ['iot', /\b(iot|hardware|robotics|embedded|drone|arduino|raspberry|sensor|edge)\b/],
    ['social', /\b(social impact|civic|accessibility|community|nonprofit|public good|govtech)\b/],
  ];
  const matched = rules.filter(([, rx]) => rx.test(hay)).map(([id]) => id);
  return matched.length ? matched.slice(0, 3) : ['ai-ml'];
}

function computeStatus(regDeadline, startDate, endDate, fallback = 'open') {
  const now = Date.now();
  if (regDeadline) {
    const dlEndMs = new Date(`${regDeadline}T23:59:59Z`).getTime();
    if (!Number.isNaN(dlEndMs) && dlEndMs < now) return 'closed';
  }
  if (endDate) {
    const endMs = new Date(`${endDate}T23:59:59Z`).getTime();
    if (!Number.isNaN(endMs) && endMs < now) return 'closed';
  }
  const dl = regDeadline || endDate;
  if (dl) {
    const daysLeft = Math.ceil((new Date(`${dl}T23:59:59Z`).getTime() - now) / 86400000);
    if (daysLeft >= 0 && daysLeft <= 7) return 'closing-soon';
  }
  if (startDate) {
    const startMs = new Date(`${startDate}T00:00:00Z`).getTime();
    if (!Number.isNaN(startMs) && startMs > now + 21 * 86400000 && fallback === 'upcoming') {
      return 'upcoming';
    }
  }
  return fallback === 'upcoming' ? 'upcoming' : 'open';
}

function pickFallbackImage(categories = []) {
  for (const c of categories) {
    if (DEFAULT_BANNERS[c]) return DEFAULT_BANNERS[c];
  }
  return DEFAULT_BANNERS.default;
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'User-Agent': USER_AGENT,
      'Accept': 'application/json',
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.json();
}

async function fetchText(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'User-Agent': USER_AGENT,
      'Accept': 'text/html,text/markdown,text/plain,*/*',
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.text();
}

// ============================================================
// 1. UNSTOP (INDIA)
// ============================================================
async function fetchUnstop() {
  const urls = [
    'https://unstop.com/api/public/opportunity/search-result?opportunity=hackathons&page=1&per_page=25&oppstatus=open',
    'https://unstop.com/api/public/opportunity/search-result?opportunity=hackathons&page=2&per_page=25&oppstatus=open',
    'https://unstop.com/api/public/opportunity/search-result?opportunity=hackathons&page=1&per_page=15&oppstatus=upcoming',
  ];

  const items = [];
  const seenIds = new Set();

  const pageResults = await Promise.allSettled(urls.map((url) => fetchJson(url)));

  pageResults.forEach((res, idx) => {
    if (res.status !== 'fulfilled') {
      console.warn(`[Aggregator:Unstop] Partial error on ${urls[idx]}:`, res.reason?.message);
      return;
    }
    const list = res.value?.data?.data || [];
    for (const item of list) {
        if (!item?.id || seenIds.has(item.id)) continue;
        seenIds.add(item.id);

        const fullDesc = stripHtml(item.details || '');
        const shortDesc = fullDesc.split('\n').find((l) => l.trim().length > 20)?.slice(0, 180) ||
          `${item.title} hosted on Unstop.`;

        const tags = (item.filters || [])
          .map((f) => f.name)
          .filter(Boolean)
          .slice(0, 5);

        const categories = inferCategories(`${item.title} ${fullDesc}`, tags);

        let totalCash = 0;
        let currency = 'INR';
        const prizeBreakdown = [];
        for (const p of (item.prizes || [])) {
          if (p.currencyCode) currency = p.currencyCode;
          if (typeof p.cash === 'number' && p.cash > 0) totalCash += p.cash;
          if (p.rank) {
            const sym = (p.currencyCode || currency) === 'USD' ? '$' : '₹';
            prizeBreakdown.push({
              place: p.rank.trim(),
              amount: p.cash ? `${sym}${Number(p.cash).toLocaleString('en-IN')}` : (p.others || 'Award'),
              label: p.others || (p.certificate ? 'Certificate + Recognition' : 'Prize'),
            });
          }
        }
        const sym = currency === 'USD' ? '$' : '₹';
        const prizeStr = totalCash > 0
          ? `${sym}${totalCash.toLocaleString('en-IN')}`
          : (prizeBreakdown[0]?.amount || 'Certificates & Goodies');

        const startDate = toIsoDate(item.regnRequirements?.start_regn_dt) || toIsoDate(item.approved_date) || new Date().toISOString().split('T')[0];
        const regDeadline = toIsoDate(item.regnRequirements?.end_regn_dt) || toIsoDate(item.end_date);
        const endDate = toIsoDate(item.end_date) || regDeadline || startDate;

        const rawRegion = String(item.region || 'online').toLowerCase();
        const mode = rawRegion === 'offline' ? 'offline' : rawRegion === 'hybrid' ? 'hybrid' : 'online';
        const location = mode === 'online'
          ? 'Online (India)'
          : (item.locations?.[0]?.city || item.organisation?.city || 'India');

        const thumb = item.thumb || item.banner_mobile?.image_url || item.logoUrl2 || pickFallbackImage(categories);
        const extUrl = item.public_url
          ? (item.public_url.startsWith('http') ? item.public_url : `https://unstop.com/${item.public_url.replace(/^\/+/, '')}`)
          : (item.seo_url || 'https://unstop.com/hackathons');

        const status = computeStatus(regDeadline, startDate, endDate, item.regnRequirements?.reg_status === 'UPCOMING' ? 'upcoming' : 'open');

        items.push({
          source_platform: 'unstop',
          source_label: 'Unstop',
          source_region: 'india',
          external_id: String(item.id),
          external_url: extUrl,
          organizer_name: item.organisation?.name || 'Unstop Community',
          organizer_avatar: item.logoUrl2 || null,
          title: decodeHtml(item.title),
          slug: makeSlug('unstop', item.title, item.id),
          short_desc: shortDesc,
          full_desc: fullDesc || shortDesc,
          mode,
          location,
          start_date: startDate,
          end_date: endDate,
          reg_deadline: regDeadline,
          prize: prizeStr,
          team_min: item.regnRequirements?.min_team_size || 1,
          team_max: item.regnRequirements?.max_team_size || 4,
          max_participants: 0,
          participant_count: Number(item.registerCount) || 0,
          is_free: item.isPaid ? 0 : 1,
          reg_fee: item.isPaid ? 'Paid' : null,
          banner_url: thumb,
          thumbnail_url: thumb,
          tags,
          categories,
          status,
          featured: (Number(item.registerCount) >= 500 || totalCash >= 50000) ? 1 : 0,
          popular: Number(item.registerCount) >= 250 ? 1 : 0,
          rules: [],
          timeline: [
            startDate ? { date: startDate, event: 'Registrations Open' } : null,
            regDeadline ? { date: regDeadline, event: 'Registration Deadline' } : null,
            endDate && endDate !== regDeadline ? { date: endDate, event: 'Event / Round Ends' } : null,
          ].filter(Boolean),
          prize_breakdown: prizeBreakdown.slice(0, 6),
          faqs: [],
        });
    }
  });
  return items;
}

// ============================================================
// 2. DEVFOLIO (INDIA)
// ============================================================
async function fetchDevfolio() {
  const queries = [
    { type: 'application_open', from: 0, size: 35 },
    { type: 'upcoming', from: 0, size: 20 },
  ];

  const items = [];
  const seenIds = new Set();

  const queryResults = await Promise.allSettled(
    queries.map((body) =>
      fetchJson('https://api.devfolio.co/api/search/hackathons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    )
  );

  queryResults.forEach((res, idx) => {
    const body = queries[idx];
    if (res.status !== 'fulfilled') {
      console.warn(`[Aggregator:Devfolio] Error (${body.type}):`, res.reason?.message);
      return;
    }
    const hits = res.value?.hits?.hits || [];
    for (const hit of hits) {
        const s = hit._source;
        if (!s?.uuid || seenIds.has(s.uuid)) continue;
        seenIds.add(s.uuid);

        const fullDesc = stripHtml(s.desc || s.tagline || '');
        const shortDesc = s.tagline || fullDesc.slice(0, 180) || `${s.name} on Devfolio.`;

        const rawThemes = (s.themes || []).map((t) => t?.theme?.name || t?.name || t).filter((x) => typeof x === 'string');
        const rawHashtags = (s.hashtags || []).filter((x) => typeof x === 'string');
        const tags = [...new Set([...rawThemes, ...rawHashtags])].slice(0, 5);
        const categories = inferCategories(`${s.name} ${s.tagline || ''} ${fullDesc}`, tags);

        const prizeBreakdown = (s.prizes || []).slice(0, 6).map((p, idx) => ({
          place: p.name || `Track ${idx + 1}`,
          amount: p.amount ? `₹${Number(p.amount).toLocaleString('en-IN')}` : (p.desc || 'Prize'),
          label: p.desc || (p.is_sponsor_prize ? 'Sponsor Track' : 'Main Prize'),
        }));

        const totalPrizeVal = (s.prizes || []).reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
        const prizeStr = totalPrizeVal > 0
          ? `₹${totalPrizeVal.toLocaleString('en-IN')}`
          : (prizeBreakdown[0]?.amount || 'Prizes & Bounties');

        const startDate = toIsoDate(s.starts_at) || new Date().toISOString().split('T')[0];
        const endDate = toIsoDate(s.ends_at) || startDate;
        const regDeadline = toIsoDate(s.hackathon_setting?.reg_ends_at) || startDate;

        const mode = s.is_online ? 'online' : (s.city || s.location ? 'offline' : 'hybrid');
        const locParts = [s.city, s.state, s.country].filter(Boolean);
        const location = mode === 'online'
          ? 'Online (India)'
          : (locParts.join(', ') || s.location || 'India');

        const banner = s.cover_img || pickFallbackImage(categories);
        const logo = s.hackathon_setting?.logo || null;
        const extUrl = s.slug
          ? `https://${s.slug}.devfolio.co/`
          : (s.hackathon_setting?.site || 'https://devfolio.co/hackathons');

        const status = computeStatus(regDeadline, startDate, endDate, body.type === 'upcoming' ? 'upcoming' : 'open');

        const faqs = (s.hackathon_faqs || []).slice(0, 6).map((f) => ({
          q: stripHtml(f.question || ''),
          a: stripHtml(f.answer || ''),
        })).filter((f) => f.q && f.a);

        items.push({
          source_platform: 'devfolio',
          source_label: 'Devfolio',
          source_region: 'india',
          external_id: String(s.uuid),
          external_url: extUrl,
          organizer_name: s.hosted_by || `${s.name} Team`,
          organizer_avatar: logo,
          title: decodeHtml(s.name),
          slug: makeSlug('devfolio', s.name, s.uuid),
          short_desc: shortDesc,
          full_desc: fullDesc || shortDesc,
          mode,
          location,
          start_date: startDate,
          end_date: endDate,
          reg_deadline: regDeadline,
          prize: prizeStr,
          team_min: s.team_min || 1,
          team_max: s.team_size || 4,
          max_participants: 0,
          participant_count: Number(s.participants_count) || 0,
          is_free: 1,
          reg_fee: null,
          banner_url: banner,
          thumbnail_url: banner,
          tags,
          categories,
          status,
          featured: (s.featured || (s.participants_count >= 500)) ? 1 : 0,
          popular: Number(s.participants_count) >= 300 ? 1 : 0,
          rules: [],
          timeline: [
            s.hackathon_setting?.reg_starts_at ? { date: toIsoDate(s.hackathon_setting.reg_starts_at), event: 'Registrations Open' } : null,
            regDeadline ? { date: regDeadline, event: 'Application Deadline' } : null,
            startDate ? { date: startDate, event: 'Hacking Begins' } : null,
            endDate ? { date: endDate, event: 'Final Submissions' } : null,
          ].filter((t) => t && t.date),
          prize_breakdown: prizeBreakdown,
          faqs,
        });
    }
  });
  return items;
}

// ============================================================
// 3. DEVNOVATE (INDIA)
// ============================================================
async function fetchDevnovate() {
  const items = [];
  try {
    const list = await fetchJson('https://api.devnovate.co/api/v1/events');
    if (!Array.isArray(list)) return items;

    const todayIso = new Date().toISOString().split('T')[0];

    for (const ev of list) {
      if (!ev?._id || !ev?.name) continue;
      const startDate = toIsoDate(ev.startDate);
      const endDate = toIsoDate(ev.endDate) || startDate;
      const regDeadline = toIsoDate(ev.registrationDeadline) || endDate;

      const isOpenFlag = ev.openStatus === 'OPEN' || ev.registrationStatus === 'OPEN';
      const isFuture = (endDate && endDate >= todayIso) || (regDeadline && regDeadline >= todayIso);
      if (!isOpenFlag && !isFuture) continue;

      const themes = Array.isArray(ev.theme) ? ev.theme.filter(Boolean) : [];
      const categories = inferCategories(`${ev.name} ${ev.subtitle || ''}`, themes);

      const rawStatus = String(ev.status || 'ONLINE').toUpperCase();
      const mode = rawStatus === 'OFFLINE' ? 'offline' : rawStatus === 'HYBRID' ? 'hybrid' : 'online';
      const loc = (ev.location || '').trim();
      const location = mode === 'online' || loc.toLowerCase() === 'online' ? 'Online (India)' : (loc || 'India');

      let teamMin = 1;
      let teamMax = 4;
      const tsStr = String(ev.teamSize || '');
      if (tsStr.toLowerCase().includes('individual')) {
        teamMin = 1; teamMax = 1;
      } else {
        const nums = tsStr.match(/\d+/g);
        if (nums?.length === 1) { teamMax = Number(nums[0]); }
        else if (nums?.length >= 2) { teamMin = Number(nums[0]); teamMax = Number(nums[1]); }
      }

      const prizeRaw = String(ev.prizePool || '').trim();
      const prizeStr = (!prizeRaw || prizeRaw === 'TBA' || prizeRaw === 'N/A') ? 'Prizes & Swags' : prizeRaw;

      const prizeBreakdown = Array.isArray(ev.prizes)
        ? ev.prizes.slice(0, 6).map((p, idx) => ({
            place: p.title || p.position || `Prize ${idx + 1}`,
            amount: p.amount || p.prize || 'Award',
            label: p.description || '',
          }))
        : [];

      const timeline = Array.isArray(ev.schedule)
        ? ev.schedule.slice(0, 8).map((s) => ({
            date: s.date || s.time || startDate || '',
            event: s.title || s.event || s.activity || '',
          })).filter((t) => t.event)
        : [];

      const rules = Array.isArray(ev.rules)
        ? ev.rules.map((r) => (typeof r === 'string' ? r : r?.rule || r?.description || '')).filter(Boolean).slice(0, 8)
        : [];

      const faqs = Array.isArray(ev.faq)
        ? ev.faq.map((f) => ({ q: f.question || f.q || '', a: f.answer || f.a || '' })).filter((f) => f.q && f.a).slice(0, 6)
        : [];

      // devnovate.co sets Cross-Origin-Resource-Policy: same-origin on /uploads/*
      const fallback = pickFallbackImage(categories);
      const isDevnovateUpload = (u) => typeof u === 'string' && u.includes('devnovate.co/uploads/');
      const thumb = (!ev.cardImage || isDevnovateUpload(ev.cardImage)) ? fallback : ev.cardImage;
      const banner = (!ev.bannerImage || isDevnovateUpload(ev.bannerImage)) ? thumb : ev.bannerImage;
      const orgAvatar = (!ev.organizationLogo || isDevnovateUpload(ev.organizationLogo)) ? null : ev.organizationLogo;
      const slugPart = ev.hackathon || ev.eventName || ev._id;
      const extUrl = `https://devnovate.co/event/${slugPart}`;

      const status = computeStatus(regDeadline, startDate, endDate, isOpenFlag ? 'open' : 'upcoming');

      items.push({
        source_platform: 'devnovate',
        source_label: 'Devnovate',
        source_region: 'india',
        external_id: String(ev._id),
        external_url: extUrl,
        organizer_name: ev.organizationName || 'Devnovate Organizer',
        organizer_avatar: orgAvatar,
        title: decodeHtml(ev.name),
        slug: makeSlug('devnovate', ev.name, ev._id),
        short_desc: ev.subtitle || `${ev.name} hosted on Devnovate.`,
        full_desc: ev.subtitle || `${ev.name} — organized by ${ev.organizationName || 'Devnovate community'}.`,
        mode,
        location,
        start_date: startDate || todayIso,
        end_date: endDate || startDate || todayIso,
        reg_deadline: regDeadline,
        prize: prizeStr,
        team_min: teamMin,
        team_max: teamMax,
        max_participants: 0,
        participant_count: Number(ev.numberOfRegistrations) || 0,
        is_free: ev.paid ? 0 : 1,
        reg_fee: ev.paid && ev.price ? `₹${ev.price}` : null,
        banner_url: banner,
        thumbnail_url: thumb,
        tags: themes.slice(0, 5),
        categories,
        status,
        featured: (ev.isFeatured || Number(ev.numberOfRegistrations) >= 250) ? 1 : 0,
        popular: Number(ev.numberOfRegistrations) >= 150 ? 1 : 0,
        rules,
        timeline,
        prize_breakdown: prizeBreakdown,
        faqs,
      });
    }
  } catch (err) {
    console.warn('[Aggregator:Devnovate] Error:', err.message);
  }
  return items;
}

// ============================================================
// 4. DEVPOST (OVERSEAS + INDIA / GLOBAL)
// ============================================================
async function fetchDevpost() {
  const urls = [
    'https://devpost.com/api/hackathons?page=1&per_page=25&status[]=open&status[]=upcoming',
    'https://devpost.com/api/hackathons?page=2&per_page=25&status[]=open&status[]=upcoming',
  ];

  const items = [];
  const seenIds = new Set();

  const pageResults = await Promise.allSettled(urls.map((url) => fetchJson(url)));

  pageResults.forEach((res, idx) => {
    if (res.status !== 'fulfilled') {
      console.warn(`[Aggregator:Devpost] Error on ${urls[idx]}:`, res.reason?.message);
      return;
    }
    const list = res.value?.hackathons || [];
    for (const h of list) {
        if (!h?.id || seenIds.has(h.id)) continue;
        seenIds.add(h.id);

        const themes = (h.themes || []).map((t) => t.name).filter(Boolean);
        const categories = inferCategories(`${h.title} ${h.organization_name || ''}`, themes);

        const { start, end } = parseDevpostDates(h.submission_period_dates);
        const startDate = start || new Date().toISOString().split('T')[0];
        const endDate = end || startDate;
        const regDeadline = endDate;

        const locText = h.displayed_location?.location || 'Online';
        const isOnline = locText.toLowerCase() === 'online';
        const mode = isOnline ? 'online' : 'offline';

        const prizeClean = stripHtml(h.prize_amount || '').replace(/\s+/g, '') || 'Prizes & Swags';

        let thumb = h.thumbnail_url || '';
        if (thumb.startsWith('//')) thumb = `https:${thumb}`;
        if (!thumb || thumb.includes('missing')) thumb = pickFallbackImage(categories);

        const status = computeStatus(regDeadline, startDate, endDate, h.open_state === 'upcoming' ? 'upcoming' : 'open');

        items.push({
          source_platform: 'devpost',
          source_label: 'Devpost',
          source_region: 'global',
          external_id: String(h.id),
          external_url: h.url || 'https://devpost.com/hackathons',
          organizer_name: h.organization_name || 'Devpost Partner',
          organizer_avatar: null,
          title: decodeHtml(h.title),
          slug: makeSlug('devpost', h.title, h.id),
          short_desc: `${h.organization_name ? `Hosted by ${h.organization_name} · ` : ''}${h.submission_period_dates || 'Open for global builders'}${h.time_left_to_submission ? ` · ${h.time_left_to_submission}` : ''}`,
          full_desc: `${h.title} is hosted by ${h.organization_name || 'a global partner'} on Devpost.\n\nSubmission Window: ${h.submission_period_dates || 'See official page'}\nLocation: ${locText}\nThemes: ${themes.join(', ') || 'Open Innovation'}`,
          mode,
          location: isOnline ? 'Online (Global)' : locText,
          start_date: startDate,
          end_date: endDate,
          reg_deadline: regDeadline,
          prize: prizeClean,
          team_min: 1,
          team_max: 4,
          max_participants: 0,
          participant_count: Number(h.registrations_count) || 0,
          is_free: 1,
          reg_fee: null,
          banner_url: thumb,
          thumbnail_url: thumb,
          tags: themes.slice(0, 5),
          categories,
          status,
          featured: (h.featured || Number(h.registrations_count) >= 1500) ? 1 : 0,
          popular: Number(h.registrations_count) >= 800 ? 1 : 0,
          rules: [],
          timeline: [
            startDate ? { date: startDate, event: 'Submissions Open' } : null,
            endDate ? { date: endDate, event: 'Submission Deadline' } : null,
          ].filter(Boolean),
          prize_breakdown: prizeClean !== 'Prizes & Swags' ? [{ place: 'Total Prize Pool', amount: prizeClean, label: 'Cash & Partner Awards' }] : [],
          faqs: [],
        });
    }
  });
  return items;
}

// ============================================================
// 5. MAJOR LEAGUE HACKING / MLH (OVERSEAS + INDIA)
// ============================================================
async function fetchMlh() {
  const items = [];
  try {
    const [mdText, htmlText] = await Promise.all([
      fetchText('https://www.mlh.com/seasons/2027/events.md'),
      fetchText('https://mlh.io/seasons/2027/events').catch(() => ''),
    ]);

    // Map slug -> background image from mlh.io HTML
    const bgMap = new Map();
    const bgMatches = htmlText.matchAll(/https:\/\/mlhusercontent\.com\/backgrounds\/events\/[^"'\s]+/g);
    for (const m of bgMatches) {
      const url = m[0];
      const filePart = url.split('/').pop() || '';
      const slugGuess = filePart.split('_')[0].toLowerCase();
      if (slugGuess && !bgMap.has(slugGuess)) bgMap.set(slugGuess, url);
    }

    const lines = mdText.split('\n').filter((l) => l.startsWith('| ['));
    const todayIso = new Date().toISOString().split('T')[0];

    for (const line of lines.slice(0, 80)) {
      const match = line.match(/^\|\s*\[([^\]]+)\]\((https?:\/\/[^)]+)\)\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|/);
      if (!match) continue;

      const title = decodeHtml(match[1].trim());
      const mdUrl = match[2].trim();
      const dateStr = match[3].trim();
      const locStr = match[4].trim();
      const formatStr = match[5].trim();

      const slug = mdUrl.split('/').pop().replace(/\.md$/i, '');
      const officialUrl = mdUrl.replace(/\.md$/i, '');

      const { start, end } = parseMlhDates(dateStr);
      const startDate = start || todayIso;
      const endDate = end || startDate;
      if (endDate < todayIso) continue;

      const fmtLower = formatStr.toLowerCase();
      const mode = fmtLower.includes('digital') || fmtLower.includes('online')
        ? 'online'
        : fmtLower.includes('hybrid')
        ? 'hybrid'
        : 'offline';

      const categories = inferCategories(`${title} student hackathon mlh`, ['MLH', 'Student']);
      const thumb = bgMap.get(slug.toLowerCase()) || pickFallbackImage(categories);
      const status = computeStatus(startDate, startDate, endDate, 'upcoming');

      items.push({
        source_platform: 'mlh',
        source_label: 'MLH',
        source_region: 'global',
        external_id: slug,
        external_url: officialUrl,
        organizer_name: 'Major League Hacking (MLH)',
        organizer_avatar: 'https://static.mlh.io/brand-assets/logo/official/mlh-logo-color.svg',
        title,
        slug: makeSlug('mlh', title, slug),
        short_desc: `Official MLH 2027 Season event (${formatStr}) taking place in ${locStr} · ${dateStr}.`,
        full_desc: `${title} is an official Major League Hacking (MLH) 2027 Season hackathon.\n\nDates: ${dateStr}\nLocation: ${locStr}\nFormat: ${formatStr}\n\nCompete with student builders, earn MLH season points, attend workshops, and win sponsor hardware & prizes.`,
        mode,
        location: locStr,
        start_date: startDate,
        end_date: endDate,
        reg_deadline: startDate,
        prize: 'MLH Prizes & Swags',
        team_min: 1,
        team_max: 4,
        max_participants: 0,
        participant_count: 0,
        is_free: 1,
        reg_fee: null,
        banner_url: thumb,
        thumbnail_url: thumb,
        tags: ['MLH Season 2027', formatStr, locStr.includes('India') || locStr.includes('Punjab') || locStr.includes('Delhi') || locStr.includes('Bangalore') ? 'India' : 'Global'],
        categories,
        status,
        featured: locStr.includes('Punjab') || locStr.includes('India') || /Canada|MIT|Berkeley|Stanford|Toronto/i.test(title + locStr) ? 1 : 0,
        popular: 0,
        rules: ['Follow the MLH Code of Conduct.', 'Projects must be built during the official hacking window.'],
        timeline: [
          { date: startDate, event: 'Check-in & Opening Ceremony' },
          { date: endDate, event: 'Project Demo & Judging' },
        ],
        prize_breakdown: [],
        faqs: [],
      });
    }
  } catch (err) {
    console.warn('[Aggregator:MLH] Error:', err.message);
  }
  return items;
}

// ============================================================
// UPSERT & SYNC ORCHESTRATION
// ============================================================
async function upsertHackathons(items) {
  if (!items.length) return { added: 0, updated: 0 };

  const nowIso = new Date().toISOString();

  // 1. Single query to load existing index keys, slugs, and tracked metadata
  const existingRows = await all(
    `SELECT id, source_platform, external_id, slug, title, status,
            participant_count, reg_deadline, start_date, end_date,
            prize, mode, location, external_url
     FROM hackathons`
  );

  const existingByKey = new Map();
  const usedSlugs = new Set();
  for (const row of existingRows) {
    existingByKey.set(`${row.source_platform}:${row.external_id}`, row);
    if (row.slug) usedSlugs.add(row.slug);
  }

  // 2. Deduplicate incoming items and partition into unchanged vs changed/new
  const deduped = new Map();
  for (const h of items) {
    const key = `${h.source_platform}:${h.external_id}`;
    if (!deduped.has(key)) deduped.set(key, h);
  }

  let added = 0;
  let updated = 0;
  const toUpsert = [];
  const unchangedIds = [];

  for (const [key, h] of deduped.entries()) {
    const prev = existingByKey.get(key);
    if (prev) {
      // Keep original slug stable; check if any visible metadata changed
      h.slug = prev.slug || h.slug;
      const same =
        prev.title === h.title &&
        prev.status === h.status &&
        Number(prev.participant_count || 0) === Number(h.participant_count || 0) &&
        (prev.reg_deadline || null) === (h.reg_deadline || null) &&
        (prev.start_date || null) === (h.start_date || null) &&
        (prev.end_date || null) === (h.end_date || null) &&
        (prev.prize || '') === (h.prize || '') &&
        (prev.mode || '') === (h.mode || '') &&
        (prev.location || '') === (h.location || '') &&
        (prev.external_url || '') === (h.external_url || '');

      if (same) {
        unchangedIds.push(prev.id);
      } else {
        toUpsert.push(h);
        updated++;
      }
    } else {
      let candidateSlug = h.slug;
      let suffix = 1;
      while (usedSlugs.has(candidateSlug)) {
        candidateSlug = `${h.slug}-${suffix++}`;
      }
      h.slug = candidateSlug;
      usedSlugs.add(candidateSlug);
      toUpsert.push(h);
      added++;
    }
  }

  // 3. Batch upsert only new or modified rows (25 rows/query -> ~875 params, safe on SQLite & Postgres)
  const COLS = `source_platform, source_label, source_region, external_id, external_url,
    organizer_name, organizer_avatar, title, slug, short_desc, full_desc,
    mode, location, start_date, end_date, reg_deadline, prize,
    team_min, team_max, max_participants, participant_count, is_free, reg_fee,
    banner_url, thumbnail_url, tags, categories, status, featured, popular,
    rules, timeline, prize_breakdown, faqs, last_synced_at`;

  const rowPlaceholders = '(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)';
  const BATCH_SIZE = 25;

  for (let i = 0; i < toUpsert.length; i += BATCH_SIZE) {
    const chunk = toUpsert.slice(i, i + BATCH_SIZE);
    const valuesSql = chunk.map(() => rowPlaceholders).join(', ');
    const params = [];
    for (const h of chunk) {
      params.push(
        h.source_platform, h.source_label, h.source_region, h.external_id, h.external_url,
        h.organizer_name, h.organizer_avatar, h.title, h.slug, h.short_desc, h.full_desc,
        h.mode, h.location, h.start_date, h.end_date, h.reg_deadline, h.prize,
        h.team_min, h.team_max, h.max_participants || 0, h.participant_count || 0, h.is_free, h.reg_fee,
        h.banner_url, h.thumbnail_url, JSON.stringify(h.tags), JSON.stringify(h.categories),
        h.status, h.featured, h.popular,
        JSON.stringify(h.rules), JSON.stringify(h.timeline),
        JSON.stringify(h.prize_breakdown), JSON.stringify(h.faqs), nowIso
      );
    }

    await run(
      `INSERT INTO hackathons (${COLS}) VALUES ${valuesSql}
       ON CONFLICT (source_platform, external_id) DO UPDATE SET
         source_label = EXCLUDED.source_label,
         source_region = EXCLUDED.source_region,
         external_url = EXCLUDED.external_url,
         organizer_name = EXCLUDED.organizer_name,
         organizer_avatar = EXCLUDED.organizer_avatar,
         title = EXCLUDED.title,
         short_desc = EXCLUDED.short_desc,
         full_desc = EXCLUDED.full_desc,
         mode = EXCLUDED.mode,
         location = EXCLUDED.location,
         start_date = EXCLUDED.start_date,
         end_date = EXCLUDED.end_date,
         reg_deadline = EXCLUDED.reg_deadline,
         prize = EXCLUDED.prize,
         team_min = EXCLUDED.team_min,
         team_max = EXCLUDED.team_max,
         participant_count = EXCLUDED.participant_count,
         is_free = EXCLUDED.is_free,
         reg_fee = EXCLUDED.reg_fee,
         banner_url = EXCLUDED.banner_url,
         thumbnail_url = EXCLUDED.thumbnail_url,
         tags = EXCLUDED.tags,
         categories = EXCLUDED.categories,
         status = EXCLUDED.status,
         featured = EXCLUDED.featured,
         popular = EXCLUDED.popular,
         rules = EXCLUDED.rules,
         timeline = EXCLUDED.timeline,
         prize_breakdown = EXCLUDED.prize_breakdown,
         faqs = EXCLUDED.faqs,
         last_synced_at = EXCLUDED.last_synced_at`,
      params
    );
  }

  // 4. Single batch timestamp update for unchanged items (instead of rewriting blobs)
  const ID_BATCH = 200;
  for (let i = 0; i < unchangedIds.length; i += ID_BATCH) {
    const idSlice = unchangedIds.slice(i, i + ID_BATCH);
    const inSql = idSlice.map(() => '?').join(',');
    await run(`UPDATE hackathons SET last_synced_at=? WHERE id IN (${inSql})`, [nowIso, ...idSlice]);
  }

  return { added, updated };
}

async function syncAllSources(reason = 'scheduled') {
  if (syncInProgress) {
    console.log('[Aggregator] Sync already in progress, skipping.');
    return { skipped: true };
  }
  syncInProgress = true;
  const startedAt = new Date().toISOString();
  const { lastID: logId } = await run(
    `INSERT INTO sync_logs (started_at, status) VALUES (?, 'running')`,
    [startedAt]
  );

  console.log(`\n🔄 [Aggregator] Starting 5-source hackathon sync (${reason})...`);

  const fetchers = [
    { key: 'unstop',    fn: fetchUnstop },
    { key: 'devfolio',  fn: fetchDevfolio },
    { key: 'devnovate', fn: fetchDevnovate },
    { key: 'devpost',   fn: fetchDevpost },
    { key: 'mlh',       fn: fetchMlh },
  ];

  const results = await Promise.allSettled(fetchers.map((f) => f.fn()));
  const allItems = [];
  const sourceStats = {};
  let hasError = false;

  results.forEach((res, idx) => {
    const key = fetchers[idx].key;
    if (res.status === 'fulfilled') {
      sourceStats[key] = {
        label: SOURCES_META[key].label,
        region: SOURCES_META[key].region,
        fetched: res.value.length,
        ok: true,
      };
      allItems.push(...res.value);
    } else {
      hasError = true;
      sourceStats[key] = {
        label: SOURCES_META[key].label,
        region: SOURCES_META[key].region,
        fetched: 0,
        ok: false,
        error: res.reason?.message || 'Fetch error',
      };
    }
  });

  const { added, updated } = await upsertHackathons(allItems);

  // Mark hackathons whose registration deadline or event end date has passed as closed
  const todayIso = new Date().toISOString().split('T')[0];
  await run(
    `UPDATE hackathons SET status='closed'
     WHERE status != 'closed'
       AND ((reg_deadline IS NOT NULL AND reg_deadline != '' AND reg_deadline < ?)
         OR (end_date IS NOT NULL AND end_date != '' AND end_date < ?))`,
    [todayIso, todayIso]
  );

  const finishedAt = new Date().toISOString();
  const finalStatus = hasError && allItems.length === 0 ? 'error' : hasError ? 'partial' : 'success';

  await run(
    `UPDATE sync_logs SET finished_at=?, status=?, total_fetched=?, new_added=?, updated_count=?, sources_json=? WHERE id=?`,
    [finishedAt, finalStatus, allItems.length, added, updated, JSON.stringify(sourceStats), logId]
  );

  nextSyncAt = new Date(Date.now() + SYNC_INTERVAL_MS).toISOString();
  syncInProgress = false;
  syncStatusCache = null;
  syncVersion++;

  console.log(`✅ [Aggregator] Sync complete: ${allItems.length} fetched (${added} new, ${updated} updated). Next sync at ${nextSyncAt}`);
  console.log('   Sources:', Object.entries(sourceStats).map(([k, v]) => `${v.label}:${v.fetched}`).join(' | '));

  return { status: finalStatus, totalFetched: allItems.length, added, updated, sources: sourceStats, finishedAt };
}

let syncStatusCache = null;
let syncStatusCachedAt = 0;
let syncVersion = 1;

function getSyncVersion() {
  return syncVersion;
}

async function getSyncStatus() {
  if (syncStatusCache && !syncInProgress && Date.now() - syncStatusCachedAt < 60000) {
    return syncStatusCache;
  }

  const todayIso = new Date().toISOString().split('T')[0];
  const [latest, counts] = await Promise.all([
    get(`SELECT finished_at, started_at, status, total_fetched, new_added, updated_count, sources_json FROM sync_logs ORDER BY id DESC LIMIT 1`),
    all(
      `SELECT source_platform, source_label, source_region, COUNT(*) as count
       FROM hackathons
       WHERE status != 'closed'
         AND (reg_deadline IS NULL OR reg_deadline = '' OR reg_deadline >= ?)
         AND (end_date IS NULL OR end_date = '' OR end_date >= ?)
       GROUP BY source_platform, source_label, source_region`,
      [todayIso, todayIso]
    ),
  ]);

  let sources = {};
  if (latest?.sources_json) {
    try { sources = JSON.parse(latest.sources_json); } catch {}
  }

  const payload = {
    syncInProgress,
    intervalHours: 5,
    lastSyncAt: latest?.finished_at || latest?.started_at || null,
    lastStatus: latest?.status || 'never',
    totalFetched: Number(latest?.total_fetched || 0),
    newAdded: Number(latest?.new_added || 0),
    updatedCount: Number(latest?.updated_count || 0),
    nextSyncAt,
    sources,
    activeBySource: counts.map((c) => ({ ...c, count: Number(c.count || 0) })),
    platforms: SOURCES_META,
  };

  if (!syncInProgress) {
    syncStatusCache = payload;
    syncStatusCachedAt = Date.now();
  }
  return payload;
}

async function startScheduler() {
  const countRow = await get(`SELECT COUNT(*) as c FROM hackathons`);
  const lastLog = await get(`SELECT finished_at FROM sync_logs WHERE status IN ('success','partial') ORDER BY id DESC LIMIT 1`);
  const lastSyncMs = lastLog?.finished_at ? new Date(lastLog.finished_at).getTime() : 0;
  const ageMs = Date.now() - lastSyncMs;

  if (!Number(countRow?.c) || ageMs >= SYNC_INTERVAL_MS) {
    // Run initial sync without blocking server startup
    syncAllSources('startup').catch((err) => console.error('[Aggregator] Startup sync error:', err));
  } else {
    console.log(`📡 [Aggregator] Using cached ${countRow.c} hackathons (synced ${Math.round(ageMs / 60000)}m ago).`);
  }

  nextSyncAt = new Date(Date.now() + SYNC_INTERVAL_MS).toISOString();
  if (syncTimer) clearInterval(syncTimer);
  syncTimer = setInterval(() => {
    syncAllSources('5h-interval').catch((err) => console.error('[Aggregator] Scheduled sync error:', err));
  }, SYNC_INTERVAL_MS);
}

module.exports = {
  syncAllSources,
  upsertHackathons,
  getSyncStatus,
  getSyncVersion,
  startScheduler,
  SOURCES_META,
  SYNC_INTERVAL_MS,
};
