const fs = require('fs');

let html = fs.readFileSync('index.html', 'utf8');

// Auth page
html = html.replace(/>Masuk<\/button>/g, ' data-i18n="auth_login_tab">Masuk</button>');
html = html.replace(/>Daftar<\/button>/g, ' data-i18n="auth_register_tab">Daftar</button>');
html = html.replace(/<h1 class="auth-headline">Dashboard<br \/>Pekerjaan<br \/><em>Terpadu<\/em><\/h1>/g, '<h1 class="auth-headline" data-i18n="auth_headline">Dashboard<br />Pekerjaan<br /><em>Terpadu</em></h1>');
html = html.replace(/<p class="auth-desc">Pantau dan kelola pekerjaan lintas stream Nikel, Emas, Bauksit, dan Geoteknik dalam satu\s*platform\s*terintegrasi\.<\/p>/g, '<p class="auth-desc" data-i18n="auth_desc">Pantau dan kelola pekerjaan lintas stream Nikel, Emas, Bauksit, dan Geoteknik dalam satu platform terintegrasi.</p>');
html = html.replace(/<label class="form-label">Email Korporat<\/label>/g, '<label class="form-label" data-i18n="lbl_email">Email Korporat</label>');
html = html.replace(/<label class="form-label">Password<\/label>/g, '<label class="form-label" data-i18n="lbl_password">Password</label>');
html = html.replace(/<span>Masuk<\/span>/g, '<span data-i18n="btn_login">Masuk</span>');
html = html.replace(/Belum punya akun\? <a href="#" onclick="switchTab\('register'\)">Daftar sekarang<\/a>/g, '<span data-i18n="auth_no_account">Belum punya akun?</span> <a href="#" onclick="switchTab(\'register\')" data-i18n="auth_register_now">Daftar sekarang</a>');
html = html.replace(/<label class="form-label">Nama Lengkap<\/label>/g, '<label class="form-label" data-i18n="lbl_fullname">Nama Lengkap</label>');
html = html.replace(/<label class="form-label">Jabatan \/ Posisi<\/label>/g, '<label class="form-label" data-i18n="lbl_position">Jabatan / Posisi</label>');
html = html.replace(/<label class="form-label">Stream<\/label>/g, '<label class="form-label" data-i18n="lbl_stream">Stream</label>');
html = html.replace(/<span>Kirim Approval ke Superadmin<\/span>/g, '<span data-i18n="btn_register">Kirim Approval ke Superadmin</span>');
html = html.replace(/Sudah punya akun\? <a href="#" onclick="switchTab\('login'\)">Masuk<\/a>/g, '<span data-i18n="auth_has_account">Sudah punya akun?</span> <a href="#" onclick="switchTab(\'login\')" data-i18n="auth_login_now">Masuk</a>');
html = html.replace(/placeholder="nama@antam.com"/g, 'placeholder="nama@antam.com" data-i18n-ph="ph_email"');
html = html.replace(/placeholder="Masukkan password"/g, 'placeholder="Masukkan password" data-i18n-ph="ph_pass_login"');
html = html.replace(/placeholder="Minimal 6 karakter"/g, 'placeholder="Minimal 6 karakter" data-i18n-ph="ph_pass_reg"');
html = html.replace(/placeholder="Nama lengkap"/g, 'placeholder="Nama lengkap" data-i18n-ph="ph_fullname"');
html = html.replace(/placeholder="Contoh: Geologist"/g, 'placeholder="Contoh: Geologist" data-i18n-ph="ph_position"');

