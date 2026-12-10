// ============================================================
// HackHub — Bookmarks Routes
// ============================================================
const express = require('express');
const { run, get, all } = require('../db');
const { authenticateToken, parsePositiveInt } = require('../middleware/auth');
const router = express.Router();

function parseJSON(str, fallback = []) {
  try { return JSON.parse(str); } catch { return fallback; }
}

router.get('/', authenticateToken, async (req, res) => {
  try {
    const rows = await all(
      `SELECT b.id as bookmark_id, b.created_at as bookmarked_at,
        h.id, h.source_platform, h.source_label, h.source_region, h.external_url,
        h.organizer_name, h.organizer_avatar, h.title, h.slug, h.short_desc, h.mode,
        h.location, h.start_date, h.end_date, h.reg_deadline, h.prize, h.team_min,
        h.team_max, h.participant_count, h.is_free, h.thumbnail_url, h.tags,
        h.categories, h.status, h.featured, h.popular
       FROM bookmarks b
       JOIN hackathons h ON b.hackathon_id = h.id
       WHERE b.user_id = ?
       ORDER BY b.created_at DESC`,
      [req.user.id]
    );
    res.json({
      bookmarks: rows.map((b) => ({
        ...b,
        hackathon_id: b.id,
        tags: parseJSON(b.tags),
        categories: parseJSON(b.categories),
        is_free: !!b.is_free,
      })),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load bookmarks.' });
  }
});

router.get('/ids', authenticateToken, async (req, res) => {
  try {
    const rows = await all('SELECT hackathon_id FROM bookmarks WHERE user_id=?', [req.user.id]);
    res.json({ ids: rows.map((r) => r.hackathon_id) });
  } catch {
    res.status(500).json({ error: 'Failed.' });
  }
});

router.post('/', authenticateToken, async (req, res) => {
  const hackathonId = parsePositiveInt(req.body?.hackathon_id);
  if (!hackathonId) return res.status(400).json({ error: 'Valid hackathon_id required.' });
  try {
    const hack = await get('SELECT id FROM hackathons WHERE id=?', [hackathonId]);
    if (!hack) return res.status(404).json({ error: 'Hackathon not found.' });
    const exists = await get('SELECT id FROM bookmarks WHERE user_id=? AND hackathon_id=?', [req.user.id, hackathonId]);
    if (exists) return res.status(409).json({ error: 'Already bookmarked.' });
    await run('INSERT INTO bookmarks (user_id,hackathon_id) VALUES (?,?)', [req.user.id, hackathonId]);
    res.status(201).json({ message: 'Bookmarked.' });
  } catch {
    res.status(500).json({ error: 'Failed.' });
  }
});

router.delete('/:hackathonId', authenticateToken, async (req, res) => {
  const hackathonId = parsePositiveInt(req.params.hackathonId);
  if (!hackathonId) return res.status(400).json({ error: 'Invalid hackathon ID.' });
  try {
    await run('DELETE FROM bookmarks WHERE user_id=? AND hackathon_id=?', [req.user.id, hackathonId]);
    res.json({ message: 'Removed.' });
  } catch {
    res.status(500).json({ error: 'Failed.' });
  }
});

module.exports = router;
