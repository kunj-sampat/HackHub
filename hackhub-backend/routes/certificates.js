// ============================================================
// HackHub — Certificates Routes (DB-Persisted Files, 2MB Limit & Anti-IDOR)
// ============================================================
const express = require('express');
const crypto = require('crypto');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { run, get, all } = require('../db');
const { authenticateToken, parsePositiveInt } = require('../middleware/auth');
const router = express.Router();

const uploadsDir = path.resolve(__dirname, '../uploads/certificates');
const MAX_CERT_BYTES = 2 * 1024 * 1024; // 2 MB limit per certificate upload
const FILE_TTL_MS = 15 * 60 * 1000;

const ALLOWED_EXT_TO_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};
const ALLOWED_MIMES = new Set(Object.values(ALLOWED_EXT_TO_MIME));

function signCertFileUrl(certId, userId) {
  const exp = Date.now() + FILE_TTL_MS;
  const payload = `${certId}:${userId}:${exp}`;
  const sig = crypto.createHmac('sha256', process.env.JWT_SECRET).update(payload).digest('hex');
  return `/api/certificates/${certId}/file?exp=${exp}&sig=${sig}`;
}

function verifyCertFileSig(certId, userId, exp, sig) {
  const expNum = Number(exp);
  if (!expNum || expNum < Date.now() || typeof sig !== 'string' || !/^[a-f0-9]{64}$/i.test(sig)) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(`${certId}:${userId}:${expNum}`)
    .digest();
  const actual = Buffer.from(sig, 'hex');
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function resolveSafeLegacyPath(imageUrl) {
  if (!imageUrl || String(imageUrl).startsWith('db:')) return null;
  const filename = path.basename(String(imageUrl));
  const resolved = path.resolve(uploadsDir, filename);
  if (!resolved.startsWith(uploadsDir + path.sep)) return null;
  return resolved;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CERT_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mimeOk = !file.mimetype || ALLOWED_MIMES.has(file.mimetype.toLowerCase());
    if (ALLOWED_EXT_TO_MIME[ext] && mimeOk) cb(null, true);
    else cb(new Error('Only JPG, PNG, GIF, WEBP, or PDF files are allowed.'));
  },
});

router.get('/', authenticateToken, async (req, res) => {
  try {
    const certs = await all(
      `SELECT c.id, c.user_id, c.hackathon_id, c.title, c.achievement, c.rank,
              c.credential_id, c.image_url, c.file_mime, c.issued_date, c.created_at,
              CASE WHEN c.file_data IS NOT NULL OR c.image_url IS NOT NULL THEN 1 ELSE 0 END AS has_file,
              h.title AS hackathon_title
       FROM certificates c
       LEFT JOIN hackathons h ON c.hackathon_id = h.id
       WHERE c.user_id = ?
       ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    res.json({
      certificates: certs.map((c) => ({
        ...c,
        file_url: Number(c.has_file) ? signCertFileUrl(c.id, req.user.id) : null,
      })),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load certificates.' });
  }
});

// Serve uploaded certificate only to its verified owner (stored in PostgreSQL/SQLite)
router.get('/:id/file', async (req, res) => {
  const certId = parsePositiveInt(req.params.id);
  if (!certId) return res.status(400).json({ error: 'Invalid certificate ID.' });

  try {
    const cert = await get(
      'SELECT id, user_id, image_url, file_data, file_mime FROM certificates WHERE id = ?',
      [certId]
    );
    if (!cert || (!cert.file_data && !cert.image_url)) {
      return res.status(404).json({ error: 'Certificate file not found.' });
    }

    let authorized = verifyCertFileSig(cert.id, cert.user_id, req.query.exp, req.query.sig);
    if (!authorized) {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];
      if (token) {
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET);
          if (Number(decoded?.id) === Number(cert.user_id)) authorized = true;
        } catch {}
      }
    }

    if (!authorized) {
      return res.status(403).json({ error: 'Access denied: you do not have permission to view this file.' });
    }

    if (cert.file_data) {
      const buf = Buffer.from(cert.file_data, 'base64');
      res.setHeader('Content-Type', cert.file_mime || 'application/octet-stream');
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('Cache-Control', 'private, max-age=900');
      return res.send(buf);
    }

    const legacyPath = resolveSafeLegacyPath(cert.image_url);
    if (!legacyPath || !fs.existsSync(legacyPath)) {
      return res.status(404).json({ error: 'Certificate file missing.' });
    }

    res.setHeader('Cache-Control', 'private, max-age=900');
    return res.sendFile(legacyPath);
  } catch {
    return res.status(500).json({ error: 'Failed to retrieve certificate file.' });
  }
});

router.post('/', authenticateToken, upload.single('image'), async (req, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 140);
  const achievement = req.body?.achievement ? String(req.body.achievement).trim().slice(0, 100) : null;
  const hackathonId = req.body?.hackathon_id ? parsePositiveInt(req.body.hackathon_id) : null;
  const rank = req.body?.rank ? parsePositiveInt(req.body.rank) : null;
  const issuedDate = req.body?.issued_date
    ? String(req.body.issued_date).trim().slice(0, 20)
    : new Date().toISOString().split('T')[0];

  if (!title) return res.status(400).json({ error: 'Title required.' });

  try {
    const credentialId = 'HH-' + uuidv4().split('-')[0].toUpperCase();
    let imageUrl = null;
    let fileData = null;
    let fileMime = null;

    if (req.file) {
      const ext = path.extname(req.file.originalname || '').toLowerCase();
      fileMime = ALLOWED_EXT_TO_MIME[ext] || req.file.mimetype || 'application/octet-stream';
      fileData = req.file.buffer.toString('base64');
      imageUrl = `db:cert-${credentialId}${ext}`;
    }

    const result = await run(
      `INSERT INTO certificates (user_id,hackathon_id,title,achievement,rank,credential_id,image_url,file_data,file_mime,issued_date)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [req.user.id, hackathonId, title, achievement, rank, credentialId, imageUrl, fileData, fileMime, issuedDate]
    );
    const cert = await get(
      `SELECT id, user_id, hackathon_id, title, achievement, rank, credential_id, image_url, file_mime, issued_date, created_at
       FROM certificates WHERE id=?`,
      [result.lastID]
    );
    res.status(201).json({
      certificate: {
        ...cert,
        file_url: imageUrl ? signCertFileUrl(cert.id, req.user.id) : null,
      },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to save certificate.' });
  }
});

router.delete('/:id', authenticateToken, async (req, res) => {
  const certId = parsePositiveInt(req.params.id);
  if (!certId) return res.status(400).json({ error: 'Invalid certificate ID.' });

  try {
    const cert = await get('SELECT id, user_id, image_url FROM certificates WHERE id=?', [certId]);
    if (!cert) return res.status(404).json({ error: 'Not found.' });
    if (Number(cert.user_id) !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: you do not own this certificate.' });
    }
    const fp = resolveSafeLegacyPath(cert.image_url);
    if (fp && fs.existsSync(fp)) fs.unlinkSync(fp);
    await run('DELETE FROM certificates WHERE id=? AND user_id=?', [certId, req.user.id]);
    res.json({ message: 'Deleted.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete certificate.' });
  }
});

module.exports = router;
