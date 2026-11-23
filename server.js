// ==========================================================================
// ANTAM MRD-MRE DASHBOARD — FILE SERVER
// Node.js + Express: menyajikan file statis & API untuk baca/tulis database
// Jalankan dengan: node server.js
// Akses di:        http://localhost:3000
// ==========================================================================

const express = require('express');
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const dns = require('dns');

// Fix untuk IPv6 ENETUNREACH error di Railway/Vercel (Node 17+)
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

const app = express();
const PORT = process.env.PORT || 3000;

// ---- Paths ----------------------------------------------------------------
// Mendukung Railway Volume otomatis (RAILWAY_VOLUME_MOUNT_PATH) atau custom DATA_DIR
const BUNDLED_DATA_DIR = path.join(__dirname, 'data');
const DATA_DIR = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || BUNDLED_DATA_DIR;
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const TASKS_FILE = path.join(DATA_DIR, 'tasks.json');
const AUDIT_FILE = path.join(DATA_DIR, 'audit.json');

// ---- Data Version — increments on every write for realtime polling --------
let dataVersion = Date.now();

// ---- Middleware ------------------------------------------------------------
app.use(express.json({ limit: '10mb' }));
app.use(express.static(__dirname));   // sajikan index.html, app.js, style.css, assets/

// Disable caching for all API routes — penting untuk realtime polling lintas tab
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

// ---- Helpers ---------------------------------------------------------------
function readJSON(filePath, defaultVal) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(filePath)) {
      // Jika menggunakan Railway Volume baru yang masih kosong, salin seed awal dari folder ./data jika ada
      const bundledFile = path.join(BUNDLED_DATA_DIR, path.basename(filePath));
      if (DATA_DIR !== BUNDLED_DATA_DIR && fs.existsSync(bundledFile)) {
        fs.copyFileSync(bundledFile, filePath);
      } else {
        fs.writeFileSync(filePath, JSON.stringify(defaultVal, null, 2), 'utf8');
      }
    }
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {
    console.error('[DB ERROR] Cannot read', filePath, e.message);
    return defaultVal;
  }
}

function writeJSON(filePath, data) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    dataVersion = Date.now(); // bump version on every write
    return true;
  } catch (e) {
    console.error('[DB ERROR] Cannot write', filePath, e.message);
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
  const idx = users.findIndex(u => u.email.toLowerCase() === SUPERADMIN_SEED.email.toLowerCase());
  if (idx === -1) {
    users.unshift({ ...SUPERADMIN_SEED });
  } else {
    // Selalu sinkronkan role & approved superadmin
    users[idx].role = 'superadmin';
    users[idx].approved = true;
  }
  return users;
}

// ---- API: Health -----------------------------------------------------------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString(), version: '3.0.0' });
});

// ---- API: Data Version — lightweight polling endpoint --------------------
app.get('/api/data-version', (req, res) => {
  res.json({ version: dataVersion });
});

// ---- API: Users ------------------------------------------------------------

// GET /api/users — kembalikan semua user
app.get('/api/users', (req, res) => {
  let users = readJSON(USERS_FILE, [SUPERADMIN_SEED]);
  users = ensureSuperadmin(users);
  writeJSON(USERS_FILE, users); // pastikan file ter-update dengan superadmin
  res.json(users);
});

// POST /api/users — simpan seluruh array user (replace)
app.post('/api/users', (req, res) => {
  let users = req.body;
  if (!Array.isArray(users)) {
    return res.status(400).json({ error: 'Body harus berupa array user' });
  }
  users = ensureSuperadmin(users);
  const ok = writeJSON(USERS_FILE, users);
  if (ok) {
    res.json({ success: true, count: users.length });
  } else {
    res.status(500).json({ error: 'Gagal menyimpan data user ke file' });
  }
});

// PUT /api/users/:email — update satu user berdasarkan email
app.put('/api/users/:email', (req, res) => {
  let users = readJSON(USERS_FILE, [SUPERADMIN_SEED]);
  const targetEmail = decodeURIComponent(req.params.email).toLowerCase();
  const idx = users.findIndex(u => u.email.toLowerCase() === targetEmail);
  if (idx === -1) {
    return res.status(404).json({ error: 'User tidak ditemukan' });
  }
  // Jangan izinkan mengubah email superadmin ke role lain
  if (users[idx].role === 'superadmin') {
    req.body.role = 'superadmin';
    req.body.approved = true;
  }
  users[idx] = { ...users[idx], ...req.body, email: users[idx].email };
  const ok = writeJSON(USERS_FILE, users);
  res.json(ok ? { success: true, user: users[idx] } : { error: 'Gagal menyimpan' });
});

