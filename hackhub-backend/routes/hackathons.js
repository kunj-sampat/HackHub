// ============================================================
// HackHub — Aggregated Hackathons Routes (Query-Optimized)
// ============================================================
const express = require('express');
const { get, all } = require('../db');
const { syncAllSources, getSyncStatus, getSyncVersion } = require('../services/aggregator');
const router = express.Router();

let lastManualSyncMs = 0;
let statsCache = null;
let statsCacheAt = 0;
let statsCacheVersion = 0;

// Slim projection for directory, home feed, and compare tray
const LIST_COLUMNS = `
  h.id, h.source_platform, h.source_label, h.source_region, h.external_id, h.external_url,
  h.organizer_name, h.organizer_avatar, h.title, h.slug, h.short_desc, h.mode, h.location,
  h.start_date, h.end_date, h.reg_deadline, h.prize, h.team_min, h.team_max,
  h.participant_count, h.is_free, h.reg_fee, h.thumbnail_url, h.tags, h.categories,
  h.status, h.featured, h.popular, h.last_synced_at
`.trim();

// Ultra-slim projection for monthly calendar grid
const CALENDAR_COLUMNS = `
  h.id, h.source_platform, h.source_label, h.source_region, h.external_url,
  h.title, h.mode, h.location, h.start_date, h.end_date, h.reg_deadline, h.prize, h.status
`.trim();

function parseJSON(str, fallback = []) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function enrichList(h) {
  return {
    ...h,
    tags: parseJSON(h.tags),
    categories: parseJSON(h.categories),
    is_free: !!h.is_free,
    featured: !!h.featured,
    popular: !!h.popular,
  };
}

function enrichDetail(h) {
  return {
    ...enrichList(h),
    rules: parseJSON(h.rules),
    timeline: parseJSON(h.timeline),
    prize_breakdown: parseJSON(h.prize_breakdown),
    faqs: parseJSON(h.faqs),
  };
}

// Single-pass aggregate stats + 60s memory cache
router.get('/stats', async (req, res) => {
  try {
    const ver = getSyncVersion();
    if (statsCache && statsCacheVersion === ver && Date.now() - statsCacheAt < 60000) {
      res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
      return res.json(statsCache);
    }

    const todayIso = new Date().toISOString().split('T')[0];
    const [agg, syncStatus] = await Promise.all([
      get(
        `
        SELECT
          COUNT(*) AS "totalHackathons",
          COALESCE(SUM(CASE WHEN status IN ('open', 'closing-soon') THEN 1 ELSE 0 END), 0) AS "activeHackathons",
          COALESCE(SUM(CASE WHEN source_region = 'india' THEN 1 ELSE 0 END), 0) AS "indiaHackathons",
          COALESCE(SUM(CASE WHEN source_region = 'global' THEN 1 ELSE 0 END), 0) AS "globalHackathons",
          COALESCE(SUM(participant_count), 0) AS "totalRegistrations"
        FROM hackathons
        WHERE status != 'closed'
          AND (reg_deadline IS NULL OR reg_deadline = '' OR reg_deadline >= ?)
          AND (end_date IS NULL OR end_date = '' OR end_date >= ?)
      `,
        [todayIso, todayIso]
      ),
      getSyncStatus(),
    ]);

    const payload = {
      totalHackathons: Number(agg?.totalHackathons || 0),
      activeHackathons: Number(agg?.activeHackathons || 0),
      indiaHackathons: Number(agg?.indiaHackathons || 0),
      globalHackathons: Number(agg?.globalHackathons || 0),
      totalRegistrations: Number(agg?.totalRegistrations || 0),
      sourcesCount: 5,
      lastSyncAt: syncStatus.lastSyncAt,
      nextSyncAt: syncStatus.nextSyncAt,
      intervalHours: syncStatus.intervalHours,
    };

    statsCache = payload;
    statsCacheAt = Date.now();
    statsCacheVersion = ver;

    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json(payload);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch stats.' });
  }
});

// Sync status & per-source counts
router.get('/sync-status', async (req, res) => {
  try {
    res.set('Cache-Control', 'public, max-age=20, stale-while-revalidate=40');
    res.json(await getSyncStatus());
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch sync status.' });
  }
});

// Manual refresh (with 60s cooldown)
router.post('/sync', async (req, res) => {
  const now = Date.now();
  if (now - lastManualSyncMs < 60000) {
    const waitSec = Math.ceil((60000 - (now - lastManualSyncMs)) / 1000);
    return res.status(429).json({ error: `Recently synced. Please wait ${waitSec}s before refreshing again.` });
  }
  lastManualSyncMs = now;
  try {
    const result = await syncAllSources('manual');
    statsCache = null;
    res.json({ message: 'Hackathons refreshed from all 5 sources.', ...result });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Sync failed.' });
  }
});

