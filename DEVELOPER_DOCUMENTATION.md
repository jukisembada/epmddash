# 🛠️ DOKUMENTASI DEVELOPER (DEVELOPER GUIDE)
## **Aplikasi Dashboard Pekerjaan Terpadu MRD-MRE PT ANTAM Tbk (v3.0)**

---

## 📑 DAFTAR ISI
1. [Ringkasan Proyek & Arsitektur](#1-ringkasan-proyek--arsitektur)
2. [Tech Stack & Dependensi](#2-tech-stack--dependensi)
3. [Instalasi & Menjalankan Proyek](#3-instalasi--menjalankan-proyek)
4. [Struktur Direktori & File](#4-struktur-direktori--file)
5. [Skema Database & Penyimpanan Data](#5-skema-database--penyimpanan-data)
6. [Arsitektur Backend (REST API Server)](#6-arsitektur-backend-rest-api-server)
7. [Arsitektur Frontend (Client-side Lifecycle)](#7-arsitektur-frontend-client-side-lifecycle)
8. [Matriks Stream, Hak Akses, & Fitur Khusus](#8-matriks-stream-hak-akses--fitur-khusus)
9. [Sistem Multibahasa (i18n)](#9-sistem-multibahasa-i18n)
10. [Design System & CSS Styling](#10-design-system--css-styling)
11. [Modul AI Assistant (DARO)](#11-modul-ai-assistant-daro)
12. [Panduan Pengembangan Lanjutan (How-To / Best Practices)](#12-panduan-pengembangan-lanjutan-how-to--best-practices)

---

## 1. RINGKASAN PROYEK & ARSITEKTUR

Aplikasi **Dashboard Pekerjaan Terpadu MRD-MRE** adalah sistem pemantauan dan kolaborasi tugas operasional dan strategis lintas 5 stream eksplorasi dan operasi PT ANTAM Tbk:
- 🔩 **Nikel**
- ✨ **Emas**
- 🪨 **Bauksit**
- ⛰️ **Geoteknik**
- 🧭 **GGD (Geological & Geophysical Data)**
- 💼 **Management** *(Stream khusus pimpinan / Senior Manager)*

### Pola Arsitektur:
Aplikasi mengadopsi arsitektur **Single Page Application (SPA)** murni pada sisi klien (*Vanilla JavaScript ES6+*) dengan backend berbasis **Node.js + Express** yang menggunakan file JSON lokal sebagai media penyimpanan data (*flat-file JSON database*). Arsitektur ini memungkinkan aplikasi berjalan sangat ringan, mudah di-*deploy* secara *on-premise*, tidak memiliki ketergantungan DBMS server berat (seperti MySQL/PostgreSQL), dan mudah di-backup.

```mermaid
flowchart TD
    Client["Browser Client (index.html + app.js)"]
    Storage["LocalStorage (Client Cache)"]
    Server["Node.js / Express Server (server.js)"]
    DB[("Data Folder (data/*.json)")]
    SMTP["SMTP Server (Outlook / Corporate Email)"]
    Gemini["Google Gemini AI API (Optional)"]

    Client <--> Storage
    Client <-->|"REST API (HTTP / JSON)"| Server
    Server <-->|"FS Read / Write"| DB
    Server -->|"Nodemailer"| SMTP
    Server -->|"Google Generative AI"| Gemini
```

---

## 2. TECH STACK & DEPENDENSI

### Backend & Server:
- **Node.js**: v18.x atau lebih baru (direkomendasikan LTS)
- **Express.js (v4.18.2)**: Web server & routing REST API
- **Nodemailer (v9.0.3)**: Pengiriman email notifikasi otomatis (misal: pekerjaan Kritis)
- **@google/generative-ai (v0.24.1)**: Integrasi kecerdasan buatan Gemini untuk asisten data
- **Resend (v6.17.2)**: Alternatif email provider berbasis API

### Frontend:
- **HTML5 & CSS3 Modern**: Vanilla, flexbox, CSS Grid, Glassmorphism design (`backdrop-filter`), dan CSS Custom Properties (Variables)
- **JavaScript (ES6+)**: SPA state management, asynchronous fetch, modal handlers, speech recognition

---

## 3. INSTALASI & MENJALANKAN PROYEK

### A. Prasyarat:
Pastikan Node.js dan npm telah terpasang di komputer/server Anda:
```bash
node -v
npm -v
```

### B. Langkah Instalasi:
1. Buka terminal pada root direktori proyek:
   ```bash
   cd "Dashboard MRD-MRE ANTAM v3"
   ```
2. Pasang dependensi npm:
   ```bash
   npm install
   ```

### C. Menjalankan Aplikasi:
Jalankan server Node.js:
```bash
# Menjalankan server produksi/development
npm start

# Atau langsung menggunakan node:
node server.js
```
Output terminal yang berhasil:
```
╔═══════════════════════════════════════════════════╗
║   ANTAM MRD-MRE Dashboard — File Server v3.0     ║
╠═══════════════════════════════════════════════════╣
║   Server berjalan di: http://localhost:3000        ║
║   Database disimpan di folder: data/              ║
║   • data/users.json                               ║
║   • data/tasks.json                               ║
║                                                   ║
║   Tekan Ctrl+C untuk menghentikan server          ║
╚═══════════════════════════════════════════════════╝
```

Buka peramban (browser) dan akses: **`http://localhost:3000`**

### D. Konfigurasi Environment Variables (Opsional):
Jika ingin mengaktifkan pengiriman email SMTP nyata (misalnya Outlook perusahaan), buat file `.env` atau set variabel lingkungan berikut sebelum menjalankan `server.js`:
```env
PORT=3000
SMTP_HOST=smtp.office365.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=notifikasi-mrd@antam.com
SMTP_PASS=password_rahasia_anda
SMTP_FROM="Dashboard MRD-MRE ANTAM" <notifikasi-mrd@antam.com>
GEMINI_API_KEY=AIzaSy... (Opsional untuk AI)
```

---

## 4. STRUKTUR DIREKTORI & FILE

```
Dashboard MRD-MRE ANTAM v3/
├── assets/                       # Aset gambar, avatar, dan logo PT ANTAM & Danantara
│   ├── AI/                       # Aset 3D dan maskot DARO AI
│   └── ...
├── data/                         # Folder database lokal (JSON files)
│   ├── audit.json                # Riwayat aktivitas sistem (Audit Trail)
│   ├── password-requests.json    # Antrean permohonan reset kata sandi
│   ├── tasks.json                # Seluruh data pekerjaan, milestone, & komentar
│   └── users.json                # Seluruh akun pengguna, role, & status approval
├── TeamsAppPackage/              # Manifest & icons untuk integrasi MS Teams App
├── DEVELOPER_DOCUMENTATION.md    # Dokumentasi arsitektur dan teknis developer (dokumen ini)
├── SOP_Penggunaan_Dashboard.md   # Standar Operasional Prosedur untuk user/pimpinan
├── package.json                  # Definisi package & dependensi NPM
├── server.js                     # Backend API server (Express.js)
├── index.html                    # Layout utama single page application
├── app.js                        # Controller utama, state management, render view, modal logic
├── lang.js                       # Kamus i18n (Indonesia & English)
├── style.css                     # Stylesheet terpusat, tema warna, responsivitas
├── ai-assistant.js               # Modul AI Assistant (DARO) - Saat ini dinonaktifkan
├── ai-assistant.css              # Styling AI Assistant (DARO)
└── .gitignore                    # File pengabaian git
```

---

## 5. SKEMA DATABASE & PENYIMPANAN DATA

Database tersimpan dalam bentuk file JSON di dalam direktori `data/`. File dibuat otomatis jika belum ada saat server pertama kali dinyalakan.

### 1. `data/users.json`
Menyimpan kredensial pengguna, role, dan jabatan.
```json
[
  {
    "id": "user-1710000000000",
    "name": "Juki Sembada",
    "email": "juki.sembada@antam.com",
    "password": "hashed_or_plain_password",
    "stream": "Bauksit",
    "position": "Manager Geologi",
    "role": "superadmin",
    "approved": true,
    "createdAt": "2026-11-17T00:00:00.000Z"
  }
]
```
- **Stream yang valid**: `"Nikel"`, `"Emas"`, `"Bauksit"`, `"Geoteknik"`, `"GGD"`, `"Management"`.
- **Role yang valid**: `"user"`, `"admin"`, `"superadmin"`.

### 2. `data/tasks.json`
Menyimpan seluruh entitas pekerjaan.
```json
[
  {
    "id": "task-1710000000000",
    "name": "Survei Geolistrik Area Pomalaa",
    "desc": "Pemetaan potensi laterit nikel lapisan saprolit...",
    "stream": "Nikel",
    "status": "Berjalan",
    "location": "Blok C, Pomalaa",
    "lkNumber": "LK-2026-NKL-008",
    "priority": "Kritis",
    "start": "2026-11-01",
    "end": "2026-11-30",
    "progress": 45,
    "jobType": "Tim",
    "jobCategory": "KPI",
    "teamMembers": ["Ahmad Fauzi", "Siti Aminah"],
    "pic": {
      "name": "Budi Santoso",
      "email": "budi.santoso@antam.com",
      "position": "Senior Geologist"
    },
    "milestones": [
      { "text": "Mobilisasi Alat", "checked": true },
      { "text": "Pengambilan Data Lapangan", "checked": false }
    ],
    "comments": [
      {
        "id": "c-1",
        "author": "Juki Sembada",
        "role": "superadmin",
        "text": "Harap perhatikan aspek keselamatan lereng.",
        "createdAt": "2026-11-17T02:00:00.000Z"
      }
    ],
    "createdAt": "2026-11-01T08:00:00.000Z"
  }
]
```

### 3. `data/audit.json`
Menyimpan riwayat jejak audit (Audit Trail) untuk keperluan kepatuhan Superadmin.
```json
[
  {
    "id": "audit-1710000000000",
    "timestamp": "2026-11-17T04:20:00.000Z",
    "user": "Juki Sembada",
    "action": "EDIT_TASK",
    "detail": "Memperbarui pekerjaan: Survei Geolistrik Area Pomalaa"
  }
]
```

---

## 6. ARSITEKTUR BACKEND (REST API SERVER)

File [server.js](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/server.js) menyediakan endpoint RESTful yang aman:

| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/api/data/:filename` | Membaca data JSON (`users`, `tasks`, `audit`, `password-requests`). |
| `POST` | `/api/data/:filename` | Menyimpan payload array data secara atomik ke file JSON target. |
| `POST` | `/api/notify-critical` | Mengirimkan notifikasi email darurat ke seluruh user `Management` & `superadmin` saat ada pekerjaan berprioritas **Kritis**. |
| `POST` | `/api/ask-ai` | Menghubungkan input teks/data dengan LLM Google Gemini (jika aktif). |
| `GET` | `/api/backup` | Mengunduh berkas arsip zip/JSON backup seluruh data. |
| `POST` | `/api/restore` | Mengunggah dan memulihkan database dari file backup. |

### Detail Endpoint: `POST /api/notify-critical`
- **Request Body**:
  ```json
  {
    "task": { ... },
    "user": { "name": "...", "email": "..." }
  }
  ```
- **Response**:
  ```json
  {
    "success": true,
    "sent": true,
    "notifiedCount": 2,
    "recipients": ["sm.mrd@antam.com", "juki.sembada@antam.com"],
    "subject": "[URGENT - PRIORITAS KRITIS] Pekerjaan Stream Nikel: ...",
    "mailError": null
  }
  ```

---

## 7. ARSITEKTUR FRONTEND (CLIENT-SIDE LIFECYCLE)

Logika antarmuka klien terpusat di [app.js](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/app.js).

### A. State Global (`db`)
Semua data di-cache di memori browser dalam objek `db`:
```javascript
const db = {
  users: [],
  tasks: [],
  auditLogs: [],
  passwordRequests: [],
  currentUser: null
};
```

### B. Sinkronisasi Data & Realtime Polling
1. Saat aplikasi dibuka, fungsi `loadFromStorage(key)` pertama kali memanggil API `/api/data/:filename` untuk sinkronisasi dengan server.
2. `startRealtimeSync()` menjalankan background interval polling setiap **5 detik** untuk mengecek pembaruan data tanpa perlu *refresh* halaman browser manual.
3. Form input dilindungi dengan flag `isFormInteracting` agar saat user sedang mengetik tugas baru, polling tidak me-reset inputan user.

### C. Alur Navigasi Seksi (`showSection`)
Aplikasi tidak melakukan *page reload*. Semua tampilan berpindah melalui penukaran class CSS `.section.active`:
```javascript
showSection(sectionId, navElement, isRefresh)
```
- `dashboard`: Tampilan utama 5 stream & 5 wadah status
- `my-tasks`: Pekerjaan yang dikelola oleh user yang sedang login
- `add-task`: Formulir input / edit pekerjaan (beserta Nomor LK dan Milestones)
- `sm-monitoring`: Layar eksekutif Senior Manager (Prioritas Kritis & Tinggi)
- `stream-filter`: Tampilan detail pekerjaan khusus per satu stream terpilih
- `pic-list`: Direktori seluruh personil / pengguna terdaftar
- `backup`: Halaman Backup & Restore (Superadmin)
- `user-management`: Halaman kelola user & approval pendaftaran (Superadmin)
- `audit-log`: Jejak aktivitas sistem (Superadmin)

---

## 8. MATRIKS STREAM, HAK AKSES, & FITUR KHUSUS

### A. Matriks Stream & Warna
Setiap stream memiliki identitas warna standar yang didefinisikan dalam variabel CSS:
| Stream | Ikon | CSS Variable | Hex Color | Badge Class |
|---|---|---|---|---|
| **Nikel** | 🔩 | `--stream-nikel` | `#38bdf8` | `.nikel` |
| **Emas** | ✨ | `--stream-emas` | `#f59e0b` | `.emas` |
| **Bauksit** | 🪨 | `--stream-bauksit` | `#f97316` | `.bauksit` |
| **Geoteknik** | ⛰️ | `--stream-geoteknik` | `#8b5cf6` | `.geoteknik` |
| **GGD** | 🧭 | `--stream-ggd` | `#14b8a6` | `.ggd` |
| **Management** | 💼 | `--stream-management` | `#6366f1` | `.management` |

### B. Matriks Hak Akses (Role Matrix)
| Fitur / Layar | User Biasa | Stream Management | Superadmin |
|---|:---:|:---:|:---:|
| Melihat Dashboard Utama | ✅ | ✅ | ✅ |
| Tambah / Edit Pekerjaan Stream Sendiri | ✅ | ❌ *(Read-Only)* | ✅ |
| Popup Detail Pekerjaan & Komentar | ✅ | ✅ | ✅ |
| **Menu ⚡ Monitoring SM** | ❌ *(Hidden)* | ✅ | ✅ |
| Mengirim Notifikasi Email Kritis | ✅ *(Otomatis)* | ✅ | ✅ |
| Manajemen Akun Pengguna (Approve/Delete) | ❌ | ❌ | ✅ |
| Backup & Restore Data | ❌ | ❌ | ✅ |
| Melihat & Mengosongkan Audit Log | ❌ | ❌ | ✅ |

### C. Fitur Dashboard 5 Wadah Status & Modal Popup Besar
Pada dashboard utama, tiap stream memiliki 5 wadah status kompak:
1. 📝 `Perencanaan`
2. 🔄 `Berjalan`
3. 🔍 `Review`
4. ✅ `Selesai`
5. ⏸️ `Tertunda`

Ketika wadah status diklik, fungsi `openLaneModal(stream, status)` akan membuka popup layar besar (`#lane-modal`) yang menampilkan daftar seluruh kartu pekerjaan yang berada di bawah stream dan status tersebut, lengkap dengan pencarian cepat (*instant search*).

### D. Fitur Monitoring Prioritas Senior Manager (SM)
Fitur ini dirancang khusus untuk pimpinan/SM:
- **Filter Otomatis**: Hanya menampilkan tugas dengan prioritas `Kritis` dan `Tinggi`.
- **Wadah Terpisah**:
  - `🚨 Prioritas Aktif`: Pekerjaan darurat yang belum selesai. Diurutkan: Kritis paling atas, lalu pekerjaan yang terlambat / mendekati batas waktu.
  - `📁 Arsip Selesai`: Wadah arsip pekerjaan prioritas yang telah 100% selesai.
- **Tampilan Tabel Terstruktur (Table View)**:
  - Menggunakan struktur tabel elegan 4-kolom (`.manage-table` di dalam `.manage-tasks-table-wrap`):
    1. **Pekerjaan**: Judul pekerjaan, chip tipe pekerjaan/stream (`👥 Tim (Stream)` atau badge stream), chip kategori (`KPI` / `Non-KPI`), deskripsi tugas, lokasi, Nomor LK (`📄 LK: ...`), dan status prioritas (`🔥 Prioritas: Kritis` / `⚠️ Prioritas: Tinggi`).
    2. **PIC**: Avatar inisial, nama lengkap PIC, dan jabatan/posisi.
    3. **Timeline**: Rentang tanggal pengerjaan (`start - end`) dan target selesai.
    4. **Progress & Status**: Badge status pekerjaan (`Perencanaan`, `Berjalan`, `Review`, `Selesai`, `Tertunda`), visual progress bar dengan warna stream, dan persentase numerik.
  - Setiap baris tabel dapat diklik (`cursor: pointer`) untuk langsung membuka modal detail lengkap (`openTaskDetail`).
- **Kalkulasi Keterlambatan Otomatis**: Menghitung selisih tanggal target (`end`) dengan hari ini (`diffDays < 0` → *Terlambat X hari*).

### E. Fitur Kolaborasi Tim Lintas Stream (Cross-Stream Team Tagging)
Ketika suatu pekerjaan dibuat dengan tipe **`Tim`** dan ditandai (*tagged*) anggota tim dari stream yang sama maupun stream yang berbeda:
1. **Muncul Otomatis di "Pekerjaan Saya" (`my-tasks`)**: Fungsi `renderMyTasks()` memfilter pekerjaan yang mana `currentUser` bertindak sebagai PIC Utama (`isUserPicOrOwner`) maupun Anggota Tim (`isUserTeamMember`). Tampilan menu ini menggunakan format tabel konsisten yang sama dengan menu *Kelola Pekerjaan* (kolom Nama Pekerjaan, Stream, PIC, Progress, Status, dan Aksi).
2. **Badge Penanda Peran & Filter Cepat**: Pada baris tabel di menu *Pekerjaan Saya*, ditampilkan badge peran `👤 PIC Utama` atau `👥 Anggota Tim`, badge stream asalnya, serta filter pencarian instan dan dropdown stream.
3. **Izin Berkomentar (`canUserCommentOnTask`)**: Anggota tim yang di-tag berhak memberikan komentar/berdiskusi di modal pekerjaan meskipun pekerjaan tersebut berada di stream yang berbeda.
4. **Izin Mengedit (`canUserEditTask`)**: Anggota tim yang di-tag mendapatkan akses tombol `✏️ Edit` baik dari tabel baris *Pekerjaan Saya* maupun dari popup modal detail untuk memperbarui milestone, progres, dan deskripsi.
5. **Ceklis Milestone Interaktif**: Anggota tim dapat mencentang/menonaktifkan milestone tahapan kerja langsung dari modal detail untuk memperbarui progres pekerjaan secara instan.
6. **Agregasi Kolom & Wadah Dashboard Multistream**: Fungsi `renderDashboard()`, `getLaneTasks()`, dan `renderStreamFilteredList()` menggunakan `getTaskStreams(task)` dan `isTaskInStream(task, stream)`. Suatu pekerjaan tim otomatis terhitung dan muncul pada kolom dashboard serta wadah status stream asal maupun seluruh stream dari anggota tim yang di-tag (misal: pekerjaan stream Emas yang men-tag anggota Bauksit dan Geoteknik akan terhitung dan muncul di kolom wadah status Emas, Bauksit, dan Geoteknik dengan label `👥 Tim (Emas)`).

---

## 9. SISTEM MULTIBAHASA (i18n)

Penerjemahan diatur dalam [lang.js](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/lang.js).

### Cara Menambahkan Label Bahasa Baru:
1. Buka [lang.js](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/lang.js).
2. Tambahkan key pada objek `id` dan `en`:
   ```javascript
   id: {
     my_new_key: "Teks Bahasa Indonesia"
   },
   en: {
     my_new_key: "English Text"
   }
   ```
3. Pada [index.html](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/index.html), gunakan atribut HTML:
   - Untuk konten teks: `<span data-i18n="my_new_key">Fallback Teks</span>`
   - Untuk placeholder input: `<input data-i18n-ph="my_new_key" placeholder="..." />`
4. Pada [app.js](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/app.js) gunakan fungsi pembantu:
   ```javascript
   const label = translateStr('my_new_key');
   ```

---

## 10. DESIGN SYSTEM & CSS STYLING

Semua aturan visual diatur dalam [style.css](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/style.css).

### CSS Custom Properties Utama:
```css
:root {
  --bg-body: #0b0f17;
  --bg-card: rgba(18, 24, 38, 0.7);
  --bg-hover: rgba(255, 255, 255, 0.05);
  --border-color: rgba(255, 255, 255, 0.08);
  --text-primary: #f8fafc;
  --text-secondary: #94a3b8;
  --text-muted: #64748b;
  --brand-primary: #6366f1;

  /* Status Colors */
  --status-plan: #a855f7;
  --status-progress: #3b82f6;
  --status-review: #f59e0b;
  --status-done: #10b981;
  --status-delay: #ef4444;
}
```

### Tips UI / Styling:
- Selalu gunakan `var(--border-color)` dan `var(--bg-card)` untuk mempertahankan tema *Dark Glassmorphism*.
- Untuk status badge darurat atau tombol aksi, manfaatkan kelas pendukung seperti `.sm-badge-overdue` atau `.priority-kritis`.

---

## 11. MODUL AI ASSISTANT (DARO)

Asisten AI DARO ([ai-assistant.js](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/ai-assistant.js) & [ai-assistant.css](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/ai-assistant.css)) adalah fitur opsional *voice-interactive assistant* dengan model maskot 3D.

### Status Saat Ini:
> [!NOTE]
> Modul DARO **dinonaktifkan** atas permintaan pengguna agar tampilan antarmuka lebih bersih dan fokus pada alur kerja data.

### Cara Mengaktifkan Kembali (Jika Dibutuhkan):
1. Buka [index.html](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/index.html):
   - Hapus tanda komentar pada baris stylesheet:
     ```html
     <link rel="stylesheet" href="ai-assistant.css" />
     ```
   - Hapus tanda komentar pada baris script:
     ```html
     <script src="ai-assistant.js"></script>
     ```
2. Buka [ai-assistant.js](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/ai-assistant.js) baris terakhir, aktifkan event listener:
   ```javascript
   document.addEventListener('DOMContentLoaded', () => { AI_ASSISTANT.init(); });
   ```

---

## 12. PANDUAN PENGEMBANGAN LANJUTAN (HOW-TO / BEST PRACTICES)

### A. Menambahkan Kolom / Atribut Baru pada Entitas Pekerjaan (Task)
1. **HTML Form**: Tambahkan elemen `<input>` atau `<select>` pada `#form-add-task` di [index.html](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/index.html).
2. **Handle Submit**: Di `handleAddTask(e)` pada [app.js](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/app.js), ambil nilai input dan masukkan ke objek `newTask` serta update `db.tasks[index]` saat mode edit.
3. **Detail Modal**: Tambahkan representasi visual atribut baru tersebut di fungsi `openTaskDetail(id)` pada [app.js](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/app.js).
4. **Edit Form**: Di fungsi `editTask(id)`, isi nilai input form saat pengguna memilih edit pekerjaan.

### B. Menambahkan Stream Baru ke Sistem
Jika di kemudian hari ada stream eksplorasi tambahan (misal: *Batubara* atau *Nikel Sulfida*):
1. Tambahkan nama stream pada array:
   - `const streams = ["Nikel", "Emas", "Bauksit", "Geoteknik", "GGD", "StreamBaru"];` di [app.js](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/app.js).
2. Tambahkan variabel warna di `:root` pada [style.css](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/style.css).
3. Tambahkan `<option>` pada elemen `<select id="task-stream">` dan filter-filter di [index.html](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/index.html).
4. Daftarkan teks label terjemahan di [lang.js](file:///e:/2026/app/02.%20App%20Fix/Dashboard%20MRD-MRE%20ANTAM%20v3/lang.js).

### C. Validasi Sintaks Sebelum Commit
Sebelum melakukan commit ke repository Git, pastikan seluruh kode JavaScript lulus uji sintaks:
```bash
node -c server.js app.js lang.js ai-assistant.js
```

---

*Dokumen ini diperbarui secara resmi untuk ANTAM MRD-MRE Dashboard v3.0. Untuk kendala teknis atau pertanyaan pengembangan lebih lanjut, silakan hubungi tim pengembang aplikasi.*