// DELETE /api/users/:email — hapus satu user
app.delete('/api/users/:email', (req, res) => {
  let users = readJSON(USERS_FILE, [SUPERADMIN_SEED]);
  const targetEmail = decodeURIComponent(req.params.email).toLowerCase();
  // Jangan hapus superadmin
  if (targetEmail === SUPERADMIN_SEED.email.toLowerCase()) {
    return res.status(403).json({ error: 'Superadmin tidak bisa dihapus' });
  }
  const before = users.length;
  users = users.filter(u => u.email.toLowerCase() !== targetEmail);
  if (users.length === before) {
    return res.status(404).json({ error: 'User tidak ditemukan' });
  }
  const ok = writeJSON(USERS_FILE, users);
  res.json(ok ? { success: true } : { error: 'Gagal menyimpan' });
});

// POST /api/users/add — tambah satu user baru
app.post('/api/users/add', (req, res) => {
  let users = readJSON(USERS_FILE, [SUPERADMIN_SEED]);
  const newUser = req.body;
  if (!newUser || !newUser.email) {
    return res.status(400).json({ error: 'Email user diperlukan' });
  }
  const exists = users.some(u => u.email.toLowerCase() === newUser.email.toLowerCase());
  if (exists) {
    return res.status(409).json({ error: 'Email sudah terdaftar' });
  }
  users.push(newUser);
  const ok = writeJSON(USERS_FILE, users);
  res.json(ok ? { success: true, user: newUser } : { error: 'Gagal menyimpan' });
});

// POST /api/forgot-password — simpan permintaan ganti/reset password baru untuk disetujui Superadmin (Opsi 1)
app.post('/api/forgot-password', (req, res) => {
  const { email, newPassword } = req.body;
  if (!email) return res.status(400).json({ error: 'Email diperlukan' });
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
  }

  let users = readJSON(USERS_FILE, [SUPERADMIN_SEED]);
  const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());

  if (!user) return res.status(404).json({ error: 'Email tidak terdaftar dalam sistem.' });

  // Simpan permintaan ke file password-requests.json
  const REQUESTS_FILE = path.join(DATA_DIR, 'password-requests.json');
  let requests = readJSON(REQUESTS_FILE, []);

  // Jika sudah ada permintaan pending dari email yang sama, perbarui password baru yang diajukan
  const existingIdx = requests.findIndex(r => r.email.toLowerCase() === email.toLowerCase() && r.status === 'pending');
  if (existingIdx !== -1) {
    requests[existingIdx].newPassword = newPassword;
    requests[existingIdx].requestedAt = new Date().toISOString();
    writeJSON(REQUESTS_FILE, requests);
    return res.json({
      success: true,
      message: 'Permintaan ganti password Anda telah diperbarui. Password baru akan langsung aktif setelah disetujui Superadmin.'
    });
  }

  requests.push({
    id: Date.now().toString(),
    email: user.email,
    name: user.name,
    newPassword: newPassword,
    position: user.position,
    stream: user.stream,
    status: 'pending',
    requestedAt: new Date().toISOString()
  });

  writeJSON(REQUESTS_FILE, requests);
  console.log(`[FORGOT] Permintaan ganti password baru dari: ${user.email}`);

  res.json({
    success: true,
    message: 'Permintaan berhasil dikirim! Password baru Anda akan langsung aktif setelah disetujui (Approve) oleh Superadmin.'
  });
});

// GET /api/password-requests — ambil daftar permintaan pemulihan password (untuk Superadmin)
app.get('/api/password-requests', (req, res) => {
  const REQUESTS_FILE = path.join(DATA_DIR, 'password-requests.json');
  const requests = readJSON(REQUESTS_FILE, []);
  res.json(requests);
});