// List aggregated hackathons with slim projection & parallel count+rows query
router.get('/', async (req, res) => {
  try {
    const {
      search = '',
      category = '',
      mode = '',
      status = '',
      source = '',
      region = '',
      featured = '',
      free = '',
      cash = '',
      solo = '',
      ids = '',
      fields = '',
      sort = 'newest',
      page = 1,
      limit = 12,
    } = req.query;

    let where = 'WHERE 1=1';
    const params = [];

    if (ids) {
      const idList = String(ids)
        .split(',')
        .map((x) => parseInt(x.trim(), 10))
        .filter((x) => Number.isInteger(x) && x > 0)
        .slice(0, 10);
      if (idList.length) {
        where += ` AND h.id IN (${idList.map(() => '?').join(',')})`;
        params.push(...idList);
      } else {
        return res.json({ hackathons: [], total: 0, page: 1, pages: 0 });
      }
    }
    if (search) {
      where += ' AND (LOWER(h.title) LIKE ? OR LOWER(COALESCE(h.short_desc,\'\')) LIKE ? OR LOWER(COALESCE(h.location,\'\')) LIKE ? OR LOWER(COALESCE(h.organizer_name,\'\')) LIKE ? OR LOWER(COALESCE(h.tags,\'\')) LIKE ?)';
      const s = `%${String(search).toLowerCase()}%`;
      params.push(s, s, s, s, s);
    }
    if (category) {
      where += ' AND h.categories LIKE ?';
      params.push(`%"${category}"%`);
    }
    if (mode) {
      where += ' AND h.mode = ?';
      params.push(mode);
    }
    if (source) {
      where += ' AND h.source_platform = ?';
      params.push(source);
    }
    if (region) {
      where += ' AND h.source_region = ?';
      params.push(region);
    }
    if (free === 'true') {
      where += ' AND h.is_free = 1';
    }
    if (cash === 'true') {
      where += " AND (h.prize LIKE '%$%' OR h.prize LIKE '%₹%' OR LOWER(h.prize) LIKE '%rs%' OR LOWER(h.prize) LIKE '%inr%' OR LOWER(h.prize) LIKE '%cash%' OR LOWER(h.prize) LIKE '%usd%')";
    }
    if (solo === 'true') {
      where += ' AND h.team_min <= 1';
    }
    const todayIso = new Date().toISOString().split('T')[0];
    if (status) {
      where += ' AND h.status = ?';
      params.push(status);
      if (status !== 'closed') {
        where += " AND (h.reg_deadline IS NULL OR h.reg_deadline = '' OR h.reg_deadline >= ?) AND (h.end_date IS NULL OR h.end_date = '' OR h.end_date >= ?)";
        params.push(todayIso, todayIso);
      }
    } else if (!ids) {
      where += " AND h.status != 'closed' AND (h.reg_deadline IS NULL OR h.reg_deadline = '' OR h.reg_deadline >= ?) AND (h.end_date IS NULL OR h.end_date = '' OR h.end_date >= ?)";
      params.push(todayIso, todayIso);
    }
    if (featured === 'true') {
      where += ' AND h.featured = 1';
    }

    const sortMap = {
      newest: 'h.last_synced_at DESC, h.participant_count DESC, h.id DESC',
      deadline: "CASE WHEN h.reg_deadline IS NULL OR h.reg_deadline = '' THEN 1 ELSE 0 END, h.reg_deadline ASC",
      upcoming: "CASE WHEN h.start_date IS NULL OR h.start_date = '' THEN 1 ELSE 0 END, h.start_date ASC",
      popular: 'h.participant_count DESC, h.featured DESC',
    };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 12));
    const offset = (pageNum - 1) * limitNum;

    const selectCols = fields === 'calendar' ? CALENDAR_COLUMNS : LIST_COLUMNS;
    const [countRow, rows] = await Promise.all([
      get(`SELECT COUNT(*) as c FROM hackathons h ${where}`, params),
      all(
        `SELECT ${selectCols} FROM hackathons h ${where} ORDER BY ${sortMap[sort] || sortMap.newest} LIMIT ? OFFSET ?`,
        [...params, limitNum, offset]
      ),
    ]);

    const total = Number(countRow?.c || 0);
    res.set('Cache-Control', 'public, max-age=20, stale-while-revalidate=40');
    res.json({
      hackathons: fields === 'calendar' ? rows : rows.map(enrichList),
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch hackathons.' });
  }
});

// Single hackathon detail (full payload by numeric id or slug)
router.get('/:id', async (req, res) => {
  try {
    const raw = req.params.id;
    const isNumeric = /^\d+$/.test(raw);
    const h = isNumeric
      ? await get('SELECT * FROM hackathons WHERE id = ?', [Number(raw)])
      : await get('SELECT * FROM hackathons WHERE slug = ?', [raw]);
    if (!h) return res.status(404).json({ error: 'Hackathon not found.' });
    const todayIso = new Date().toISOString().split('T')[0];
    if ((h.reg_deadline && h.reg_deadline < todayIso) || (h.end_date && h.end_date < todayIso)) {
      h.status = 'closed';
    }
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json({ hackathon: enrichDetail(h) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch hackathon.' });
  }
});

module.exports = router;
