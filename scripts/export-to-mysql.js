// ==========================================================================
// EXPORT DATABASE JSON KE MYSQL (.sql) — ANTAM EPMD DASHBOARD
// Jalankan: node scripts/export-to-mysql.js [path-to-backup.json]
// Output : database/epmd_dashboard_mysql.sql
// ==========================================================================

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const OUT_DIR = path.join(ROOT_DIR, 'database');
const OUT_FILE = path.join(OUT_DIR, 'epmd_dashboard_mysql.sql');

// Gunakan file backup jika diberikan sebagai argumen, atau baca dari folder data/
const backupArg = process.argv[2];
let users = [];
let tasks = [];
let auditLogs = [];

if (backupArg && fs.existsSync(backupArg)) {
  console.log(`[EXPORT] Membaca sumber data dari backup: ${backupArg}`);
  const raw = JSON.parse(fs.readFileSync(backupArg, 'utf8'));
  users = Array.isArray(raw.users) ? raw.users : [];
  tasks = Array.isArray(raw.tasks) ? raw.tasks : [];
  auditLogs = Array.isArray(raw.auditLogs) ? raw.auditLogs : [];

  // Sinkronkan juga ke folder data/ lokal agar data terbaru tersimpan
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  tasks.forEach(t => {
    t.priority = (t.priority === 'Signifikan' || t.priority === 'Kritis' || t.priority === 'Tinggi')
      ? 'Signifikan'
      : 'Biasa';
  });
  fs.writeFileSync(path.join(DATA_DIR, 'users.json'), JSON.stringify(users, null, 2), 'utf8');
  fs.writeFileSync(path.join(DATA_DIR, 'tasks.json'), JSON.stringify(tasks, null, 2), 'utf8');
  fs.writeFileSync(path.join(DATA_DIR, 'audit.json'), JSON.stringify(auditLogs, null, 2), 'utf8');
  console.log(`[SYNC] Data backup disinkronkan ke data/users.json (${users.length}), data/tasks.json (${tasks.length}), data/audit.json (${auditLogs.length})`);
} else {
  const usersFile = path.join(DATA_DIR, 'users.json');
  const tasksFile = path.join(DATA_DIR, 'tasks.json');
  const auditFile = path.join(DATA_DIR, 'audit.json');
  if (fs.existsSync(usersFile)) users = JSON.parse(fs.readFileSync(usersFile, 'utf8'));
  if (fs.existsSync(tasksFile)) tasks = JSON.parse(fs.readFileSync(tasksFile, 'utf8'));
  if (fs.existsSync(auditFile)) auditLogs = JSON.parse(fs.readFileSync(auditFile, 'utf8'));
}

function sqlVal(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '0';
  const s = String(val)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
  return `'${s}'`;
}

