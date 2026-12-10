// ============================================================
// HackHub — Centralised API Client v3.0
// ============================================================

const API_BASE = '/api';
let syncStatusPromise = null;
let syncStatusCachedAt = 0;

const API = {
  async request(method, path, body = null, opts = {}) {
    const token = localStorage.getItem('hh-token');
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const config = { method, headers };

    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      config.body = JSON.stringify(body);
    } else if (body instanceof FormData) {
      config.body = body;
    }

    try {
      const res = await fetch(`${API_BASE}${path}`, config);

      if (res.status === 401) {
        localStorage.removeItem('hh-token');
        localStorage.removeItem('hh-user');
        if (!opts.silent) window.location.href = '/login.html';
        return null;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      return data;
    } catch (err) {
      if (!opts.silent) {
        console.error(`API ${method} ${path}:`, err.message);
        Toast.error(err.message);
      }
      throw err;
    }
  },

  get(path, opts)       { return this.request('GET', path, null, opts); },
  post(path, body, opts){ return this.request('POST', path, body, opts); },
  put(path, body, opts) { return this.request('PUT', path, body, opts); },
  patch(path, body, opts){ return this.request('PATCH', path, body, opts); },
  delete(path, opts)    { return this.request('DELETE', path, null, opts); },

  // Hackathons & Live Sync
  async getHackathons(params = {}) {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null));
    const qs = new URLSearchParams(clean).toString();
    return this.get(`/hackathons${qs ? '?' + qs : ''}`, { silent: true });
  },
  async getHackathonsByIds(ids = []) {
    if (!ids.length) return { hackathons: [] };
    return this.get(`/hackathons?ids=${encodeURIComponent(ids.join(','))}&limit=10`, { silent: true });
  },
  async getHackathon(id)  { return this.get(`/hackathons/${id}`, { silent: true }); },
  async getStats()        { return this.get('/hackathons/stats', { silent: true }); },
  async getSyncStatus()   {
    if (syncStatusPromise && Date.now() - syncStatusCachedAt < 30000) {
      return syncStatusPromise;
    }
    syncStatusCachedAt = Date.now();
    syncStatusPromise = this.get('/hackathons/sync-status', { silent: true }).catch((err) => {
      syncStatusPromise = null;
      throw err;
    });
    return syncStatusPromise;
  },
  async triggerSync()     {
    syncStatusPromise = null;
    return this.post('/hackathons/sync', {});
  },

  // Participant Applications Tracker
  async getMyApplications()            { return this.get('/applications/my'); },
  async apply(payload)                 { return this.post('/applications', payload); },
  async updateApplication(id, payload) { return this.patch(`/applications/${id}`, payload); },
  async deleteApplication(id)          { return this.delete(`/applications/${id}`); },

  // Bookmarks
  async getBookmarks()                 { return this.get('/bookmarks'); },
  async getBookmarkIds()               { return this.get('/bookmarks/ids', { silent: true }); },
  async addBookmark(hackathonId)       { return this.post('/bookmarks', { hackathon_id: hackathonId }); },
  async removeBookmark(id)             { return this.delete(`/bookmarks/${id}`); },

  // Certificates
  async getCertificates()              { return this.get('/certificates'); },
  async uploadCertificate(formData)    { return this.post('/certificates', formData); },
  async deleteCertificate(id)          { return this.delete(`/certificates/${id}`); },

  // Auth / Profile
  async getProfile()                   { return this.get('/auth/me'); },
  async updateProfile(data)            { return this.put('/auth/profile', data); },
  async changePassword(data)           { return this.put('/auth/password', data); },

  // PDF Report
  reportParticipantUrl() {
    return `${API_BASE}/reports/participant`;
  },
  async downloadReport(url) {
    const token = localStorage.getItem('hh-token');
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error('Report generation failed.');
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `hackhub-report-${Date.now()}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  },
};

window.API = API;
