// ==========================================================================
// ANTAM EPMD DASHBOARD — MYSQL & FILE SERVER
// Node.js + Express + MySQL (mysql2/promise) dengan JSON Fallback otomatis
// Jalankan dengan: node server.js
// Akses di:        http://localhost:3000
// ==========================================================================

const express = require('express');
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const dns = require('dns');
const mysql = require('mysql2/promise');

// Load file .env secara otomatis jika ada
const ENV_PATH = path.join(__dirname, '.env');
if (fs.existsSync(ENV_PATH)) {
  const envLines = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/);
  envLines.forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) return;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  });
}

// Fix untuk IPv6 ENETUNREACH error di Railway/Vercel (Node 17+)
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

const app = express();
const PORT = process.env.PORT || 3000;

// ---- Paths (JSON Fallback & Initial Seed) ----------------------------------
const BUNDLED_DATA_DIR = path.join(__dirname, 'data');
const DATA_DIR = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || BUNDLED_DATA_DIR;
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const TASKS_FILE = path.join(DATA_DIR, 'tasks.json');
const AUDIT_FILE = path.join(DATA_DIR, 'audit.json');
const REQUESTS_FILE = path.join(DATA_DIR, 'password-requests.json');

// ---- Data Version — increments on every write for realtime polling --------
let dataVersion = Date.now();

// ---- MySQL Connection State ------------------------------------------------
let dbPool = null;
let isMySQLActive = false;
let lastMySQLError = null;

// ---- Middleware ------------------------------------------------------------
app.use(express.json({ limit: '10mb' }));
app.use(express.static(__dirname));

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

// ---- JSON Helpers (Seed & Fallback) ----------------------------------------
function readJSON(filePath, defaultVal) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(filePath)) {
      const bundledFile = path.join(BUNDLED_DATA_DIR, path.basename(filePath));
      if (DATA_DIR !== BUNDLED_DATA_DIR && fs.existsSync(bundledFile)) {
        fs.copyFileSync(bundledFile, filePath);
      } else {
        fs.writeFileSync(filePath, JSON.stringify(defaultVal, null, 2), 'utf8');
      }
    }
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {
    console.error('[JSON ERROR] Cannot read', filePath, e.message);
    return defaultVal;
  }
}

function writeJSON(filePath, data) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    dataVersion = Date.now();
    return true;
  } catch (e) {
    console.error('[JSON ERROR] Cannot write', filePath, e.message);
    return false;
  }
}

// Superadmin seed — pastikan superadmin selalu ada
const SUPERADMIN_SEED = {
  name: 'Juki Sembada',
  email: 'juki.sembada@antam.com',
  position: 'Mine Strategic Senior Engineer 2',
  stream: 'Bauksit',
  password: 'bismillah',
  role: 'superadmin',
  approved: true
};

function ensureSuperadmin(users) {
  const idx = users.findIndex(u => u.email && u.email.toLowerCase() === SUPERADMIN_SEED.email.toLowerCase());
  if (idx === -1) {
    users.unshift({ ...SUPERADMIN_SEED });
  } else {
    users[idx].role = 'superadmin';
    users[idx].approved = true;
  }
  return users;
}

function normalizePriority(p) {
  return (p === 'Signifikan' || p === 'Kritis' || p === 'Tinggi') ? 'Signifikan' : 'Biasa';
}

function safeParseJSON(val, fallback) {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch (_) {
    return fallback;
  }
}

