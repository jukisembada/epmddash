const translations = {
  id: {
    menu_label: "MENU",
    menu_dashboard: "Dashboard",
    menu_my_tasks: "Pekerjaan Saya",
    menu_add_task: "Tambah Pekerjaan",
    menu_edit_task: "Edit Pekerjaan",
    menu_manage_tasks: "Kelola Pekerjaan",
    menu_pic_list: "Daftar PIC",
    menu_backup: "Backup & Restore",
    menu_manage_user: "Kelola User",
    menu_audit_log: "Audit Log",
    menu_sm_monitoring: "Monitoring SM",
    stream_label: "STREAM",
    stream_nikel: "Nikel",
    stream_emas: "Emas",
    stream_bauksit: "Bauksit",
    stream_geoteknik: "Geoteknik",
    stream_ggd: "GGD",
    stream_management: "Management",
    btn_logout: "Keluar",

    // Dashboard Cards
    stat_nikel: "Pekerjaan Nikel",
    stat_emas: "Pekerjaan Emas",
    stat_bauksit: "Pekerjaan Bauksit",
    stat_geoteknik: "Pekerjaan Geoteknik",
    stat_ggd: "Pekerjaan GGD",
    stat_total: "Total Pekerjaan",
    stat_kritis: "Pekerjaan Kritis",
    stat_tinggi: "Pekerjaan Tinggi",

    // Status
    status_perencanaan: "📝 Perencanaan",
    status_berjalan: "🔄 Berjalan",
    status_review: "🔍 Review",
    status_selesai: "✅ Selesai",
    status_tertunda: "⏸️ Tertunda",

    // Empty States
    empty_tasks: "Belum ada pekerjaan",
    empty_lane: "Belum ada pekerjaan",
    empty_my_tasks: "Belum Ada Pekerjaan",
    empty_my_tasks_desc: "Anda belum memiliki pekerjaan pribadi maupun tim. Mulai tambahkan pekerjaan sekarang!",
    btn_add_task: "+ Tambah Pekerjaan",
    empty_stream: "Belum ada progress pekerjaan untuk stream",

    // Section Headers
    title_my_tasks: "Pekerjaan Saya",
    sub_my_tasks: "Daftar pekerjaan yang Anda kelola atau ikuti sebagai tim",
    title_add_task: "Tambah Pekerjaan",
    sub_add_task: "Input pekerjaan dan timeline progress",
    title_manage_tasks: "Kelola & Hapus Pekerjaan",
    sub_manage_tasks: "Daftar seluruh pekerjaan sistem (Mode Admin)",
    title_pic: "Daftar PIC",
    sub_pic: "Seluruh pengguna terdaftar beserta stream dan jabatan",
    title_backup: "🛡️ Backup & Restore Data",
    sub_backup: "Kelola backup data pekerjaan seluruh stream secara terpusat",
    title_user: "👥 Kelola User",
    sub_user: "Tambah, edit, approve, dan hapus akun pengguna sistem",
    title_audit: "📜 Audit Log",
    sub_audit: "Riwayat perubahan data sistem (Superadmin Only)",
    title_sm_monitoring: "⚡ Monitoring Prioritas Senior Manager",
    sub_sm_monitoring: "Pantau pekerjaan berprioritas Signifikan & Biasa lintas 5 stream",
    sm_tab_active: "🚨 Prioritas Aktif",
    sm_tab_completed: "📁 Arsip Selesai",
    sm_stat_critical: "Pekerjaan Signifikan",
    sm_stat_high: "Pekerjaan Biasa",
    sm_stat_overdue: "Melewati Deadline",
    sm_stat_near: "Mendekati Deadline (≤ 3 Hari)",
    sm_stat_completed: "Prioritas Selesai",
    sm_empty_active: "Tidak ada pekerjaan prioritas aktif saat ini.",
    sm_empty_completed: "Belum ada pekerjaan prioritas yang selesai.",
    sm_badge_overdue: "Terlambat",
    sm_badge_urgent: "Mendesak",
    sm_search_ph: "Cari nama pekerjaan, LK, atau PIC...",
    sub_stream_filter: "Daftar pekerjaan aktif pada stream",

    // Auth Page
    auth_login_tab: "Masuk",
    auth_register_tab: "Daftar",
    auth_headline: "Dashboard<br />Pekerjaan<br /><em>Terpadu</em>",
    auth_desc: "Pantau dan kelola pekerjaan lintas stream Nikel, Emas, Bauksit, Geoteknik, dan GGD dalam satu platform terintegrasi.",
    lbl_email: "Email Korporat",
    lbl_password: "Password",
    btn_login: "Masuk",
    btn_clear_audit: "Hapus Log",
    auth_no_account: "Belum punya akun?",
    auth_register_now: "Daftar sekarang",
    lbl_fullname: "Nama Lengkap",
    lbl_position: "Jabatan / Posisi",
    lbl_stream: "Stream",
    btn_register: "Kirim Approval ke Superadmin",
    auth_has_account: "Sudah punya akun?",
    auth_login_now: "Masuk",
    ph_email: "nama@antam.com",
    ph_pass_login: "Masukkan password",
    ph_pass_reg: "Minimal 6 karakter",
    ph_fullname: "Nama lengkap",
    ph_position: "Contoh: Geologist",

    // Form Task
    lbl_job_info: "📋 Informasi Pekerjaan",
    lbl_job_name: "Nama Pekerjaan / Perihal",
    ph_job_name: "Contoh: Survei Geologi Area X",
    lbl_job_desc: "Deskripsi Pekerjaan",
    ph_job_desc: "Jelaskan detail pekerjaan yang dilakukan...",
    lbl_job_type: "Jenis Pekerjaan",
    lbl_individual: "Individu",
    desc_individual: "Pekerjaan dikelola sendiri",
    lbl_team: "Tim",
    desc_team: "Dikerjakan bersama tim",
    lbl_job_category: "Kategori Pekerjaan",
    desc_kpi: "Target Kinerja Utama",
    desc_non_kpi: "Tugas Rutin / Tambahan",
    lbl_team_members: "👥 Anggota Tim",
    hint_team_members: "Tambahkan PIC tambahan dari daftar pengguna terdaftar",
    lbl_filter_stream: "Filter Stream:",
    btn_all: "Semua",
    ph_search_team: "Cari nama anggota...",
    lbl_selected_members: "✅ Anggota Terpilih:",
    lbl_job_status: "Status Pekerjaan",
    lbl_location: "Lokasi / Area",
    ph_location: "Contoh: Blok A, Pomalaa",
    lbl_lk_number: "Nomor LK",
    ph_lk_number: "Contoh: LK-001/MRD/2026",
    lbl_priority: "Prioritas",
    opt_signifikan: "Signifikan",
    opt_biasa: "Biasa",
    opt_normal: "Biasa",
    opt_high: "Signifikan",
    opt_critical: "Signifikan",
    opt_low: "Biasa",
    lbl_timeline: "📅 Timeline Pekerjaan",
    lbl_start_date: "Tanggal Mulai",
    lbl_end_date: "Tanggal Selesai (Target)",
    lbl_progress: "Progress Pekerjaan:",
    lbl_milestones: "🎯 Milestone / Tahapan",
    btn_add: "+ Tambah",
    btn_cancel: "Batal",
    btn_save_task: "Simpan Pekerjaan",

    // Tables & Filters
    btn_table_view: "📋 Tabel",
    btn_card_view: "🗂️ Kartu",
    th_job: "Pekerjaan",
    th_pic: "PIC",
    th_timeline: "Timeline",
    th_progress_status: "Progress & Status",
    btn_empty_tasks: "⚠️ Kosongkan Semua Pekerjaan",
    ph_search_manage: "Cari nama pekerjaan atau PIC...",
    opt_all_streams: "Semua Stream",
    th_job_name: "Nama Pekerjaan / Perihal",
    th_stream: "Stream",
    th_progress: "Progress",
    th_status: "Status",
    th_action: "Aksi",
    ph_search_pic: "Cari nama, jabatan, atau email...",
    th_pic_name: "Nama PIC",
    th_job_pos: "Jabatan & Stream",
    th_registered: "Terdaftar",
    th_waktu: "Waktu",
    th_user: "User (Who)",
    th_action: "Aksi (What)",
    th_detail: "Detail",

    // Backup & User
    btn_backup_now: "💾 Backup Sekarang",
    lbl_upload_sharepoint: "Upload ke SharePoint",
    desc_upload_sharepoint: "Download file backup JSON, lalu upload secara manual ke folder SharePoint ANTAM yang telah ditentukan.",
    btn_download_backup: "💾 Download Backup JSON",
    btn_open_sharepoint: "🔗 Buka Folder SharePoint",
    lbl_restore: "Restore dari Backup",
    desc_restore: "Upload file backup JSON yang sebelumnya didownload untuk memulihkan seluruh data pekerjaan ke kondisi semula.",
    btn_select_file: "📁 Pilih File Backup (.json)",
    btn_confirm_restore: "🔄 Restore Data Sekarang",
    lbl_backup_history: "📋 Riwayat Backup",
    empty_backup: "Belum ada riwayat backup yang tercatat.",
    btn_add_user: "➕ Tambah User",
    ph_search_user: "Cari nama, email, atau jabatan...",
    th_user: "Pengguna",
    th_role: "Role",
    th_registered: "Terdaftar",
    modal_add_user: "➕ Tambah User Baru",
    lbl_account_status: "Status Akun",
    opt_active: "✅ Aktif (Approved)",
    opt_pending: "⏳ Pending (Belum Approved)",
    hint_password: "(kosongkan jika tidak ingin mengubah)",
    btn_save_user: "Simpan User",

    // JS Messages
    msg_logout: "Anda telah keluar dari sistem.",
    msg_welcome: "Selamat datang kembali, ",
    err_email_domain: "Email wajib menggunakan domain korporat @antam.com",
    err_not_approved: "Akun Anda belum disetujui oleh Superadmin. Silakan hubungi Superadmin.",
    err_invalid_creds: "Email atau password salah.",
    err_select_stream: "Silakan pilih salah satu Stream (Nikel, Emas, Bauksit, Geoteknik, GGD)",
    err_email_exists: "Email ini sudah terdaftar.",
    msg_reg_success: "Permintaan registrasi berhasil dikirim ke Superadmin!",
    empty_pic_found: "Tidak ada PIC ditemukan."
  },
  en: {
    menu_label: "MENU",
    menu_dashboard: "Dashboard",
    menu_my_tasks: "My Tasks",
    menu_add_task: "Add Task",
    menu_edit_task: "Edit Task",
    menu_manage_tasks: "Manage Tasks",
    menu_pic_list: "PIC List",
    menu_backup: "Backup & Restore",
    menu_manage_user: "Manage Users",
    menu_audit_log: "Audit Log",
    menu_sm_monitoring: "SM Monitoring",
    stream_label: "STREAM",
    stream_nikel: "Nickel",
    stream_emas: "Gold",
    stream_bauksit: "Bauxite",
    stream_geoteknik: "Geotechnics",
    stream_ggd: "GGD",
    stream_management: "Management",
    btn_logout: "Logout",

    // Dashboard Cards
    stat_nikel: "Nickel Tasks",
    stat_emas: "Gold Tasks",
    stat_bauksit: "Bauxite Tasks",
    stat_geoteknik: "Geotechnics Tasks",
    stat_ggd: "GGD Tasks",
    stat_total: "Total Tasks",
    stat_kritis: "Critical Tasks",
    stat_tinggi: "High Tasks",

    // Status
    status_perencanaan: "📝 Planning",
    status_berjalan: "🔄 In Progress",
    status_review: "🔍 Review",
    status_selesai: "✅ Done",
    status_tertunda: "⏸️ Delayed",

    // Empty States
    empty_tasks: "No tasks yet",
    empty_lane: "No tasks yet",
    empty_my_tasks: "No Tasks Yet",
    empty_my_tasks_desc: "You don't have any personal or team tasks yet. Start adding tasks now!",
    btn_add_task: "+ Add Task",
    empty_stream: "No task progress yet for stream",

    // Section Headers
    title_my_tasks: "My Tasks",
    sub_my_tasks: "List of tasks you manage or participate in as a team",
    title_add_task: "Add Task",
    sub_add_task: "Input tasks and progress timeline",
    title_manage_tasks: "Manage & Delete Tasks",
    sub_manage_tasks: "List of all system tasks (Admin Mode)",
    title_pic: "PIC List",
    sub_pic: "All registered users along with stream and position",
    title_backup: "🛡️ Backup & Restore Data",
    sub_backup: "Manage data backups centrally for all streams",
    title_user: "👥 Manage Users",
    sub_user: "Add, edit, approve, and delete system user accounts",
    title_audit: "📜 Audit Log",
    sub_audit: "System data changes history (Superadmin Only)",
    title_sm_monitoring: "⚡ Senior Manager Priority Monitoring",
    sub_sm_monitoring: "Monitor Significant & Regular priority tasks across all 5 streams",
    sm_tab_active: "🚨 Active Priorities",
    sm_tab_completed: "📁 Completed Archive",
    sm_stat_critical: "Significant Tasks",
    sm_stat_high: "Regular Tasks",
    sm_stat_overdue: "Overdue Tasks",
    sm_stat_near: "Near Deadline (≤ 3 Days)",
    sm_stat_completed: "Completed Priorities",
    sm_empty_active: "No active priority tasks at this moment.",
    sm_empty_completed: "No completed priority tasks yet.",
    sm_badge_overdue: "Overdue",
    sm_badge_urgent: "Urgent",
    sm_search_ph: "Search task name, LK, or PIC...",
    sub_stream_filter: "List of active tasks on stream",

    // Auth Page
    auth_login_tab: "Login",
    auth_register_tab: "Register",
    auth_headline: "Integrated<br />Task<br /><em>Dashboard</em>",
    auth_desc: "Monitor and manage cross-stream tasks for Nickel, Gold, Bauxite, Geotechnics, and GGD in one integrated platform.",
    lbl_email: "Corporate Email",
    lbl_password: "Password",
    btn_login: "Login",
    btn_clear_audit: "Clear Log",
    auth_no_account: "Don't have an account?",
    auth_register_now: "Register now",
    lbl_fullname: "Full Name",
    lbl_position: "Position / Title",
    lbl_stream: "Stream",
    btn_register: "Send Approval to Superadmin",
    auth_has_account: "Already have an account?",
    auth_login_now: "Login",
    ph_email: "name@antam.com",
    ph_pass_login: "Enter password",
    ph_pass_reg: "Min 6 characters",
    ph_fullname: "Full name",
    ph_position: "e.g., Geologist",

    // Form Task
    lbl_job_info: "📋 Task Information",
    lbl_job_name: "Task Name / Subject",
    ph_job_name: "e.g., Geology Survey Area X",
    lbl_job_desc: "Task Description",
    ph_job_desc: "Explain the task details...",
    lbl_job_type: "Job Type",
    lbl_individual: "Individual",
    desc_individual: "Self-managed task",
    lbl_team: "Team",
    desc_team: "Team-managed task",
    lbl_job_category: "Job Category",
    desc_kpi: "Key Performance Indicator",
    desc_non_kpi: "Routine / Support Task",
    lbl_team_members: "👥 Team Members",
    hint_team_members: "Add extra PICs from registered users",
    lbl_filter_stream: "Stream Filter:",
    btn_all: "All",
    ph_search_team: "Search member name...",
    lbl_selected_members: "✅ Selected Members:",
    lbl_job_status: "Task Status",
    lbl_location: "Location / Area",
    ph_location: "e.g., Block A, Pomalaa",
    lbl_lk_number: "LK Number",
    ph_lk_number: "e.g., LK-001/MRD/2026",
    lbl_priority: "Priority",
    opt_signifikan: "Significant",
    opt_biasa: "Regular",
    opt_normal: "Regular",
    opt_high: "Significant",
    opt_critical: "Significant",
    opt_low: "Regular",
    lbl_timeline: "📅 Task Timeline",
    lbl_start_date: "Start Date",
    lbl_end_date: "End Date (Target)",
    lbl_progress: "Task Progress:",
    lbl_milestones: "🎯 Milestones / Stages",
    btn_add: "+ Add",
    btn_cancel: "Cancel",
    btn_save_task: "Save Task",

    // Tables & Filters
    btn_table_view: "📋 Table",
    btn_card_view: "🗂️ Cards",
    th_job: "Task",
    th_pic: "PIC",
    th_timeline: "Timeline",
    th_progress_status: "Progress & Status",
    btn_empty_tasks: "⚠️ Clear All Tasks",
    ph_search_manage: "Search task or PIC name...",
    opt_all_streams: "All Streams",
    th_job_name: "Task Name / Subject",
    th_stream: "Stream",
    th_progress: "Progress",
    th_status: "Status",
    th_action: "Action",
    ph_search_pic: "Search name, position, or email...",
    th_pic_name: "PIC Name",
    th_job_pos: "Position & Stream",
    th_registered: "Registered",
    th_waktu: "Time",
    th_user: "User (Who)",
    th_action: "Action (What)",
    th_detail: "Detail",

    // Backup & User
    btn_backup_now: "💾 Backup Now",
    lbl_upload_sharepoint: "Upload to SharePoint",
    desc_upload_sharepoint: "Download backup JSON file, then upload manually to the designated ANTAM SharePoint folder.",
    btn_download_backup: "💾 Download JSON Backup",
    btn_open_sharepoint: "🔗 Open SharePoint Folder",
    lbl_restore: "Restore from Backup",
    desc_restore: "Upload a previously downloaded JSON backup file to restore all task data.",
    btn_select_file: "📁 Select Backup File (.json)",
    btn_confirm_restore: "🔄 Restore Data Now",
    lbl_backup_history: "📋 Backup History",
    empty_backup: "No backup history recorded yet.",
    btn_add_user: "➕ Add User",
    ph_search_user: "Search name, email, or position...",
    th_user: "User",
    th_role: "Role",
    th_registered: "Registered",
    modal_add_user: "➕ Add New User",
    lbl_account_status: "Account Status",
    opt_active: "✅ Active (Approved)",
    opt_pending: "⏳ Pending (Not Approved)",
    hint_password: "(leave blank to keep unchanged)",
    btn_save_user: "Save User",

    // JS Messages
    msg_logout: "You have logged out of the system.",
    msg_welcome: "Welcome back, ",
    err_email_domain: "Email must use corporate domain @antam.com",
    err_not_approved: "Your account has not been approved by Superadmin. Please contact Superadmin.",
    err_invalid_creds: "Incorrect email or password.",
    err_select_stream: "Please select a Stream (Nickel, Gold, Bauxite, Geotechnics, GGD)",
    err_email_exists: "This email is already registered.",
    msg_reg_success: "Registration request sent successfully to Superadmin!",
    empty_pic_found: "No PIC found."
  }
};

function changeLanguage(lang) {
  localStorage.setItem('preferredLanguage', lang);
  applyTranslations(lang);

  if (typeof refreshActiveView === 'function') {
    refreshActiveView();
  }
}

function applyTranslations(lang) {
  // Translate normal text/HTML contents
  const elements = document.querySelectorAll('[data-i18n]');
  elements.forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (translations[lang] && translations[lang][key]) {
      el.innerHTML = translations[lang][key];
    }
  });

  // Translate placeholders
  const placeholderElements = document.querySelectorAll('[data-i18n-ph]');
  placeholderElements.forEach(el => {
    const key = el.getAttribute('data-i18n-ph');
    if (translations[lang] && translations[lang][key]) {
      el.placeholder = translations[lang][key];
    }
  });
}

function translateStr(key) {
  const lang = localStorage.getItem('preferredLanguage') || 'id';
  if (translations[lang] && translations[lang][key]) {
    return translations[lang][key];
  }
  return key;
}

document.addEventListener('DOMContentLoaded', () => {
  const savedLang = localStorage.getItem('preferredLanguage') || 'id';
  const langSelect = document.getElementById('lang-select');
  if (langSelect) {
    langSelect.value = savedLang;
  }
  applyTranslations(savedLang);
});
