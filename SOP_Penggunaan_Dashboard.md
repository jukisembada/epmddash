# STANDAR OPERASIONAL PROSEDUR (SOP)
**PENGGUNAAN APLIKASI DASHBOARD MRD-MRE PT ANTAM Tbk**

---

## 1. TUJUAN
SOP ini bertujuan untuk memberikan panduan standar dan sistematis mengenai cara penggunaan "Dashboard Pemantauan Pekerjaan Terpadu MRD-MRE" agar seluruh pengguna (baik level Staf/User maupun Superadmin) dapat mengoperasikan sistem secara efektif, efisien, dan aman.

## 2. RUANG LINGKUP
Panduan ini mencakup seluruh fungsionalitas aplikasi, mulai dari pendaftaran akun, manajemen pekerjaan (Task Management), pemantauan *stream* kerja (Nikel, Emas, Bauksit, Geoteknik), hingga fungsi administratif khusus Superadmin (Kelola Akun, Backup Data, dan Audit Log).

---

## 3. PANDUAN PENGGUNA UMUM (USER / PIC)

### 3.1. Pendaftaran dan Login
1. **Registrasi Akun Baru:**
   * Buka tautan/URL aplikasi Dashboard MRD-MRE.
   * Pada halaman login, klik **"Belum punya akun? Daftar"**.
   * Isi nama lengkap, posisi/jabatan, email korporat (wajib menggunakan domain `@antam.com`), *stream* kerja, dan password.
   * Klik **"Kirim Approval ke Superadmin"**.
   * *Catatan: Anda baru bisa login setelah Superadmin menyetujui (approve) pendaftaran Anda.*

2. **Login ke Sistem:**
   * Masukkan email korporat dan password Anda pada form Login.
   * Klik **"Masuk"**. 
   * Anda akan langsung diarahkan ke halaman Dashboard utama.

3. **Lupa Password:**
   * Di halaman login, klik **"Lupa Password?"**.
   * Masukkan email korporat Anda dan klik **"Kirim Password"**.
   * Sistem akan mengirimkan notifikasi kepada Superadmin. Mohon tunggu, Superadmin akan mengirimkan detail password Anda secara manual melalui email korporat (Outlook).

### 3.2. Manajemen Pekerjaan (Task Management)
1. **Melihat Dashboard:**
   * Buka menu **"Dashboard"** (navigasi kiri).
   * Halaman ini menampilkan ringkasan data berupa total pekerjaan, grafik progres, daftar pekerjaan dengan tenggat waktu terdekat (*Deadline*), serta performa tiap *stream* (Nikel, Emas, dll).

2. **Menambah Pekerjaan Baru:**
   * Buka menu **"Tambah Pekerjaan"**.
   * Isi form dengan lengkap:
     * **Kategori Pekerjaan:** Pilih KPI (Target Kinerja Utama) atau Non-KPI (Tugas Rutin).
     * **Judul Pekerjaan & Deskripsi.**
     * **Stream & Lokasi Area.**
     * **Prioritas:** Normal, Tinggi, atau Mendesak.
     * **Deadline & Target Selesai (%).**
     * **Anggota Tim:** Jika pekerjaan dikerjakan lebih dari satu orang, Anda bisa menambahkan PIC lain dari daftar pengguna.
   * Klik **"Simpan Pekerjaan"**.

3. **Memperbarui Status Pekerjaan Saya:**
   * Buka menu **"Pekerjaan Saya"**. Di sini hanya akan tampil pekerjaan yang ditugaskan kepada Anda.
   * Klik tombol **"Update"** (ikon pensil/edit) pada pekerjaan yang ingin diperbarui.
   * Anda dapat memperbarui progres (persentase) atau status (Perencanaan, Sedang Berjalan, Review, Selesai).

4. **Melihat Daftar PIC:**
   * Buka menu **"Daftar PIC"** untuk melihat direktori kontak seluruh tim MRD-MRE yang terdaftar di dalam sistem beserta *stream* kerja mereka.