// Form Tasks
html = html.replace(/📋 Informasi Pekerjaan/g, '<span data-i18n="lbl_job_info">📋 Informasi Pekerjaan</span>');
html = html.replace(/Nama Pekerjaan <span/g, '<span data-i18n="lbl_job_name">Nama Pekerjaan</span> <span');
html = html.replace(/placeholder="Contoh: Survei Geologi Area X"/g, 'placeholder="Contoh: Survei Geologi Area X" data-i18n-ph="ph_job_name"');
html = html.replace(/Deskripsi Pekerjaan <span/g, '<span data-i18n="lbl_job_desc">Deskripsi Pekerjaan</span> <span');
html = html.replace(/placeholder="Jelaskan detail pekerjaan yang dilakukan..."/g, 'placeholder="Jelaskan detail pekerjaan yang dilakukan..." data-i18n-ph="ph_job_desc"');
html = html.replace(/Jenis Pekerjaan <span/g, '<span data-i18n="lbl_job_type">Jenis Pekerjaan</span> <span');
html = html.replace(/<span class="job-type-label">Individu<\/span>/g, '<span class="job-type-label" data-i18n="lbl_individual">Individu</span>');
html = html.replace(/<span class="job-type-desc">Pekerjaan dikelola sendiri<\/span>/g, '<span class="job-type-desc" data-i18n="desc_individual">Pekerjaan dikelola sendiri</span>');
html = html.replace(/<span class="job-type-label">Tim<\/span>/g, '<span class="job-type-label" data-i18n="lbl_team">Tim</span>');
html = html.replace(/<span class="job-type-desc">Dikerjakan bersama tim<\/span>/g, '<span class="job-type-desc" data-i18n="desc_team">Dikerjakan bersama tim</span>');
html = html.replace(/<span class="team-panel-title">👥 Anggota Tim<\/span>/g, '<span class="team-panel-title" data-i18n="lbl_team_members">👥 Anggota Tim</span>');
html = html.replace(/<span class="team-panel-hint">Tambahkan PIC tambahan dari daftar pengguna terdaftar<\/span>/g, '<span class="team-panel-hint" data-i18n="hint_team_members">Tambahkan PIC tambahan dari daftar pengguna terdaftar</span>');
html = html.replace(/Filter Stream:<\/label>/g, 'Filter Stream:</label>'.replace('Filter Stream:', '<span data-i18n="lbl_filter_stream">Filter Stream:</span>'));
html = html.replace(/>Semua<\/button>/g, ' data-i18n="btn_all">Semua</button>');
html = html.replace(/placeholder="Cari nama anggota..."/g, 'placeholder="Cari nama anggota..." data-i18n-ph="ph_search_team"');
html = html.replace(/<div class="team-selected-label">✅ Anggota Terpilih:<\/div>/g, '<div class="team-selected-label" data-i18n="lbl_selected_members">✅ Anggota Terpilih:</div>');
html = html.replace(/Status Pekerjaan <span/g, '<span data-i18n="lbl_job_status">Status Pekerjaan</span> <span');
html = html.replace(/<label class="form-label">Lokasi \/ Area<\/label>/g, '<label class="form-label" data-i18n="lbl_location">Lokasi / Area</label>');
html = html.replace(/placeholder="Contoh: Blok A, Pomalaa"/g, 'placeholder="Contoh: Blok A, Pomalaa" data-i18n-ph="ph_location"');
html = html.replace(/<label class="form-label">Prioritas<\/label>/g, '<label class="form-label" data-i18n="lbl_priority">Prioritas</label>');
html = html.replace(/>Normal<\/option>/g, ' data-i18n="opt_normal">Normal</option>');
html = html.replace(/>Tinggi<\/option>/g, ' data-i18n="opt_high">Tinggi</option>');
html = html.replace(/>Kritis<\/option>/g, ' data-i18n="opt_critical">Kritis</option>');
html = html.replace(/>Rendah<\/option>/g, ' data-i18n="opt_low">Rendah</option>');
html = html.replace(/📅 Timeline Pekerjaan<\/div>/g, '📅 Timeline Pekerjaan</div>'.replace('📅 Timeline Pekerjaan', '<span data-i18n="lbl_timeline">📅 Timeline Pekerjaan</span>'));
html = html.replace(/Tanggal Mulai <span/g, '<span data-i18n="lbl_start_date">Tanggal Mulai</span> <span');
html = html.replace(/Tanggal Selesai \(Target\) <span/g, '<span data-i18n="lbl_end_date">Tanggal Selesai (Target)</span> <span');
html = html.replace(/Progress Pekerjaan:/g, '<span data-i18n="lbl_progress">Progress Pekerjaan:</span>');
html = html.replace(/🎯 Milestone \/ Tahapan<\/span>/g, '🎯 Milestone / Tahapan</span>'.replace('🎯 Milestone / Tahapan', '<span data-i18n="lbl_milestones">🎯 Milestone / Tahapan</span>'));
html = html.replace(/\+ Tambah<\/button>/g, '+ Tambah</button>'.replace('+ Tambah', '<span data-i18n="btn_add">+ Tambah</span>'));
html = html.replace(/>Batal<\/button>/g, ' data-i18n="btn_cancel">Batal</button>');
html = html.replace(/<span id="task-submit-label">Simpan Pekerjaan<\/span>/g, '<span id="task-submit-label" data-i18n="btn_save_task">Simpan Pekerjaan</span>');