function toNullableDate(val) {
  if (!val) return null;
  const s = String(val).trim();
  if (!s) return null;
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

function toMySQLDateTime(val) {
  const d = val ? new Date(val) : new Date();
  if (Number.isNaN(d.getTime())) {
    const s = String(val || '').trim();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return s;
    return new Date().toISOString().slice(0, 19).replace('T', ' ');
  }
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

// ==========================================================================
// MYSQL INITIALIZATION, AUTO-MIGRATION & AUTO-SEEDING
// ==========================================================================
async function initMySQL() {
  const connectionUrl = process.env.MYSQL_URL || process.env.MYSQL_PUBLIC_URL || process.env.DATABASE_URL;
  const host = process.env.MYSQLHOST || process.env.DB_HOST || 'localhost';
  const port = parseInt(process.env.MYSQLPORT || process.env.DB_PORT || '3306', 10);
  const user = process.env.MYSQLUSER || process.env.DB_USER || 'root';
  const password = process.env.MYSQLPASSWORD || process.env.DB_PASSWORD || '';
  const database = process.env.MYSQLDATABASE || process.env.DB_NAME || 'epmd_dashboard';

  try {
    if (connectionUrl) {
      dbPool = mysql.createPool({
        uri: connectionUrl,
        dateStrings: true,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
      });
    } else {
      // Coba buat database jika di MySQL lokal (abaikan jika di shared hosting seperti Niagahoster/Hostinger yang sudah punya DB sendiri)
      try {
        const tempConn = await mysql.createConnection({ host, port, user, password, connectTimeout: 8000 });
        await tempConn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
        await tempConn.end();
      } catch (_) {
        // Shared hosting (Niagahoster/Hostinger/cPanel) tidak mengizinkan CREATE DATABASE; langsung gunakan database yang sudah ada
      }

      const poolConfig = {
        host,
        port,
        user,
        password,
        database,
        dateStrings: true,
        connectTimeout: 10000,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
      };
      dbPool = mysql.createPool(poolConfig);
    }

    // Test connection (pada Node.js di Hostinger, fallback ke 127.0.0.1 jika hostname/localhost terblokir IPv6 atau loopback)
    let conn;
    try {
      conn = await dbPool.getConnection();
    } catch (firstErr) {
      if (!connectionUrl && (host === 'localhost' || /\.hstgr\.io$/i.test(host))) {
        try {
          await dbPool.end();
        } catch (_) { /* ignore */ }
        dbPool = mysql.createPool({
          host: '127.0.0.1',
          port,
          user,
          password,
          database,
          dateStrings: true,
          connectTimeout: 10000,
          waitForConnections: true,
          connectionLimit: 10,
          queueLimit: 0
        });
        conn = await dbPool.getConnection();
      } else {
        throw firstErr;
      }
    }

    // 1. Buat tabel users
    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`users\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(150) NOT NULL,
        \`email\` VARCHAR(190) NOT NULL UNIQUE,
        \`position\` VARCHAR(150) DEFAULT '',
        \`stream\` VARCHAR(50) NOT NULL DEFAULT 'Bauksit',
        \`password\` VARCHAR(255) NOT NULL,
        \`role\` VARCHAR(30) NOT NULL DEFAULT 'user',
        \`approved\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 2. Buat tabel tasks
    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`tasks\` (
        \`id\` VARCHAR(64) PRIMARY KEY,
        \`name\` VARCHAR(255) NOT NULL,
        \`description\` TEXT,
        \`stream\` VARCHAR(50) NOT NULL,
        \`status\` VARCHAR(50) NOT NULL DEFAULT 'Perencanaan',
        \`location\` VARCHAR(190) DEFAULT '',
        \`lk_number\` VARCHAR(120) DEFAULT '',
        \`priority\` VARCHAR(30) NOT NULL DEFAULT 'Biasa',
        \`start_date\` VARCHAR(30) DEFAULT '',
        \`end_date\` VARCHAR(30) DEFAULT '',
        \`progress\` INT NOT NULL DEFAULT 0,
        \`job_type\` VARCHAR(30) NOT NULL DEFAULT 'Individu',
        \`job_category\` VARCHAR(30) DEFAULT '',
        \`pic_name\` VARCHAR(150) DEFAULT '',
        \`pic_email\` VARCHAR(190) DEFAULT '',
        \`pic_position\` VARCHAR(150) DEFAULT '',
        \`team_members_json\` JSON DEFAULT NULL,
        \`milestones_json\` JSON DEFAULT NULL,
        \`comments_json\` JSON DEFAULT NULL,
        \`created_at\` VARCHAR(64) DEFAULT '',
        INDEX \`idx_tasks_stream\` (\`stream\`),
        INDEX \`idx_tasks_status\` (\`status\`),
        INDEX \`idx_tasks_priority\` (\`priority\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 3. Buat tabel relasi detail
    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`task_team_members\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`task_id\` VARCHAR(64) NOT NULL,
        \`member_email\` VARCHAR(190) NOT NULL,
        \`member_name\` VARCHAR(150) NOT NULL,
        \`member_position\` VARCHAR(150) DEFAULT '',
        \`member_stream\` VARCHAR(50) DEFAULT '',
        INDEX \`idx_ttm_task\` (\`task_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`task_milestones\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`task_id\` VARCHAR(64) NOT NULL,
        \`sort_order\` INT NOT NULL DEFAULT 0,
        \`milestone_text\` VARCHAR(500) NOT NULL,
        \`is_checked\` TINYINT(1) NOT NULL DEFAULT 0,
        INDEX \`idx_tm_task\` (\`task_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`task_comments\` (
        \`id\` VARCHAR(64) PRIMARY KEY,
        \`task_id\` VARCHAR(64) NOT NULL,
        \`author_name\` VARCHAR(150) NOT NULL,
        \`author_stream\` VARCHAR(50) DEFAULT '',
        \`comment_text\` TEXT NOT NULL,
        \`created_at\` VARCHAR(64) DEFAULT '',
        INDEX \`idx_tc_task\` (\`task_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 4. Buat tabel audit_logs & password_requests
    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`audit_logs\` (
        \`id\` VARCHAR(64) PRIMARY KEY,
        \`timestamp\` VARCHAR(64) NOT NULL,
        \`user_name\` VARCHAR(150) NOT NULL,
        \`action\` VARCHAR(64) NOT NULL,
        \`detail\` TEXT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`password_requests\` (
        \`id\` VARCHAR(64) PRIMARY KEY,
        \`email\` VARCHAR(190) NOT NULL,
        \`name\` VARCHAR(150) NOT NULL,
        \`new_password\` VARCHAR(255) NOT NULL,
        \`position\` VARCHAR(150) DEFAULT '',
        \`stream\` VARCHAR(50) DEFAULT '',
        \`status\` VARCHAR(30) NOT NULL DEFAULT 'pending',
        \`requested_at\` VARCHAR(64) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    conn.release();
    isMySQLActive = true;
    lastMySQLError = null;
    console.log(`[MYSQL] Terhubung ke database MySQL (${connectionUrl ? 'via MYSQL_URL' : `${host}:${port}/${database}`})`);

    // Auto-seed dari file JSON jika tabel MySQL masih kosong
    await seedMySQLIfEmpty();
  } catch (err) {
    isMySQLActive = false;
    lastMySQLError = err.message;
    dbPool = null;
    console.warn(`[MYSQL WARNING] Tidak dapat terhubung ke MySQL (${err.message}).`);
    console.warn(`[MYSQL WARNING] Menggunakan penyimpanan JSON fallback di folder: ${DATA_DIR}`);
  }
}

async function seedMySQLIfEmpty() {
  if (!isMySQLActive || !dbPool) return;

  // Seed Users
  const [uRows] = await dbPool.query('SELECT COUNT(*) AS cnt FROM `users`');
  if (uRows[0].cnt === 0) {
    let initialUsers = ensureSuperadmin(readJSON(USERS_FILE, [SUPERADMIN_SEED]));
    await saveUsersToMySQL(initialUsers);
    console.log(`[MYSQL SEED] ${initialUsers.length} user berhasil diimpor dari data/users.json ke MySQL.`);
  }

  // Seed Tasks
  const [tRows] = await dbPool.query('SELECT COUNT(*) AS cnt FROM `tasks`');
  if (tRows[0].cnt === 0) {
    const initialTasks = readJSON(TASKS_FILE, []);
    if (initialTasks.length > 0) {
      await saveTasksToMySQL(initialTasks);
      console.log(`[MYSQL SEED] ${initialTasks.length} pekerjaan berhasil diimpor dari data/tasks.json ke MySQL.`);
    }
  }

  // Seed Audit Logs
  const [aRows] = await dbPool.query('SELECT COUNT(*) AS cnt FROM `audit_logs`');
  if (aRows[0].cnt === 0) {
    const initialAudits = readJSON(AUDIT_FILE, []);
    if (initialAudits.length > 0) {
      await saveAuditsToMySQL(initialAudits);
      console.log(`[MYSQL SEED] ${initialAudits.length} audit log berhasil diimpor dari data/audit.json ke MySQL.`);
    }
  }
}

// ==========================================================================
// MYSQL DATA ACCESS HELPERS
// ==========================================================================
async function getUsersFromMySQL() {
  const [rows] = await dbPool.query('SELECT `name`, `email`, `position`, `stream`, `password`, `role`, `approved` FROM `users` ORDER BY `id` ASC');
  let users = rows.map(r => ({
    name: r.name,
    email: r.email,
    position: r.position || '',
    stream: r.stream || 'Bauksit',
    password: r.password,
    role: r.role || 'user',
    approved: Boolean(r.approved)
  }));
  return ensureSuperadmin(users);
}

async function saveUsersToMySQL(users) {
  users = ensureSuperadmin(users);
  const conn = await dbPool.getConnection();
  try {
    await conn.beginTransaction();
    const emails = users.map(u => u.email.toLowerCase());
    if (emails.length > 0) {
      await conn.query('DELETE FROM `users` WHERE LOWER(`email`) NOT IN (?)', [emails]);
    }
    for (const u of users) {
      const role = u.role || (u.email.toLowerCase() === SUPERADMIN_SEED.email.toLowerCase() ? 'superadmin' : 'user');
      const approved = u.approved !== false ? 1 : 0;
      await conn.query(
        `INSERT INTO \`users\` (\`name\`, \`email\`, \`position\`, \`stream\`, \`password\`, \`role\`, \`approved\`)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           \`name\` = VALUES(\`name\`),
           \`position\` = VALUES(\`position\`),
           \`stream\` = VALUES(\`stream\`),
           \`password\` = VALUES(\`password\`),
           \`role\` = VALUES(\`role\`),
           \`approved\` = VALUES(\`approved\`)`,
        [u.name || '', u.email.toLowerCase(), u.position || '', u.stream || 'Bauksit', u.password || '', role, approved]
      );
    }
    await conn.commit();
    writeJSON(USERS_FILE, users); // Mirror backup
    dataVersion = Date.now();
    return true;
  } catch (e) {
    await conn.rollback();
    console.error('[MYSQL ERROR] saveUsersToMySQL:', e.message);
    return false;
  } finally {
    conn.release();
  }
}

