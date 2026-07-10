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
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const TASKS_FILE = path.join(DATA_DIR, 'tasks.json');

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
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(defaultVal, null, 2), 'utf8');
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

// POST /api/forgot-password — kirim password ke email
app.post('/api/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email diperlukan' });

  let users = readJSON(USERS_FILE, [SUPERADMIN_SEED]);
  const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());

  if (!user) return res.status(404).json({ error: 'Email tidak terdaftar' });

  const emailHtml = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 500px; margin: 0 auto; background: #0d1117; border-radius: 16px; overflow: hidden; border: 1px solid #1e2a3a;">
      <div style="background: linear-gradient(135deg, #d4a017, #b8860b); padding: 24px; text-align: center;">
        <h2 style="margin: 0; color: #0d1117; font-size: 1.3rem;">🔐 Pemulihan Password</h2>
        <p style="margin: 6px 0 0; color: #1a1a1a; font-size: 0.85rem;">Dashboard MRD-MRE ANTAM</p>
      </div>
      <div style="padding: 30px;">
        <p style="color: #c9d1d9; font-size: 0.95rem; margin: 0 0 20px;">Halo <strong style="color: #ffffff;">${user.name}</strong>,</p>
        <p style="color: #8b949e; font-size: 0.9rem; margin: 0 0 16px;">Berikut adalah password akun Anda:</p>
        <div style="background: #161b22; border: 1px solid #30363d; border-radius: 10px; padding: 16px; text-align: center; margin-bottom: 20px;">
          <span style="font-size: 1.4rem; font-weight: 700; color: #d4a017; letter-spacing: 2px;">${user.password}</span>
        </div>
        <p style="color: #8b949e; font-size: 0.85rem; margin: 0 0 6px;">Silakan login menggunakan password tersebut.</p>
        <hr style="border: 0; border-top: 1px solid #21262d; margin: 20px 0;" />
        <p style="color: #484f58; font-size: 0.75rem; margin: 0; font-style: italic;">Email ini dikirim otomatis oleh sistem Dashboard MRD-MRE ANTAM. Jangan bagikan password Anda kepada siapapun.</p>
      </div>
    </div>`;

  const emailText = `Halo ${user.name},\n\nPassword akun Anda adalah: ${user.password}\n\nSilakan login menggunakan password tersebut.\n\nSalam,\nAdmin Dashboard MRD-MRE ANTAM`;

  try {
    // === METODE 1: Resend HTTP API (untuk Railway/cloud — tidak diblokir port-nya) ===
    if (process.env.RESEND_API_KEY) {
      const { Resend } = require('resend');
      const resend = new Resend(process.env.RESEND_API_KEY);

      const fromAddr = process.env.RESEND_FROM || 'Dashboard ANTAM <onboarding@resend.dev>';

      const { data, error: resendErr } = await resend.emails.send({
        from: fromAddr,
        to: [email],
        subject: 'Pemulihan Password - Dashboard MRD-MRE',
        html: emailHtml,
        text: emailText,
      });

      if (resendErr) {
        console.error("Resend error:", resendErr);
        return res.status(500).json({ error: 'Gagal: ' + resendErr.message });
      }

      console.log("Email terkirim via Resend:", data.id);
      return res.json({ success: true, message: 'Password telah dikirim ke email Anda.' });
    }

    // === METODE 2: Nodemailer SMTP (untuk localhost / server dengan akses SMTP) ===
    let transporter;

    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      const portNum = parseInt(process.env.SMTP_PORT) || 587;
      const isSecure = portNum === 465 || String(process.env.SMTP_SECURE).toLowerCase() === 'true';

      // Paksa resolve ke IPv4 agar tidak ENETUNREACH di cloud hosting (Railway/Render)
      let smtpHost = process.env.SMTP_HOST;
      try {
        const resolved = await dns.promises.resolve4(process.env.SMTP_HOST);
        if (resolved && resolved.length > 0) {
          smtpHost = resolved[0];
          console.log(`[SMTP] Resolved ${process.env.SMTP_HOST} → ${smtpHost} (IPv4)`);
        }
      } catch (e) {
        console.warn('[SMTP] IPv4 resolve gagal, pakai hostname asli:', e.message);
      }

      transporter = nodemailer.createTransport({
        host: smtpHost,
        port: portNum,
        secure: isSecure,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        },
        tls: {
          servername: process.env.SMTP_HOST  // Wajib untuk validasi sertifikat SSL saat host berupa IP
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000
      });
    } else {
      // Fallback ke Ethereal Email (Mode Testing)
      let testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000
      });
    }

    let info = await transporter.sendMail({
      from: `"Admin Antam MRD-MRE" <${process.env.SMTP_USER || 'noreply@antam.com'}>`,
      to: email,
      subject: "Pemulihan Password - Dashboard MRD-MRE",
      text: emailText,
      html: emailHtml
    });

    console.log("Email terkirim via SMTP: %s", info.messageId);
    if (!process.env.SMTP_HOST) {
      console.log("Preview email: %s", nodemailer.getTestMessageUrl(info));
    }

    res.json({ success: true, message: 'Password telah dikirim ke email Anda.' });
  } catch (error) {
    console.error("Error sending email:", error);
    res.status(500).json({ error: 'Gagal: ' + error.message });
  }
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
  console.log(`[DB] Users loaded: ${users.length}`);
});