// Table & Views
html = html.replace(/📋\s*Tabel<\/button>/g, '📋 Tabel</button>'.replace('📋 Tabel', '<span data-i18n="btn_table_view">📋 Tabel</span>'));
html = html.replace(/🗂️\s*Kartu<\/button>/g, '🗂️ Kartu</button>'.replace('🗂️ Kartu', '<span data-i18n="btn_card_view">🗂️ Kartu</span>'));
html = html.replace(/<th>Pekerjaan<\/th>/g, '<th data-i18n="th_job">Pekerjaan</th>');
html = html.replace(/<th>PIC<\/th>/g, '<th data-i18n="th_pic">PIC</th>');
html = html.replace(/<th>Timeline<\/th>/g, '<th data-i18n="th_timeline">Timeline</th>');
html = html.replace(/<th>Progress & Status<\/th>/g, '<th data-i18n="th_progress_status">Progress & Status</th>');
html = html.replace(/⚠️\s*Kosongkan Semua Pekerjaan<\/button>/g, '⚠️ Kosongkan Semua Pekerjaan</button>'.replace('⚠️ Kosongkan Semua Pekerjaan', '<span data-i18n="btn_empty_tasks">⚠️ Kosongkan Semua Pekerjaan</span>'));
html = html.replace(/placeholder="Cari nama pekerjaan atau PIC..."/g, 'placeholder="Cari nama pekerjaan atau PIC..." data-i18n-ph="ph_search_manage"');
html = html.replace(/>Semua Stream<\/option>/g, ' data-i18n="opt_all_streams">Semua Stream</option>');
html = html.replace(/<th>Nama Pekerjaan<\/th>/g, '<th data-i18n="th_job_name">Nama Pekerjaan</th>');
html = html.replace(/<th>Stream<\/th>/g, '<th data-i18n="th_stream">Stream</th>');
html = html.replace(/<th>Progress<\/th>/g, '<th data-i18n="th_progress">Progress</th>');
html = html.replace(/<th>Status<\/th>/g, '<th data-i18n="th_status">Status</th>');
html = html.replace(/<th>Aksi<\/th>/g, '<th data-i18n="th_action">Aksi</th>');
html = html.replace(/placeholder="Cari nama, jabatan, atau email..."/g, 'placeholder="Cari nama, jabatan, atau email..." data-i18n-ph="ph_search_pic"');
html = html.replace(/<th>Nama PIC<\/th>/g, '<th data-i18n="th_pic_name">Nama PIC</th>');
html = html.replace(/<th>Jabatan \/ Posisi<\/th>/g, '<th data-i18n="th_position">Jabatan / Posisi</th>');
html = html.replace(/<th>Email<\/th>/g, '<th data-i18n="th_email">Email</th>');