// POST /api/password-requests/:id/approve — setujui permintaan ganti password & langsung update password user
app.post('/api/password-requests/:id/approve', (req, res) => {
  const REQUESTS_FILE = path.join(DATA_DIR, 'password-requests.json');
  let requests = readJSON(REQUESTS_FILE, []);
  const reqItem = requests.find(r => r.id === req.params.id);
  if (!reqItem) {
    return res.status(404).json({ error: 'Permintaan tidak ditemukan.' });
  }

  let users = readJSON(USERS_FILE, [SUPERADMIN_SEED]);
  const userIdx = users.findIndex(u => u.email.toLowerCase() === reqItem.email.toLowerCase());
  if (userIdx === -1) {
    return res.status(404).json({ error: 'User tidak ditemukan.' });
  }

  if (reqItem.newPassword) {
    users[userIdx].password = reqItem.newPassword;
  }
  users = ensureSuperadmin(users);
  const okUser = writeJSON(USERS_FILE, users);
  if (!okUser) {
    return res.status(500).json({ error: 'Gagal memperbarui password user.' });
  }

  requests = requests.filter(r => r.id !== req.params.id);
  writeJSON(REQUESTS_FILE, requests);

  console.log(`[FORGOT-APPROVED] Password baru disetujui untuk: ${users[userIdx].email}`);
  res.json({ success: true, user: users[userIdx] });
});

// DELETE /api/password-requests/:id — tolak/hapus permintaan
app.delete('/api/password-requests/:id', (req, res) => {
  const REQUESTS_FILE = path.join(DATA_DIR, 'password-requests.json');
  let requests = readJSON(REQUESTS_FILE, []);
  requests = requests.filter(r => r.id !== req.params.id);
  writeJSON(REQUESTS_FILE, requests);
  res.json({ success: true });
});

// ---- API: Tasks ------------------------------------------------------------

// GET /api/tasks — kembalikan semua task
app.get('/api/tasks', (req, res) => {
  const tasks = readJSON(TASKS_FILE, []);
  res.json(tasks);
});

// POST /api/tasks — simpan seluruh array task (replace)
app.post('/api/tasks', (req, res) => {
  const tasks = req.body;
  if (!Array.isArray(tasks)) {
    return res.status(400).json({ error: 'Body harus berupa array task' });
  }
  const ok = writeJSON(TASKS_FILE, tasks);
  if (ok) {
    res.json({ success: true, count: tasks.length });
  } else {
    res.status(500).json({ error: 'Gagal menyimpan data task ke file' });
  }
});

// ---- API: Audit Logs -------------------------------------------------------
app.get('/api/audit', (req, res) => {
  const logs = readJSON(AUDIT_FILE, []);
  res.json(logs);
});

app.post('/api/audit', (req, res) => {
  const logs = req.body;
  if (!Array.isArray(logs)) {
    return res.status(400).json({ error: 'Body harus berupa array audit log' });
  }
  const ok = writeJSON(AUDIT_FILE, logs);
  res.json(ok ? { success: true, count: logs.length } : { error: 'Gagal menyimpan audit log' });
});

// POST /api/notify-critical — notifikasi email ke Management/SM untuk pekerjaan prioritas Kritis
app.post('/api/notify-critical', async (req, res) => {
  try {
    const { task, creator, user } = req.body;
    if (!task) {
      return res.status(400).json({ error: 'Data task diperlukan' });
    }

    const reporterName = creator || user?.name || task.pic?.name || 'User';
    const users = readJSON(USERS_FILE, [SUPERADMIN_SEED]);
    // Temukan semua user Management & Superadmin
    const managers = users.filter(u => u.stream === 'Management' || u.role === 'superadmin');
    const recipientEmails = [...new Set(managers.map(u => u.email).filter(Boolean))];

    console.log(`[NOTIFY CRITICAL] Pekerjaan Kritis dilaporkan: "${task.name}" (${task.stream})`);
    console.log(`[NOTIFY CRITICAL] Penerima notifikasi SM: ${recipientEmails.join(', ')}`);

    const subject = `[URGENT - PRIORITAS KRITIS] Pekerjaan Stream ${task.stream}: ${task.name}`;
    const bodyText = `Yth. Senior Manager & Management EPMD,\n\n` +
      `Pekerjaan dengan prioritas KRITIS baru saja dilaporkan dalam sistem:\n\n` +
      `• Nama Pekerjaan : ${task.name}\n` +
      `• Stream         : ${task.stream}\n` +
      `• Nomor LK       : ${task.lkNumber || '-'}\n` +
      `• PIC            : ${task.pic?.name || '-'} (${task.pic?.position || '-'})\n` +
      `• Target Selesai : ${task.end || '-'}\n` +
      `• Status         : ${task.status || '-'}\n` +
      `• Lokasi / Area  : ${task.location || '-'}\n` +
      `• Dilaporkan oleh: ${reporterName}\n\n` +
      `Deskripsi:\n${task.desc || '-'}\n\n` +
      `Silakan tinjau dan berikan arahan melalui Dashboard Monitoring SM:\n` +
      `http://localhost:3000\n\n` +
      `--\nSistem EPMD Dashboard PT ANTAM Tbk`;

    let sent = false;
    let mailError = null;

    // Jika SMTP dikonfigurasi melalui environment variable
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
        console.log(`[NOTIFY CRITICAL] Email sukses terkirim via SMTP ke: ${recipientEmails.join(', ')}`);
      } catch (err) {
        mailError = err.message;
        console.warn(`[NOTIFY CRITICAL] SMTP gagal kirim:`, err.message);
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
    console.error(`[NOTIFY CRITICAL ERROR]`, err.message);
    res.status(500).json({ error: err.message });
  }
});


