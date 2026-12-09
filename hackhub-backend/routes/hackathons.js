// ============================================================
// HackHub — Aggregated Hackathons Routes
// ============================================================
const express = require('express');
const { get, all } = require('../db');
const { syncAllSources, getSyncStatus } = require('../services/aggregator');
const router = express.Router();

let lastManualSyncMs = 0;

function parseJSON(str, fallback = []) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function enrich(h) {
  return {
    ...h,
    tags: parseJSON(h.tags),
    categories: parseJSON(h.categories),
    rules: parseJSON(h.rules),
    timeline: parseJSON(h.timeline),
    prize_breakdown: parseJSON(h.prize_breakdown),
    faqs: parseJSON(h.faqs),
    is_free: !!h.is_free,
    featured: !!h.featured,
    popular: !!h.popular,
  };
}

// Live aggregated stats
router.get('/stats', async (req, res) => {
  try {
    const [totalRow, activeRow, indiaRow, globalRow, regRow, syncStatus] = await Promise.all([
      get(`SELECT COUNT(*) as c FROM hackathons WHERE status != 'closed'`),
      get(`SELECT COUNT(*) as c FROM hackathons WHERE status IN ('open','closing-soon')`),
      get(`SELECT COUNT(*) as c FROM hackathons WHERE source_region='india' AND status != 'closed'`),
      get(`SELECT COUNT(*) as c FROM hackathons WHERE source_region='global' AND status != 'closed'`),
      get(`SELECT COALESCE(SUM(participant_count), 0) as s FROM hackathons WHERE status != 'closed'`),
      getSyncStatus(),
    ]);

    res.json({
      totalHackathons: totalRow.c,
      activeHackathons: activeRow.c,
      indiaHackathons: indiaRow.c,
      globalHackathons: globalRow.c,
      totalRegistrations: regRow.s || 0,
      sourcesCount: 5,
      lastSyncAt: syncStatus.lastSyncAt,
      nextSyncAt: syncStatus.nextSyncAt,
      intervalHours: syncStatus.intervalHours,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch stats.' });
  }
});

// Sync status & per-source counts
router.get('/sync-status', async (req, res) => {
  try {
    res.json(await getSyncStatus());
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch sync status.' });
  }
});

// Manual refresh (with 60s cooldown to avoid hammering upstream sites)
router.post('/sync', async (req, res) => {
  const now = Date.now();
  if (now - lastManualSyncMs < 60000) {
    const waitSec = Math.ceil((60000 - (now - lastManualSyncMs)) / 1000);
    return res.status(429).json({ error: `Recently synced. Please wait ${waitSec}s before refreshing again.` });
  }
  lastManualSyncMs = now;
  try {
    const result = await syncAllSources('manual');
    res.json({ message: 'Hackathons refreshed from all 5 sources.', ...result });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Sync failed.' });
  }
});

// List aggregated hackathons with filters & pagination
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
      where += ' AND (h.title LIKE ? OR h.short_desc LIKE ? OR h.location LIKE ? OR h.organizer_name LIKE ? OR h.tags LIKE ?)';
      const s = `%${search}%`;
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
    if (status) {
      where += ' AND h.status = ?';
      params.push(status);
    } else if (!ids) {
      where += " AND h.status != 'closed'";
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

    const total = (await get(`SELECT COUNT(*) as c FROM hackathons h ${where}`, params)).c;
    const rows = await all(
      `SELECT h.* FROM hackathons h ${where} ORDER BY ${sortMap[sort] || sortMap.newest} LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    res.json({
      hackathons: rows.map(enrich),
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch hackathons.' });
  }
});

// Single hackathon detail
router.get('/:id', async (req, res) => {
  try {
    const h = await get('SELECT * FROM hackathons WHERE id = ? OR slug = ?', [req.params.id, req.params.id]);
    if (!h) return res.status(404).json({ error: 'Hackathon not found.' });
    res.json({ hackathon: enrich(h) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch hackathon.' });
  }
});

module.exports = router;
