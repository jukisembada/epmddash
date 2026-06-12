# Manajemen User Berbasis File Server

## Deskripsi

Saat ini, data user disimpan di `localStorage` browser — artinya data **hilang jika dibuka di browser/device berbeda**. Permintaan ini adalah membuat **file JSON sebagai "database" user** yang tersimpan di server (di folder `data/`) sehingga semua user yang ditambahkan superadmin dapat **persisten dan dibagikan** ke semua orang yang mengakses dashboard.

Karena project ini adalah **pure HTML + JS** (tanpa framework backend), kita perlu menambahkan **mini backend server** (Node.js Express) yang:
1. Menyajikan file HTML/JS/CSS (menggantikan buka langsung via `file://`)
2. Menyediakan REST API endpoint untuk **baca/tulis** file `data/users.json`
3. Berjalan sebagai proses lokal yang mudah dijalankan

---

## User Review Required

> [!IMPORTANT]
> **Pendekatan "Server Lokal"**: Karena ini adalah file statis, kita **tidak bisa langsung menulis ke file dari browser** tanpa backend. Solusi yang diusulkan adalah menambahkan **server Node.js Express ringan** yang berjalan di mesin/server yang menyimpan project ini. Semua user yang mengakses dashboard harus membuka URL dari server tersebut (bukan `file://`).

> [!WARNING]
> **Migrasi dari localStorage**: Data user yang saat ini tersimpan di localStorage browser **tidak akan otomatis dimigrasikan**. Superadmin perlu menambahkan ulang user jika diperlukan. Namun, data superadmin di `data/users.json` akan selalu tersedia.

---

## Open Questions

> [!IMPORTANT]
> **Pertanyaan 1**: Apakah Node.js sudah tersedia di mesin/server yang akan menjalankan aplikasi ini? (Ini diperlukan untuk server Express)
>
> **Pertanyaan 2**: Di port berapa server harus berjalan? (Default: `3000`)
>
> **Pertanyaan 3**: Apakah data tasks juga perlu disimpan ke file server (bukan localStorage)?

---

## Proposed Changes

### Komponen 1: Database File

#### [NEW] `data/users.json`
File JSON yang menjadi "database" pengguna. Berisi array user dengan field: `name`, `email`, `position`, `stream`, `password`, `role`, `approved`.
- Superadmin di-seed dari file ini secara otomatis
- Superadmin dapat **tambah**, **approve**, **edit**, dan **hapus** user via UI

---

### Komponen 2: Backend Server (Node.js Express)

#### [NEW] `server.js`
Server Express minimal yang:
- Menyajikan seluruh file statis (HTML/CSS/JS) dari folder project
- Menyediakan endpoint API:
  - `GET /api/users` — baca `data/users.json`
  - `POST /api/users` — tulis ulang seluruh `data/users.json`
  - `GET /api/health` — cek status server
- Menggunakan **no external auth** (keamanan dijaga di layer aplikasi JS)

#### [NEW] `package.json`
Config npm dengan dependency `express` dan script `npm start` untuk menjalankan server.

#### [NEW] `.gitignore` (opsional)
Mengecualikan `node_modules/`.

---

### Komponen 3: Perubahan `app.js`

#### [MODIFY] `app.js`

**Perubahan utama:**
1. **Ganti `saveToStorage("users", ...)` → `saveUsersToServer(...)`** — fungsi baru yang melakukan `POST /api/users`
2. **Ganti `db.users = JSON.parse(localStorage...)` → `loadUsersFromServer()`** — fetch dari `GET /api/users` saat startup
3. **Tambah fungsi User Management oleh Superadmin**:
   - `openAddUserModal()` — modal untuk tambah user baru oleh superadmin (tanpa melalui register publik)
   - `handleAddUserBySuperadmin()` — validasi + simpan ke server
   - `openEditUserModal(email)` — edit data user
   - `handleEditUser()` — update user di server
4. **Tetap fallback ke localStorage** jika server tidak tersedia (mode offline)
5. **Indikator koneksi server** di UI (hijau = terhubung ke server, kuning = mode offline)

---

### Komponen 4: Perubahan `index.html`

#### [MODIFY] `index.html`

1. **Tambah nav item "Kelola User"** — hanya terlihat untuk superadmin (`nav-item-superadmin`)
2. **Tambah section `section-user-management`** — tabel user dengan tombol:
   - ✏️ Edit user
   - ✅/❌ Toggle approved
   - 🗑️ Hapus user
   - ➕ Tambah User (tombol besar di header section)
3. **Tambah modal "Tambah User"** — form untuk superadmin menambah user langsung (nama, email, jabatan, stream, password, role)
4. **Tambah modal "Edit User"** — edit data user yang sudah ada
5. **Tambah indikator status server** di topbar (dot hijau/kuning)

---

## Verification Plan

### Automated Tests
- Jalankan `node server.js` dan verifikasi `http://localhost:3000` dapat diakses
- Test `GET /api/users` mengembalikan data dari `data/users.json`
- Test `POST /api/users` menyimpan user baru ke file

### Manual Verification
1. Login sebagai superadmin → menu "Kelola User" muncul
2. Tambah user baru via modal → muncul di tabel dan tersimpan di `data/users.json`
3. Buka browser lain / incognito → user yang ditambahkan masih ada (persisten dari file)
4. Edit dan hapus user → perubahan tersimpan ke file server
5. Approve user → status berubah di file

