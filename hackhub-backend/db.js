// ============================================================
// HackHub — Database Layer (Neon PostgreSQL + SQLite Fallback)
// Uses Neon PostgreSQL automatically when DATABASE_URL is set.
// ============================================================
const bcrypt = require('bcryptjs');
const path = require('path');

const RAW_DATABASE_URL = process.env.DATABASE_URL ? process.env.DATABASE_URL.trim() : '';
const DATABASE_URL = RAW_DATABASE_URL.replace(/^jdbc:/i, '');
const isPostgres = Boolean(DATABASE_URL);

let pgPool = null;
let sqliteDb = null;

function toPgPlaceholders(sql) {
  let out = '';
  let idx = 1;
  let inSingleQuote = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i++;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      out += `$${idx++}`;
    } else {
      out += ch;
    }
  }
  return out;
}

if (isPostgres) {
  const { Pool } = require('pg');
  pgPool = new Pool({
    connectionString: DATABASE_URL,
    ssl: DATABASE_URL.includes('localhost') || DATABASE_URL.includes('127.0.0.1')
      ? false
      : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
  pgPool.on('error', (err) => {
    console.error('[DB:Postgres] Unexpected pool error:', err.message);
  });
} else {
  const sqlite3 = require('sqlite3').verbose();
  const DB_PATH = path.join(__dirname, 'hackhub.db');
  sqliteDb = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
      console.error('DB connection error:', err.message);
      process.exit(1);
    }
  });
}

