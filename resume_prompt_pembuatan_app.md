# 📋 Resume Prompt Pembuatan Aplikasi
## Dashboard MRD-MRE ANTAM v3

> **Aplikasi:** Dashboard Pekerjaan Terpadu MRD-MRE PT ANTAM Tbk  
> **Versi:** 3.0.0  
> **Stack:** Node.js + Express, Vanilla HTML/CSS/JS, Google Gemini AI  
> **Pengembang:** Juki Sembada (Mine Strategic Senior Engineer 2)  
> **Periode:** Juni – Juli 2026

---

## 🏗️ Arsitektur Aplikasi

```mermaid
graph TB
    A["🌐 Browser Client"] -->|HTTP| B["⚙️ Node.js Express Server"]
    B -->|Read/Write| C["📁 data/users.json"]
    B -->|Read/Write| D["📁 data/tasks.json"]
    B -->|Read/Write| E["📁 data/password-requests.json"]
    B -->|API Proxy| F["🤖 Google Gemini AI"]
    
    A --> G["📄 index.html"]
    A --> H["🎨 style.css + ai-assistant.css"]
    A --> I["⚡ app.js (106KB)"]
    A --> J["🌍 lang.js (i18n)"]
    A --> K["🤖 ai-assistant.js"]
    
    style B fill:#ffd700,color:#000
    style F fill:#4285f4,color:#fff
```

---

## 📝 Daftar Prompt Pengembangan (15 Fase)

### Fase 1: 🏗️ Inisiasi Project & Dashboard UI
> **Prompt:**
> *"Buatkan dashboard pekerjaan untuk divisi MRD-MRE PT ANTAM dengan 4 stream: Nikel, Emas, Bauksit, Geoteknik. Dashboard harus menampilkan stat cards per stream, kolom pekerjaan per stream, dan navigasi sidebar. Gunakan desain dark mode premium dengan warna emas ANTAM. Font Inter dan Plus Jakarta Sans."*

**Hasil:**
- `index.html` — Struktur halaman lengkap (splash screen, auth page, dashboard)
- `style.css` — 70KB CSS dengan dark/light mode, glassmorphism, gradients
- `app.js` — Logika aplikasi awal

**File yang dibuat:** `index.html`, `style.css`, `app.js`

---

### Fase 2: 🔐 Sistem Autentikasi (Login & Register)
> **Prompt:**
> *"Tambahkan sistem login dan registrasi. User harus menggunakan email korporat @antam.com. Registrasi memerlukan approval dari Superadmin. Buat halaman auth dengan tab Masuk/Daftar, validasi email domain, pilihan stream saat register, dan session management via localStorage."*

**Hasil:**
- Halaman auth 2-panel (branding kiri, form kanan)
- Tab switcher Masuk/Daftar dengan slider animasi
- Validasi email domain `@antam.com`
- Stream selector visual (bukan dropdown biasa)
- Session persistence via `localStorage`

---

### Fase 3: 📋 CRUD Pekerjaan & Task Management
> **Prompt:**
> *"Buat fitur lengkap untuk menambah, mengedit, dan menghapus pekerjaan. Form input harus mencakup: nama pekerjaan, deskripsi, stream, status (Perencanaan/Berjalan/Review/Selesai/Tertunda), lokasi, prioritas, tanggal mulai & selesai, progress slider, dan milestone. Tambahkan juga jenis pekerjaan (Individu/Tim) dan kategori (KPI/Non-KPI)."*

**Hasil:**
- Form tambah pekerjaan dengan 4 card section
- Jenis pekerjaan toggle: Individu ↔ Tim
- Kategori toggle: KPI ↔ Non-KPI
- Progress slider 0-100% dengan label
- Milestone/tahapan dinamis (add/remove)
- Modal detail pekerjaan
- Konfirmasi hapus dengan modal

---

### Fase 4: 👥 Kolaborasi Tim & Multi-PIC
> **Prompt:**
> *"Ketika jenis pekerjaan 'Tim' dipilih, tampilkan panel anggota tim. User bisa memilih anggota dari daftar pengguna terdaftar. Tambahkan filter stream dan search untuk memudahkan pemilihan. Tampilkan selected members dengan chips yang bisa di-remove."*

**Hasil:**
- Panel team members (muncul saat mode Tim)
- Filter stream buttons (Semua/Nikel/Emas/Bauksit/Geoteknik)
- Search box untuk cari anggota
- Selected members chips dengan tombol hapus
- Data anggota tersimpan dalam task

---

### Fase 5: 🖥️ Backend Server (Node.js + Express)
> **Prompt:**
> *"Data user dan task disimpan di localStorage — ini hilang jika buka browser lain. Buatkan mini backend server Node.js Express yang menyimpan data ke file JSON (data/users.json, data/tasks.json). Server harus menyajikan file statis dan menyediakan REST API: GET/POST /api/users, GET/POST /api/tasks. Tetap fallback ke localStorage jika server offline."*