// Backup
html = html.replace(/<span>💾 Backup Sekarang<\/span>/g, '<span data-i18n="btn_backup_now">💾 Backup Sekarang</span>');
html = html.replace(/<h3 class="backup-action-title">Upload ke SharePoint<\/h3>/g, '<h3 class="backup-action-title" data-i18n="lbl_upload_sharepoint">Upload ke SharePoint</h3>');
html = html.replace(/<p class="backup-action-desc">Download file backup JSON, lalu upload secara manual ke folder SharePoint\s*ANTAM yang telah ditentukan\.<\/p>/g, '<p class="backup-action-desc" data-i18n="desc_upload_sharepoint">Download file backup JSON, lalu upload secara manual ke folder SharePoint ANTAM yang telah ditentukan.</p>');
html = html.replace(/<span>💾 Download Backup JSON<\/span>/g, '<span data-i18n="btn_download_backup">💾 Download Backup JSON</span>');
html = html.replace(/<span>🔗 Buka Folder SharePoint<\/span>/g, '<span data-i18n="btn_open_sharepoint">🔗 Buka Folder SharePoint</span>');
html = html.replace(/<h3 class="backup-action-title">Restore dari Backup<\/h3>/g, '<h3 class="backup-action-title" data-i18n="lbl_restore">Restore dari Backup</h3>');
html = html.replace(/<p class="backup-action-desc">Upload file backup JSON yang sebelumnya didownload untuk memulihkan seluruh\s*data pekerjaan ke kondisi semula\.<\/p>/g, '<p class="backup-action-desc" data-i18n="desc_restore">Upload file backup JSON yang sebelumnya didownload untuk memulihkan seluruh data pekerjaan ke kondisi semula.</p>');
html = html.replace(/<span id="restore-file-name">📁 Pilih File Backup \(\.json\)<\/span>/g, '<span id="restore-file-name" data-i18n="btn_select_file">📁 Pilih File Backup (.json)</span>');
html = html.replace(/🔄 Restore Data Sekarang\s*<\/button>/g, '🔄 Restore Data Sekarang</button>'.replace('🔄 Restore Data Sekarang', '<span data-i18n="btn_confirm_restore">🔄 Restore Data Sekarang</span>'));
html = html.replace(/📋 Riwayat Backup<\/div>/g, '📋 Riwayat Backup</div>'.replace('📋 Riwayat Backup', '<span data-i18n="lbl_backup_history">📋 Riwayat Backup</span>'));
html = html.replace(/<p>Belum ada riwayat backup yang tercatat\.<\/p>/g, '<p data-i18n="empty_backup">Belum ada riwayat backup yang tercatat.</p>');

// Users
html = html.replace(/<span>➕ Tambah User<\/span>/g, '<span data-i18n="btn_add_user">➕ Tambah User</span>');
html = html.replace(/placeholder="Cari nama, email, atau jabatan..."/g, 'placeholder="Cari nama, email, atau jabatan..." data-i18n-ph="ph_search_user"');
html = html.replace(/<th>Pengguna<\/th>/g, '<th data-i18n="th_user">Pengguna</th>');
html = html.replace(/<th>Role<\/th>/g, '<th data-i18n="th_role">Role</th>');
html = html.replace(/<th>Terdaftar<\/th>/g, '<th data-i18n="th_registered">Terdaftar</th>');
html = html.replace(/➕\s*Tambah User Baru<\/h2>/g, '➕ Tambah User Baru</h2>'.replace('➕ Tambah User Baru', '<span data-i18n="modal_add_user">➕ Tambah User Baru</span>'));
html = html.replace(/<label class="form-label">Status Akun<\/label>/g, '<label class="form-label" data-i18n="lbl_account_status">Status Akun</label>');
html = html.replace(/>✅ Aktif \(Approved\)<\/option>/g, ' data-i18n="opt_active">✅ Aktif (Approved)</option>');
html = html.replace(/>⏳ Pending \(Belum Approved\)<\/option>/g, ' data-i18n="opt_pending">⏳ Pending (Belum Approved)</option>');
html = html.replace(/<span id="um-pass-hint" class="label-hint">\(kosongkan jika tidak ingin\s*mengubah\)<\/span>/g, '<span id="um-pass-hint" class="label-hint" data-i18n="hint_password">(kosongkan jika tidak ingin mengubah)</span>');
html = html.replace(/<span id="um-modal-submit-label">Simpan User<\/span>/g, '<span id="um-modal-submit-label" data-i18n="btn_save_user">Simpan User</span>');


fs.writeFileSync('index.html', html, 'utf8');
console.log('done');