async function getTasksFromMySQL() {
  const [rows] = await dbPool.query('SELECT * FROM `tasks` ORDER BY `created_at` DESC');
  return rows.map(r => ({
    id: r.id,
    name: r.name || '',
    desc: r.description || '',
    stream: r.stream || 'Bauksit',
    status: r.status || 'Perencanaan',
    location: r.location || '',
    lkNumber: r.lk_number || '',
    priority: normalizePriority(r.priority),
    start: r.start_date || '',
    end: r.end_date || '',
    progress: Number(r.progress) || 0,
    jobType: r.job_type || 'Individu',
    jobCategory: r.job_category || '',
    pic: {
      name: r.pic_name || '',
      email: r.pic_email || '',
      position: r.pic_position || ''
    },
    teamMembers: safeParseJSON(r.team_members_json, []),
    milestones: safeParseJSON(r.milestones_json, []),
    comments: safeParseJSON(r.comments_json, []),
    createdAt: r.created_at || new Date().toISOString()
  }));
}

async function saveTasksToMySQL(tasks) {
  const conn = await dbPool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM `task_team_members`');
    await conn.query('DELETE FROM `task_milestones`');
    await conn.query('DELETE FROM `task_comments`');
    await conn.query('DELETE FROM `tasks`');

    for (const t of tasks) {
      const prio = normalizePriority(t.priority);
      const picName = t.pic && t.pic.name ? t.pic.name : '';
      const picEmail = t.pic && t.pic.email ? t.pic.email : '';
      const picPos = t.pic && t.pic.position ? t.pic.position : '';
      const tmArr = Array.isArray(t.teamMembers) ? t.teamMembers : [];
      const msArr = Array.isArray(t.milestones) ? t.milestones : [];
      const cmArr = Array.isArray(t.comments) ? t.comments : [];

      await conn.query(
        `INSERT INTO \`tasks\` (
          \`id\`, \`name\`, \`description\`, \`stream\`, \`status\`, \`location\`, \`lk_number\`,
          \`priority\`, \`start_date\`, \`end_date\`, \`progress\`, \`job_type\`, \`job_category\`,
          \`pic_name\`, \`pic_email\`, \`pic_position\`, \`team_members_json\`, \`milestones_json\`,
          \`comments_json\`, \`created_at\`
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          t.id, t.name || '', t.desc || '', t.stream || 'Bauksit', t.status || 'Perencanaan',
          t.location || '', t.lkNumber || '', prio, toNullableDate(t.start), toNullableDate(t.end),
          Number(t.progress) || 0, t.jobType || 'Individu', t.jobCategory || '',
          picName, picEmail, picPos,
          JSON.stringify(tmArr), JSON.stringify(msArr), JSON.stringify(cmArr),
          toMySQLDateTime(t.createdAt)
        ]
      );

      for (const m of tmArr) {
        if (m && typeof m === 'object') {
          await conn.query(
            'INSERT INTO `task_team_members` (`task_id`, `member_email`, `member_name`, `member_position`, `member_stream`) VALUES (?, ?, ?, ?, ?)',
            [t.id, m.email || '', m.name || '', m.position || '', m.stream || '']
          );
        }
      }

      for (let i = 0; i < msArr.length; i++) {
        const m = msArr[i];
        if (m && m.text) {
          await conn.query(
            'INSERT INTO `task_milestones` (`task_id`, `sort_order`, `milestone_text`, `is_checked`) VALUES (?, ?, ?, ?)',
            [t.id, i + 1, m.text, m.checked ? 1 : 0]
          );
        }
      }

      for (let i = 0; i < cmArr.length; i++) {
        const c = cmArr[i];
        if (c && c.text) {
          const cid = c.id || `${t.id}-cmt-${i + 1}`;
          await conn.query(
            'INSERT INTO `task_comments` (`id`, `task_id`, `author_name`, `author_stream`, `comment_text`, `created_at`) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE `comment_text`=VALUES(`comment_text`)',
            [cid, t.id, c.author || '', c.stream || '', c.text, toMySQLDateTime(c.timestamp || c.createdAt)]
          );
        }
      }
    }

    await conn.commit();
    writeJSON(TASKS_FILE, tasks); // Mirror backup
    dataVersion = Date.now();
    return true;
  } catch (e) {
    await conn.rollback();
    console.error('[MYSQL ERROR] saveTasksToMySQL:', e.message);
    return false;
  } finally {
    conn.release();
  }
}

async function getAuditsFromMySQL() {
  const [rows] = await dbPool.query('SELECT `id`, `timestamp`, `user_name`, `action`, `detail` FROM `audit_logs` ORDER BY `timestamp` DESC LIMIT 500');
  return rows.map(r => ({
    id: r.id,
    timestamp: r.timestamp,
    user: r.user_name,
    action: r.action,
    detail: r.detail || ''
  }));
}

async function saveAuditsToMySQL(logs) {
  const conn = await dbPool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM `audit_logs`');
    for (let i = 0; i < logs.length; i++) {
      const a = logs[i];
      const aid = String(a.id || `audit-${Date.now()}-${i}`);
      await conn.query(
        'INSERT INTO `audit_logs` (`id`, `timestamp`, `user_name`, `action`, `detail`) VALUES (?, ?, ?, ?, ?)',
        [aid, toMySQLDateTime(a.timestamp), a.user || '', a.action || '', a.detail || '']
      );
    }
    await conn.commit();
    writeJSON(AUDIT_FILE, logs);
    dataVersion = Date.now();
    return true;
  } catch (e) {
    await conn.rollback();
    console.error('[MYSQL ERROR] saveAuditsToMySQL:', e.message);
    return false;
  } finally {
    conn.release();
  }
}

// ==========================================================================
// REST API ENDPOINTS
// ==========================================================================

// ---- API: Health -----------------------------------------------------------
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    storage: isMySQLActive ? 'mysql' : 'json',
    runtime: 'node',
    time: new Date().toISOString(),
    version: '3.1.0',
    mysqlError: isMySQLActive ? null : lastMySQLError
  });
});

// ---- API: Data Version — lightweight polling endpoint --------------------
app.get('/api/data-version', (req, res) => {
  res.json({ version: dataVersion, storage: isMySQLActive ? 'mysql' : 'json' });
});

// ---- API: Users ------------------------------------------------------------
app.get('/api/users', async (req, res) => {
  try {
    if (isMySQLActive) {
      const users = await getUsersFromMySQL();
      return res.json(users);
    }
    let users = ensureSuperadmin(readJSON(USERS_FILE, [SUPERADMIN_SEED]));
    writeJSON(USERS_FILE, users);
    res.json(users);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/users', async (req, res) => {
  let users = req.body;
  if (!Array.isArray(users)) {
    return res.status(400).json({ error: 'Body harus berupa array user' });
  }
  users = ensureSuperadmin(users);
  const ok = isMySQLActive ? await saveUsersToMySQL(users) : writeJSON(USERS_FILE, users);
  if (ok) {
    res.json({ success: true, count: users.length, storage: isMySQLActive ? 'mysql' : 'json' });
  } else {
    res.status(500).json({ error: 'Gagal menyimpan data user ke database' });
  }
});

app.put('/api/users/:email', async (req, res) => {
  const targetEmail = decodeURIComponent(req.params.email).toLowerCase();
  let users = isMySQLActive ? await getUsersFromMySQL() : ensureSuperadmin(readJSON(USERS_FILE, [SUPERADMIN_SEED]));
  const idx = users.findIndex(u => u.email.toLowerCase() === targetEmail);
  if (idx === -1) {
    return res.status(404).json({ error: 'User tidak ditemukan' });
  }
  if (users[idx].role === 'superadmin') {
    req.body.role = 'superadmin';
    req.body.approved = true;
  }
  users[idx] = { ...users[idx], ...req.body, email: users[idx].email };
  const ok = isMySQLActive ? await saveUsersToMySQL(users) : writeJSON(USERS_FILE, users);
  res.json(ok ? { success: true, user: users[idx] } : { error: 'Gagal menyimpan' });
});

app.delete('/api/users/:email', async (req, res) => {
  const targetEmail = decodeURIComponent(req.params.email).toLowerCase();
  if (targetEmail === SUPERADMIN_SEED.email.toLowerCase()) {
    return res.status(403).json({ error: 'Superadmin tidak bisa dihapus' });
  }
  let users = isMySQLActive ? await getUsersFromMySQL() : ensureSuperadmin(readJSON(USERS_FILE, [SUPERADMIN_SEED]));
  const before = users.length;
  users = users.filter(u => u.email.toLowerCase() !== targetEmail);
  if (users.length === before) {
    return res.status(404).json({ error: 'User tidak ditemukan' });
  }
  const ok = isMySQLActive ? await saveUsersToMySQL(users) : writeJSON(USERS_FILE, users);
  res.json(ok ? { success: true } : { error: 'Gagal menyimpan' });
});

app.post('/api/users/add', async (req, res) => {
  const newUser = req.body;
  if (!newUser || !newUser.email) {
    return res.status(400).json({ error: 'Email user diperlukan' });
  }
  let users = isMySQLActive ? await getUsersFromMySQL() : ensureSuperadmin(readJSON(USERS_FILE, [SUPERADMIN_SEED]));
  const exists = users.some(u => u.email.toLowerCase() === newUser.email.toLowerCase());
  if (exists) {
    return res.status(409).json({ error: 'Email sudah terdaftar' });
  }
  users.push(newUser);
  const ok = isMySQLActive ? await saveUsersToMySQL(users) : writeJSON(USERS_FILE, users);
  res.json(ok ? { success: true, user: newUser } : { error: 'Gagal menyimpan' });
});

// ---- API: Forgot / Reset Password (Opsi 1) ---------------------------------
app.post('/api/forgot-password', async (req, res) => {
  try {
    const { email, newPassword } = req.body;
    if (!email) return res.status(400).json({ error: 'Email diperlukan' });
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
    }

    const users = isMySQLActive ? await getUsersFromMySQL() : readJSON(USERS_FILE, [SUPERADMIN_SEED]);
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) return res.status(404).json({ error: 'Email tidak terdaftar dalam sistem.' });

    const nowIso = toMySQLDateTime(new Date());

    if (isMySQLActive) {
      const [existing] = await dbPool.query(
        'SELECT `id` FROM `password_requests` WHERE LOWER(`email`) = ? AND `status` = ?',
        [user.email.toLowerCase(), 'pending']
      );
      if (existing.length > 0) {
        await dbPool.query(
          'UPDATE `password_requests` SET `new_password` = ?, `requested_at` = ? WHERE `id` = ?',
          [newPassword, nowIso, existing[0].id]
        );
      } else {
        await dbPool.query(
          'INSERT INTO `password_requests` (`id`, `email`, `name`, `new_password`, `position`, `stream`, `status`, `requested_at`) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [Date.now().toString(), user.email, user.name, newPassword, user.position || '', user.stream || '', 'pending', nowIso]
        );
      }
      dataVersion = Date.now();
    } else {
      let requests = readJSON(REQUESTS_FILE, []);
      const existingIdx = requests.findIndex(r => r.email.toLowerCase() === email.toLowerCase() && r.status === 'pending');
      if (existingIdx !== -1) {
        requests[existingIdx].newPassword = newPassword;
        requests[existingIdx].requestedAt = nowIso;
      } else {
        requests.push({
          id: Date.now().toString(),
          email: user.email,
          name: user.name,
          newPassword: newPassword,
          position: user.position,
          stream: user.stream,
          status: 'pending',
          requestedAt: nowIso
        });
      }
      writeJSON(REQUESTS_FILE, requests);
    }

    res.json({
      success: true,
      message: 'Permintaan berhasil dikirim! Password baru Anda akan langsung aktif setelah disetujui (Approve) oleh Superadmin.'
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/password-requests', async (req, res) => {
  try {
    if (isMySQLActive) {
      const [rows] = await dbPool.query('SELECT * FROM `password_requests` WHERE `status` = ? ORDER BY `requested_at` DESC', ['pending']);
      return res.json(rows.map(r => ({
        id: r.id,
        email: r.email,
        name: r.name,
        newPassword: r.new_password,
        position: r.position,
        stream: r.stream,
        status: r.status,
        requestedAt: r.requested_at
      })));
    }
    const requests = readJSON(REQUESTS_FILE, []);
    res.json(requests);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/password-requests/:id/approve', async (req, res) => {
  try {
    let reqItem = null;
    if (isMySQLActive) {
      const [rows] = await dbPool.query('SELECT * FROM `password_requests` WHERE `id` = ?', [req.params.id]);
      if (rows.length > 0) {
        reqItem = {
          id: rows[0].id,
          email: rows[0].email,
          newPassword: rows[0].new_password
        };
      }
    } else {
      const requests = readJSON(REQUESTS_FILE, []);
      reqItem = requests.find(r => r.id === req.params.id);
    }

    if (!reqItem) {
      return res.status(404).json({ error: 'Permintaan tidak ditemukan.' });
    }

    let users = isMySQLActive ? await getUsersFromMySQL() : readJSON(USERS_FILE, [SUPERADMIN_SEED]);
    const userIdx = users.findIndex(u => u.email.toLowerCase() === reqItem.email.toLowerCase());
    if (userIdx === -1) {
      return res.status(404).json({ error: 'User tidak ditemukan.' });
    }

    if (reqItem.newPassword) {
      users[userIdx].password = reqItem.newPassword;
    }
    const okUser = isMySQLActive ? await saveUsersToMySQL(users) : writeJSON(USERS_FILE, ensureSuperadmin(users));
    if (!okUser) {
      return res.status(500).json({ error: 'Gagal memperbarui password user.' });
    }

    if (isMySQLActive) {
      await dbPool.query('DELETE FROM `password_requests` WHERE `id` = ?', [req.params.id]);
      dataVersion = Date.now();
    } else {
      let requests = readJSON(REQUESTS_FILE, []);
      requests = requests.filter(r => r.id !== req.params.id);
      writeJSON(REQUESTS_FILE, requests);
    }

    res.json({ success: true, user: users[userIdx] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/password-requests/:id', async (req, res) => {
  try {
    if (isMySQLActive) {
      await dbPool.query('DELETE FROM `password_requests` WHERE `id` = ?', [req.params.id]);
      dataVersion = Date.now();
    } else {
      let requests = readJSON(REQUESTS_FILE, []);
      requests = requests.filter(r => r.id !== req.params.id);
      writeJSON(REQUESTS_FILE, requests);
    }
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---- API: Tasks ------------------------------------------------------------
app.get('/api/tasks', async (req, res) => {
  try {
    if (isMySQLActive) {
      const tasks = await getTasksFromMySQL();
      return res.json(tasks);
    }
    const tasks = readJSON(TASKS_FILE, []);
    res.json(tasks);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/tasks', async (req, res) => {
  const tasks = req.body;
  if (!Array.isArray(tasks)) {
    return res.status(400).json({ error: 'Body harus berupa array task' });
  }
  const ok = isMySQLActive ? await saveTasksToMySQL(tasks) : writeJSON(TASKS_FILE, tasks);
  if (ok) {
    res.json({ success: true, count: tasks.length, storage: isMySQLActive ? 'mysql' : 'json' });
  } else {
    res.status(500).json({ error: 'Gagal menyimpan data task ke database' });
  }
});

// ---- API: Audit Logs -------------------------------------------------------
app.get('/api/audit', async (req, res) => {
  try {
    if (isMySQLActive) {
      const logs = await getAuditsFromMySQL();
      return res.json(logs);
    }
    const logs = readJSON(AUDIT_FILE, []);
    res.json(logs);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/audit', async (req, res) => {
  const logs = req.body;
  if (!Array.isArray(logs)) {
    return res.status(400).json({ error: 'Body harus berupa array audit log' });
  }
  const ok = isMySQLActive ? await saveAuditsToMySQL(logs) : writeJSON(AUDIT_FILE, logs);
  res.json(ok ? { success: true, count: logs.length } : { error: 'Gagal menyimpan audit log' });
});

// POST /api/notify-critical — notifikasi email ke Management/SM untuk pekerjaan prioritas Signifikan/Kritis
app.post('/api/notify-critical', async (req, res) => {
  try {
    const { task, creator, user } = req.body;
    if (!task) {
      return res.status(400).json({ error: 'Data task diperlukan' });
    }

    const reporterName = creator || user?.name || task.pic?.name || 'User';
    const users = isMySQLActive ? await getUsersFromMySQL() : readJSON(USERS_FILE, [SUPERADMIN_SEED]);
    const managers = users.filter(u => u.stream === 'Management' || u.role === 'superadmin');
    const recipientEmails = [...new Set(managers.map(u => u.email).filter(Boolean))];

    const subject = `[URGENT - PRIORITAS SIGNIFIKAN] Pekerjaan Stream ${task.stream}: ${task.name}`;
    const bodyText = `Yth. Senior Manager & Management EPMD,\n\n` +
      `Pekerjaan dengan prioritas SIGNIFIKAN baru saja dilaporkan dalam sistem:\n\n` +
      `• Nama Pekerjaan : ${task.name}\n` +
      `• Stream         : ${task.stream}\n` +
      `• Nomor LK       : ${task.lkNumber || '-'}\n` +
      `• PIC            : ${task.pic?.name || '-'} (${task.pic?.position || '-'})\n` +
      `• Target Selesai : ${task.end || '-'}\n` +
      `• Status         : ${task.status || '-'}\n` +
      `• Lokasi / Area  : ${task.location || '-'}\n` +
      `• Dilaporkan oleh: ${reporterName}\n\n` +
      `Deskripsi:\n${task.desc || '-'}\n\n` +
      `Silakan tinjau dan berikan arahan melalui menu Monitoring SM pada EPMD Dashboard.\n\n` +
      `--\nSistem EPMD Dashboard PT ANTAM Tbk`;

    let sent = false;
    let mailError = null;

    if (process.env.SMTP_HOST && process.env.SMTP_USER && recipientEmails.length > 0) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: parseInt(process.env.SMTP_PORT || '587'),
          secure: process.env.SMTP_SECURE === 'true',
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
          }
        });
        await transporter.sendMail({
          from: process.env.SMTP_FROM || `"EPMD Dashboard ANTAM" <${process.env.SMTP_USER}>`,
          to: recipientEmails.join(', '),
          subject: subject,
          text: bodyText
        });
        sent = true;
      } catch (err) {
        mailError = err.message;
      }
    }

    res.json({
      success: true,
      sent: sent,
      notifiedCount: recipientEmails.length,
      recipients: recipientEmails,
      subject: subject,
      body: bodyText,
      mailError: mailError
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---- API: AI Chat (Gemini Proxy) -------------------------------------------
const { GoogleGenerativeAI } = require('@google/generative-ai');
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'AQ.Ab8RN6L_u2crda76op1hkiJMCM7IQ-oy_qlKpP_v8hjoH7QFNg';

app.post('/api/ai-chat', async (req, res) => {
  if (!GEMINI_API_KEY) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY belum dikonfigurasi.'
    });
  }

  try {
    const { message, context, history, image } = req.body;
    if (!message && !image) {
      return res.status(400).json({ error: 'Pesan atau gambar diperlukan' });
    }

    const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
    const systemInstruction = `Kamu adalah Asisten AI untuk EPMD Dashboard PT ANTAM Tbk.\n${context || ''}`;
    const parts = [];

    if (history && history.length > 0) {
      const historyText = history.map(h => `${h.role === 'user' ? 'User' : 'AI'}: ${h.text}`).join('\n');
      parts.push({ text: `Riwayat percakapan sebelumnya:\n${historyText}\n\nPertanyaan terbaru:` });
    }

    parts.push({ text: message || 'Analisis gambar ini.' });

    if (image) {
      const base64Match = image.match(/^data:image\/(.*?);base64,(.*)$/);
      if (base64Match) {
        parts.push({
          inlineData: {
            mimeType: `image/${base64Match[1]}`,
            data: base64Match[2]
          }
        });
      }
    }

    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      systemInstruction: systemInstruction
    });

    const result = await model.generateContent(parts);
    res.json({ reply: result.response.text() });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memproses permintaan AI: ' + err.message });
  }
});

// ---- SPA fallback ----------------------------------------------------------
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ---- Start Server ----------------------------------------------------------
async function startServer() {
  await initMySQL();

  app.listen(PORT, () => {
    console.log('');
    console.log('╔═══════════════════════════════════════════════════╗');
    console.log('║   ANTAM EPMD Dashboard — Server v3.1 (MySQL)      ║');
    console.log('╠═══════════════════════════════════════════════════╣');
    console.log(`║   Server berjalan di : http://localhost:${PORT}       ║`);
    console.log(`║   Mode Database      : ${isMySQLActive ? 'MySQL Database (Aktif)     ' : 'JSON Fallback (data/)      '}║`);
    console.log('╚═══════════════════════════════════════════════════╝');
    console.log('');
  });
}

startServer();
