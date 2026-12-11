// ============================================================
// HackHub — Participant Workspace JS v3.0
// ============================================================

async function initParticipantDashboard() {
  if (!Auth.requireAuth()) return;
  const user = Auth.getUser();

  Utils.qsa('[data-user-name]').forEach((el) => { el.textContent = user.name; });
  Utils.qsa('[data-user-first]').forEach((el) => { el.textContent = user.name.split(' ')[0]; });
  const avatar = document.getElementById('sidebar-avatar');
  if (avatar) {
    avatar.src = user.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=09090b&color=fafafa&size=128`;
  }

  await Promise.all([
    loadParticipantOverview(),
    loadMyApplications(),
    loadMyBookmarks(),
    loadMyCertificates(),
    loadParticipantProfile(),
  ]);
}

async function loadParticipantOverview() {
  try {
    const [appsData, bkData, certsData] = await Promise.all([
      API.getMyApplications(),
      API.getBookmarks(),
      API.getCertificates(),
    ]);
    const apps = appsData?.applications || [];
    const bks = bkData?.bookmarks || [];
    const certs = certsData?.certificates || [];
    const upcoming = apps.filter((a) => a.start_date && new Date(a.start_date) > Date.now());

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('stat-applications', apps.length);
    set('stat-bookmarks', bks.length);
    set('stat-upcoming', upcoming.length);
    set('stat-certificates', certs.length);

    const recentEl = document.getElementById('recent-apps-preview');
    if (recentEl) {
      recentEl.innerHTML = !apps.length
        ? `<p style="font-size:0.85rem;color:var(--text-muted)">No tracked hackathons yet. <a href="/hackathons.html" style="color:var(--cobalt);font-weight:600">Browse live events</a>.</p>`
        : apps.slice(0, 4).map((a) => `
          <div class="flex items-center justify-between" style="padding:0.65rem 0;border-bottom:1px solid var(--border-subtle)">
            <div style="min-width:0;padding-right:0.5rem">
              <div style="font-size:0.85rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${Utils.sanitize(a.hackathon_title)}</div>
              <div style="font-size:0.74rem;color:var(--text-muted)">${Utils.sanitize(a.source_label || '')} · ${Utils.formatDate(a.applied_at)}</div>
            </div>
            ${Utils.appStatusBadge(a.status)}
          </div>`).join('');
    }

    const dlEl = document.getElementById('upcoming-deadlines');
    if (dlEl) {
      const items = bks.slice(0, 4);
      dlEl.innerHTML = !items.length
        ? `<p style="font-size:0.85rem;color:var(--text-muted)">Bookmark hackathons to watch their deadlines here.</p>`
        : items.map((b) => {
            const dl = Utils.deadlineLabel(b.reg_deadline);
            return `
              <div class="flex items-center justify-between" style="padding:0.65rem 0;border-bottom:1px solid var(--border-subtle)">
                <div style="min-width:0;padding-right:0.5rem">
                  <div style="font-size:0.85rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${Utils.sanitize(b.title)}</div>
                  <div style="font-size:0.74rem;color:var(--text-muted)">${Utils.sanitize(b.source_label || '')}</div>
                </div>
                <span class="deadline-label ${dl.urgent ? 'urgent' : ''}">${Utils.sanitize(dl.text)}</span>
              </div>`;
          }).join('');
    }
  } catch (e) { console.error(e); }
}

async function loadMyApplications() {
  const el = document.getElementById('applications-list');
  if (!el) return;
  el.innerHTML = `<div style="padding:2rem"><div class="loader"></div></div>`;
  try {
    const data = await API.getMyApplications();
    const apps = data?.applications || [];
    if (!apps.length) {
      el.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${Icons.fileText}</div>
          <div class="empty-title">No tracked applications yet</div>
          <div class="empty-desc">Open any hackathon and click "Track Application" to keep tabs on your submissions.</div>
          <a href="/hackathons.html" class="btn btn-primary btn-sm">Explore Hackathons</a>
        </div>`;
      return;
    }

    el.innerHTML = `
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr><th>Hackathon</th><th>Source</th><th>Status</th><th>Team</th><th>Actions</th></tr>
          </thead>
          <tbody>
            ${apps.map((a) => `
              <tr>
                <td>
                  <div class="table-name">${Utils.sanitize(a.hackathon_title)}</div>
                  <div class="table-sub">${Utils.sanitize(a.mode || '')} · ${Utils.sanitize(a.prize || '—')}</div>
                </td>
                <td>${Utils.sourcePill((a.source_label || 'devpost').toLowerCase(), a.source_label)}</td>
                <td>
                  <select class="form-select" style="width:auto;padding:0.25rem 0.5rem;font-size:0.78rem" onchange="updateTrackedStatus(${a.id}, this.value)">
                    <option value="applied" ${a.status === 'applied' ? 'selected' : ''}>Applied</option>
                    <option value="submitted" ${a.status === 'submitted' ? 'selected' : ''}>Submitted</option>
                    <option value="completed" ${a.status === 'completed' ? 'selected' : ''}>Completed</option>
                  </select>
                </td>
                <td style="color:var(--text-secondary)">${Utils.sanitize(a.team_name || 'Solo')}</td>
                <td>
                  <div style="display:flex;gap:0.35rem">
                    <a href="/hackathon-details.html?id=${a.hackathon_id}" class="btn btn-outline btn-xs">Details</a>
                    ${a.external_url ? `<a href="${Utils.sanitize(a.external_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">Open ${Icons.externalLink}</a>` : ''}
                    <button class="btn btn-danger btn-xs" onclick="removeTrackedApp(${a.id})">Remove</button>
                  </div>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  } catch {
    el.innerHTML = `<div class="empty-state"><div class="empty-title">Failed to load applications</div></div>`;
  }
}