function sqlDate(val) {
  if (!val || typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return 'NULL';
  return `'${val.trim()}'`;
}

function sqlDateTime(val) {
  if (!val) return 'CURRENT_TIMESTAMP';
  const d = new Date(val);
  if (isNaN(d.getTime())) return 'CURRENT_TIMESTAMP';
  const iso = d.toISOString().slice(0, 19).replace('T', ' ');
  return `'${iso}'`;
}

let sql = [];
sql.push('-- ==========================================================================');
sql.push('-- MYSQL DATABASE DUMP — ANTAM EPMD DASHBOARD');
sql.push(`-- Diekspor pada : ${new Date().toISOString()}`);
sql.push(`-- Total Users   : ${users.length}`);
sql.push(`-- Total Tasks   : ${tasks.length}`);
sql.push(`-- Total Audits  : ${auditLogs.length}`);
sql.push('-- ==========================================================================');
sql.push('');
sql.push('SET NAMES utf8mb4;');
sql.push('SET FOREIGN_KEY_CHECKS = 0;');
sql.push('');
sql.push('-- Catatan: Pilih database Anda di phpMyAdmin (misal di Niagahoster/cPanel) terlebih dahulu, lalu klik Import.');
sql.push('-- CREATE DATABASE IF NOT EXISTS `epmd_dashboard` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;');
sql.push('-- USE `epmd_dashboard`;');
sql.push('');

// 1. TABEL USERS
sql.push('-- --------------------------------------------------------------------------');
sql.push('-- 1. Tabel: users');
sql.push('-- --------------------------------------------------------------------------');
sql.push(`CREATE TABLE IF NOT EXISTS \`users\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`name\` VARCHAR(150) NOT NULL,
  \`email\` VARCHAR(190) NOT NULL UNIQUE,
  \`position\` VARCHAR(150) DEFAULT '',
  \`stream\` VARCHAR(50) NOT NULL DEFAULT 'Bauksit',
  \`password\` VARCHAR(255) NOT NULL,
  \`role\` VARCHAR(30) NOT NULL DEFAULT 'user',
  \`approved\` TINYINT(1) NOT NULL DEFAULT 1,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`);
sql.push('');

if (users.length > 0) {
  sql.push('INSERT INTO `users` (`name`, `email`, `position`, `stream`, `password`, `role`, `approved`) VALUES');
  const userRows = users.map(u => {
    const role = u.role || (u.email && u.email.toLowerCase() === 'juki.sembada@antam.com' ? 'superadmin' : 'user');
    const approved = u.approved !== false ? 1 : 0;
    return `  (${sqlVal(u.name || '')}, ${sqlVal((u.email || '').toLowerCase())}, ${sqlVal(u.position || '')}, ${sqlVal(u.stream || 'Bauksit')}, ${sqlVal(u.password || '')}, ${sqlVal(role)}, ${approved})`;
  });
  sql.push(userRows.join(',\n') + '\nON DUPLICATE KEY UPDATE `name`=VALUES(`name`), `position`=VALUES(`position`), `stream`=VALUES(`stream`), `password`=VALUES(`password`), `role`=VALUES(`role`), `approved`=VALUES(`approved`);');
  sql.push('');
}

// 2. TABEL TASKS
sql.push('-- --------------------------------------------------------------------------');
sql.push('-- 2. Tabel: tasks');
sql.push('-- --------------------------------------------------------------------------');
sql.push(`CREATE TABLE IF NOT EXISTS \`tasks\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`name\` VARCHAR(255) NOT NULL,
  \`description\` TEXT,
  \`stream\` VARCHAR(50) NOT NULL,
  \`status\` VARCHAR(50) NOT NULL DEFAULT 'Perencanaan',
  \`location\` VARCHAR(190) DEFAULT '',
  \`lk_number\` VARCHAR(120) DEFAULT '',
  \`priority\` VARCHAR(30) NOT NULL DEFAULT 'Biasa',
  \`start_date\` DATE DEFAULT NULL,
  \`end_date\` DATE DEFAULT NULL,
  \`progress\` INT NOT NULL DEFAULT 0,
  \`job_type\` VARCHAR(30) NOT NULL DEFAULT 'Individu',
  \`job_category\` VARCHAR(30) DEFAULT '',
  \`pic_name\` VARCHAR(150) DEFAULT '',
  \`pic_email\` VARCHAR(190) DEFAULT '',
  \`pic_position\` VARCHAR(150) DEFAULT '',
  \`team_members_json\` JSON DEFAULT NULL,
  \`milestones_json\` JSON DEFAULT NULL,
  \`comments_json\` JSON DEFAULT NULL,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX \`idx_tasks_stream\` (\`stream\`),
  INDEX \`idx_tasks_status\` (\`status\`),
  INDEX \`idx_tasks_priority\` (\`priority\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`);
sql.push('');

// 3. TABEL RELASI: task_team_members, task_milestones, task_comments
sql.push('-- --------------------------------------------------------------------------');
sql.push('-- 3. Tabel Relasi Detail: task_team_members, task_milestones, task_comments');
sql.push('-- --------------------------------------------------------------------------');
sql.push(`CREATE TABLE IF NOT EXISTS \`task_team_members\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`task_id\` VARCHAR(64) NOT NULL,
  \`member_email\` VARCHAR(190) NOT NULL,
  \`member_name\` VARCHAR(150) NOT NULL,
  \`member_position\` VARCHAR(150) DEFAULT '',
  \`member_stream\` VARCHAR(50) DEFAULT '',
  INDEX \`idx_ttm_task\` (\`task_id\`),
  CONSTRAINT \`fk_ttm_task\` FOREIGN KEY (\`task_id\`) REFERENCES \`tasks\`(\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`);
sql.push('');

sql.push(`CREATE TABLE IF NOT EXISTS \`task_milestones\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`task_id\` VARCHAR(64) NOT NULL,
  \`sort_order\` INT NOT NULL DEFAULT 0,
  \`milestone_text\` VARCHAR(500) NOT NULL,
  \`is_checked\` TINYINT(1) NOT NULL DEFAULT 0,
  INDEX \`idx_tm_task\` (\`task_id\`),
  CONSTRAINT \`fk_tm_task\` FOREIGN KEY (\`task_id\`) REFERENCES \`tasks\`(\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`);
sql.push('');

sql.push(`CREATE TABLE IF NOT EXISTS \`task_comments\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`task_id\` VARCHAR(64) NOT NULL,
  \`author_name\` VARCHAR(150) NOT NULL,
  \`author_stream\` VARCHAR(50) DEFAULT '',
  \`comment_text\` TEXT NOT NULL,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX \`idx_tc_task\` (\`task_id\`),
  CONSTRAINT \`fk_tc_task\` FOREIGN KEY (\`task_id\`) REFERENCES \`tasks\`(\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`);
sql.push('');

let teamMemberRows = [];
let milestoneRows = [];
let commentRows = [];

if (tasks.length > 0) {
  sql.push('INSERT INTO `tasks` (`id`, `name`, `description`, `stream`, `status`, `location`, `lk_number`, `priority`, `start_date`, `end_date`, `progress`, `job_type`, `job_category`, `pic_name`, `pic_email`, `pic_position`, `team_members_json`, `milestones_json`, `comments_json`, `created_at`) VALUES');
  const taskRows = tasks.map(t => {
    const prio = (t.priority === 'Signifikan' || t.priority === 'Kritis' || t.priority === 'Tinggi') ? 'Signifikan' : 'Biasa';
    const picName = t.pic && t.pic.name ? t.pic.name : '';
    const picEmail = t.pic && t.pic.email ? t.pic.email : '';
    const picPos = t.pic && t.pic.position ? t.pic.position : '';
    const tmArr = Array.isArray(t.teamMembers) ? t.teamMembers : [];
    const msArr = Array.isArray(t.milestones) ? t.milestones : [];
    const cmArr = Array.isArray(t.comments) ? t.comments : [];

    tmArr.forEach(m => {
      if (m && typeof m === 'object') {
        teamMemberRows.push(`  (${sqlVal(t.id)}, ${sqlVal(m.email || '')}, ${sqlVal(m.name || '')}, ${sqlVal(m.position || '')}, ${sqlVal(m.stream || '')})`);
      }
    });

    msArr.forEach((m, idx) => {
      if (m && m.text) {
        milestoneRows.push(`  (${sqlVal(t.id)}, ${idx + 1}, ${sqlVal(m.text)}, ${m.checked ? 1 : 0})`);
      }
    });

    cmArr.forEach((c, idx) => {
      if (c && c.text) {
        const cid = c.id || `${t.id}-cmt-${idx + 1}`;
        commentRows.push(`  (${sqlVal(cid)}, ${sqlVal(t.id)}, ${sqlVal(c.author || '')}, ${sqlVal(c.stream || '')}, ${sqlVal(c.text)}, ${sqlDateTime(c.timestamp || c.createdAt)})`);
      }
    });

    return `  (${sqlVal(t.id)}, ${sqlVal(t.name || '')}, ${sqlVal(t.desc || '')}, ${sqlVal(t.stream || 'Bauksit')}, ${sqlVal(t.status || 'Perencanaan')}, ${sqlVal(t.location || '')}, ${sqlVal(t.lkNumber || '')}, ${sqlVal(prio)}, ${sqlDate(t.start)}, ${sqlDate(t.end)}, ${Number(t.progress) || 0}, ${sqlVal(t.jobType || 'Individu')}, ${sqlVal(t.jobCategory || '')}, ${sqlVal(picName)}, ${sqlVal(picEmail)}, ${sqlVal(picPos)}, ${sqlVal(JSON.stringify(tmArr))}, ${sqlVal(JSON.stringify(msArr))}, ${sqlVal(JSON.stringify(cmArr))}, ${sqlDateTime(t.createdAt)})`;
  });

  sql.push(taskRows.join(',\n') + '\nON DUPLICATE KEY UPDATE `name`=VALUES(`name`), `description`=VALUES(`description`), `stream`=VALUES(`stream`), `status`=VALUES(`status`), `location`=VALUES(`location`), `lk_number`=VALUES(`lk_number`), `priority`=VALUES(`priority`), `start_date`=VALUES(`start_date`), `end_date`=VALUES(`end_date`), `progress`=VALUES(`progress`), `job_type`=VALUES(`job_type`), `job_category`=VALUES(`job_category`), `pic_name`=VALUES(`pic_name`), `pic_email`=VALUES(`pic_email`), `pic_position`=VALUES(`pic_position`), `team_members_json`=VALUES(`team_members_json`), `milestones_json`=VALUES(`milestones_json`), `comments_json`=VALUES(`comments_json`);');
  sql.push('');
}

if (teamMemberRows.length > 0) {
  sql.push('DELETE FROM `task_team_members`;');
  sql.push('INSERT INTO `task_team_members` (`task_id`, `member_email`, `member_name`, `member_position`, `member_stream`) VALUES');
  sql.push(teamMemberRows.join(',\n') + ';');
  sql.push('');
}

if (milestoneRows.length > 0) {
  sql.push('DELETE FROM `task_milestones`;');
  sql.push('INSERT INTO `task_milestones` (`task_id`, `sort_order`, `milestone_text`, `is_checked`) VALUES');
  sql.push(milestoneRows.join(',\n') + ';');
  sql.push('');
}

if (commentRows.length > 0) {
  sql.push('INSERT INTO `task_comments` (`id`, `task_id`, `author_name`, `author_stream`, `comment_text`, `created_at`) VALUES');
  sql.push(commentRows.join(',\n') + '\nON DUPLICATE KEY UPDATE `comment_text`=VALUES(`comment_text`);');
  sql.push('');
}

// 4. TABEL AUDIT LOGS & PASSWORD REQUESTS
sql.push('-- --------------------------------------------------------------------------');
sql.push('-- 4. Tabel: audit_logs & password_requests');
sql.push('-- --------------------------------------------------------------------------');
sql.push(`CREATE TABLE IF NOT EXISTS \`audit_logs\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`timestamp\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  \`user_name\` VARCHAR(150) NOT NULL,
  \`action\` VARCHAR(64) NOT NULL,
  \`detail\` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`);
sql.push('');

if (auditLogs.length > 0) {
  sql.push('INSERT INTO `audit_logs` (`id`, `timestamp`, `user_name`, `action`, `detail`) VALUES');
  const aRows = auditLogs.map((a, i) => {
    const aid = String(a.id || `audit-${i + 1}`);
    return `  (${sqlVal(aid)}, ${sqlDateTime(a.timestamp)}, ${sqlVal(a.user || '')}, ${sqlVal(a.action || '')}, ${sqlVal(a.detail || '')})`;
  });
  sql.push(aRows.join(',\n') + '\nON DUPLICATE KEY UPDATE `detail`=VALUES(`detail`);');
  sql.push('');
}

sql.push(`CREATE TABLE IF NOT EXISTS \`password_requests\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`email\` VARCHAR(190) NOT NULL,
  \`name\` VARCHAR(150) NOT NULL,
  \`new_password\` VARCHAR(255) NOT NULL,
  \`position\` VARCHAR(150) DEFAULT '',
  \`stream\` VARCHAR(50) DEFAULT '',
  \`status\` VARCHAR(30) NOT NULL DEFAULT 'pending',
  \`requested_at\` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`);
sql.push('');
sql.push('SET FOREIGN_KEY_CHECKS = 1;');
sql.push('');

if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_FILE, sql.join('\n'), 'utf8');
console.log(`[SUCCESS] File MySQL berhasil dibuat: ${OUT_FILE}`);
console.log(`          • ${users.length} users`);
console.log(`          • ${tasks.length} tasks`);
console.log(`          • ${teamMemberRows.length} task_team_members`);
console.log(`          • ${milestoneRows.length} task_milestones`);
console.log(`          • ${auditLogs.length} audit_logs`);
