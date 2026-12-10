// ============================================================
// HackHub — Participant Application Tracker Routes
// ============================================================
const express = require('express');
const { run, get, all } = require('../db');
const { authenticateToken, parsePositiveInt } = require('../middleware/auth');
const router = express.Router();

// Track / log an application to an aggregated hackathon
router.post('/', authenticateToken, async (req, res) => {
  const hackathonId = parsePositiveInt(req.body?.hackathon_id);
  const { team_name, project_title } = req.body;
  if (!hackathonId) return res.status(400).json({ error: 'Valid hackathon_id required.' });

  try {
    const hack = await get('SELECT * FROM hackathons WHERE id=?', [hackathonId]);
    if (!hack) return res.status(404).json({ error: 'Hackathon not found.' });
    if (hack.status === 'closed') return res.status(400).json({ error: 'Registration has closed.' });

    const exists = await get(
      'SELECT id FROM applications WHERE hackathon_id=? AND participant_id=?',
      [hackathonId, req.user.id]
    );
    if (exists) return res.status(409).json({ error: 'Already tracked in your applications.' });

    const cleanTeam = team_name ? String(team_name).trim().slice(0, 100) : null;
    const cleanProj = project_title ? String(project_title).trim().slice(0, 140) : null;
    const result = await run(
      'INSERT INTO applications (hackathon_id,participant_id,status,team_name,project_title) VALUES (?,?,?,?,?)',
      [hackathonId, req.user.id, 'applied', cleanTeam, cleanProj]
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
  const appId = parsePositiveInt(req.params.id);
  if (!appId) return res.status(400).json({ error: 'Invalid application ID.' });

  const { status, team_name, project_title } = req.body;
  if (status && !['applied', 'submitted', 'completed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  try {
    const app = await get('SELECT * FROM applications WHERE id=?', [appId]);
    if (!app) return res.status(404).json({ error: 'Application not found.' });
    if (Number(app.participant_id) !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: you do not own this application.' });
    }
    const cleanTeam = team_name !== undefined && team_name !== null ? String(team_name).trim().slice(0, 100) : null;
    const cleanProj = project_title !== undefined && project_title !== null ? String(project_title).trim().slice(0, 140) : null;
    await run(
      `UPDATE applications SET status=COALESCE(?,status), team_name=COALESCE(?,team_name), project_title=COALESCE(?,project_title) WHERE id=? AND participant_id=?`,
      [status || null, cleanTeam, cleanProj, appId, req.user.id]
    );
    res.json({ message: 'Updated.' });
  } catch {
    res.status(500).json({ error: 'Failed to update application.' });
  }
});

router.delete('/:id', authenticateToken, async (req, res) => {
  const appId = parsePositiveInt(req.params.id);
  if (!appId) return res.status(400).json({ error: 'Invalid application ID.' });
  try {
    const app = await get('SELECT id, participant_id FROM applications WHERE id=?', [appId]);
    if (!app) return res.status(404).json({ error: 'Not found.' });
    if (Number(app.participant_id) !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: you do not own this application.' });
    }
    await run('DELETE FROM applications WHERE id=? AND participant_id=?', [appId, req.user.id]);
    res.json({ message: 'Removed.' });
  } catch {
    res.status(500).json({ error: 'Failed to remove.' });
  }
});

module.exports = router;
