// ============================================================
// HackHub — Participant Application Tracker Routes
// ============================================================
const express = require('express');
const { run, get, all } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// Track / log an application to an aggregated hackathon
router.post('/', authenticateToken, async (req, res) => {
  const { hackathon_id, team_name, project_title } = req.body;
  if (!hackathon_id) return res.status(400).json({ error: 'hackathon_id required.' });

  try {
    const hack = await get('SELECT * FROM hackathons WHERE id=?', [hackathon_id]);
    if (!hack) return res.status(404).json({ error: 'Hackathon not found.' });
    if (hack.status === 'closed') return res.status(400).json({ error: 'Registration has closed.' });

    const exists = await get(
      'SELECT id FROM applications WHERE hackathon_id=? AND participant_id=?',
      [hackathon_id, req.user.id]
    );
    if (exists) return res.status(409).json({ error: 'Already tracked in your applications.' });

    const result = await run(
      'INSERT INTO applications (hackathon_id,participant_id,status,team_name,project_title) VALUES (?,?,?,?,?)',
      [hackathon_id, req.user.id, 'applied', team_name || null, project_title || null]
    );
    const app = await get('SELECT * FROM applications WHERE id=?', [result.lastID]);
    res.status(201).json({ application: app });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to save application.' });
  }
});

// Get logged-in user's tracked applications
router.get('/my', authenticateToken, async (req, res) => {
  try {
    const apps = await all(
      `SELECT a.*, h.title as hackathon_title, h.thumbnail_url, h.start_date, h.end_date,
        h.reg_deadline, h.prize, h.mode, h.location, h.status as hackathon_status,
        h.slug as hackathon_slug, h.source_label, h.external_url
       FROM applications a
       JOIN hackathons h ON a.hackathon_id = h.id
       WHERE a.participant_id = ?
       ORDER BY a.applied_at DESC`,
      [req.user.id]
    );
    res.json({ applications: apps });
  } catch {
    res.status(500).json({ error: 'Failed to fetch applications.' });
  }
});

// Participant updates their own submission status (applied -> submitted -> completed)
router.patch('/:id', authenticateToken, async (req, res) => {
  const { status, team_name, project_title } = req.body;
  if (status && !['applied', 'submitted', 'completed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  try {
    const app = await get('SELECT * FROM applications WHERE id=? AND participant_id=?', [req.params.id, req.user.id]);
    if (!app) return res.status(404).json({ error: 'Application not found.' });
    await run(
      `UPDATE applications SET status=COALESCE(?,status), team_name=COALESCE(?,team_name), project_title=COALESCE(?,project_title) WHERE id=?`,
      [status || null, team_name ?? null, project_title ?? null, req.params.id]
    );
    res.json({ message: 'Updated.' });
  } catch {
    res.status(500).json({ error: 'Failed to update application.' });
  }
});

router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const app = await get('SELECT id FROM applications WHERE id=? AND participant_id=?', [req.params.id, req.user.id]);
    if (!app) return res.status(404).json({ error: 'Not found.' });
    await run('DELETE FROM applications WHERE id=?', [req.params.id]);
    res.json({ message: 'Removed.' });
  } catch {
    res.status(500).json({ error: 'Failed to remove.' });
  }
});

module.exports = router;