**Hasil:**
- `server.js` — Express server dengan API endpoints
- `package.json` — Dependencies (express, nodemailer, @google/generative-ai)
- Dual-mode: Server mode (HTTP) & Local mode (file://)
- Auto-seed Superadmin saat server start
- Indikator status server di topbar (hijau = File Server, kuning = Mode Lokal)

**File yang dibuat:** `server.js`, `package.json`, `data/users.json`, `data/tasks.json`

---

### Fase 6: 🔐 Kelola User (Superadmin Panel)
> **Prompt:**
> *"Buat panel 'Kelola User' khusus Superadmin. Superadmin bisa: tambah user baru langsung, edit data user, approve/reject registrasi, hapus user, dan assign role. Tambahkan search & filter stream di tabel user. Proteksi: superadmin tidak bisa dihapus atau diubah role-nya."*

**Hasil:**
- Section User Management dengan tabel lengkap
- Modal Tambah/Edit User
- Toggle approve/reject user
- Role management (User/Superadmin)
- Search & filter stream
- Proteksi akun superadmin

---

### Fase 7: 🛡️ Backup & Restore
> **Prompt:**
> *"Tambahkan fitur Backup & Restore untuk Superadmin. Fitur: backup manual (download JSON), auto-backup harian jam 16:30, countdown timer ke backup berikutnya, restore dari file JSON dengan konfirmasi modal, riwayat backup, dan link ke SharePoint ANTAM untuk upload manual."*

**Hasil:**
- Download backup JSON (tasks + users + metadata)
- Auto-backup countdown timer (jam/menit/detik)
- Restore dari file JSON upload
- Modal konfirmasi restore dengan warning
- Riwayat backup log
- Link ke folder SharePoint korporat

---

### Fase 8: 🤖 AI Assistant (DARO)
> **Prompt:**
> *"Integrasikan Asisten AI bernama DARO menggunakan Google Gemini API. DARO harus bisa: menganalisis data dashboard, menjawab pertanyaan tentang pekerjaan, menerima upload gambar untuk analisis, text-to-speech dengan lipsync animasi pada mascot, voice input (speech recognition), dan wake word detection 'DARO'. Tampilkan sebagai floating chat panel."*

**Hasil:**
- `ai-assistant.js` — Module IIFE 659 baris
- `ai-assistant.css` — Styling chat panel premium
- Floating button dengan mascot 3D (perspective, mouse tracking)
- Chat panel slide-in dengan header, body, input area
- Suggestion buttons untuk quick questions
- Image upload + preview
- TTS dengan Web Speech API + SVG lipsync
- Voice input via SpeechRecognition API
- Wake word detection ("Daro", "Dara", "Daru")
- Dashboard context builder (inject data ke Gemini prompt)
- Riwayat chat persistent

**File yang dibuat:** `ai-assistant.js`, `ai-assistant.css`, `assets/AI/DARO AI.png`

---

### Fase 9: 🔄 Realtime Data Sync
> **Prompt:**
> *"Buat sistem polling realtime agar dashboard update otomatis saat data berubah dari tab/browser lain. Gunakan mekanisme data version — server menyimpan timestamp setiap write, client poll endpoint /api/data-version setiap 3 detik. Jika version berubah, re-fetch semua data dan re-render view aktif."*

**Hasil:**
- Endpoint `GET /api/data-version` di server
- Polling interval 3 detik
- Auto-refresh data + re-render active view
- Sync version setelah write sendiri (hindari double fetch)
- Stop polling saat logout

---

### Fase 10: 🌍 Bilingual (Bahasa Indonesia & English)
> **Prompt:**
> *"Tambahkan dukungan bahasa Indonesia dan English. Buat file lang.js dengan dictionary i18n. Gunakan atribut data-i18n di HTML elements. Tambahkan language switcher dropdown (ID/EN) di topbar. Semua teks statis harus bisa diterjemahkan termasuk: menu, form labels, placeholders, button text, error messages, status, dan empty states."*

**Hasil:**
- `lang.js` — 401 baris, 176+ translation keys per bahasa
- Atribut `data-i18n` dan `data-i18n-ph` di HTML
- Language switcher di topbar (🇮🇩 ID / 🇬🇧 EN)
- `translateStr()` function untuk JS dynamic strings
- Persist preferensi bahasa di localStorage

**File yang dibuat:** `lang.js`

---

### Fase 11: 🌗 Dark/Light Mode
> **Prompt:**
> *"Tambahkan theme switcher dark/light mode. Gunakan CSS custom properties untuk semua warna. Default dark mode. Tombol toggle di topbar dengan ikon 🌙/☀️. Simpan preferensi di localStorage."*

**Hasil:**
- CSS variables untuk 2 tema
- `data-theme` attribute di `<html>`
- Toggle button dengan animasi smooth
- Persist preferensi tema

---

### Fase 12: 📜 Audit Log
> **Prompt:**
> *"Tambahkan fitur Audit Log untuk Superadmin. Setiap aksi penting (tambah/edit/hapus pekerjaan, approve user, dll) harus dicatat dengan: waktu, user (who), aksi (what), dan detail. Tampilkan dalam tabel dengan search filter. Buat bisa di-clear oleh superadmin."*

**Hasil:**
- Section Audit Log (Superadmin only)
- Tracking: login, tambah/edit/hapus task, approve user, dll
- Tabel dengan kolom: Waktu, User, Aksi, Detail
- Search filter aktivitas
- Clear log button

---

### Fase 13: 🔑 Forgot Password (Manual Recovery)
> **Prompt:**
> *"SMTP port diblokir di hosting cloud. Ubah fitur 'Lupa Password' dari automated email ke manual workflow: user submit permintaan → tersimpan di queue → Superadmin buka modal 'Permintaan Password' → klik tombol 'Kirim via Outlook' (membuka mailto: link dengan password pre-filled). Superadmin bisa mark-as-done setelah mengirim."*

**Hasil:**
- Endpoint `POST /api/forgot-password` — simpan request
- Endpoint `GET /api/password-requests` — list requests (Superadmin)
- Endpoint `DELETE /api/password-requests/:id` — mark done
- Modal permintaan password di panel Kelola User
- Mailto link ke Outlook dengan subject & body pre-filled
- Badge count notifikasi di button
- `data/password-requests.json`

---

### Fase 14: 📊 Daftar PIC & Stream Filter
> **Prompt:**
> *"Buat halaman Daftar PIC yang menampilkan seluruh pengguna terdaftar dalam format tabel dengan stats summary per stream. Tambahkan search & filter. Buat juga view Stream Filter — ketika user klik stream di sidebar, tampilkan semua pekerjaan stream tersebut dalam 2 mode: Tabel & Kartu."*

**Hasil:**
- Section PIC List dengan stats row (summary per stream)
- Tabel PIC: nama, stream, jabatan, email, jumlah pekerjaan, aksi
- Stream Filter section dengan 2 view modes:
  - 📋 Tabel — kompak, data-dense
  - 🗂️ Kartu — visual, card-based
- Toggle view button

---

### Fase 15: 🏢 Branding & Polish
> **Prompt:**
> *"Tambahkan logo Danantara Indonesia dan ANTAM di topbar. Rename 'Mining Production Dashboard' menjadi 'Reconciliation Dashboard'. Update branding di semua file. Push ke GitHub."*

**Hasil:**
- Logo Danantara Indonesia + ANTAM di topbar
- Branding konsisten di seluruh aplikasi
- Splash screen dengan logo ring animation
- GitHub repository sync

---

## 📊 Statistik Kode Akhir

| File | Ukuran | Baris | Fungsi |
|------|--------|-------|--------|
| `index.html` | 66 KB | 1,268 | Struktur UI, modals, sections |
| `style.css` | 70 KB | ~3,500 | CSS design system, dark/light |
| `app.js` | 106 KB | 2,629 | Business logic utama |
| `ai-assistant.js` | 28 KB | 659 | DARO AI module |
| `ai-assistant.css` | 14 KB | ~600 | Styling AI chat panel |
| `lang.js` | 15 KB | 401 | Bilingual translations |
| `server.js` | 14 KB | 359 | Backend Express server |
| **Total** | **~313 KB** | **~9,416** | — |

---

## 🔑 Template Standar Prompt

Berdasarkan pola pengembangan di atas, berikut formula ideal untuk prompt selanjutnya:

```
[Konteks Aplikasi] + [Tujuan/Objektif] + [Spesifikasi Teknis] + [Kriteria Sukses]
```

### Contoh Format:

#### 🎨 Untuk UI/Layout:
> *"Pada Dashboard MRD-MRE ANTAM v3, tambahkan [komponen baru] di [lokasi]. Komponen harus [spesifikasi visual]. Gunakan class naming convention yang sudah ada di style.css. File yang perlu diubah: index.html, style.css."*

#### ⚡ Untuk Logika/Fitur:
> *"Di app.js, implementasikan fitur [nama fitur]. Fitur ini harus: [requirement 1], [requirement 2]. Data disimpan ke server via API /api/[endpoint]. Pastikan fallback ke localStorage jika server offline. Tambahkan audit log untuk setiap aksi."*

#### 🐛 Untuk Debug:
> *"[Nama fitur] tidak berfungsi dengan benar. Gejala: [deskripsi masalah]. Yang diharapkan: [expected behavior]. File terkait: [daftar file]. Console error: [error message jika ada]."*

#### 🌍 Untuk Bilingual:
> *"Tambahkan terjemahan untuk fitur [nama fitur] baru di lang.js. Key format: [prefix]_[nama]. Pastikan semua teks di HTML menggunakan data-i18n dan teks dinamis di JS menggunakan translateStr()."*

---

> [!TIP]
> **Kunci sukses:** Selalu sebutkan nama file yang perlu diubah dan referensikan pattern/konvensi yang sudah ada dalam kode. Semakin spesifik prompt, semakin presisi hasilnya.
