// ============================================================
// HackHub — Participant Activity PDF Reports
// ============================================================
const express = require('express');
const PDFDocument = require('pdfkit');
const { get, all } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

router.get('/participant', authenticateToken, async (req, res) => {
  try {
    const user = await get('SELECT * FROM users WHERE id=?', [req.user.id]);
    const applications = await all(
      `SELECT a.*, h.title as hackathon_title, h.prize, h.start_date, h.source_label
       FROM applications a
       JOIN hackathons h ON a.hackathon_id = h.id
       WHERE a.participant_id = ?
       ORDER BY a.applied_at DESC`,
      [req.user.id]
    );
    const bookmarks = await all(
      `SELECT h.title, h.start_date, h.prize, h.source_label FROM bookmarks b JOIN hackathons h ON b.hackathon_id=h.id WHERE b.user_id=?`,
      [req.user.id]
    );
    const certificates = await all('SELECT * FROM certificates WHERE user_id=?', [req.user.id]);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="hackhub-report-${Date.now()}.pdf"`);

    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    doc.pipe(res);

    // Header band
    doc.rect(0, 0, doc.page.width, 85).fill('#0f172a');
    doc.fill('#f8fafc').fontSize(24).font('Helvetica-Bold').text('HackHub', 50, 22);
    doc.fontSize(10).font('Helvetica').fill('#94a3b8').text('Participant Activity Report', 50, 54);
    doc.text(
      `Generated ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`,
      300,
      54,
      { align: 'right', width: 245 }
    );

    // Profile
    doc.fontSize(14).font('Helvetica-Bold').fill('#0f172a').text('Builder Profile', 50, 105);
    doc.moveTo(50, 123).lineTo(545, 123).stroke('#e2e8f0');
    doc.fontSize(10).font('Helvetica').fill('#334155');
    doc.text(`Name: ${user.name}`, 50, 132);
    doc.text(`Email: ${user.email}`, 50, 148);
    if (user.college) doc.text(`Institution: ${user.college}`, 50, 164);
    doc.text(
      `Member Since: ${new Date(user.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`,
      50,
      user.college ? 180 : 164
    );

    const sy = user.college ? 208 : 190;
    [
      { label: 'Tracked Events', value: applications.length },
      { label: 'Saved Events', value: bookmarks.length },
      { label: 'Certificates', value: certificates.length },
      { label: 'Completed', value: applications.filter((a) => a.status === 'completed').length },
    ].forEach((s, i) => {
      const x = 50 + i * 124;
      doc.rect(x, sy, 114, 52).fill('#f8fafc');
      doc.rect(x, sy, 114, 52).stroke('#e2e8f0');
      doc.fontSize(20).font('Helvetica-Bold').fill('#0f172a').text(String(s.value), x + 10, sy + 8, { width: 94, align: 'center' });
      doc.fontSize(8).font('Helvetica').fill('#64748b').text(s.label, x + 5, sy + 34, { width: 104, align: 'center' });
    });

    // Applications table
    let y = sy + 78;
    doc.fontSize(13).font('Helvetica-Bold').fill('#0f172a').text('Tracked Hackathons', 50, y);
    y += 20;
    doc.moveTo(50, y).lineTo(545, y).stroke('#e2e8f0');
    y += 10;

    if (!applications.length) {
      doc.fontSize(10).font('Helvetica').fill('#94a3b8').text('No tracked hackathons yet.', 50, y);
      y += 20;
    } else {
      doc.rect(50, y, 495, 20).fill('#f1f5f9');
      doc.fontSize(8).font('Helvetica-Bold').fill('#334155')
        .text('Hackathon', 58, y + 5)
        .text('Source', 265, y + 5)
        .text('Status', 345, y + 5)
        .text('Date', 415, y + 5)
        .text('Prize', 485, y + 5);
      y += 20;

      applications.forEach((a, i) => {
        if (y > 710) { doc.addPage(); y = 50; }
        doc.rect(50, y, 495, 20).fill(i % 2 === 0 ? '#ffffff' : '#f8fafc');
        doc.fontSize(8).font('Helvetica').fill('#0f172a').text((a.hackathon_title || '').substring(0, 36), 58, y + 5);
        doc.fill('#64748b').text(a.source_label || '—', 265, y + 5, { width: 70 });
        doc.fill('#059669').text((a.status || 'applied').toUpperCase(), 345, y + 5, { width: 65 });
        doc.fill('#334155').text(new Date(a.applied_at).toLocaleDateString(), 415, y + 5).text((a.prize || '—').substring(0, 12), 485, y + 5);
        y += 20;
      });
    }

    // Certificates
    y += 16;
    if (y > 680) { doc.addPage(); y = 50; }
    doc.fontSize(13).font('Helvetica-Bold').fill('#0f172a').text('Certificates', 50, y);
    y += 20;
    doc.moveTo(50, y).lineTo(545, y).stroke('#e2e8f0');
    y += 10;

    if (!certificates.length) {
      doc.fontSize(10).font('Helvetica').fill('#94a3b8').text('No certificates uploaded yet.', 50, y);
    } else {
      certificates.forEach((c) => {
        if (y > 720) { doc.addPage(); y = 50; }
        doc.fontSize(10).font('Helvetica-Bold').fill('#0f172a').text(`- ${c.title}`, 58, y);
        doc.fontSize(8).font('Helvetica').fill('#64748b').text(`${c.achievement || 'Participant'} · ${c.credential_id}`, 68, y + 14);
        y += 32;
      });
    }

    doc.fontSize(8).fill('#94a3b8').text('HackHub Aggregator Platform', 50, 800, { align: 'center', width: 495 });
    doc.end();
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.status(500).json({ error: 'Report generation failed.' });
  }
});

module.exports = router;
