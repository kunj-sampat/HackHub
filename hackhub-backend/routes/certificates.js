// ============================================================
// HackHub — Certificates Routes (async sqlite3)
// ============================================================
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { run, get, all } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

const uploadsDir = path.join(__dirname, '../uploads/certificates');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => { const ext = path.extname(file.originalname); cb(null, `cert-${req.user.id}-${uuidv4()}${ext}`); }
});
const upload = multer({ storage, limits: { fileSize: 10*1024*1024 }, fileFilter: (req, file, cb) => {
  if (/\.(jpg|jpeg|png|gif|webp|pdf)$/i.test(file.originalname)) cb(null, true);
  else cb(new Error('Only images and PDF allowed.'));
}});

router.get('/', authenticateToken, async (req, res) => {
  try {
    const certs = await all(`SELECT c.*,h.title as hackathon_title FROM certificates c LEFT JOIN hackathons h ON c.hackathon_id=h.id WHERE c.user_id=? ORDER BY c.created_at DESC`, [req.user.id]);
    res.json({ certificates: certs });
  } catch { res.status(500).json({ error: 'Failed.' }); }
});

router.post('/', authenticateToken, upload.single('image'), async (req, res) => {
  const { title, achievement, rank, hackathon_id, issued_date } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required.' });
  try {
    const credentialId = 'HH-' + uuidv4().split('-')[0].toUpperCase();
    const imageUrl = req.file ? `/uploads/certificates/${req.file.filename}` : null;
    const result = await run(
      `INSERT INTO certificates (user_id,hackathon_id,title,achievement,rank,credential_id,image_url,issued_date) VALUES (?,?,?,?,?,?,?,?)`,
      [req.user.id, hackathon_id?parseInt(hackathon_id):null, title, achievement||null, rank?parseInt(rank):null, credentialId, imageUrl, issued_date||new Date().toISOString().split('T')[0]]
    );
    const cert = await get('SELECT * FROM certificates WHERE id=?', [result.lastID]);
    res.status(201).json({ certificate: cert });
  } catch(e) { console.error(e); res.status(500).json({ error: 'Failed.' }); }
});

router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const cert = await get('SELECT * FROM certificates WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    if (!cert) return res.status(404).json({ error: 'Not found.' });
    if (cert.image_url) { const fp = path.join(__dirname, '..', cert.image_url); if (fs.existsSync(fp)) fs.unlinkSync(fp); }
    await run('DELETE FROM certificates WHERE id=?', [req.params.id]);
    res.json({ message: 'Deleted.' });
  } catch { res.status(500).json({ error: 'Failed.' }); }
});

module.exports = router;