// ---- API: AI Chat (Gemini Proxy) -------------------------------------------
const { GoogleGenerativeAI } = require('@google/generative-ai');

// ⬇️ PASTE API KEY GEMINI ANDA DI SINI (antara tanda kutip) ⬇️
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'AQ.Ab8RN6L_u2crda76op1hkiJMCM7IQ-oy_qlKpP_v8hjoH7QFNg';

app.post('/api/ai-chat', async (req, res) => {
  if (!GEMINI_API_KEY) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY belum dikonfigurasi. Jalankan server dengan: set GEMINI_API_KEY=your_key && node server.js'
    });
  }

  try {
    const { message, context, history, image } = req.body;
    if (!message && !image) {
      return res.status(400).json({ error: 'Pesan atau gambar diperlukan' });
    }

    const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

    // System instruction for the AI
    const systemInstruction = `Kamu adalah Asisten AI untuk Dashboard Pekerjaan MRD-MRE PT ANTAM Tbk.
Tugasmu adalah menganalisis data dashboard pekerjaan pertambangan.

ATURAN:
- Jawab dalam Bahasa Indonesia yang profesional dan ringkas
- Berikan analisis berbasis data yang tersedia
- Gunakan format markdown sederhana (bold, list, dll)
- Jika ada gambar, analisis gambar tersebut dalam konteks dashboard pertambangan ANTAM
- Jika data tidak cukup, sampaikan keterbatasan dan berikan saran
- Sertakan angka dan statistik spesifik dari data
- Jangan mengarang data yang tidak ada

${context || ''}`;

    // Build message parts
    const parts = [];

    // Add conversation history context
    if (history && history.length > 0) {
      const historyText = history.map(h => `${h.role === 'user' ? 'User' : 'AI'}: ${h.text}`).join('\n');
      parts.push({ text: `Riwayat percakapan sebelumnya:\n${historyText}\n\nPertanyaan terbaru:` });
    }

    parts.push({ text: message || 'Analisis gambar ini.' });

    // Add image if provided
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

    // Choose model based on whether image is present
    const modelName = image ? 'gemini-2.5-flash' : 'gemini-2.5-flash';
    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: systemInstruction
    });

    const result = await model.generateContent(parts);
    const response = result.response;
    const text = response.text();

    res.json({ reply: text });
  } catch (err) {
    console.error('[AI ERROR]', err.message);
    res.status(500).json({
      error: 'Gagal memproses permintaan AI: ' + err.message
    });
  }
});

// ---- SPA fallback — semua route yang tidak dikenal kembali ke index.html ---
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ---- Start Server ----------------------------------------------------------
app.listen(PORT, () => {
  console.log('');
  console.log('╔═══════════════════════════════════════════════════╗');
  console.log('║   ANTAM MRD-MRE Dashboard — File Server v3.0     ║');
  console.log('╠═══════════════════════════════════════════════════╣');
  console.log(`║   Server berjalan di: http://localhost:${PORT}        ║`);
  console.log('║   Database disimpan di folder: data/              ║');
  console.log('║   • data/users.json                               ║');
  console.log('║   • data/tasks.json                               ║');
  console.log('║                                                   ║');
  console.log('║   Tekan Ctrl+C untuk menghentikan server          ║');
  console.log('╚═══════════════════════════════════════════════════╝');
  console.log('');

  // Pastikan file database ada saat server start
  let users = readJSON(USERS_FILE, [SUPERADMIN_SEED]);
  users = ensureSuperadmin(users);
  writeJSON(USERS_FILE, users);
  readJSON(TASKS_FILE, []);
  console.log(`[DB] Storage Dir : ${DATA_DIR}`);
  console.log(`[DB] Users loaded: ${users.length}`);
});