function run(sql, params = []) {
  if (isPostgres) {
    let pgSql = toPgPlaceholders(sql).trim();
    const isInsert = /^\s*INSERT\b/i.test(pgSql);
    if (isInsert && !/\bRETURNING\b/i.test(pgSql)) {
      pgSql += ' RETURNING id';
    }
    return pgPool.query(pgSql, params).then((res) => ({
      lastID: isInsert ? (res.rows?.[0]?.id ?? null) : null,
      changes: res.rowCount || 0,
    }));
  }

  return new Promise((resolve, reject) => {
    sqliteDb.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  if (isPostgres) {
    return pgPool.query(toPgPlaceholders(sql), params).then((res) => res.rows?.[0] || undefined);
  }

  return new Promise((resolve, reject) => {
    sqliteDb.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function all(sql, params = []) {
  if (isPostgres) {
    return pgPool.query(toPgPlaceholders(sql), params).then((res) => res.rows || []);
  }

  return new Promise((resolve, reject) => {
    sqliteDb.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
}

async function initSchema() {
  if (isPostgres) {
    await run(`CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT DEFAULT 'participant',
      avatar_url TEXT,
      bio TEXT,
      college TEXT,
      company TEXT,
      github TEXT,
      linkedin TEXT,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )`);

    await run(`CREATE TABLE IF NOT EXISTS hackathons (
      id SERIAL PRIMARY KEY,
      source_platform TEXT NOT NULL,
      source_label TEXT NOT NULL,
      source_region TEXT NOT NULL DEFAULT 'global',
      external_id TEXT NOT NULL,
      external_url TEXT NOT NULL,
      organizer_name TEXT,
      organizer_avatar TEXT,
      title TEXT NOT NULL,
      slug TEXT UNIQUE,
      short_desc TEXT,
      full_desc TEXT,
      mode TEXT DEFAULT 'online',
      location TEXT,
      start_date TEXT,
      end_date TEXT,
      reg_deadline TEXT,
      prize TEXT,
      team_min INTEGER DEFAULT 1,
      team_max INTEGER DEFAULT 4,
      max_participants INTEGER DEFAULT 0,
      participant_count INTEGER DEFAULT 0,
      is_free INTEGER DEFAULT 1,
      reg_fee TEXT,
      banner_url TEXT,
      thumbnail_url TEXT,
      tags TEXT DEFAULT '[]',
      categories TEXT DEFAULT '[]',
      status TEXT DEFAULT 'open',
      featured INTEGER DEFAULT 0,
      popular INTEGER DEFAULT 0,
      rules TEXT DEFAULT '[]',
      timeline TEXT DEFAULT '[]',
      prize_breakdown TEXT DEFAULT '[]',
      faqs TEXT DEFAULT '[]',
      last_synced_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(source_platform, external_id)
    )`);

    await run(`CREATE TABLE IF NOT EXISTS sync_logs (
      id SERIAL PRIMARY KEY,
      started_at TIMESTAMPTZ NOT NULL,
      finished_at TIMESTAMPTZ,
      status TEXT DEFAULT 'running',
      total_fetched INTEGER DEFAULT 0,
      new_added INTEGER DEFAULT 0,
      updated_count INTEGER DEFAULT 0,
      sources_json TEXT DEFAULT '{}'
    )`);

    await run(`CREATE TABLE IF NOT EXISTS applications (
      id SERIAL PRIMARY KEY,
      hackathon_id INTEGER REFERENCES hackathons(id) ON DELETE CASCADE,
      participant_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      status TEXT DEFAULT 'applied',
      team_name TEXT,
      project_title TEXT,
      applied_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(hackathon_id, participant_id)
    )`);

    await run(`CREATE TABLE IF NOT EXISTS bookmarks (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      hackathon_id INTEGER REFERENCES hackathons(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, hackathon_id)
    )`);

    await run(`CREATE TABLE IF NOT EXISTS certificates (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      hackathon_id INTEGER,
      title TEXT NOT NULL,
      achievement TEXT,
      rank INTEGER,
      credential_id TEXT UNIQUE,
      image_url TEXT,
      issued_date TEXT,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )`);

    await run(`CREATE TABLE IF NOT EXISTS messages (
      id SERIAL PRIMARY KEY,
      name TEXT,
      email TEXT,
      subject TEXT,
      body TEXT,
      read INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )`);
  } else {
    await run('PRAGMA foreign_keys = ON');
    await run('PRAGMA journal_mode = WAL');
    await run('PRAGMA synchronous = NORMAL');
    await run('PRAGMA temp_store = MEMORY');
    await run('PRAGMA cache_size = -16000');
    await run('PRAGMA busy_timeout = 5000');

    await run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT DEFAULT 'participant',
      avatar_url TEXT,
      bio TEXT,
      college TEXT,
      company TEXT,
      github TEXT,
      linkedin TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    const existingTable = await get(`SELECT name FROM sqlite_master WHERE type='table' AND name='hackathons'`);
    if (existingTable) {
      const cols = await all(`PRAGMA table_info(hackathons)`);
      const hasSource = cols.some((c) => c.name === 'source_platform');
      if (!hasSource) {
        console.log('Migrating legacy hackathons table to live-aggregated schema...');
        await run('PRAGMA foreign_keys = OFF');
        await run('DROP TABLE IF EXISTS applications');
        await run('DROP TABLE IF EXISTS bookmarks');
        await run('DROP TABLE IF EXISTS hackathons');
        await run('PRAGMA foreign_keys = ON');
      }
    }

    await run(`DELETE FROM users WHERE role IN ('organizer', 'admin')`);

    await run(`CREATE TABLE IF NOT EXISTS hackathons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_platform TEXT NOT NULL,
      source_label TEXT NOT NULL,
      source_region TEXT NOT NULL DEFAULT 'global',
      external_id TEXT NOT NULL,
      external_url TEXT NOT NULL,
      organizer_name TEXT,
      organizer_avatar TEXT,
      title TEXT NOT NULL,
      slug TEXT UNIQUE,
      short_desc TEXT,
      full_desc TEXT,
      mode TEXT DEFAULT 'online',
      location TEXT,
      start_date TEXT,
      end_date TEXT,
      reg_deadline TEXT,
      prize TEXT,
      team_min INTEGER DEFAULT 1,
      team_max INTEGER DEFAULT 4,
      max_participants INTEGER DEFAULT 0,
      participant_count INTEGER DEFAULT 0,
      is_free INTEGER DEFAULT 1,
      reg_fee TEXT,
      banner_url TEXT,
      thumbnail_url TEXT,
      tags TEXT DEFAULT '[]',
      categories TEXT DEFAULT '[]',
      status TEXT DEFAULT 'open',
      featured INTEGER DEFAULT 0,
      popular INTEGER DEFAULT 0,
      rules TEXT DEFAULT '[]',
      timeline TEXT DEFAULT '[]',
      prize_breakdown TEXT DEFAULT '[]',
      faqs TEXT DEFAULT '[]',
      last_synced_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(source_platform, external_id)
    )`);

    await run(`CREATE TABLE IF NOT EXISTS sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at DATETIME NOT NULL,
      finished_at DATETIME,
      status TEXT DEFAULT 'running',
      total_fetched INTEGER DEFAULT 0,
      new_added INTEGER DEFAULT 0,
      updated_count INTEGER DEFAULT 0,
      sources_json TEXT DEFAULT '{}'
    )`);

    await run(`CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hackathon_id INTEGER,
      participant_id INTEGER,
      status TEXT DEFAULT 'applied',
      team_name TEXT,
      project_title TEXT,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (hackathon_id) REFERENCES hackathons(id) ON DELETE CASCADE,
      FOREIGN KEY (participant_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(hackathon_id, participant_id)
    )`);

    await run(`CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      hackathon_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (hackathon_id) REFERENCES hackathons(id) ON DELETE CASCADE,
      UNIQUE(user_id, hackathon_id)
    )`);

    await run(`CREATE TABLE IF NOT EXISTS certificates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      hackathon_id INTEGER,
      title TEXT NOT NULL,
      achievement TEXT,
      rank INTEGER,
      credential_id TEXT UNIQUE,
      image_url TEXT,
      issued_date TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`);

    await run(`CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT,
      subject TEXT,
      body TEXT,
      read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
  }

  // Shared indexes across both PostgreSQL and SQLite
  await run(`CREATE INDEX IF NOT EXISTS idx_hackathons_source ON hackathons(source_platform, source_region)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_hackathons_status ON hackathons(status)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_hackathons_start ON hackathons(start_date)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_hackathons_active_feed ON hackathons(status, last_synced_at DESC, participant_count DESC)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_hackathons_region_status ON hackathons(source_region, status, last_synced_at DESC)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_hackathons_featured ON hackathons(featured, status, participant_count DESC)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_hackathons_deadline ON hackathons(status, reg_deadline)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_hackathons_free_team ON hackathons(is_free, team_min, status)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_applications_user ON applications(participant_id, applied_at DESC)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON bookmarks(user_id, created_at DESC)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_certificates_user ON certificates(user_id, created_at DESC)`);
  await run(`CREATE INDEX IF NOT EXISTS idx_sync_logs_status ON sync_logs(status, id DESC)`);

  if (!isPostgres) {
    await run(`ANALYZE`);
  }
}

async function seedData() {
  const row = await get(`SELECT COUNT(*) as c FROM users WHERE role='participant'`);
  if (row && Number(row.c) > 0) return;

  const partHash = await bcrypt.hash('participant123', 10);
  await run(
    `INSERT INTO users (name,email,password_hash,role,avatar_url,bio,college,github,linkedin)
     VALUES (?,?,?,?,?,?,?,?,?)
     ON CONFLICT (email) DO NOTHING`,
    [
      'Alex Chen',
      'participant@hackhub.com',
      partHash,
      'participant',
      'https://ui-avatars.com/api/?name=Alex+Chen&background=0f172a&color=f8fafc&size=128',
      'Full-stack builder focused on AI systems and developer tooling.',
      'IIT Delhi',
      'alexchen',
      'alex-chen',
    ]
  );
}

module.exports = {
  db: sqliteDb || pgPool,
  isPostgres,
  toPgPlaceholders,
  run,
  get,
  all,
  initSchema,
  seedData,
};