---

## 4. PANDUAN ADMINISTRATOR (SUPERADMIN)

Superadmin memiliki hak akses penuh terhadap seluruh fitur sistem, ditambah dengan menu administratif khusus.

### 4.1. Kelola User (User Management)
1. **Approve Pengguna Baru:**
   * Buka menu **"Kelola User"**.
   * Cari pengguna dengan label **"⏳ Pending"**.
   * Klik tombol **"✓ Approve"** untuk mengaktifkan akun pengguna tersebut sehingga mereka bisa login.

2. **Menangani Permintaan Lupa Password:**
   * Pada menu **"Kelola User"**, perhatikan tombol **"🔑 Permintaan Password"** di sudut kanan atas. Jika ada angka merah (badge), berarti ada user yang meminta reset/lupa password.
   * Klik tombol tersebut. Akan muncul pop-up daftar permintaan.
   * Klik tombol **"📧 Kirim via Outlook"** pada baris nama user.
   * Aplikasi Outlook Anda akan otomatis terbuka dengan draf email yang sudah berisi narasi dan password user terkait.
   * Klik **Send** di Outlook. Permintaan tersebut akan otomatis hilang dari sistem antrean Dashboard.

3. **Edit / Hapus Pengguna:**
   * Pada tabel **"Kelola User"**, klik **"✏️ Edit"** untuk merubah data pengguna (Nama, Posisi, Stream, atau mempromosikan menjadi Superadmin).
   * Klik **"🗑️ Hapus"** untuk menghapus akun karyawan yang sudah resign atau pindah departemen.

### 4.2. Kelola Semua Pekerjaan
1. Buka menu **"Kelola Pekerjaan"**.
2. Berbeda dengan menu "Pekerjaan Saya", menu ini memungkinkan Superadmin untuk melihat, memonitor, mengedit, dan menghapus **seluruh** pekerjaan dari semua *stream* dan dari semua pengguna.

### 4.3. Pemeliharaan Sistem (Backup & Restore)
1. **Backup Data:**
   * Buka menu **"Backup & Restore"**.
   * Klik **"⬇️ Backup Seluruh Data Sekarang"**.
   * Sistem akan mengunduh sebuah file `.zip` (berisi data Users, Tasks, dan Audit Log). Simpan file ini dengan baik di komputer lokal / cloud perusahaan sebagai cadangan rutin (disarankan dilakukan minimal 1x Seminggu).

2. **Restore Data:**
   * Jika terjadi kerusakan data/hilang, klik **"Pilih File Backup (.zip)"** pada menu yang sama.
   * Masukkan file `.zip` hasil backup sebelumnya.
   * Klik **"🔄 Restore Data Sekarang"**. *Peringatan: Proses ini akan menimpa seluruh data yang ada saat ini dengan data dari file backup.*

### 4.4. Audit Log (Keamanan & Pelacakan)
1. Buka menu **"Audit Log"**.
2. Halaman ini mencatat setiap aktivitas kritikal di dalam sistem (seperti login, penambahan user, hapus tugas, dll) secara *real-time*.
3. Superadmin dapat melacak *Siapa* yang melakukan perubahan, *Kapan* perubahan terjadi, dan *Apa* perubahan yang dilakukan, guna memastikan akuntabilitas operasional.

---

## 5. PENUTUP
Dengan dilaksanakannya Standar Operasional Prosedur ini secara konsisten, diharapkan pemantauan operasional dan pengelolaan tugas (KPI) pada tim MRD-MRE PT ANTAM Tbk dapat berjalan secara transparan, aman, dan mudah dievaluasi. Jika terdapat kendala teknis *error* pada sistem, segera laporkan ke tim IT / Pengembang Sistem.

*Dibuat untuk: Internal PT ANTAM Tbk (MRD-MRE)*