async function updateTrackedStatus(id, status) {
  try {
    await API.updateApplication(id, { status });
    Toast.success('Status updated.');
    loadParticipantOverview();
  } catch {}
}

async function removeTrackedApp(id) {
  if (!confirm('Remove this hackathon from your tracker?')) return;
  try {
    await API.deleteApplication(id);
    Toast.info('Removed.');
    await Promise.all([loadMyApplications(), loadParticipantOverview()]);
  } catch {}
}

async function loadMyBookmarks() {
  const el = document.getElementById('bookmarks-grid');
  if (!el) return;
  el.innerHTML = `<div style="padding:2rem"><div class="loader"></div></div>`;
  try {
    const data = await API.getBookmarks();
    const bks = data?.bookmarks || [];
    if (!bks.length) {
      el.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${Icons.bookmark(false)}</div>
          <div class="empty-title">No saved events</div>
          <div class="empty-desc">Bookmark hackathons across Unstop, Devfolio, Devnovate, Devpost, and MLH.</div>
          <a href="/hackathons.html" class="btn btn-outline btn-sm">Explore Hackathons</a>
        </div>`;
      return;
    }
    const ids = bks.map((x) => x.hackathon_id || x.id);
    el.innerHTML = `<div class="cards-grid card-stagger">${bks.map((b) => buildHackathonCard(b, ids)).join('')}</div>`;
    attachCardEvents(el);
  } catch {
    el.innerHTML = `<div class="empty-state"><div class="empty-title">Failed to load bookmarks</div></div>`;
  }
}

async function loadMyCertificates() {
  const el = document.getElementById('certificates-grid');
  if (!el) return;
  el.innerHTML = `<div style="padding:2rem"><div class="loader"></div></div>`;
  try {
    const data = await API.getCertificates();
    renderCertificates(data?.certificates || []);
  } catch {
    el.innerHTML = `<div class="empty-state"><div class="empty-title">Failed to load certificates</div></div>`;
  }
}

function renderCertificates(certs) {
  const el = document.getElementById('certificates-grid');
  if (!el) return;
  let html = `
    <div style="margin-bottom:1.25rem">
      <button class="btn btn-primary btn-sm" onclick="document.getElementById('cert-upload-form').style.display=document.getElementById('cert-upload-form').style.display==='none'?'block':'none'">
        Upload Certificate
      </button>
    </div>
    <div id="cert-upload-form" style="display:none;margin-bottom:1.5rem">
      <div class="dash-card">
        <div class="dash-card-header"><span class="dash-card-title">Upload Certificate</span></div>
        <div class="dash-card-body">
          <form id="certificate-form">
            <div class="grid-2">
              <div class="form-group"><label class="form-label">Certificate Title *</label><input type="text" id="cert-title" class="form-input" placeholder="e.g. Devfolio ETHIndia Finalist" required></div>
              <div class="form-group"><label class="form-label">Achievement</label><input type="text" id="cert-achievement" class="form-input" placeholder="e.g. 1st Place, Finalist, Participant"></div>
            </div>
            <div class="form-group">
              <label class="form-label">Certificate File (Image or PDF)</label>
              <div class="upload-area" onclick="document.getElementById('cert-image-input').click()">
                <div style="font-size:0.875rem;font-weight:600">Click to select file</div>
                <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px">PNG, JPG, WEBP, or PDF up to 2MB</div>
              </div>
              <input type="file" id="cert-image-input" accept="image/*,.pdf" style="display:none">
              <div id="cert-file-preview" style="margin-top:0.45rem;font-size:0.78rem;color:var(--text-muted)"></div>
            </div>
            <div class="form-group"><label class="form-label">Issue Date</label><input type="date" id="cert-date" class="form-input"></div>
            <div style="display:flex;gap:0.5rem">
              <button type="submit" class="btn btn-primary btn-sm">Save Certificate</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('cert-upload-form').style.display='none'">Cancel</button>
            </div>
          </form>
        </div>
      </div>
    </div>`;

  if (!certs.length) {
    html += `<div class="empty-state"><div class="empty-icon">${Icons.award}</div><div class="empty-title">No certificates yet</div><div class="empty-desc">Upload certificates you earn across hackathons.</div></div>`;
  } else {
    html += `<div class="cert-grid">${certs.map((c) => {
      const fileSrc = c.file_url || c.image_url;
      const isPdf = c.file_mime === 'application/pdf' || (c.image_url || '').toLowerCase().endsWith('.pdf');
      return `
      <div class="cert-card">
        <div class="cert-thumb">
          ${fileSrc && !isPdf
            ? `<img src="${Utils.sanitize(fileSrc)}" alt="${Utils.sanitize(c.title)}">`
            : `<div style="color:var(--text-muted)">${Icons.award}</div>`}
        </div>
        <div class="cert-body">
          <div class="cert-title">${Utils.sanitize(c.title)}</div>
          ${c.achievement ? `<span class="badge badge-green">${Utils.sanitize(c.achievement)}</span>` : ''}
          <div class="cert-meta">${Utils.formatDate(c.issued_date)} · ${Utils.sanitize(c.credential_id)}</div>
          <div style="display:flex;gap:0.4rem;margin-top:0.75rem">
            ${fileSrc ? `<a href="${Utils.sanitize(fileSrc)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-xs">View</a>` : ''}
            <button class="btn btn-danger btn-xs" onclick="deleteCert(${c.id})">Delete</button>
          </div>
        </div>
      </div>`;
    }).join('')}</div>`;
  }

  el.innerHTML = html;

  document.getElementById('cert-image-input')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    const prev = document.getElementById('cert-file-preview');
    if (file && file.size > 2 * 1024 * 1024) {
      e.target.value = '';
      if (prev) prev.textContent = '';
      Toast.error('Certificate file must be 2 MB or smaller.');
      return;
    }
    if (file && prev) prev.textContent = `Selected: ${file.name}`;
  });

  document.getElementById('certificate-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('title', document.getElementById('cert-title').value.trim());
    formData.append('achievement', document.getElementById('cert-achievement').value.trim());
    formData.append('issued_date', document.getElementById('cert-date').value);
    const file = document.getElementById('cert-image-input').files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        Toast.error('Certificate file must be 2 MB or smaller.');
        return;
      }
      formData.append('image', file);
    }

    try {
      await API.uploadCertificate(formData);
      Toast.success('Certificate saved.');
      await Promise.all([loadMyCertificates(), loadParticipantOverview()]);
    } catch {}
  });
}

async function deleteCert(id) {
  if (!confirm('Delete this certificate?')) return;
  try {
    await API.deleteCertificate(id);
    Toast.info('Certificate deleted.');
    await Promise.all([loadMyCertificates(), loadParticipantOverview()]);
  } catch {}
}

async function loadParticipantProfile() {
  const el = document.getElementById('profile-form-container');
  if (!el) return;
  try {
    const data = await API.getProfile();
    const u = data.user;
    el.innerHTML = `
      <form id="profile-form">
        <div class="grid-2">
          <div class="form-group"><label class="form-label">Full Name</label><input type="text" id="prof-name" class="form-input" value="${Utils.sanitize(u.name || '')}" required></div>
          <div class="form-group"><label class="form-label">College / University</label><input type="text" id="prof-college" class="form-input" value="${Utils.sanitize(u.college || '')}"></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label class="form-label">GitHub Handle</label><input type="text" id="prof-github" class="form-input" value="${Utils.sanitize(u.github || '')}" placeholder="username"></div>
          <div class="form-group"><label class="form-label">LinkedIn Handle</label><input type="text" id="prof-linkedin" class="form-input" value="${Utils.sanitize(u.linkedin || '')}" placeholder="in/username"></div>
        </div>
        <div class="form-group"><label class="form-label">Bio</label><textarea id="prof-bio" class="form-textarea">${Utils.sanitize(u.bio || '')}</textarea></div>
        <button type="submit" class="btn btn-primary btn-sm">Save Changes</button>
      </form>
      <div style="border-top:1px solid var(--border-subtle);margin-top:1.75rem;padding-top:1.5rem">
        <h4 style="font-size:0.95rem;font-weight:700;margin-bottom:0.85rem">Security &amp; Password</h4>
        <form id="password-form">
          <div class="grid-2">
            <div class="form-group"><label class="form-label" for="pw-current">Current Password</label><input type="password" id="pw-current" class="form-input" required autocomplete="current-password"></div>
            <div class="form-group"><label class="form-label" for="pw-next">New Password</label><input type="password" id="pw-next" class="form-input" placeholder="Min 8 chars, letters + numbers" required autocomplete="new-password"></div>
          </div>
          <button type="submit" class="btn btn-outline btn-sm">Update Password</button>
        </form>
      </div>`;

    document.getElementById('password-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentPassword = document.getElementById('pw-current').value;
      const newPassword = document.getElementById('pw-next').value;
      try {
        await API.changePassword({ currentPassword, newPassword });
        document.getElementById('password-form').reset();
        Toast.success('Password updated.');
      } catch {}
    });

    document.getElementById('profile-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await API.updateProfile({
          name: document.getElementById('prof-name').value.trim(),
          college: document.getElementById('prof-college').value.trim(),
          github: document.getElementById('prof-github').value.trim(),
          linkedin: document.getElementById('prof-linkedin').value.trim(),
          bio: document.getElementById('prof-bio').value.trim(),
        });
        Auth.setSession(res.token, res.user);
        Auth.updateNav();
        Utils.qsa('[data-user-name]').forEach((x) => { x.textContent = res.user.name; });
        Toast.success('Profile updated.');
      } catch {}
    });
  } catch {}
}

async function downloadParticipantReport() {
  const btn = document.getElementById('download-report-btn');
  if (btn) btn.classList.add('btn-loading');
  try {
    await API.downloadReport(API.reportParticipantUrl());
    Toast.success('PDF report downloaded.');
  } catch (e) {
    Toast.error(e.message);
  } finally {
    if (btn) btn.classList.remove('btn-loading');
  }
}

window.initParticipantDashboard = initParticipantDashboard;
window.updateTrackedStatus = updateTrackedStatus;
window.removeTrackedApp = removeTrackedApp;
window.deleteCert = deleteCert;
window.downloadParticipantReport = downloadParticipantReport;
