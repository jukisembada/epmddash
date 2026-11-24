// ==========================================================================
// ANTAM MRD-MRE DASHBOARD - APPLICATION LOGIC
// ==========================================================================

const SUPERADMIN_EMAIL = 'juki.sembada@antam.com';

// Theme Management
function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('preferredTheme', newTheme);

  const themeIcon = document.getElementById('theme-icon');
  if (themeIcon) {
    themeIcon.textContent = newTheme === 'light' ? '☀️' : '🌙';
  }
}

function initTheme() {
  const savedTheme = localStorage.getItem('preferredTheme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);

  // Also set icon on DOMContentLoaded or immediately if DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      const themeIcon = document.getElementById('theme-icon');
      if (themeIcon) themeIcon.textContent = savedTheme === 'light' ? '☀️' : '🌙';
    });
  } else {
    const themeIcon = document.getElementById('theme-icon');
    if (themeIcon) themeIcon.textContent = savedTheme === 'light' ? '☀️' : '🌙';
  }
}

initTheme();

// Translation Helpers
function translateTaskStatus(status) {
  if (!status) return "";
  const key = 'status_' + status.toLowerCase().replace(" ", "");
  if (typeof translateStr === 'function') {
    const translated = translateStr(key);
    return translated || status;
  }
  return status;
}

function updateTopbarDate() {
  const dateEl = document.getElementById('topbar-date');
  if (!dateEl) return;
  const dateOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  const currentLang = localStorage.getItem('preferredLanguage') || 'id';
  const locale = currentLang === 'en' ? 'en-US' : 'id-ID';
  dateEl.textContent = new Date().toLocaleDateString(locale, dateOptions);
}

// Deteksi mode: server HTTP atau file://
const SERVER_MODE = location.protocol !== 'file:';

// Superadmin seed (fallback jika server tidak dijangkau)
const initialUsers = [{
  name: 'Juki Sembada', email: 'juki.sembada@antam.com',
  position: 'Mine Strategic Senior Engineer 2', stream: 'Bauksit',
  password: 'bismillah', role: 'superadmin', approved: true
}];

// App State Management
let db = {
  users: [],
  tasks: [],
  auditLogs: [],
  currentUser: JSON.parse(localStorage.getItem('antam_current_user')) || null
};

// ==========================================================================
// SERVER API LAYER — Baca / Tulis file JSON di server
// ==========================================================================

async function apiGet(endpoint, lsKey, fallback) {
  if (!SERVER_MODE) return JSON.parse(localStorage.getItem(lsKey)) || fallback;
  try {
    const r = await fetch(endpoint, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } catch (e) {
    console.warn('[API] GET', endpoint, 'gagal — pakai localStorage:', e.message);
    return JSON.parse(localStorage.getItem(lsKey)) || fallback;
  }
}

async function apiPost(endpoint, data, lsKey) {
  if (lsKey) localStorage.setItem(lsKey, JSON.stringify(data));
  if (!SERVER_MODE) return true;
  try {
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return r.ok;
  } catch (e) {
    console.warn('[API] POST', endpoint, 'gagal:', e.message);
    return false;
  }
}

async function saveUsersToServer(users) { return apiPost('/api/users', users, 'antam_users'); }
async function saveTasksToServer(tasks) { return apiPost('/api/tasks', tasks, 'antam_tasks'); }
async function saveAuditToServer(logs) { return apiPost('/api/audit', logs, 'antam_audit'); }

let serverStorageMode = 'json';

async function checkServerStatus() {
  if (!SERVER_MODE) return false;
  try {
    const r = await fetch('/api/health');
    if (!r.ok) return false;
    const data = await r.json();
    if (data && data.storage) serverStorageMode = data.storage;
    return true;
  } catch {
    return false;
  }
}

// Global variables for edit flow & delete confirmation
let editingTaskId = null;
let taskToDeleteId = null;

// Team member selection state
let selectedTeamMembers = []; // array of { email, name, position, stream }
let teamFilterStream = 'all'; // current stream filter for team panel


// On Page Load — async agar bisa fetch data dari server
document.addEventListener('DOMContentLoaded', async () => {
  // ---- Muat data dari server (atau localStorage jika offline / file://) ----
  db.users = await apiGet('/api/users', 'antam_users', [...initialUsers]);
  db.tasks = await apiGet('/api/tasks', 'antam_tasks', []);
  db.auditLogs = await apiGet('/api/audit', 'antam_audit', []);

  // Pastikan superadmin selalu ada
  const saIdx = db.users.findIndex(u => u.email.toLowerCase() === SUPERADMIN_EMAIL.toLowerCase());
  if (saIdx === -1) {
    db.users.unshift({ ...initialUsers[0] });
    await saveUsersToServer(db.users);
  } else {
    db.users[saIdx].role = 'superadmin';
    db.users[saIdx].approved = true;
  }

  // Validasi sesi aktif — pastikan user masih ada di db
  if (db.currentUser) {
    const still = db.users.find(u => u.email.toLowerCase() === db.currentUser.email.toLowerCase());
    if (!still) {
      db.currentUser = null;
      localStorage.removeItem('antam_current_user');
    }
  }

  // Set Topbar Date
  updateTopbarDate();

  // Status server indicator
  const connected = await checkServerStatus();
  updateServerStatusIndicator(connected);

  // Initialize realtime data version baseline
  await initRealtimeVersion();

  // Initialize view
  initAppView();
});

// Helper saving — mirror localStorage + tulis ke server untuk users/tasks
function saveToStorage(key, data) {
  localStorage.setItem('antam_' + key, JSON.stringify(data));
  if (key === 'users') {
    saveUsersToServer(data).then(() => syncDataVersion());
  } else if (key === 'tasks') {
    saveTasksToServer(data).then(() => syncDataVersion());
  } else if (key === 'audit') {
    saveAuditToServer(data).then(() => syncDataVersion());
  } else if (key === 'current_user') {
    localStorage.setItem('antam_current_user', JSON.stringify(data));
  }
}

// Re-sync version after our own write so polling doesn't re-fetch our changes
async function syncDataVersion() {
  if (!SERVER_MODE) return;
  try {
    const r = await fetch('/api/data-version', { cache: 'no-store' });
    if (r.ok) {
      const { version } = await r.json();
      _lastDataVersion = version;
    }
  } catch (e) { /* ignore */ }
}

// ==========================================================================
// REALTIME DATA SYNC — Polling system for live dashboard updates
// ==========================================================================

let _lastDataVersion = 0;       // track server data version
let _realtimeInterval = null;   // polling interval ID
const REALTIME_POLL_MS = 3000;  // poll every 3 seconds

/**
 * Start realtime polling — checks /api/data-version periodically.
 * If the version has changed, re-fetch all data and re-render active views.
 */
function startRealtimeSync() {
  if (!SERVER_MODE) return; // no polling in file:// mode
  if (_realtimeInterval) clearInterval(_realtimeInterval);

  _realtimeInterval = setInterval(async () => {
    try {
      const r = await fetch('/api/data-version', { cache: 'no-store' });
      if (!r.ok) return;
      const { version } = await r.json();

      // If version changed (and we have a baseline), refresh data
      if (_lastDataVersion && version !== _lastDataVersion) {
        console.log('[Realtime] Data changed — refreshing...');
        await refreshDataFromServer();
      }
      _lastDataVersion = version;
    } catch (e) {
      // Server unreachable — silently skip this cycle
    }
  }, REALTIME_POLL_MS);
}

/**
 * Stop realtime polling (called on logout or page unload).
 */
function stopRealtimeSync() {
  if (_realtimeInterval) {
    clearInterval(_realtimeInterval);
    _realtimeInterval = null;
  }
}

/**
 * Fetch fresh data from server and re-render all active views.
 */
async function refreshDataFromServer() {
  const newTasks = await apiGet('/api/tasks', 'antam_tasks', []);
  const newUsers = await apiGet('/api/users', 'antam_users', [...initialUsers]);
  const newAudit = await apiGet('/api/audit', 'antam_audit', []);

  // Update in-memory database
  db.tasks = newTasks;
  db.users = newUsers;
  db.auditLogs = newAudit;

  // Also update localStorage mirrors
  localStorage.setItem('antam_tasks', JSON.stringify(newTasks));
  localStorage.setItem('antam_users', JSON.stringify(newUsers));
  localStorage.setItem('antam_audit', JSON.stringify(newAudit));

  // Re-render whatever section is currently active
  refreshActiveView();
}

// refreshActiveView moved down to UI section

/**
 * Initialize the realtime data version baseline.
 * Called once after initial data load.
 */
async function initRealtimeVersion() {
  if (!SERVER_MODE) return;
  try {
    const r = await fetch('/api/data-version', { cache: 'no-store' });
    if (r.ok) {
      const { version } = await r.json();
      _lastDataVersion = version;
    }
  } catch (e) { /* ignore */ }
}

function updateServerStatusIndicator(connected) {
  const dot = document.getElementById('server-status-dot');
  const text = document.getElementById('server-status-text');
  if (!dot || !text) return;
  dot.className = 'server-dot ' + (connected ? 'connected' : 'offline');
  text.textContent = connected ? (serverStorageMode === 'mysql' ? 'MySQL Server' : 'File Server') : 'Mode Lokal';
}

// Superadmin helper
function isSuperAdmin() {
  return db.currentUser && db.currentUser.email.toLowerCase() === SUPERADMIN_EMAIL.toLowerCase();
}


// Check auth status and show appropriate page
function initAppView() {
  const splash = document.getElementById("splash-screen");

  // Fade out splash screen after loading animation
  setTimeout(() => {
    splash.style.opacity = "0";
    splash.style.transform = "scale(1.05)";
    setTimeout(() => {
      splash.classList.add("hidden");
    }, 500);
  }, 1000);

  if (db.currentUser) {
    showAppPage();
  } else {
    showAuthPage();
  }
}

function showAuthPage() {
  document.getElementById("auth-page").classList.remove("hidden");
  document.getElementById("app-page").classList.add("hidden");
  switchTab("login");
}

function showAppPage() {
  document.getElementById("auth-page").classList.add("hidden");
  document.getElementById("app-page").classList.remove("hidden");

  // Populate User Info
  const user = db.currentUser;
  const avatarText = user.name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();

  document.getElementById("user-avatar").textContent = avatarText;
  document.getElementById("topbar-avatar").textContent = avatarText;
  document.getElementById("sidebar-user-name").textContent = user.name;
  document.getElementById("topbar-user-name").textContent = user.name;

  const streamTag = document.getElementById("sidebar-user-stream");
  streamTag.textContent = user.stream;
  streamTag.className = "user-stream-tag " + user.stream.toLowerCase() + "-tag";

  // Superadmin visual treatment
  const isAdmin = isSuperAdmin();
  const topbarBadge = document.getElementById("topbar-superadmin-badge");
  const sidebarBadge = document.getElementById("sidebar-superadmin-badge");
  const sidebarAvatar = document.getElementById("user-avatar");
  const topbarAvatar = document.getElementById("topbar-avatar");

  if (isAdmin) {
    topbarBadge.classList.remove("hidden");
    sidebarBadge.classList.remove("hidden");
    sidebarAvatar.classList.add("superadmin-avatar");
    topbarAvatar.classList.add("superadmin-avatar");
    // Show superadmin-only nav items
    document.querySelectorAll(".nav-item-superadmin").forEach(function (el) { el.classList.remove("hidden"); });
  } else {
    topbarBadge.classList.add("hidden");
    sidebarBadge.classList.add("hidden");
    sidebarAvatar.classList.remove("superadmin-avatar");
    topbarAvatar.classList.remove("superadmin-avatar");
    // Hide superadmin-only nav items
    document.querySelectorAll(".nav-item-superadmin").forEach(function (el) { el.classList.add("hidden"); });
  }

  // Management & Superadmin nav items (e.g. Monitoring SM)
  const isMgmt = isAdmin || user.stream === 'Management';
  document.querySelectorAll(".nav-item-management").forEach(function (el) {
    if (isMgmt) {
      el.classList.remove("hidden");
    } else {
      el.classList.add("hidden");
    }
  });

  // Hide Add Task for Management stream
  const navAddTask = document.getElementById("nav-add-task");
  if (navAddTask) {
    if (user.stream === 'Management') {
      navAddTask.style.display = 'none';
    } else {
      navAddTask.style.display = '';
    }
  }

  // Pre-fill stream in add-task form
  document.getElementById("task-stream").value = user.stream;

  // Render content
  renderDashboard();
  showSection("dashboard", document.getElementById("nav-dashboard"));

  // Start realtime data sync polling
  startRealtimeSync();
}

// ==========================================================================
// AUTH FLOWS (LOGIN & REGISTER)
// ==========================================================================

function switchTab(type) {
  const tabLogin = document.getElementById("tab-login");
  const tabRegister = document.getElementById("tab-register");
  const formLogin = document.getElementById("login-form");
  const formRegister = document.getElementById("register-form");

  if (type === "login") {
    tabLogin.classList.add("active");
    tabRegister.classList.remove("active");
    formLogin.classList.remove("hidden");
    formRegister.classList.add("hidden");
  } else {
    tabRegister.classList.add("active");
    tabLogin.classList.remove("active");
    formRegister.classList.remove("hidden");
    formLogin.classList.add("hidden");
  }

  // Clear errors
  document.getElementById("login-error").classList.add("hidden");
  document.getElementById("reg-error").classList.add("hidden");
}

function selectStream(el) {
  const options = document.querySelectorAll(".stream-option");
  options.forEach(opt => opt.classList.remove("selected"));

  el.classList.add("selected");
  document.getElementById("reg-stream").value = el.getAttribute("data-stream");
  document.getElementById("reg-error").classList.add("hidden");
}

function togglePass(id, btn) {
  const input = document.getElementById(id);
  if (input.type === "password") {
    input.type = "text";
    btn.textContent = "🙈";
  } else {
    input.type = "password";
    btn.textContent = "👁";
  }
}

function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim().toLowerCase();
  const pass = document.getElementById("login-password").value;
  const errDiv = document.getElementById("login-error");

  // Validate email domain
  if (!email.endsWith("@antam.com")) {
    errDiv.textContent = typeof translateStr === "function" ? translateStr("err_email_domain") : "Email harus menggunakan domain korporat @antam.com";
    errDiv.classList.remove("hidden");
    return;
  }

  const user = db.users.find(u => u.email.toLowerCase() === email && u.password === pass);

  if (user) {
    if (user.approved === false) {
      errDiv.textContent = typeof translateStr === "function" ? translateStr("err_not_approved") : "Akun Anda belum disetujui oleh Superadmin. Silakan hubungi Superadmin.";
      errDiv.classList.remove("hidden");
      return;
    }
    db.currentUser = user;
    saveToStorage('current_user', user);
    showToast((typeof translateStr === 'function' ? translateStr('msg_welcome') : 'Selamat datang kembali, ') + user.name + '!', 'success');

    // Reset form
    document.getElementById("login-form").reset();
    showAppPage();
  } else {
    errDiv.textContent = typeof translateStr === "function" ? translateStr("err_invalid_creds") : "Email atau password salah.";
    errDiv.classList.remove("hidden");
  }
}

// ---- Forgot / Change Password Flow (Opsi 1: User Input New Password -> Superadmin 1-Click Approve) ----
function showForgotPasswordModal() {
  document.getElementById("forgot-password-modal").classList.remove("hidden");
  document.getElementById("forgot-email").value = "";
  const newPassEl = document.getElementById("forgot-new-password");
  const confirmPassEl = document.getElementById("forgot-confirm-password");
  if (newPassEl) newPassEl.value = "";
  if (confirmPassEl) confirmPassEl.value = "";
  document.getElementById("forgot-error").classList.add("hidden");
  document.getElementById("forgot-success").classList.add("hidden");
}

function closeForgotPasswordModal() {
  document.getElementById("forgot-password-modal").classList.add("hidden");
}

function closeForgotPasswordModalOutside(e) {
  if (e.target.id === "forgot-password-modal") {
    closeForgotPasswordModal();
  }
}

async function handleForgotPassword(e) {
  e.preventDefault();
  const email = document.getElementById("forgot-email").value.trim().toLowerCase();
  const newPassword = document.getElementById("forgot-new-password") ? document.getElementById("forgot-new-password").value : "";
  const confirmPassword = document.getElementById("forgot-confirm-password") ? document.getElementById("forgot-confirm-password").value : "";
  const errorDiv = document.getElementById("forgot-error");
  const successDiv = document.getElementById("forgot-success");
  const submitBtn = document.getElementById("btn-forgot-submit");

  errorDiv.classList.add("hidden");
  successDiv.classList.add("hidden");

  if (!email.endsWith("@antam.com")) {
    errorDiv.textContent = typeof translateStr === "function" ? translateStr("err_email_domain") : "Email harus menggunakan domain korporat @antam.com";
    errorDiv.classList.remove("hidden");
    return;
  }

  if (!newPassword || newPassword.length < 6) {
    errorDiv.textContent = "Password baru minimal 6 karakter.";
    errorDiv.classList.remove("hidden");
    return;
  }

  if (newPassword !== confirmPassword) {
    errorDiv.textContent = "Konfirmasi password baru tidak cocok.";
    errorDiv.classList.remove("hidden");
    return;
  }

  if (!SERVER_MODE) {
    // Fallback mode lokal tanpa server
    const uIdx = db.users.findIndex(u => u.email.toLowerCase() === email);
    if (uIdx === -1) {
      errorDiv.textContent = "Email tidak terdaftar dalam sistem.";
      errorDiv.classList.remove("hidden");
      return;
    }
    db.users[uIdx].password = newPassword;
    saveToStorage("users", db.users);
    successDiv.textContent = "Password berhasil diperbarui! Silakan login dengan password baru Anda.";
    successDiv.classList.remove("hidden");
    return;
  }

  const btnOriginalText = submitBtn.innerHTML;
  submitBtn.innerHTML = '<span>Memproses...</span>';
  submitBtn.disabled = true;

  try {
    const r = await fetch('/api/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, newPassword })
    });

    const res = await r.json();

    if (r.ok && res.success) {
      successDiv.textContent = res.message || "Permintaan ganti password berhasil dikirim ke Superadmin.";
      successDiv.classList.remove("hidden");
      document.getElementById("forgot-email").value = "";
      if (document.getElementById("forgot-new-password")) document.getElementById("forgot-new-password").value = "";
      if (document.getElementById("forgot-confirm-password")) document.getElementById("forgot-confirm-password").value = "";
    } else {
      errorDiv.textContent = res.error || "Gagal memproses.";
      errorDiv.classList.remove("hidden");
    }
  } catch (error) {
    errorDiv.textContent = "Terjadi kesalahan koneksi.";
    errorDiv.classList.remove("hidden");
  } finally {
    submitBtn.innerHTML = btnOriginalText;
    submitBtn.disabled = false;
  }
}

// ---- Password Requests (Superadmin 1-Click Approval) ----
function openPasswordRequestsModal() {
  document.getElementById("password-requests-modal").classList.remove("hidden");
  loadPasswordRequests();
}

function closePasswordRequestsModal() {
  document.getElementById("password-requests-modal").classList.add("hidden");
}

function closePasswordRequestsModalOutside(e) {
  if (e.target.id === "password-requests-modal") {
    closePasswordRequestsModal();
  }
}

async function loadPasswordRequests() {
  if (!SERVER_MODE) return;
  const tbody = document.getElementById("password-requests-body");
  const badge = document.getElementById("pass-req-badge");
  const navBadge = document.getElementById("nav-pass-req-badge");

  try {
    const r = await fetch('/api/password-requests');
    if (!r.ok) return;
    const reqs = await r.json();

    if (badge) {
      if (reqs.length > 0) {
        badge.textContent = reqs.length;
        badge.classList.remove("hidden");
      } else {
        badge.classList.add("hidden");
      }
    }
    if (navBadge) {
      if (reqs.length > 0) {
        navBadge.textContent = reqs.length;
        navBadge.classList.remove("hidden");
      } else {
        navBadge.classList.add("hidden");
      }
    }

    if (!tbody) return;

    if (reqs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:30px;">Tidak ada permintaan ganti password saat ini.</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    reqs.forEach(req => {
      const tr = document.createElement('tr');
      const reqTime = req.requestedAt ? formatDateString(req.requestedAt) : '-';

      tr.innerHTML = `
        <td>
          <div style="font-weight:600;font-size:0.95rem;">${escapeHTML(req.name)}</div>
          <div style="font-size:0.82rem;color:var(--text-muted);">${escapeHTML(req.email)}</div>
        </td>
        <td>
          <div style="font-size:0.88rem;margin-bottom:3px;">${escapeHTML(req.position)}</div>
          <span class="user-stream-tag ${(req.stream || 'nikel').toLowerCase()}-tag">${escapeHTML(req.stream || '-')}</span>
        </td>
        <td>
          <div style="font-size:0.85rem;color:var(--text-secondary);">${reqTime}</div>
          <div style="font-size:0.75rem;color:#34d399;margin-top:2px;">🔒 Password baru siap diaktifkan</div>
        </td>
        <td style="text-align:center;">
          <div style="display:inline-flex;gap:8px;align-items:center;">
            <button type="button" class="btn-primary sm" onclick="approvePasswordRequest('${req.id}', '${escapeHTML(req.name)}')" style="background:#10b981;border-color:#10b981;color:#fff;">
              ✅ Setujui
            </button>
            <button type="button" class="btn-table-delete" onclick="rejectPasswordRequest('${req.id}')">
              ✕ Tolak
            </button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (e) {
    console.error("Gagal load password requests:", e);
  }
}

async function approvePasswordRequest(id, userName) {
  if (!SERVER_MODE) return;
  try {
    const r = await fetch('/api/password-requests/' + id + '/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const res = await r.json();
    if (r.ok && res.success) {
      if (res.user) {
        const idx = db.users.findIndex(u => u.email.toLowerCase() === res.user.email.toLowerCase());
        if (idx !== -1) {
          db.users[idx] = res.user;
          localStorage.setItem('antam_users', JSON.stringify(db.users));
        }
      }
      logAction("APPROVE_PASSWORD_RESET", "Menyetujui penggantian password untuk: " + (userName || id));
      showToast("Password baru untuk " + (userName || "user") + " berhasil disetujui & aktif!", "success");
      loadPasswordRequests();
      renderUserManagement();
    } else {
      showToast(res.error || "Gagal menyetujui permintaan.", "error");
    }
  } catch (e) {
    console.error(e);
    showToast("Terjadi kesalahan koneksi.", "error");
  }
}

async function rejectPasswordRequest(id) {
  if (!SERVER_MODE) return;
  try {
    await fetch('/api/password-requests/' + id, { method: 'DELETE' });
    showToast("Permintaan ganti password ditolak.", "info");
    loadPasswordRequests();
  } catch (e) {
    console.error(e);
  }
}
// ------------------------------

function closeEmailSimulation() {
  document.getElementById("email-simulation-modal").classList.add("hidden");
}

function closeEmailSimulationOutside(e) {
  if (e.target.id === "email-simulation-modal") {
    closeEmailSimulation();
  }
}

function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById("reg-name").value.trim();
  const position = document.getElementById("reg-position").value.trim();
  const email = document.getElementById("reg-email").value.trim().toLowerCase();
  const stream = document.getElementById("reg-stream").value;
  const pass = document.getElementById("reg-password").value;
  const errDiv = document.getElementById("reg-error");

  // Validate email domain
  if (!email.endsWith("@antam.com")) {
    errDiv.textContent = "Email wajib menggunakan domain @antam.com";
    errDiv.classList.remove("hidden");
    return;
  }

  // Validate stream selection
  if (!stream) {
    errDiv.textContent = typeof translateStr === "function" ? translateStr("err_select_stream") : "Silakan pilih salah satu Stream (Nikel, Emas, Bauksit, Geoteknik, GGD)";
    errDiv.classList.remove("hidden");
    return;
  }

  // Check unique user
  const exists = db.users.some(u => u.email.toLowerCase() === email);
  if (exists) {
    errDiv.textContent = typeof translateStr === "function" ? translateStr("err_email_exists") : "Email ini sudah terdaftar.";
    errDiv.classList.remove("hidden");
    return;
  }

  // Add new user with approved: false
  const newUser = {
    name: name,
    position: position,
    email: email,
    stream: stream,
    password: pass,
    approved: false
  };
  db.users.push(newUser);
  saveToStorage("users", db.users);

  showToast(typeof translateStr === "function" ? translateStr("msg_reg_success") : "Permintaan registrasi berhasil dikirim ke Superadmin!", "success");

  // Clear Form
  document.getElementById("register-form").reset();
  const options = document.querySelectorAll(".stream-option");
  options.forEach(opt => opt.classList.remove("selected"));

  // Switch to login tab
  switchTab("login");
}


function handleLogout() {
  stopRealtimeSync(); // Stop realtime polling on logout
  db.currentUser = null;
  localStorage.removeItem('antam_current_user');
  showToast(typeof translateStr === 'function' ? translateStr('msg_logout') : 'Anda telah keluar dari sistem.', 'normal');
  showAuthPage();

  // Reset navigation states
  document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
  document.getElementById("nav-dashboard").classList.add("active");
}

// ==========================================================================
// NAVIGATION & SIDEBAR
// ==========================================================================

function toggleSidebar() {
  document.body.classList.toggle("sidebar-collapsed-body");
  document.body.classList.toggle("sidebar-open");
}

function showSection(sectionId, navElement, isRefresh = false) {
  // Hide all sections
  document.querySelectorAll(".section").forEach(sec => sec.classList.remove("active"));

  // Show target section
  const target = document.getElementById("section-" + sectionId);
  if (target) target.classList.add("active");

  // Update navigation styling
  document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
  if (navElement) navElement.classList.add("active");

  // Set breadcrumb
  let crumb = typeof translateStr === 'function' ? translateStr('menu_dashboard') : "Dashboard";
  if (sectionId === "my-tasks") crumb = typeof translateStr === 'function' ? translateStr('menu_my_tasks') : "Pekerjaan Saya";
  else if (sectionId === "add-task") crumb = editingTaskId ? (typeof translateStr === 'function' ? translateStr('menu_edit_task') : "Edit Pekerjaan") : (typeof translateStr === 'function' ? translateStr('menu_add_task') : "Tambah Pekerjaan");
  else if (sectionId === "manage-tasks") crumb = typeof translateStr === 'function' ? translateStr('menu_manage_tasks') : "Kelola Pekerjaan";
  else if (sectionId === "pic-list") crumb = typeof translateStr === 'function' ? translateStr('menu_pic_list') : "Daftar PIC";
  else if (sectionId === "backup") crumb = typeof translateStr === 'function' ? translateStr('menu_backup') : "Backup & Restore";
  else if (sectionId === "user-management") crumb = typeof translateStr === 'function' ? translateStr('menu_manage_user') : "Kelola User";
  else if (sectionId === "audit-log") crumb = typeof translateStr === 'function' ? translateStr('menu_audit_log') : "Audit Log";
  else if (sectionId === "sm-monitoring") crumb = typeof translateStr === 'function' ? translateStr('menu_sm_monitoring') : "Monitoring SM";
  document.getElementById("breadcrumb").textContent = crumb;


  // Render lists specifically if needed
  if (sectionId === "my-tasks") {
    renderMyTasks();
  } else if (sectionId === "manage-tasks") {
    renderManageTasks();
  } else if (sectionId === "pic-list") {
    renderPicList();
  } else if (sectionId === "add-task" && !editingTaskId && !isRefresh) {
    // If opening fresh Add Task form (not just refreshing), reset it
    resetTaskForm();
  } else if (sectionId === "backup") {
    renderBackupSection();
  } else if (sectionId === "audit-log") {
    renderAuditLog();
  } else if (sectionId === "sm-monitoring") {
    renderSmMonitoring();
  }

  // Close mobile sidebar if open
  document.body.classList.remove("sidebar-open");
}


function showStreamFilter(stream, navElement) {
  document.querySelectorAll(".section").forEach(sec => sec.classList.remove("active"));
  document.getElementById("section-stream-filter").classList.add("active");

  document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
  if (navElement) navElement.classList.add("active");

  var translatedStream = typeof translateStr === 'function' ? translateStr('stream_' + stream.toLowerCase()) : stream;
  document.getElementById("breadcrumb").textContent = (typeof translateStr === 'function' ? translateStr('lbl_stream') : "Stream") + ": " + translatedStream;

  // Update section title
  document.getElementById("stream-filter-title").textContent = (typeof translateStr === 'function' ? translateStr('lbl_stream') : "Stream") + " " + translatedStream;
  document.getElementById("stream-filter-subtitle").textContent = (typeof translateStr === 'function' ? translateStr('sub_stream_filter') : "Daftar pekerjaan aktif pada stream") + " " + translatedStream;


  // Render stream tasks list
  renderStreamFilteredList(stream);
  document.body.classList.remove("sidebar-open");
}

// ==========================================================================
// RENDER VIEWS (DASHBOARD & DETAILS)
// ==========================================================================

function refreshActiveView() {
  // Always re-render dashboard to update language translations on columns & cards
  renderDashboard();
  updateTopbarDate();

  const activeSection = document.querySelector('.section.active');
  if (activeSection) {
    const sectionId = activeSection.id.replace('section-', '');
    if (sectionId === 'stream-filter') {
      const activeNav = document.querySelector('.stream-nav.active');
      if (activeNav) {
        const stream = activeNav.id.replace('nav-', '');
        const streamMap = { nikel: 'Nikel', emas: 'Emas', bauksit: 'Bauksit', geoteknik: 'Geoteknik', ggd: 'GGD' };
        const formattedStream = streamMap[stream.toLowerCase()] || (stream.charAt(0).toUpperCase() + stream.slice(1));
        showStreamFilter(formattedStream, activeNav);
      }
    } else if (sectionId === 'user-management') {
      const activeNav = document.querySelector('.nav-item.active');
      showUserManagement(activeNav);
    } else {
      const activeNav = document.querySelector('.nav-item.active');
      showSection(sectionId, activeNav, true);
    }
  }
}


const DASHBOARD_STATUSES = [
  { key: "Perencanaan", labelKey: "status_perencanaan", fallback: "Perencanaan", icon: "📝", cls: "perencanaan", color: "var(--status-plan)" },
  { key: "Berjalan", labelKey: "status_berjalan", fallback: "Berjalan", icon: "🔄", cls: "berjalan", color: "var(--status-progress)" },
  { key: "Review", labelKey: "status_review", fallback: "Review", icon: "🔍", cls: "review", color: "var(--status-review)" },
  { key: "Selesai", labelKey: "status_selesai", fallback: "Selesai", icon: "✅", cls: "selesai", color: "var(--status-done)" },
  { key: "Tertunda", labelKey: "status_tertunda", fallback: "Tertunda", icon: "⏸️", cls: "tertunda", color: "var(--status-delay)" }
];

const STREAM_META = {
  Nikel: { icon: "🔩" },
  Emas: { icon: "✨" },
  Bauksit: { icon: "🪨" },
  Geoteknik: { icon: "⛰️" },
  GGD: { icon: "🧭" }
};

// Helper to get all streams associated with a task (its origin stream + any tagged team member streams)
function getTaskStreams(task) {
  if (!task) return [];
  const set = new Set();
  if (task.stream) set.add(task.stream);
  if (task.jobType === 'Tim' && Array.isArray(task.teamMembers)) {
    task.teamMembers.forEach(function (m) {
      if (m && m.stream) set.add(m.stream);
    });
  }
  return Array.from(set);
}

function isTaskInStream(task, stream) {
  if (!task || !stream) return false;
  if (task.stream === stream) return true;
  if (task.jobType === 'Tim' && Array.isArray(task.teamMembers)) {
    return task.teamMembers.some(function (m) {
      return m && m.stream === stream;
    });
  }
  return false;
}

// State of the stream/status popup (so it can refresh after edits/sync)
let activeLane = null;

function getLaneTasks(stream, statusKey) {
  return db.tasks
    .filter(t => {
      if (!isTaskInStream(t, stream)) return false;
      const matched = DASHBOARD_STATUSES.find(st => st.key.toLowerCase() === (t.status || "").toLowerCase());
      return (matched ? matched.key : "Perencanaan") === statusKey;
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function openLaneModal(stream, statusKey) {
  activeLane = { stream, statusKey };
  const search = document.getElementById("lane-modal-search");
  if (search) search.value = "";
  renderLaneModal();
  document.getElementById("lane-modal").classList.remove("hidden");
}

function renderLaneModal() {
  if (!activeLane) return;
  const { stream, statusKey } = activeLane;
  const statusDef = DASHBOARD_STATUSES.find(s => s.key === statusKey);
  const statusLabel = typeof translateStr === 'function' ? translateStr(statusDef.labelKey) : (statusDef.icon + " " + statusDef.fallback);
  const streamLabel = typeof translateStr === 'function' ? translateStr('stream_' + stream.toLowerCase()) : stream;

  const allTasks = getLaneTasks(stream, statusKey);
  const q = (document.getElementById("lane-modal-search")?.value || "").toLowerCase().trim();
  const tasks = q
    ? allTasks.filter(t => (t.name + " " + t.desc + " " + (t.pic?.name || "") + " " + (t.lkNumber || "") + " " + (t.location || "")).toLowerCase().includes(q))
    : allTasks;

  document.getElementById("lane-modal-header").className = `lane-modal-header ${stream.toLowerCase()}-header`;
  document.getElementById("lane-modal-title").innerHTML =
    `<span class="lane-modal-stream-icon">${STREAM_META[stream]?.icon || ""}</span>` +
    `<span>${escapeHTML(streamLabel)}</span>` +
    `<span class="lane-modal-sep">›</span>` +
    `<span class="lane-modal-status" style="color:${statusDef.color}">${statusLabel}</span>`;
  document.getElementById("lane-modal-count").textContent =
    q ? `${tasks.length} dari ${allTasks.length} pekerjaan` : `${allTasks.length} pekerjaan`;

  const grid = document.getElementById("lane-modal-grid");
  grid.innerHTML = "";
  if (tasks.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1;">
        <div class="empty-icon">📭</div>
        <p>${q ? 'Tidak ada pekerjaan yang cocok dengan pencarian.' : (typeof translateStr === 'function' ? translateStr('empty_lane') : 'Belum ada pekerjaan')}</p>
      </div>`;
    return;
  }
  tasks.forEach(task => grid.appendChild(createTaskCard(task)));
}

function closeLaneModal() {
  activeLane = null;
  document.getElementById("lane-modal").classList.add("hidden");
}

function closeLaneModalOutside(e) {
  if (e.target.id === "lane-modal") closeLaneModal();
}

function renderDashboard() {
  const streams = ["Nikel", "Emas", "Bauksit", "Geoteknik", "GGD"];
  const counts = { Nikel: 0, Emas: 0, Bauksit: 0, Geoteknik: 0, GGD: 0 };

  // Group tasks by stream and status
  const tasksByStreamAndStatus = {};
  streams.forEach(s => {
    tasksByStreamAndStatus[s] = {
      Perencanaan: [],
      Berjalan: [],
      Review: [],
      Selesai: [],
      Tertunda: []
    };
  });

  const sortedTasks = [...db.tasks].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  sortedTasks.forEach(task => {
    const matchedStatus = DASHBOARD_STATUSES.find(st => st.key.toLowerCase() === (task.status || "").toLowerCase());
    const statusKey = matchedStatus ? matchedStatus.key : "Perencanaan";

    // Streams where this task should appear (origin stream + any tagged team member streams)
    const taskStreams = getTaskStreams(task);

    taskStreams.forEach(streamName => {
      if (counts[streamName] !== undefined) {
        counts[streamName]++;
        if (tasksByStreamAndStatus[streamName][statusKey]) {
          tasksByStreamAndStatus[streamName][statusKey].push(task);
        }
      }
    });
  });

  // Render each stream column with 5 status wadah
  streams.forEach(stream => {
    const listContainer = document.getElementById("tasks-" + stream.toLowerCase());
    if (!listContainer) return;

    listContainer.innerHTML = "";

    DASHBOARD_STATUSES.forEach(statusDef => {
      const tasksInLane = tasksByStreamAndStatus[stream][statusDef.key] || [];
      const count = tasksInLane.length;
      const statusLabel = typeof translateStr === 'function' ? translateStr(statusDef.labelKey) : (statusDef.icon + " " + statusDef.fallback);

      // Compact count tile — click to open the full list in a large popup
      const lane = document.createElement("div");
      lane.className = `status-lane status-lane-${statusDef.cls}${count === 0 ? ' is-empty' : ''}`;
      lane.dataset.stream = stream;
      lane.dataset.status = statusDef.key;
      lane.title = `Klik untuk melihat pekerjaan ${stream} – ${statusDef.fallback}`;
      lane.onclick = () => openLaneModal(stream, statusDef.key);
      lane.innerHTML = `
        <div class="status-lane-header">
          <div class="status-lane-title">
            <span class="status-lane-dot" style="background:${statusDef.color}"></span>
            <span class="status-lane-name">${statusLabel}</span>
          </div>
          <span class="status-lane-count" style="${count > 0 ? `color:${statusDef.color};` : ''}">${count}</span>
        </div>
      `;
      listContainer.appendChild(lane);
    });

    // Update badge values
    const badgeEl = document.getElementById("badge-" + stream.toLowerCase());
    if (badgeEl) badgeEl.textContent = counts[stream];
    const countEl = document.getElementById("count-" + stream);
    if (countEl) countEl.textContent = counts[stream];
    const statEl = document.getElementById("stat-" + stream.toLowerCase());
    if (statEl) statEl.textContent = counts[stream];
  });

  // Overall Total Stat
  const totalStat = document.getElementById("stat-total");
  if (totalStat) totalStat.textContent = db.tasks.length;

  // Active Critical & High Priority Stats
  const statCritEl = document.getElementById("stat-kritis");
  if (statCritEl) statCritEl.textContent = db.tasks.filter(t => t.priority === 'Kritis' && t.status !== 'Selesai').length;
  const statHighEl = document.getElementById("stat-tinggi");
  if (statHighEl) statHighEl.textContent = db.tasks.filter(t => t.priority === 'Tinggi' && t.status !== 'Selesai').length;

  // Render All Streams Task Detail Table at top of Dashboard (active tasks only, exclude 'Selesai')
  const dashTableBody = document.getElementById("dashboard-all-tasks-body");
  if (dashTableBody) {
    dashTableBody.innerHTML = "";
    const dashStreamSelect = document.getElementById("dashboard-filter-stream");
    const dashStreamFilter = dashStreamSelect ? dashStreamSelect.value : "";
    const activeDashTasks = sortedTasks.filter(t => (t.status || "").toLowerCase() !== "selesai");
    const filteredDashTasks = dashStreamFilter
      ? activeDashTasks.filter(t => isTaskInStream(t, dashStreamFilter))
      : activeDashTasks;

    if (filteredDashTasks.length === 0) {
      dashTableBody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 24px;">
            ${dashStreamFilter ? 'Belum ada pekerjaan aktif pada stream ' + escapeHTML(dashStreamFilter) + '.' : 'Belum ada pekerjaan aktif saat ini.'}
          </td>
        </tr>
      `;
    } else {
      filteredDashTasks.forEach(task => {
        const tr = document.createElement("tr");
        tr.style.cursor = "pointer";
        tr.onclick = () => openTaskDetail(task.id);

        const statusClass = "status-" + (task.status || "Perencanaan").toLowerCase().replace(" ", "-");
        const taskJobType = task.jobType || 'Individu';
        const teamCount = (task.teamMembers && task.teamMembers.length) ? task.teamMembers.length : 0;
        const teamCountLabel = taskJobType === 'Tim' && teamCount > 0
          ? `<div style="font-size:0.81rem;color:var(--stream-geoteknik);margin-top:2px;font-weight:500;">+${teamCount} anggota tim</div>`
          : '';
        const categoryTag = task.jobCategory
          ? `<span class="task-type-chip" style="background:var(--border-color); color:var(--text-primary); margin-left:6px;">${escapeHTML(task.jobCategory)}</span>`
          : '';
        const lkMeta = task.lkNumber
          ? `<span style="color:var(--text-muted);font-size:0.875rem;font-weight:500;margin-left:8px;">📄 LK: ${escapeHTML(task.lkNumber)}</span>`
          : '';

        tr.innerHTML =
          `<td>` +
          `<div style="font-weight:700;font-size:1.06rem;margin-bottom:5px;">${escapeHTML(task.name)}${lkMeta}</div>` +
          `<span class="task-type-chip ${taskJobType.toLowerCase()}">${taskJobType === 'Tim' ? '👥' : '👤'} ${taskJobType}</span>` +
          categoryTag +
          `</td>` +
          `<td><span class="user-stream-tag ${(task.stream || '').toLowerCase()}-tag">${escapeHTML(task.stream || '-')}</span></td>` +
          `<td>` +
          `<div style="font-size:0.97rem;font-weight:600;">${escapeHTML(task.pic ? task.pic.name : '-')}</div>` +
          `<div style="font-size:0.875rem;color:var(--text-muted)">${escapeHTML(task.pic ? task.pic.position : '')}</div>` +
          teamCountLabel +
          `</td>` +
          `<td>` +
          `<div style="display:flex;align-items:center;gap:8px;">` +
          `<div class="task-card-progress-bar" style="margin-bottom:0;width:64px;">` +
          `<div class="task-card-progress-fill" style="width:${task.progress || 0}%;background:var(--stream-${(task.stream || 'nikel').toLowerCase()});"></div>` +
          `</div>` +
          `<span style="font-size:0.97rem;font-weight:600;">${task.progress || 0}%</span>` +
          `</div>` +
          `</td>` +
          `<td><span class="task-card-badge ${statusClass}">${translateTaskStatus(task.status)}</span></td>`;

        dashTableBody.appendChild(tr);
      });
    }
  }

  // Update SM Critical badge in sidebar
  updateSmCriticalBadge();

  // Update Superadmin password reset requests badge in sidebar
  if (typeof isSuperAdmin === "function" && isSuperAdmin() && typeof loadPasswordRequests === "function") {
    loadPasswordRequests();
  }

  // Keep the open stream/status popup in sync with data changes
  if (activeLane) renderLaneModal();

  // If SM monitoring is currently active, keep its table updated
  const smSec = document.getElementById("section-sm-monitoring");
  if (smSec && smSec.classList.contains("active")) {
    renderSmMonitoring();
  }

  // If My Tasks is currently active, keep its table updated
  const myTasksSec = document.getElementById("section-my-tasks");
  if (myTasksSec && myTasksSec.classList.contains("active")) {
    renderMyTasks();
  }
}

function createTaskCard(task) {
  const wrapper = document.createElement("div");
  wrapper.className = `task-card-wrap ${task.stream.toLowerCase()}-border`;

  wrapper.onclick = () => openTaskDetail(task.id);

  const picInitials = task.pic && task.pic.name ? task.pic.name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase() : "PIC";
  const dateFormatted = formatDateString(task.end);
  const statusClass = "status-" + (task.status || "Perencanaan").toLowerCase().replace(" ", "-");

  const isCrossStream = activeLane && activeLane.stream && task.stream !== activeLane.stream;
  const teamChip = task.jobType === 'Tim'
    ? `<span class="task-card-badge" style="background:rgba(99,102,241,0.2); color:#a5b4fc; border:1px solid rgba(99,102,241,0.4)">👥 Tim (${task.stream})</span>`
    : '';

  wrapper.innerHTML = `
    <div class="task-card-header">
      <div class="task-card-title">${escapeHTML(task.name)}</div>
      <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
        ${teamChip}
        ${task.jobCategory ? `<span class="task-card-badge" style="background:var(--border-color); color:var(--text-primary); border:1px solid rgba(255,255,255,0.1)">${task.jobCategory}</span>` : ''}
        <span class="task-card-badge ${statusClass}">${translateTaskStatus(task.status)}</span>
      </div>
    </div>
    <p class="task-card-desc">${escapeHTML(task.desc)}</p>
    ${task.lkNumber ? `<div style="font-size:0.75rem;color:var(--text-secondary);margin:4px 0;">📄 LK: <strong>${escapeHTML(task.lkNumber)}</strong></div>` : ''}
    <div class="task-card-progress-bar">
      <div class="task-card-progress-fill" style="width: ${task.progress}%"></div>
    </div>
    <div class="task-card-footer">
      <div class="task-card-pic" title="${escapeHTML(task.pic ? task.pic.name : '')} (${escapeHTML(task.pic ? task.pic.position : '')})">
        <div class="task-pic-avatar">${picInitials}</div>
        <span>${escapeHTML(task.pic && task.pic.name ? task.pic.name.split(" ")[0] : '-')}</span>
      </div>
      <div class="task-card-dates">
        <span>📅 Target: ${dateFormatted}</span>
      </div>
    </div>
  `;

  return wrapper;
}

// ==========================================================================
// TASK COLLABORATION & PERMISSIONS HELPERS
// ==========================================================================

function isUserPicOrOwner(task, user) {
  if (!task || !user || !task.pic) return false;
  const userEmail = (user.email || '').trim().toLowerCase();
  const userName = (user.name || '').trim().toLowerCase();
  const picEmail = (task.pic.email || '').trim().toLowerCase();
  const picName = (task.pic.name || '').trim().toLowerCase();
  return (picEmail && picEmail === userEmail) || (picName && picName === userName);
}

function isUserTeamMember(task, user) {
  if (!task || !user) return false;
  if (task.jobType !== 'Tim' || !Array.isArray(task.teamMembers)) return false;
  const userEmail = (user.email || '').trim().toLowerCase();
  const userName = (user.name || '').trim().toLowerCase();
  return task.teamMembers.some(function (m) {
    if (!m) return false;
    const mEmail = (m.email || '').trim().toLowerCase();
    const mName = (m.name || '').trim().toLowerCase();
    return (mEmail && mEmail === userEmail) || (mName && mName === userName);
  });
}

function canUserEditTask(task, user) {
  if (!task || !user) return false;
  if (typeof isSuperAdmin === 'function' && isSuperAdmin()) return true;
  return isUserPicOrOwner(task, user) || isUserTeamMember(task, user);
}

function canUserCommentOnTask(task, user) {
  if (!task || !user) return false;
  if (typeof isSuperAdmin === 'function' && isSuperAdmin()) return true;
  if (user.stream === 'Management') return true;
  if (user.stream === task.stream) return true;
  return isUserPicOrOwner(task, user) || isUserTeamMember(task, user);
}

function renderMyTasks() {
  const container = document.getElementById("my-tasks-list");
  if (!container) return;
  container.innerHTML = "";

  const myTasks = db.tasks.filter(t => isUserPicOrOwner(t, db.currentUser) || isUserTeamMember(t, db.currentUser));

  const searchEl = document.getElementById("my-tasks-search");
  const searchVal = searchEl ? searchEl.value.toLowerCase().trim() : "";
  const streamFilterEl = document.getElementById("my-tasks-filter-stream");
  const streamFilter = streamFilterEl ? streamFilterEl.value : "";

  const filtered = myTasks.filter(task => {
    const matchesSearch = !searchVal ||
      (task.name && task.name.toLowerCase().includes(searchVal)) ||
      (task.desc && task.desc.toLowerCase().includes(searchVal)) ||
      (task.pic && task.pic.name && task.pic.name.toLowerCase().includes(searchVal)) ||
      (task.lkNumber && task.lkNumber.toLowerCase().includes(searchVal));
    const matchesStream = !streamFilter || task.stream === streamFilter;
    return matchesSearch && matchesStream;
  });

  if (myTasks.length === 0) {
    container.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 40px 20px; color: var(--text-muted);">
          <div style="font-size: 2.2rem; margin-bottom: 10px;">📭</div>
          <h3 style="font-size: 1rem; color: var(--text-primary); margin-bottom: 6px;">${typeof translateStr === 'function' ? translateStr('empty_my_tasks') : 'Belum Ada Pekerjaan'}</h3>
          <p style="font-size: 0.85rem; margin-bottom: 15px;">${typeof translateStr === 'function' ? translateStr('empty_my_tasks_desc') : 'Anda belum memiliki pekerjaan pribadi maupun tim. Mulai tambahkan pekerjaan sekarang!'}</p>
          <button class="btn-primary sm" onclick="showSection('add-task', document.getElementById('nav-add-task'))">${typeof translateStr === 'function' ? translateStr('btn_add_task') : '+ Tambah Pekerjaan'}</button>
        </td>
      </tr>
    `;
    return;
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 30px;">
          Tidak ada pekerjaan ditemukan.
        </td>
      </tr>
    `;
    return;
  }

  filtered.forEach(function (task) {
    const tr = document.createElement("tr");
    const statusClass = "status-" + task.status.toLowerCase().replace(" ", "-");
    const taskJobType = task.jobType || 'Individu';
    const teamCount = (task.teamMembers && task.teamMembers.length) ? task.teamMembers.length : 0;
    const teamCountLabel = taskJobType === 'Tim' && teamCount > 0
      ? '<div style="font-size:0.81rem;color:var(--stream-geoteknik);margin-top:2px;font-weight:500;">+' + teamCount + ' anggota tim</div>'
      : '';

    const isPic = isUserPicOrOwner(task, db.currentUser);
    const roleBadge = isPic
      ? '<span class="task-card-badge" style="background:rgba(52,211,153,0.15); color:#34d399; border:1px solid rgba(52,211,153,0.3)">👤 PIC Utama</span>'
      : '<span class="task-card-badge" style="background:rgba(99,102,241,0.2); color:#a5b4fc; border:1px solid rgba(99,102,241,0.4)">👥 Anggota Tim</span>';

    const canEditThis = canUserEditTask(task, db.currentUser);
    const canDeleteThis = isPic || (typeof isSuperAdmin === 'function' && isSuperAdmin()) || (db.currentUser && db.currentUser.stream === task.stream);

    const categoryTag = task.jobCategory ? '<span class="task-type-chip" style="background:var(--border-color); color:var(--text-primary); margin-left:6px;">' + task.jobCategory + '</span>' : '';

    let actionBtns = '';
    if (canEditThis) {
      actionBtns += '<button class="btn-table-edit" onclick="event.stopPropagation(); editTask(\'' + task.id + '\')">✏️ Edit</button>';
    }
    if (canDeleteThis) {
      actionBtns += '<button class="btn-table-delete" onclick="event.stopPropagation(); askDeleteTask(\'' + task.id + '\')">🗑️ Hapus</button>';
    }

    const lkMeta = task.lkNumber ? '<span style="color:var(--text-muted);font-size:0.875rem;font-weight:500;margin-left:8px;">📄 LK: ' + escapeHTML(task.lkNumber) + '</span>' : '';

    tr.innerHTML =
      '<td style="cursor:pointer" onclick="openTaskDetail(\'' + task.id + '\')">' +
      '<div style="font-weight:700;font-size:1.06rem;margin-bottom:5px;">' + escapeHTML(task.name) + lkMeta + '</div>' +
      '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">' +
      roleBadge +
      '<span class="task-type-chip ' + taskJobType.toLowerCase() + '">' + (taskJobType === 'Tim' ? '👥' : '👤') + ' ' + taskJobType + '</span>' +
      categoryTag +
      '</div>' +
      '</td>' +
      '<td><span class="user-stream-tag ' + task.stream.toLowerCase() + '-tag">' + task.stream + '</span></td>' +
      '<td>' +
      '<div style="font-size:0.97rem;font-weight:600;">' + escapeHTML(task.pic ? task.pic.name : '-') + '</div>' +
      '<div style="font-size:0.875rem;color:var(--text-muted)">' + escapeHTML(task.pic ? task.pic.position : '') + '</div>' +
      teamCountLabel +
      '</td>' +
      '<td>' +
      '<div style="display:flex;align-items:center;gap:8px;">' +
      '<div class="task-card-progress-bar" style="margin-bottom:0;width:64px;">' +
      '<div class="task-card-progress-fill" style="width:' + task.progress + '%"></div>' +
      '</div>' +
      '<span style="font-size:0.97rem;font-weight:600;">' + task.progress + '%</span>' +
      '</div>' +
      '</td>' +
      '<td><span class="task-card-badge ' + statusClass + '">' + translateTaskStatus(task.status) + '</span></td>' +
      '<td style="text-align:right">' +
      actionBtns +
      '</td>';

    container.appendChild(tr);
  });
}

let streamViewMode = "table"; // Default mode

function setStreamViewMode(mode) {
  streamViewMode = mode;
  const tableWrap = document.getElementById("stream-filter-table-wrap");
  const listWrap = document.getElementById("stream-filter-list");
  const btnTable = document.getElementById("btn-stream-table");
  const btnCards = document.getElementById("btn-stream-cards");

  if (mode === "table") {
    tableWrap.classList.remove("hidden");
    listWrap.classList.add("hidden");
    btnTable.classList.add("active");
    btnCards.classList.remove("active");
  } else {
    tableWrap.classList.add("hidden");
    listWrap.classList.remove("hidden");
    btnTable.classList.remove("active");
    btnCards.classList.add("active");
  }
}

function renderStreamFilteredList(stream) {
  const container = document.getElementById("stream-filter-list");
  container.innerHTML = "";

  const tableBody = document.getElementById("stream-filter-table-body");
  tableBody.innerHTML = "";

  const streamTasks = db.tasks.filter(t => isTaskInStream(t, stream));

  // Set visual mode active class on render
  setStreamViewMode(streamViewMode);

  if (streamTasks.length === 0) {
    const translatedStream = typeof translateStr === 'function' ? translateStr('stream_' + stream.toLowerCase()) : stream;
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1/-1; background: var(--bg-card); border-radius: 14px; border: 1px solid var(--border-color)">
        <div class="empty-icon">📭</div>
        <h3>${typeof translateStr === 'function' ? translateStr('empty_my_tasks') : 'Belum Ada Pekerjaan'}</h3>
        <p>${typeof translateStr === 'function' ? translateStr('empty_stream') : 'Belum ada progress pekerjaan untuk stream'} ${translatedStream}.</p>
      </div>
    `;
    tableBody.innerHTML = `
      <tr>
        <td colspan="4" style="text-align: center; color: var(--text-muted); padding: 30px;">
          ${typeof translateStr === 'function' ? translateStr('empty_stream') : 'Belum ada progress pekerjaan untuk stream'} ${translatedStream}.
        </td>
      </tr>
    `;
    return;
  }

  streamTasks.forEach(task => {
    // 1. Populate Cards View
    const cardWrap = document.createElement("div");
    cardWrap.className = `task-card-wrap ${task.stream.toLowerCase()}-border`;
    cardWrap.onclick = () => openTaskDetail(task.id);

    const isOrigin = task.stream === stream;
    const teamChip = !isOrigin && task.jobType === 'Tim'
      ? `<span class="task-card-badge" style="background:rgba(99,102,241,0.2); color:#a5b4fc; border:1px solid rgba(99,102,241,0.4)">👥 Tim (${task.stream})</span>`
      : '';

    const statusClass = "status-" + task.status.toLowerCase().replace(" ", "-");
    const dateStart = formatDateString(task.start);
    const dateEnd = formatDateString(task.end);
    const initials = task.pic.name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();

    cardWrap.innerHTML = `
      <div class="task-card-header">
        <div class="task-card-title">${escapeHTML(task.name)}</div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
          ${teamChip}
          ${task.jobCategory ? `<span class="task-card-badge" style="background:var(--border-color); color:var(--text-primary); border:1px solid rgba(255,255,255,0.1)">${task.jobCategory}</span>` : ''}
          <span class="task-card-badge ${statusClass}">${translateTaskStatus(task.status)}</span>
        </div>
      </div>
          <span class="task-card-badge ${statusClass}">${translateTaskStatus(task.status)}</span>
        </div>
      </div>
      <p class="task-card-desc">${escapeHTML(task.desc)}</p>
      <div style="font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 8px;">
        <div>📍 Lokasi: ${escapeHTML(task.location || '-')}</div>
        ${task.lkNumber ? `<div>📄 No. LK: ${escapeHTML(task.lkNumber)}</div>` : ''}
        <div>📅 ${dateStart} - ${dateEnd}</div>
      </div>
      <div class="task-card-progress-bar">
        <div class="task-card-progress-fill" style="width: ${task.progress}%"></div>
      </div>
      <div class="task-card-footer">
        <div class="task-card-pic" title="${escapeHTML(task.pic.name)} (${escapeHTML(task.pic.position)})">
          <div class="task-pic-avatar">${initials}</div>
          <span>${escapeHTML(task.pic.name)}</span>
        </div>
        <span>Progress: ${task.progress}%</span>
      </div>
    `;

    container.appendChild(cardWrap);

    // 2. Populate Table View
    const tr = document.createElement("tr");
    tr.style.cursor = "pointer";
    tr.onclick = () => openTaskDetail(task.id);

    tr.innerHTML = `
      <td>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap;">
          <div style="font-weight: 600; font-size: 0.95rem; color: var(--text-primary);">
            ${escapeHTML(task.name)}
          </div>
          ${teamChip}
          ${task.jobCategory ? `<span class="task-card-badge" style="background:var(--border-color); color:var(--text-primary); border:1px solid rgba(255,255,255,0.1); padding: 2px 8px;">${task.jobCategory}</span>` : ''}
        </div>
        <div style="font-size: 0.8rem; color: var(--text-secondary); line-height: 1.4; max-width: 400px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
          ${escapeHTML(task.desc)}
        </div>
        <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 4px; display: flex; gap: 8px; flex-wrap: wrap;">
          <span>📍 ${escapeHTML(task.location || '-')}</span>
          ${task.lkNumber ? `<span>•</span><span>📄 LK: ${escapeHTML(task.lkNumber)}</span>` : ''}
          <span>•</span>
          <span>⚠️ Prioritas: ${normalizeTaskPriority(task.priority)}</span>
        </div>
      </td>
      <td>
        <div style="display: flex; align-items: center; gap: 8px;">
          <div class="task-pic-avatar" style="width: 28px; height: 28px; font-size: 0.75rem;">${initials}</div>
          <div>
            <div style="font-size: 0.85rem; font-weight: 600;">${escapeHTML(task.pic.name)}</div>
            <div style="font-size: 0.75rem; color: var(--text-muted);">${escapeHTML(task.pic.position)}</div>
          </div>
        </div>
      </td>
      <td>
        <div style="font-size: 0.85rem; font-weight: 500; color: var(--text-primary);">
          ${dateStart} - ${dateEnd}
        </div>
        <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 2px;">
          Target: ${formatDateString(task.end)}
        </div>
      </td>
      <td>
        <div style="display: flex; flex-direction: column; gap: 4px; max-width: 140px;">
          <span class="task-card-badge ${statusClass}" style="width: fit-content; margin-bottom: 2px;">${translateTaskStatus(task.status)}</span>
          <div style="display: flex; align-items: center; gap: 8px;">
            <div class="task-card-progress-bar" style="margin-bottom: 0; height: 5px; width: 80px;">
              <div class="task-card-progress-fill" style="width: ${task.progress}%; background: var(--stream-${task.stream.toLowerCase()});"></div>
            </div>
            <span style="font-size: 0.75rem; color: var(--text-secondary); font-weight: 500;">${task.progress}%</span>
          </div>
        </div>
      </td>
    `;
    tableBody.appendChild(tr);
  });
}

// ==========================================================================
// TASK CREATION / EDIT FLOW
// ==========================================================================

function updateProgressLabel(val) {
  document.getElementById("progress-value").textContent = val + "%";
}

function addMilestone(text = "", checked = false) {
  const container = document.getElementById("milestones-container");
  const div = document.createElement("div");
  div.className = "milestone-item";
  div.innerHTML = `
    <input type="text" class="form-input milestone-input-text" placeholder="Nama milestone / tahap kerja" value="${escapeHTML(text)}" />
    <input type="checkbox" class="detail-milestone-checkbox milestone-input-check" ${checked ? 'checked' : ''} />
    <button type="button" class="btn-remove-milestone" onclick="this.parentElement.remove()">✕</button>
  `;
  container.appendChild(div);
}

function resetTaskForm() {
  editingTaskId = null;
  document.getElementById("task-form").reset();
  document.getElementById("task-submit-label").textContent = "Simpan Pekerjaan";
  document.getElementById("progress-value").textContent = "0%";
  document.getElementById("milestones-container").innerHTML = "";

  // Reset job type to Individu and Category to optional (empty)
  setJobType('Individu');
  setJobCategory('');
  selectedTeamMembers = [];
  updateSelectedMembersDisplay();

  // Keep user stream as pre-selection
  if (db.currentUser) {
    document.getElementById("task-stream").value = db.currentUser.stream;
  }
}

// ==========================================================================
// JOB TYPE (INDIVIDU / TIM)
// ==========================================================================

function setJobType(type) {
  document.getElementById('task-job-type').value = type;
  document.getElementById('btn-individu').classList.toggle('active', type === 'Individu');
  document.getElementById('btn-tim').classList.toggle('active', type === 'Tim');

  const panel = document.getElementById('team-members-panel');
  if (type === 'Tim') {
    panel.classList.remove('hidden');
    teamFilterStream = 'all';
    document.querySelectorAll('.team-filter-btn').forEach(function (b) { b.classList.remove('active'); });
    var firstBtn = document.querySelector('.team-filter-btn:first-child');
    if (firstBtn) firstBtn.classList.add('active');
    var searchEl = document.getElementById('team-search');
    if (searchEl) searchEl.value = '';
    renderTeamUserList();
  } else {
    panel.classList.add('hidden');
  }
}

function setJobCategory(cat, allowToggle) {
  const input = document.getElementById('task-job-category');
  const nextVal = (allowToggle && input && input.value === cat) ? '' : (cat || '');
  if (input) input.value = nextVal;
  document.getElementById('btn-kpi').classList.toggle('active', nextVal === 'KPI');
  document.getElementById('btn-non-kpi').classList.toggle('active', nextVal === 'Non-KPI');
}


function filterTeamUsers(stream, btn) {
  teamFilterStream = stream;
  document.querySelectorAll('.team-filter-btn').forEach(function (b) { b.classList.remove('active'); });
  btn.classList.add('active');
  renderTeamUserList();
}

function renderTeamUserList() {
  var container = document.getElementById('team-user-list');
  if (!container) return;

  var searchEl = document.getElementById('team-search');
  var searchVal = searchEl ? searchEl.value.toLowerCase().trim() : '';
  var currentEmail = db.currentUser ? db.currentUser.email.toLowerCase() : '';

  var users = db.users.filter(function (u) {
    if (u.email.toLowerCase() === currentEmail) return false;
    if (teamFilterStream !== 'all' && u.stream !== teamFilterStream) return false;
    if (searchVal) {
      var haystack = (u.name + ' ' + u.position + ' ' + u.stream).toLowerCase();
      if (haystack.indexOf(searchVal) === -1) return false;
    }
    return true;
  });

  if (users.length === 0) {
    container.innerHTML = '<div class="team-user-empty">Tidak ada pengguna ditemukan untuk filter ini.</div>';
    return;
  }

  container.innerHTML = '';
  users.forEach(function (u) {
    var isSelected = selectedTeamMembers.some(function (m) { return m.email === u.email; });
    var initials = u.name.split(' ').map(function (n) { return n[0]; }).slice(0, 2).join('').toUpperCase();
    var streamClass = u.stream.toLowerCase() + '-tag';

    var item = document.createElement('div');
    item.className = 'team-user-item' + (isSelected ? ' selected' : '');
    item.onclick = (function (user) { return function () { toggleTeamMember(user); }; })(u);
    item.innerHTML =
      '<div class="team-user-avatar">' + initials + '</div>' +
      '<div class="team-user-info">' +
      '<span class="team-user-name">' + escapeHTML(u.name) + '</span>' +
      '<span class="team-user-pos">' + escapeHTML(u.position) + '</span>' +
      '</div>' +
      '<span class="team-user-stream-tag user-stream-tag ' + streamClass + '">' + u.stream + '</span>' +
      '<div class="team-user-check">' + (isSelected ? '✓' : '') + '</div>';
    container.appendChild(item);
  });
}

function toggleTeamMember(user) {
  var idx = selectedTeamMembers.findIndex(function (m) { return m.email === user.email; });
  if (idx === -1) {
    selectedTeamMembers.push({
      email: user.email,
      name: user.name,
      position: user.position,
      stream: user.stream
    });
  } else {
    selectedTeamMembers.splice(idx, 1);
  }
  renderTeamUserList();
  updateSelectedMembersDisplay();
}

function updateSelectedMembersDisplay() {
  var wrap = document.getElementById('team-selected-wrap');
  var container = document.getElementById('team-selected-members');
  if (!wrap || !container) return;

  if (selectedTeamMembers.length === 0) {
    wrap.classList.add('hidden');
    return;
  }

  wrap.classList.remove('hidden');
  container.innerHTML = '';

  selectedTeamMembers.forEach(function (m) {
    var initials = m.name.split(' ').map(function (n) { return n[0]; }).slice(0, 2).join('').toUpperCase();
    var badge = document.createElement('div');
    badge.className = 'team-member-badge';
    badge.innerHTML =
      '<div class="team-member-badge-avatar">' + initials + '</div>' +
      '<span>' + escapeHTML(m.name.split(' ')[0]) + '</span>' +
      '<button type="button" class="team-member-badge-remove" onclick="removeTeamMember(\'' + m.email + '\')" title="Hapus ' + escapeHTML(m.name) + '">✕</button>';
    container.appendChild(badge);
  });
}

function removeTeamMember(email) {
  selectedTeamMembers = selectedTeamMembers.filter(function (m) { return m.email !== email; });
  renderTeamUserList();
  updateSelectedMembersDisplay();
}



function handleAddTask(e) {
  e.preventDefault();

  const name = document.getElementById("task-name").value.trim();
  const desc = document.getElementById("task-desc").value.trim();
  const stream = document.getElementById("task-stream").value;
  const status = document.getElementById("task-status").value;
  const location = document.getElementById("task-location").value.trim();
  const lkNumber = document.getElementById("task-lk-number") ? document.getElementById("task-lk-number").value.trim() : "";
  const priority = document.getElementById("task-priority").value;
  const start = document.getElementById("task-start").value;
  const end = document.getElementById("task-end").value;
  const progress = parseInt(document.getElementById("task-progress").value);
  const jobType = document.getElementById("task-job-type").value || 'Individu';
  const jobCategory = document.getElementById("task-job-category").value || '';
  const teamMembers = jobType === 'Tim' ? selectedTeamMembers.slice() : [];

  // Gather milestones
  const milestoneNodes = document.querySelectorAll(".milestone-item");
  const milestones = [];
  milestoneNodes.forEach(function (node) {
    const textVal = node.querySelector(".milestone-input-text").value.trim();
    const checkedVal = node.querySelector(".milestone-input-check").checked;
    if (textVal) {
      milestones.push({ text: textVal, checked: checkedVal });
    }
  });

  if (editingTaskId) {
    const index = db.tasks.findIndex(function (t) { return t.id === editingTaskId; });
    if (index !== -1) {
      const origTask = db.tasks[index];
      db.tasks[index] = Object.assign({}, origTask, {
        name: name, desc: desc, stream: stream, status: status,
        location: location, lkNumber: lkNumber, priority: priority, start: start, end: end,
        progress: progress, milestones: milestones,
        jobType: jobType, jobCategory: jobCategory, teamMembers: teamMembers
      });
      logAction("EDIT_TASK", "Memperbarui pekerjaan: " + name);
      showToast("Pekerjaan berhasil diperbarui!", "success");
    }
  } else {
    const newTask = {
      id: "task-" + Date.now(),
      name: name, desc: desc, stream: stream, status: status,
      location: location, lkNumber: lkNumber, priority: priority, start: start, end: end,
      progress: progress, jobType: jobType, jobCategory: jobCategory, teamMembers: teamMembers,
      pic: {
        name: db.currentUser.name,
        email: db.currentUser.email,
        position: db.currentUser.position
      },
      milestones: milestones,
      createdAt: new Date().toISOString()
    };
    db.tasks.push(newTask);
    logAction("ADD_TASK", "Membuat pekerjaan baru: " + name);
    showToast("Pekerjaan baru berhasil diunggah!", "success");
  }

  saveToStorage("tasks", db.tasks);

  // Trigger email notification to Senior Manager / Management if task is Significant / Critical
  if (priority === 'Signifikan' || priority === 'Kritis') {
    const savedTask = editingTaskId
      ? db.tasks.find(function (t) { return t.id === editingTaskId; })
      : db.tasks[db.tasks.length - 1];

    if (savedTask) {
      fetch('/api/notify-critical', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: savedTask, user: db.currentUser })
      }).then(r => r.json()).then(res => {
        if (res && res.success && res.notifiedCount > 0) {
          showToast(`Notifikasi email Kritis dikirim ke ${res.notifiedCount} pimpinan.`, "info");
        }
      }).catch(err => {
        console.warn('Gagal memicu notifikasi email Kritis:', err);
      });
    }
  }

  if (editingTaskId) {
    showSection("my-tasks", document.getElementById("nav-my-tasks"));
  } else {
    showSection("dashboard", document.getElementById("nav-dashboard"));
  }

  resetTaskForm();
  renderDashboard();
}

function editTask(id) {
  const task = db.tasks.find(function (t) { return t.id === id; });
  if (!task) return;

  if (!canUserEditTask(task, db.currentUser)) {
    showToast("Anda tidak memiliki izin untuk mengedit pekerjaan ini.", "error");
    return;
  }

  editingTaskId = task.id;

  document.getElementById("breadcrumb").textContent = "Edit Pekerjaan";
  document.getElementById("task-submit-label").textContent = "Perbarui Pekerjaan";

  document.getElementById("task-name").value = task.name;
  document.getElementById("task-desc").value = task.desc;
  document.getElementById("task-stream").value = task.stream;
  document.getElementById("task-status").value = task.status;
  document.getElementById("task-location").value = task.location || "";
  if (document.getElementById("task-lk-number")) {
    document.getElementById("task-lk-number").value = task.lkNumber || "";
  }
  const normalizedPriority = (task.priority === "Signifikan" || task.priority === "Kritis" || task.priority === "Tinggi")
    ? "Signifikan"
    : "Biasa";
  document.getElementById("task-priority").value = normalizedPriority;
  document.getElementById("task-start").value = task.start;
  document.getElementById("task-end").value = task.end;
  document.getElementById("task-progress").value = task.progress;
  document.getElementById("progress-value").textContent = task.progress + "%";

  // Restore job type & team members & category
  selectedTeamMembers = task.teamMembers ? task.teamMembers.slice() : [];
  setJobType(task.jobType || 'Individu');
  setJobCategory(task.jobCategory || '');
  updateSelectedMembersDisplay();

  // Re-build milestones list
  const container = document.getElementById("milestones-container");
  container.innerHTML = "";
  if (task.milestones && task.milestones.length > 0) {
    task.milestones.forEach(function (m) { addMilestone(m.text, m.checked); });
  }

  document.querySelectorAll(".section").forEach(function (sec) { sec.classList.remove("active"); });
  document.getElementById("section-add-task").classList.add("active");
  document.querySelectorAll(".nav-item").forEach(function (item) { item.classList.remove("active"); });
}

// ==========================================================================
// DETAILS MODAL & MILESTONE INTERACTIVE UPDATING
// ==========================================================================

function openTaskDetail(id) {
  const task = db.tasks.find(t => t.id === id);
  if (!task) return;

  const modal = document.getElementById("task-modal");
  const content = document.getElementById("modal-content");

  const streamClass = task.stream.toLowerCase() + "-tag";
  const statusClass = "status-" + task.status.toLowerCase().replace(" ", "-");

  const startStr = formatDateString(task.start);
  const endStr = formatDateString(task.end);

  // Check permissions: owner, tagged team member, or superadmin
  const isOwner = isUserPicOrOwner(task, db.currentUser);
  const isTeamMember = isUserTeamMember(task, db.currentUser);
  const canEdit = canUserEditTask(task, db.currentUser);

  let milestonesHTML = "";
  if (task.milestones && task.milestones.length > 0) {
    task.milestones.forEach((m, idx) => {
      milestonesHTML += `
        <div class="detail-milestone-row ${m.checked ? 'checked' : ''}">
          <div class="detail-milestone-dot"></div>
          <span class="detail-milestone-text">${escapeHTML(m.text)}</span>
          ${canEdit ?
          `<input type="checkbox" class="detail-milestone-checkbox" ${m.checked ? 'checked' : ''} onchange="toggleDetailMilestone('${task.id}', ${idx}, this)" />` :
          `<input type="checkbox" class="detail-milestone-checkbox" ${m.checked ? 'checked' : ''} disabled />`
        }
        </div>
      `;
    });
  } else {
    milestonesHTML = `<p style="font-size:0.85rem; color:var(--text-muted); font-style:italic">Tidak ada milestone khusus.</p>`;
  }

  // Build team/job-type & category section
  const jobType = task.jobType || 'Individu';
  const teamChip = '<span class="task-type-chip ' + jobType.toLowerCase() + '">' + (jobType === 'Tim' ? '👥' : '👤') + ' ' + jobType + '</span>';
  const jobCategory = task.jobCategory || '';
  const categoryChip = jobCategory ? '<span class="task-type-chip" style="background:var(--border-color); color:var(--text-primary);">' + jobCategory + '</span>' : '';

  let teamSectionHTML = '';
  if (jobType === 'Tim' && task.teamMembers && task.teamMembers.length > 0) {
    let memberRows = task.teamMembers.map(function (m) {
      const ini = m.name.split(' ').map(function (n) { return n[0]; }).slice(0, 2).join('').toUpperCase();
      const sc2 = m.stream.toLowerCase() + '-tag';
      return '<div class="detail-team-member">' +
        '<div class="detail-team-avatar">' + ini + '</div>' +
        '<div class="detail-team-info">' +
        '<span class="detail-team-name">' + escapeHTML(m.name) + '</span>' +
        '<span class="detail-team-pos">' + escapeHTML(m.position) + '</span>' +
        '</div>' +
        '<span class="detail-team-stream user-stream-tag ' + sc2 + '">' + m.stream + '</span>' +
        '</div>';
    }).join('');
    teamSectionHTML = '<div><h3 class="detail-section-title">👥 Anggota Tim</h3><div class="detail-team-list">' + memberRows + '</div></div>';
  }

  // Build Comments Section
  const canComment = canUserCommentOnTask(task, db.currentUser);
  let commentsHTML = '';
  if (task.comments && task.comments.length > 0) {
    commentsHTML = task.comments.map(c => `
      <div class="comment-item" style="margin-bottom:12px; padding:10px; background:var(--bg-card); border-radius:8px; border:1px solid var(--border-color);">
        <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:0.8rem;">
          <strong style="color:var(--text-primary)">${escapeHTML(c.author)} <span style="opacity:0.6;font-weight:normal;font-size:0.75rem;">(${escapeHTML(c.stream)})</span></strong>
          <span style="color:var(--text-muted)">${formatDateString(c.timestamp)}</span>
        </div>
        <div style="font-size:0.85rem; color:var(--text-secondary)">${escapeHTML(c.text)}</div>
      </div>
    `).join('');
  } else {
    commentsHTML = `<p style="font-size:0.85rem; color:var(--text-muted); font-style:italic">Belum ada komentar.</p>`;
  }

  let commentInputHTML = canComment ? `
    <div style="margin-top:12px; display:flex; gap:8px;">
      <input type="text" id="new-comment-input" class="form-input" placeholder="Tulis komentar..." style="flex:1;" onkeydown="if(event.key === 'Enter') submitComment('${task.id}')" />
      <button class="btn-primary sm" onclick="submitComment('${task.id}')">Kirim</button>
    </div>
  ` : `<p style="font-size:0.8rem; color:var(--text-muted); margin-top:12px;">🔒 Anda hanya dapat berkomentar pada stream Anda sendiri atau pekerjaan tim yang melibatkan Anda.</p>`;

  let actionButtonsHTML = '';
  if (canEdit) {
    actionButtonsHTML += '<button class="btn-primary sm" onclick="closeModal();editTask(\'' + task.id + '\')">✏️ Edit Pekerjaan</button>';
  }
  const canDeleteThisTask = isOwner || (typeof isSuperAdmin === 'function' && isSuperAdmin()) || (db.currentUser && db.currentUser.stream === task.stream);
  if (canDeleteThisTask) {
    actionButtonsHTML += '<button class="btn-danger" style="padding:8px 16px;font-size:0.85rem;" onclick="closeModal();askDeleteTask(\'' + task.id + '\')">🗑️ Hapus</button>';
  }

  content.innerHTML =
    '<div class="detail-header">' +
    '<div class="detail-stream-wrap">' +
    '<span class="user-stream-tag ' + streamClass + '">' + task.stream + '</span>' +
    '<div style="display:flex;gap:6px;align-items:center;">' + teamChip + categoryChip + '<span class="task-card-badge ' + statusClass + '">' + translateTaskStatus(task.status) + '</span></div>' +
    '</div>' +
    '<h2 class="detail-title">' + escapeHTML(task.name) + '</h2>' +
    '<div class="detail-meta-row">' +
    '<div class="detail-meta-item">👤 <strong>PIC:</strong> ' + escapeHTML(task.pic.name) + ' (' + escapeHTML(task.pic.position) + ')</div>' +
    '<div class="detail-meta-item">📍 <strong>Area:</strong> ' + escapeHTML(task.location || '-') + '</div>' +
    (task.lkNumber ? '<div class="detail-meta-item">📄 <strong>No. LK:</strong> ' + escapeHTML(task.lkNumber) + '</div>' : '') +
    '<div class="detail-meta-item">⚠️ <strong>Prioritas:</strong> ' + normalizeTaskPriority(task.priority) + '</div>' +
    '</div>' +
    '</div>' +
    '<div class="detail-body">' +
    '<div>' +
    '<h3 class="detail-section-title">Deskripsi Pekerjaan</h3>' +
    '<p class="detail-desc">' + escapeHTML(task.desc) + '</p>' +
    '</div>' +
    teamSectionHTML +
    '<div class="detail-progress-section">' +
    '<div class="detail-progress-header">' +
    '<span>Progress Timeline</span>' +
    '<span id="detail-progress-percent">' + task.progress + '%</span>' +
    '</div>' +
    '<div class="detail-progress-bar">' +
    '<div class="detail-progress-fill" id="detail-progress-fill" style="width:' + task.progress + '%"></div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text-muted);margin-top:8px;">' +
    '<span>Mulai: ' + startStr + '</span>' +
    '<span>Target Selesai: ' + endStr + '</span>' +
    '</div>' +
    '</div>' +
    '<div>' +
    '<h3 class="detail-section-title">Milestones / Tahapan Kerja</h3>' +
    '<div class="detail-milestones-list">' + milestonesHTML + '</div>' +
    (canEdit ? '<p style="font-size:0.75rem;color:var(--text-muted);margin-top:12px;">💡 Sebagai ' + (isOwner ? 'PIC' : 'Anggota Tim') + ', Anda dapat menandai/mencentang tahapan di atas langsung dari sini.</p>' : '') +
    '</div>' +
    '<div style="border-top:1px dashed var(--border-color); padding-top:18px;">' +
    '<h3 class="detail-section-title">💬 Komentar / Diskusi</h3>' +
    '<div class="detail-comments-list" style="max-height:250px; overflow-y:auto; padding-right:4px;">' + commentsHTML + '</div>' +
    commentInputHTML +
    '</div>' +
    (actionButtonsHTML ?
      '<div style="display:flex;gap:12px;align-items:center;border-top:1px solid var(--border-color);padding-top:18px;">' +
      actionButtonsHTML +
      '</div>' : '') +
    '</div>';

  modal.classList.remove("hidden");
}


function closeModal() {
  document.getElementById("task-modal").classList.add("hidden");
}

function closeModalOutside(e) {
  if (e.target.id === "task-modal") {
    closeModal();
  }
}

// PIC can check/uncheck milestone inside modal directly
function toggleDetailMilestone(taskId, milestoneIndex, checkbox) {
  const task = db.tasks.find(t => t.id === taskId);
  if (!task) return;

  // Set milestone checked status
  task.milestones[milestoneIndex].checked = checkbox.checked;

  // Auto-calculate progress based on milestones if user wants, or keep manual.
  // Let's implement smart update: if all milestones checked, make it 100%, if not, update visual checks.
  const row = checkbox.parentElement;
  if (checkbox.checked) {
    row.classList.add("checked");
  } else {
    row.classList.remove("checked");
  }

  // Update total progress based on ratio checked (only if there are milestones)
  const total = task.milestones.length;
  const checked = task.milestones.filter(m => m.checked).length;
  const calculatedProgress = Math.round((checked / total) * 100);

  task.progress = calculatedProgress;

  // Auto-update status if 100% finished
  if (calculatedProgress === 100) {
    task.status = "Selesai";
  } else if (calculatedProgress > 0 && task.status === "Perencanaan") {
    task.status = "Berjalan";
  }

  // Update UI inside modal without closing it
  document.getElementById("detail-progress-percent").textContent = task.progress + "%";
  document.getElementById("detail-progress-fill").style.width = task.progress + "%";

  // Re-render whole dashboard & lists to keep accurate sync
  saveToStorage("tasks", db.tasks);


  renderDashboard();
  renderMyTasks();
}

async function submitComment(taskId) {
  const input = document.getElementById('new-comment-input');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  const index = db.tasks.findIndex(t => t.id === taskId);
  if (index === -1) return;

  const task = db.tasks[index];
  if (!canUserCommentOnTask(task, db.currentUser)) {
    showToast("Anda tidak memiliki izin berkomentar pada pekerjaan ini.", "error");
    return;
  }

  if (!task.comments) task.comments = [];

  task.comments.push({
    id: 'cmt-' + Date.now(),
    text: text,
    author: db.currentUser.name,
    stream: db.currentUser.stream,
    timestamp: new Date().toISOString()
  });

  try {
    logAction("ADD_COMMENT", "Menambahkan komentar pada pekerjaan ID: " + taskId);
    saveToStorage("tasks", db.tasks);

    // Optimistic UI

    // We update on server if possible
    if (typeof saveTasksToServer === 'function') {
      await saveTasksToServer(db.tasks);
      syncDataVersion();
    }
    showToast('Komentar berhasil ditambahkan!', 'success');
    openTaskDetail(taskId); // Refresh modal
  } catch (e) {
    showToast('Gagal menyimpan komentar.', 'error');
  }
}

// ==========================================================================
// DELETE FLOWS
// ==========================================================================

function askDeleteTask(id) {
  const task = db.tasks.find(t => t.id === id);
  if (!task) return;

  const isOwner = isUserPicOrOwner(task, db.currentUser);
  const canDelete = isSuperAdmin() || isOwner || (db.currentUser && db.currentUser.stream === task.stream);
  if (!canDelete) {
    showToast("Anda hanya dapat menghapus pekerjaan yang Anda buat atau dari stream Anda sendiri.", "error");
    return;
  }

  taskToDeleteId = id;
  document.getElementById("delete-modal").classList.remove("hidden");
}

function closeDeleteModal() {
  taskToDeleteId = null;
  document.getElementById("delete-modal").classList.add("hidden");
}

function closeDeleteModalOutside(e) {
  if (e.target.id === "delete-modal") {
    closeDeleteModal();
  }
}

function confirmDelete() {
  if (!taskToDeleteId) return;

  const task = db.tasks.find(t => t.id === taskToDeleteId);
  if (task) {
    const canDelete = isSuperAdmin() || (db.currentUser && db.currentUser.stream === task.stream);
    if (!canDelete) {
      showToast("Anda hanya dapat menghapus pekerjaan dari stream Anda sendiri.", "error");
      closeDeleteModal();
      return;
    }
  }

  db.tasks = db.tasks.filter(t => t.id !== taskToDeleteId);
  logAction("DELETE_TASK", "Menghapus pekerjaan dengan ID: " + taskToDeleteId);
  saveToStorage("tasks", db.tasks);



  showToast("Pekerjaan berhasil dihapus.", "success");

  closeDeleteModal();
  renderDashboard();
  renderMyTasks();

  // If we are currently displaying manage tasks page, refresh it
  const currentCrumb = document.getElementById("breadcrumb").textContent;
  if (currentCrumb === "Kelola Pekerjaan") {
    renderManageTasks();
  }

  // If we are currently displaying a filtered list, refresh it
  if (currentCrumb.startsWith("Stream: ")) {
    const stream = currentCrumb.replace("Stream: ", "");
    renderStreamFilteredList(stream);
  }
}

// ==========================================================================
// HELPERS
// ==========================================================================

function showToast(msg, type = "normal") {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.className = `toast ${type}`;
  toast.classList.remove("hidden");

  // Retrigger animation
  toast.style.animation = 'none';
  toast.offsetHeight; /* trigger reflow */
  toast.style.animation = null;

  setTimeout(() => {
    toast.classList.add("hidden");
  }, 3000);
}

function formatDateString(dateStr) {
  if (!dateStr) return "-";
  const date = new Date(dateStr);
  const options = { year: 'numeric', month: 'short', day: 'numeric' };
  return date.toLocaleDateString('id-ID', options);
}

function escapeHTML(str) {
  if (!str) return "";
  return str.replace(/[&<>'"]/g,
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

// ==========================================================================
// ADMIN TOOLS: MANAGE & DELETE TASKS
// ==========================================================================

function renderManageTasks() {
  const container = document.getElementById("manage-tasks-list");
  if (!container) return;

  container.innerHTML = "";

  const searchVal = document.getElementById("manage-search").value.toLowerCase().trim();
  const streamFilter = document.getElementById("manage-filter-stream").value;

  // Control clear all tasks button visibility
  const clearAllBtn = document.getElementById("btn-clear-all-tasks");
  if (clearAllBtn) {
    clearAllBtn.style.display = isSuperAdmin() ? "block" : "none";
  }

  const filtered = db.tasks.filter(task => {
    const matchesSearch = task.name.toLowerCase().includes(searchVal) ||
      task.desc.toLowerCase().includes(searchVal) ||
      task.pic.name.toLowerCase().includes(searchVal);
    const matchesStream = !streamFilter || task.stream === streamFilter;
    return matchesSearch && matchesStream;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 30px;">
          Tidak ada pekerjaan ditemukan.
        </td>
      </tr>
    `;
    return;
  }

  filtered.forEach(function (task) {
    const tr = document.createElement("tr");
    const statusClass = "status-" + task.status.toLowerCase().replace(" ", "-");
    const taskJobType = task.jobType || 'Individu';
    const teamCount = (task.teamMembers && task.teamMembers.length) ? task.teamMembers.length : 0;
    const teamCountLabel = taskJobType === 'Tim' && teamCount > 0
      ? '<div style="font-size:0.81rem;color:var(--stream-geoteknik);margin-top:2px;font-weight:500;">+' + teamCount + ' anggota tim</div>'
      : '';

    const canDelete = isSuperAdmin() || (db.currentUser && db.currentUser.stream === task.stream);
    const deleteBtn = canDelete
      ? '<button class="btn-table-delete" onclick="askDeleteTask(\'' + task.id + '\')">🗑️ Hapus</button>'
      : '<button class="btn-table-delete" disabled style="opacity:0.3;cursor:not-allowed;" title="Hanya dapat menghapus pekerjaan dari stream Anda">🔒 Hapus</button>';

    const categoryTag = task.jobCategory ? '<span class="task-type-chip" style="background:var(--border-color); color:var(--text-primary); margin-left:6px;">' + task.jobCategory + '</span>' : '';

    tr.innerHTML =
      '<td style="cursor:pointer" onclick="openTaskDetail(\'' + task.id + '\')">' +
      '<div style="font-weight:700;font-size:1.06rem;margin-bottom:5px;">' + escapeHTML(task.name) + '</div>' +
      '<span class="task-type-chip ' + taskJobType.toLowerCase() + '">' + (taskJobType === 'Tim' ? '👥' : '👤') + ' ' + taskJobType + '</span>' +
      categoryTag +
      '</td>' +
      '<td><span class="user-stream-tag ' + task.stream.toLowerCase() + '-tag">' + task.stream + '</span></td>' +
      '<td>' +
      '<div style="font-size:0.97rem;font-weight:600;">' + escapeHTML(task.pic.name) + '</div>' +
      '<div style="font-size:0.875rem;color:var(--text-muted)">' + escapeHTML(task.pic.position) + '</div>' +
      teamCountLabel +
      '</td>' +
      '<td>' +
      '<div style="display:flex;align-items:center;gap:8px;">' +
      '<div class="task-card-progress-bar" style="margin-bottom:0;width:64px;">' +
      '<div class="task-card-progress-fill" style="width:' + task.progress + '%"></div>' +
      '</div>' +
      '<span style="font-size:0.97rem;font-weight:600;">' + task.progress + '%</span>' +
      '</div>' +
      '</td>' +
      '<td><span class="task-card-badge ' + statusClass + '">' + translateTaskStatus(task.status) + '</span></td>' +
      '<td style="text-align:right">' +
      deleteBtn +
      '</td>';
    container.appendChild(tr);
  });
}

// ==========================================================================
// DAFTAR PIC — PIC LIST SECTION
// ==========================================================================

// Avatar background colors per stream
var PIC_AVATAR_COLORS = {
  Nikel: { bg: 'var(--stream-nikel)', text: '#0b0f19' },
  Emas: { bg: 'var(--stream-emas)', text: '#0b0f19' },
  Bauksit: { bg: 'var(--stream-bauksit)', text: '#fff' },
  Geoteknik: { bg: 'var(--stream-geoteknik)', text: '#fff' },
  GGD: { bg: 'var(--stream-ggd)', text: '#fff' }
};

var picToDeleteEmail = null;

function renderPicList() {
  var body = document.getElementById('pic-list-body');
  var statsRow = document.getElementById('pic-stats-row');
  if (!body || !statsRow) return;

  var searchVal = (document.getElementById('pic-search')?.value || '').toLowerCase().trim();
  var streamFilter = document.getElementById('pic-filter-stream')?.value || '';

  // ---- Stats cards ----
  var streams = [
    { key: 'Nikel', icon: '🔩', color: 'var(--stream-nikel)', rgb: 'var(--stream-nikel-rgb)' },
    { key: 'Emas', icon: '✨', color: 'var(--stream-emas)', rgb: 'var(--stream-emas-rgb)' },
    { key: 'Bauksit', icon: '🪨', color: 'var(--stream-bauksit)', rgb: 'var(--stream-bauksit-rgb)' },
    { key: 'Geoteknik', icon: '⛰️', color: 'var(--stream-geoteknik)', rgb: 'var(--stream-geoteknik-rgb)' },
    { key: 'GGD', icon: '🧭', color: 'var(--stream-ggd)', rgb: 'var(--stream-ggd-rgb)' }
  ];

  statsRow.innerHTML = streams.map(function (s) {
    var count = db.users.filter(function (u) { return u.stream === s.key; }).length;
    var translatedStream = typeof translateStr === 'function' ? translateStr('stream_' + s.key.toLowerCase()) : s.key;
    return '<div class="pic-stat-card">' +
      '<div class="pic-stat-icon">' + s.icon + '</div>' +
      '<div class="pic-stat-info">' +
      '<div class="pic-stat-count" style="color:' + s.color + '">' + count + '</div>' +
      '<div class="pic-stat-label">PIC ' + translatedStream + '</div>' +
      '</div>' +
      '<div class="pic-stat-glow" style="background:' + s.color + '"></div>' +
      '</div>';
  }).join('');

  // ---- Filter users ----
  var users = db.users.filter(function (u) {
    if (streamFilter && u.stream !== streamFilter) return false;
    if (searchVal) {
      var hay = (u.name + ' ' + u.position + ' ' + u.email + ' ' + u.stream).toLowerCase();
      if (hay.indexOf(searchVal) === -1) return false;
    }
    return true;
  });

  // ---- Empty state ----
  if (users.length === 0) {
    var noPicText = typeof translateStr === 'function' ? translateStr('empty_pic_found') : 'Tidak ada PIC ditemukan.';
    body.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:30px;">' + noPicText + '</td></tr>';
    return;
  }

  // ---- Render rows ----
  body.innerHTML = '';
  var currentEmail = db.currentUser ? db.currentUser.email.toLowerCase() : '';

  users.forEach(function (u) {
    var initials = u.name.split(' ').map(function (n) { return n[0]; }).slice(0, 2).join('').toUpperCase();
    var colors = PIC_AVATAR_COLORS[u.stream] || { bg: 'var(--color-antam)', text: '#0b0f19' };
    var streamClass = u.stream.toLowerCase() + '-tag';
    var isMe = u.email.toLowerCase() === currentEmail;

    // Count tasks where this user is PIC or team member
    var taskCount = db.tasks.filter(function (t) {
      var isPic = t.pic && t.pic.email.toLowerCase() === u.email.toLowerCase();
      var isTeam = t.teamMembers && t.teamMembers.some(function (m) { return m.email.toLowerCase() === u.email.toLowerCase(); });
      return isPic || isTeam;
    }).length;

    var youBadge = isMe ? '<span class="pic-you-badge">Anda</span>' : '';
    var taskBadge = taskCount > 0
      ? '<span class="pic-task-count-badge has-tasks">📋 ' + taskCount + ' pekerjaan</span>'
      : '<span class="pic-task-count-badge">Belum ada</span>';

    var pendingBadge = (u.approved === false) ? '<span class="status-pending" style="color: var(--status-review); background: rgba(245, 158, 11, 0.15); font-size: 0.7rem; font-weight: 600; padding: 2px 8px; border-radius: 4px; margin-left: 8px;">Menunggu Approval</span>' : '';

    var actionBtns = '';
    if (isMe) {
      actionBtns = '<button class="btn-table-delete" disabled style="opacity:0.35;cursor:not-allowed;" title="Tidak bisa hapus akun aktif">🚫 Anda</button>';
    } else if (isSuperAdmin()) {
      if (u.approved === false) {
        actionBtns = '<button class="pic-approve-superadmin" onclick="approvePic(\'' + u.email + '\')" style="background-color: var(--status-done); color: #0b0f19; border: none; padding: 6px 12px; border-radius: 6px; font-size: 0.8rem; font-weight: 700; cursor: pointer; margin-right: 8px; transition: all 0.2s;" onmouseover="this.style.opacity=0.9" onmouseout="this.style.opacity=1">✓ Approve</button>';
      }
      actionBtns += '<button class="pic-delete-superadmin" onclick="askDeletePic(\'' + u.email + '\')">🗑️ Hapus</button>';
    } else {
      actionBtns = '<button class="btn-table-delete" disabled style="opacity:0.3;cursor:not-allowed;" title="Hanya Superadmin yang dapat menghapus PIC">🔒 Batasi</button>';
    }


    var tr = document.createElement('tr');
    tr.innerHTML =
      '<td>' +
      '<div class="pic-cell-name">' +
      '<div class="pic-avatar-lg" style="background:' + colors.bg + ';color:' + colors.text + '">' + initials + '</div>' +
      '<div class="pic-name-info">' +
      '<span class="pic-name-text">' + escapeHTML(u.name) + youBadge + pendingBadge + '</span>' +
      '<span class="pic-email-text">' + escapeHTML(u.email) + '</span>' +
      '</div>' +
      '</div>' +
      '</td>' +
      '<td><span class="user-stream-tag ' + streamClass + '">' + u.stream + '</span></td>' +
      '<td style="font-size:0.88rem;color:var(--text-primary);">' + escapeHTML(u.position) + '</td>' +
      '<td style="font-size:0.82rem;color:var(--text-muted);">' + escapeHTML(u.email) + '</td>' +
      '<td>' + taskBadge + '</td>' +
      '<td style="text-align:right; white-space: nowrap;">' + actionBtns + '</td>';

    body.appendChild(tr);
  });
}

function approvePic(email) {
  const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) return;

  user.approved = true;
  logAction("APPROVE_USER", "Menyetujui pendaftaran akun: " + user.email);
  saveToStorage("users", db.users);

  // Show Toast
  showToast("Akun " + user.name + " berhasil disetujui!", "success");

  // Open default mail client (e.g., Outlook) via mailto: URL
  const recipient = encodeURIComponent(user.email);
  const subject = encodeURIComponent("Persetujuan Aktivasi Akun - ANTAM EPMD Dashboard");
  const bodyText = `Halo rekan Geologist/Engineer,

Selamat! Permintaan pendaftaran akun Anda dengan email ${user.email} telah disetujui oleh Superadmin.

Kini Anda sudah dapat masuk ke sistem Dashboard Pekerjaan Terpadu ANTAM menggunakan alamat email korporat dan password yang Anda daftarkan sebelumnya.

Salam,
Superadmin ANTAM EPMD Dashboard`;
  const body = encodeURIComponent(bodyText);
  const mailtoUrl = `mailto:${recipient}?subject=${subject}&body=${body}`;

  // Redirect browser to open mail client window
  window.location.href = mailtoUrl;

  // Refresh PIC List
  renderPicList();
}

function askDeletePic(email) {
  picToDeleteEmail = email;
  var user = db.users.find(function (u) { return u.email === email; });
  if (!user) return;

  // Count tasks where user is the SOLE PIC (not shared via teamMembers)
  var solePicTasks = db.tasks.filter(function (t) {
    return t.pic && t.pic.email.toLowerCase() === email.toLowerCase();
  });
  var teamMemberTasks = db.tasks.filter(function (t) {
    return t.teamMembers && t.teamMembers.some(function (m) { return m.email.toLowerCase() === email.toLowerCase(); });
  });

  var warnEl = document.getElementById('delete-pic-warning');
  if (solePicTasks.length > 0) {
    warnEl.innerHTML =
      '<strong>' + escapeHTML(user.name) + '</strong> masih menjadi PIC pada <strong>' + solePicTasks.length + ' pekerjaan</strong>.' +
      ' Pekerjaan tersebut akan kehilangan PIC. Lanjutkan?';
  } else if (teamMemberTasks.length > 0) {
    warnEl.innerHTML =
      '<strong>' + escapeHTML(user.name) + '</strong> terdaftar di <strong>' + teamMemberTasks.length + ' tim pekerjaan</strong>.' +
      ' Data tim akan diperbarui otomatis.';
  } else {
    warnEl.textContent = 'Tindakan ini tidak dapat dibatalkan.';
  }

  document.getElementById('delete-pic-modal').classList.remove('hidden');
}

function closeDeletePicModal() {
  picToDeleteEmail = null;
  document.getElementById('delete-pic-modal').classList.add('hidden');
}

function closeDeletePicModalOutside(e) {
  if (e.target.id === 'delete-pic-modal') closeDeletePicModal();
}

function confirmDeletePic() {
  if (!picToDeleteEmail) return;
  var email = picToDeleteEmail.toLowerCase();

  // Remove user from db.users
  db.users = db.users.filter(function (u) { return u.email.toLowerCase() !== email; });
  logAction("DELETE_USER", "Menghapus akun user/PIC: " + email);
  saveToStorage('users', db.users);

  // Remove from teamMembers in all tasks
  db.tasks.forEach(function (t) {
    if (t.teamMembers && t.teamMembers.length > 0) {
      t.teamMembers = t.teamMembers.filter(function (m) { return m.email.toLowerCase() !== email; });
      // If no more team members, keep jobType as Tim (owner's choice)
    }
  });
  saveToStorage('tasks', db.tasks);

  closeDeletePicModal();
  showToast('PIC berhasil dihapus dari sistem.', 'success');
  renderPicList();
  renderDashboard();
}

function clearAllTasksConfirm() {
  if (!isSuperAdmin()) {
    showToast("Hanya Superadmin yang dapat mengosongkan seluruh pekerjaan.", "error");
    return;
  }

  const confirmFirst = confirm("⚠️ PERINGATAN! Apakah Anda yakin ingin menghapus SELURUH pekerjaan dari sistem?");
  if (confirmFirst) {
    const confirmSecond = confirm("⚠️ Tindakan ini bersifat permanen dan tidak dapat dibatalkan. Konfirmasi penghapusan?");
    if (confirmSecond) {
      db.tasks = [];
      logAction("CLEAR_TASKS", "Mengosongkan seluruh pekerjaan sistem");
      saveToStorage("tasks", db.tasks);


      showToast("Seluruh pekerjaan berhasil dibersihkan.", "success");
      renderDashboard();
      renderManageTasks();

      // Update sidebar counts
      document.getElementById("count-Nikel").textContent = 0;
      document.getElementById("count-Emas").textContent = 0;
      document.getElementById("count-Bauksit").textContent = 0;
      document.getElementById("count-Geoteknik").textContent = 0;
      if (document.getElementById("count-GGD")) document.getElementById("count-GGD").textContent = 0;
    }
  }
}

// ==========================================================================
// BACKUP & RESTORE SYSTEM
// ==========================================================================

var backupSchedulerInterval = null;
var backupCountdownInterval = null;
var pendingRestoreData = null;

// Backup history stored in localStorage
function getBackupHistory() {
  return JSON.parse(localStorage.getItem('antam_backup_history') || '[]');
}

function saveBackupHistory(history) {
  localStorage.setItem('antam_backup_history', JSON.stringify(history));
}

function recordBackupEntry(isAuto, taskCount) {
  var history = getBackupHistory();
  var entry = {
    time: new Date().toISOString(),
    isAuto: isAuto,
    taskCount: taskCount,
    filename: generateBackupFilename(new Date())
  };
  history.unshift(entry); // newest first
  if (history.length > 20) history = history.slice(0, 20); // cap at 20 entries
  saveBackupHistory(history);
  return entry;
}

function generateBackupFilename(dateObj) {
  var d = dateObj;
  var pad = function (n) { return String(n).padStart(2, '0'); };
  return 'ANTAM-MRD-MRE-Backup_' +
    d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' +
    pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.json';
}

/**
 * Core backup function — creates and downloads the JSON file.
 */
function performBackup(isAuto) {
  var backupData = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    exportedBy: db.currentUser ? db.currentUser.email : 'system-auto',
    isAutoBackup: isAuto,
    tasks: db.tasks,
    users: db.users,
    auditLogs: db.auditLogs
  };

  var json = JSON.stringify(backupData, null, 2);
  var blob = new Blob([json], { type: 'application/json' });
  var url = URL.createObjectURL(blob);

  var filename = generateBackupFilename(new Date());

  var a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  // Record to history
  var entry = recordBackupEntry(isAuto, db.tasks.length);

  // Save last backup time in localStorage
  localStorage.setItem('antam_last_backup', new Date().toISOString());

  // Refresh the backup section if visible
  var section = document.getElementById('section-backup');
  if (section && section.classList.contains('active')) {
    renderBackupSection();
  }

  if (isAuto) {
    showToast('💾 Auto-backup selesai! File disimpan: ' + filename, 'success');
  } else {
    showToast('💾 Backup berhasil didownload! Upload ke SharePoint sekarang.', 'success');
  }
}

/**
 * Triggered by "Backup Sekarang" button.
 */
function triggerManualBackup() {
  performBackup(false);
}

function triggerMySQLExport() {
  if (!isSuperAdmin()) {
    showToast('Hanya Superadmin yang dapat mengekspor database MySQL.', 'error');
    return;
  }

  function sqlVal(v) {
    if (v === null || v === undefined) return 'NULL';
    if (typeof v === 'boolean') return v ? '1' : '0';
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '0';
    return "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r/g, '\\r').replace(/\n/g, '\\n') + "'";
  }
  function sqlDate(v) {
    if (!v || typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.trim())) return 'NULL';
    return "'" + v.trim() + "'";
  }
  function sqlDT(v) {
    if (!v) return 'CURRENT_TIMESTAMP';
    var d = new Date(v);
    if (isNaN(d.getTime())) return 'CURRENT_TIMESTAMP';
    return "'" + d.toISOString().slice(0, 19).replace('T', ' ') + "'";
  }

  var users = db.users || [];
  var tasks = db.tasks || [];
  var lines = [
    '-- MYSQL DATABASE DUMP — ANTAM EPMD DASHBOARD',
    '-- Diekspor pada: ' + new Date().toISOString(),
    'SET NAMES utf8mb4;',
    'SET FOREIGN_KEY_CHECKS = 0;',
    'CREATE DATABASE IF NOT EXISTS `epmd_dashboard` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;',
    'USE `epmd_dashboard`;',
    '',
    'CREATE TABLE IF NOT EXISTS `users` (`id` INT AUTO_INCREMENT PRIMARY KEY, `name` VARCHAR(150) NOT NULL, `email` VARCHAR(190) NOT NULL UNIQUE, `position` VARCHAR(150) DEFAULT \'\', `stream` VARCHAR(50) NOT NULL DEFAULT \'Bauksit\', `password` VARCHAR(255) NOT NULL, `role` VARCHAR(30) NOT NULL DEFAULT \'user\', `approved` TINYINT(1) NOT NULL DEFAULT 1, `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;',
    'CREATE TABLE IF NOT EXISTS `tasks` (`id` VARCHAR(64) PRIMARY KEY, `name` VARCHAR(255) NOT NULL, `description` TEXT, `stream` VARCHAR(50) NOT NULL, `status` VARCHAR(50) NOT NULL DEFAULT \'Perencanaan\', `location` VARCHAR(190) DEFAULT \'\', `lk_number` VARCHAR(120) DEFAULT \'\', `priority` VARCHAR(30) NOT NULL DEFAULT \'Biasa\', `start_date` DATE DEFAULT NULL, `end_date` DATE DEFAULT NULL, `progress` INT NOT NULL DEFAULT 0, `job_type` VARCHAR(30) NOT NULL DEFAULT \'Individu\', `job_category` VARCHAR(30) DEFAULT \'\', `pic_name` VARCHAR(150) DEFAULT \'\', `pic_email` VARCHAR(190) DEFAULT \'\', `pic_position` VARCHAR(150) DEFAULT \'\', `team_members_json` JSON DEFAULT NULL, `milestones_json` JSON DEFAULT NULL, `comments_json` JSON DEFAULT NULL, `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;',
    'CREATE TABLE IF NOT EXISTS `audit_logs` (`id` VARCHAR(64) PRIMARY KEY, `timestamp` DATETIME DEFAULT CURRENT_TIMESTAMP, `user_name` VARCHAR(150) NOT NULL, `action` VARCHAR(64) NOT NULL, `detail` TEXT) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;',
    ''
  ];

  if (users.length > 0) {
    lines.push('INSERT INTO `users` (`name`, `email`, `position`, `stream`, `password`, `role`, `approved`) VALUES');
    lines.push(users.map(function (u) {
      var role = u.role || (u.email && u.email.toLowerCase() === 'juki.sembada@antam.com' ? 'superadmin' : 'user');
      return '  (' + [sqlVal(u.name || ''), sqlVal((u.email || '').toLowerCase()), sqlVal(u.position || ''), sqlVal(u.stream || 'Bauksit'), sqlVal(u.password || ''), sqlVal(role), u.approved !== false ? 1 : 0].join(', ') + ')';
    }).join(',\n') + '\nON DUPLICATE KEY UPDATE `name`=VALUES(`name`), `position`=VALUES(`position`), `stream`=VALUES(`stream`), `password`=VALUES(`password`), `role`=VALUES(`role`), `approved`=VALUES(`approved`);\n');
  }

  if (tasks.length > 0) {
    lines.push('INSERT INTO `tasks` (`id`, `name`, `description`, `stream`, `status`, `location`, `lk_number`, `priority`, `start_date`, `end_date`, `progress`, `job_type`, `job_category`, `pic_name`, `pic_email`, `pic_position`, `team_members_json`, `milestones_json`, `comments_json`, `created_at`) VALUES');
    lines.push(tasks.map(function (t) {
      var prio = normalizeTaskPriority(t.priority);
      return '  (' + [
        sqlVal(t.id), sqlVal(t.name || ''), sqlVal(t.desc || ''), sqlVal(t.stream || 'Bauksit'),
        sqlVal(t.status || 'Perencanaan'), sqlVal(t.location || ''), sqlVal(t.lkNumber || ''),
        sqlVal(prio), sqlDate(t.start), sqlDate(t.end), Number(t.progress) || 0,
        sqlVal(t.jobType || 'Individu'), sqlVal(t.jobCategory || ''),
        sqlVal(t.pic ? t.pic.name : ''), sqlVal(t.pic ? t.pic.email : ''), sqlVal(t.pic ? t.pic.position : ''),
        sqlVal(JSON.stringify(t.teamMembers || [])), sqlVal(JSON.stringify(t.milestones || [])), sqlVal(JSON.stringify(t.comments || [])),
        sqlDT(t.createdAt)
      ].join(', ') + ')';
    }).join(',\n') + '\nON DUPLICATE KEY UPDATE `name`=VALUES(`name`), `description`=VALUES(`description`), `stream`=VALUES(`stream`), `status`=VALUES(`status`), `location`=VALUES(`location`), `lk_number`=VALUES(`lk_number`), `priority`=VALUES(`priority`), `start_date`=VALUES(`start_date`), `end_date`=VALUES(`end_date`), `progress`=VALUES(`progress`), `job_type`=VALUES(`job_type`), `job_category`=VALUES(`job_category`), `pic_name`=VALUES(`pic_name`), `pic_email`=VALUES(`pic_email`), `pic_position`=VALUES(`pic_position`), `team_members_json`=VALUES(`team_members_json`), `milestones_json`=VALUES(`milestones_json`), `comments_json`=VALUES(`comments_json`);\n');
  }

  lines.push('SET FOREIGN_KEY_CHECKS = 1;');

  var blob = new Blob([lines.join('\n')], { type: 'application/sql;charset=utf-8' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = 'epmd_dashboard_mysql_' + new Date().toISOString().slice(0, 10) + '.sql';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Database berhasil diekspor ke file MySQL (.sql)!', 'success');
}

/**
 * Auto-backup scheduler — checks if it is 16:30 every minute.
 * Ensures backup only happens once per day at 16:30.
 */
function startAutoBackupScheduler() {
  // Clear any previous intervals
  if (backupSchedulerInterval) clearInterval(backupSchedulerInterval);

  // Run every 30 seconds for precision
  backupSchedulerInterval = setInterval(function () {
    var now = new Date();
    var hours = now.getHours();
    var mins = now.getMinutes();

    // Check if it's exactly 16:30 (trigger window: 16:30:00 - 16:30:29)
    if (hours === 16 && mins === 30) {
      var lastBackupStr = localStorage.getItem('antam_last_backup');
      var shouldBackup = true;

      if (lastBackupStr) {
        var lastBackup = new Date(lastBackupStr);
        // Only trigger if we haven't already done a backup in the last 5 minutes
        var diffMs = now.getTime() - lastBackup.getTime();
        if (diffMs < 5 * 60 * 1000) {
          shouldBackup = false;
        }
      }

      if (shouldBackup) {
        performBackup(true);
      }
    }
  }, 30000); // check every 30 seconds
}

/**
 * Countdown to next 16:30 backup
 */
function startBackupCountdown() {
  if (backupCountdownInterval) clearInterval(backupCountdownInterval);

  function updateCountdown() {
    var now = new Date();
    var target = new Date(now);
    target.setHours(16, 30, 0, 0);

    if (now >= target) {
      // Already past 16:30 today, next is tomorrow
      target.setDate(target.getDate() + 1);
    }

    var diffMs = target.getTime() - now.getTime();
    var totalSecs = Math.floor(diffMs / 1000);
    var hours = Math.floor(totalSecs / 3600);
    var mins = Math.floor((totalSecs % 3600) / 60);
    var secs = totalSecs % 60;

    var pad = function (n) { return String(n).padStart(2, '0'); };

    var hEl = document.getElementById('countdown-hours');
    var mEl = document.getElementById('countdown-mins');
    var sEl = document.getElementById('countdown-secs');
    var subEl = document.getElementById('backup-status-sub');

    if (hEl) hEl.textContent = pad(hours);
    if (mEl) mEl.textContent = pad(mins);
    if (sEl) sEl.textContent = pad(secs);

    if (subEl) {
      var dateStr = target.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
      subEl.textContent = 'Backup otomatis berikutnya: ' + dateStr + ' pukul 16:30 WIB';
    }
  }

  updateCountdown();
  backupCountdownInterval = setInterval(updateCountdown, 1000);
}

/**
 * Render the Backup & Restore section UI.
 */
function renderBackupSection() {
  if (!isSuperAdmin()) return;

  // Update last backup info
  var lastBackupStr = localStorage.getItem('antam_last_backup');
  var lastTimeEl = document.getElementById('backup-last-time');
  var dataCountEl = document.getElementById('backup-data-count');

  if (lastTimeEl) {
    if (lastBackupStr) {
      var d = new Date(lastBackupStr);
      lastTimeEl.textContent = d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) +
        ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
    } else {
      lastTimeEl.textContent = 'Belum ada';
    }
  }
  if (dataCountEl) {
    dataCountEl.textContent = db.tasks.length + ' pekerjaan, ' + db.users.length + ' pengguna';
  }

  // Start countdown
  startBackupCountdown();

  // Render history
  renderBackupHistory();
}

function renderBackupHistory() {
  var container = document.getElementById('backup-history-list');
  if (!container) return;

  var history = getBackupHistory();

  if (history.length === 0) {
    container.innerHTML = '<div class="empty-state" style="padding: 30px;"><div class="empty-icon">📭</div><p>Belum ada riwayat backup yang tercatat.</p></div>';
    return;
  }

  container.innerHTML = history.map(function (entry, idx) {
    var d = new Date(entry.time);
    var timeStr = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) +
      ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
    var typeBadge = entry.isAuto
      ? '<span class="backup-type-badge auto">⏰ Auto</span>'
      : '<span class="backup-type-badge manual">💾 Manual</span>';

    return '<div class="backup-history-item">' +
      '<div class="backup-history-left">' +
      typeBadge +
      '<div class="backup-history-meta">' +
      '<div class="backup-history-filename">' + escapeHTML(entry.filename) + '</div>' +
      '<div class="backup-history-time">' + timeStr + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="backup-history-right">' +
      '<span class="backup-history-count">' + entry.taskCount + ' task</span>' +
      '</div>' +
      '</div>';
  }).join('');
}

// ---- RESTORE ----

function handleRestoreFileSelect(event) {
  var file = event.target.files[0];
  if (!file) return;

  var nameEl = document.getElementById('restore-file-name');
  var btn = document.getElementById('btn-confirm-restore');

  if (!file.name.endsWith('.json')) {
    showToast('File harus berformat .json', 'error');
    return;
  }

  var reader = new FileReader();
  reader.onload = function (e) {
    try {
      var parsed = JSON.parse(e.target.result);
      // Validate basic structure
      if (!parsed.tasks || !Array.isArray(parsed.tasks)) {
        throw new Error('Format backup tidak valid: missing tasks array');
      }

      pendingRestoreData = parsed;

      if (nameEl) nameEl.textContent = '✅ ' + file.name;
      if (btn) {
        btn.disabled = false;
        btn.style.opacity = '1';
        btn.style.cursor = 'pointer';
      }

      var infoEl = document.getElementById('restore-confirm-info');
      if (infoEl) {
        var exportDate = parsed.exportedAt ? new Date(parsed.exportedAt).toLocaleString('id-ID') : 'Tidak diketahui';
        infoEl.textContent = 'File: ' + file.name + ' | Waktu backup: ' + exportDate +
          ' | ' + parsed.tasks.length + ' pekerjaan akan dipulihkan.';
      }

      showToast('📁 File backup berhasil dibaca! Klik Restore untuk melanjutkan.', 'success');
    } catch (err) {
      showToast('File backup tidak valid: ' + err.message, 'error');
      pendingRestoreData = null;
      if (btn) {
        btn.disabled = true;
        btn.style.opacity = '0.4';
        btn.style.cursor = 'not-allowed';
      }
      if (nameEl) nameEl.textContent = '❌ File tidak valid — pilih file lain';
    }
  };
  reader.readAsText(file);
}

function openRestoreConfirmModal() {
  if (!pendingRestoreData) return;
  document.getElementById('restore-confirm-modal').classList.remove('hidden');
}

function closeRestoreConfirmModal() {
  document.getElementById('restore-confirm-modal').classList.add('hidden');
}

function closeRestoreConfirmModalOutside(e) {
  if (e.target.id === 'restore-confirm-modal') closeRestoreConfirmModal();
}

function confirmRestoreData() {
  if (!pendingRestoreData || !isSuperAdmin()) return;

  // Restore tasks
  db.tasks = pendingRestoreData.tasks || [];
  saveToStorage('tasks', db.tasks);

  // Optionally restore users (keep current superadmin intact)
  if (pendingRestoreData.users && Array.isArray(pendingRestoreData.users)) {
    // Merge: keep current superadmin record, restore all other users from backup
    var restoredUsers = pendingRestoreData.users.filter(function (u) {
      return u.email.toLowerCase() !== SUPERADMIN_EMAIL.toLowerCase();
    });
    var superadminRecord = db.users.find(function (u) {
      return u.email.toLowerCase() === SUPERADMIN_EMAIL.toLowerCase();
    }) || initialUsers.find(function (u) {
      return u.email.toLowerCase() === SUPERADMIN_EMAIL.toLowerCase();
    });
    db.users = [superadminRecord].concat(restoredUsers);
    saveToStorage('users', db.users);
  }

  // Restore audit logs
  if (pendingRestoreData.auditLogs && Array.isArray(pendingRestoreData.auditLogs)) {
    db.auditLogs = pendingRestoreData.auditLogs;
    saveToStorage('audit', db.auditLogs);
  }

  logAction("RESTORE_SYSTEM", "Memulihkan sistem dari file backup JSON");
  closeRestoreConfirmModal();

  // Reset file input
  var fileInput = document.getElementById('restore-file-input');
  if (fileInput) fileInput.value = '';
  var nameEl = document.getElementById('restore-file-name');
  if (nameEl) nameEl.textContent = '📁 Pilih File Backup (.json)';
  var btn = document.getElementById('btn-confirm-restore');
  if (btn) { btn.disabled = true; btn.style.opacity = '0.4'; btn.style.cursor = 'not-allowed'; }
  pendingRestoreData = null;

  // Refresh everything
  renderDashboard();
  renderBackupSection();

  showToast('✅ Data berhasil dipulihkan dari backup!', 'success');
}

// Start scheduler once app loads
document.addEventListener('DOMContentLoaded', function () {
  startAutoBackupScheduler();
});

// ==========================================================================
// USER MANAGEMENT — Superadmin Tools
// ==========================================================================

var editingUserEmail = null; // email user yang sedang di-edit

// Buka section kelola user
function showUserManagement(navElement) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  const sec = document.getElementById('section-user-management');
  if (sec) sec.classList.add('active');

  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  if (navElement) navElement.classList.add('active');

  document.getElementById('breadcrumb').textContent = typeof translateStr === 'function' ? translateStr('menu_manage_user') : 'Kelola User';
  renderUserManagement();

  if (typeof loadPasswordRequests === 'function') {
    loadPasswordRequests(); // update the badge if there are any requests
  }

  document.body.classList.remove('sidebar-open');
}

function renderUserManagement() {
  const body = document.getElementById('um-table-body');
  if (!body) return;

  const searchVal = (document.getElementById('um-search')?.value || '').toLowerCase().trim();
  const streamFilter = document.getElementById('um-filter-stream')?.value || '';

  let users = db.users.filter(u => {
    if (streamFilter && u.stream !== streamFilter) return false;
    if (searchVal) {
      const hay = (u.name + ' ' + u.email + ' ' + u.position + ' ' + u.stream).toLowerCase();
      if (!hay.includes(searchVal)) return false;
    }
    return true;
  });

  if (users.length === 0) {
    body.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:30px;">Tidak ada user ditemukan.</td></tr>';
    return;
  }

  body.innerHTML = '';
  users.forEach(u => {
    const initials = u.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
    const streamCls = u.stream.toLowerCase() + '-tag';
    const roleBadge = u.role === 'superadmin'
      ? '<span style="background:rgba(251,191,36,0.15);color:#fbbf24;padding:2px 8px;border-radius:4px;font-size:0.72rem;font-weight:700;">⚡ Superadmin</span>'
      : '<span style="background:rgba(148,163,184,0.12);color:var(--text-secondary);padding:2px 8px;border-radius:4px;font-size:0.72rem;">👤 User</span>';
    const approvedBadge = u.approved
      ? '<span style="background:rgba(52,211,153,0.12);color:#34d399;padding:2px 8px;border-radius:4px;font-size:0.72rem;font-weight:600;">✅ Aktif</span>'
      : '<span style="background:rgba(245,158,11,0.12);color:#f59e0b;padding:2px 8px;border-radius:4px;font-size:0.72rem;font-weight:600;">⏳ Pending</span>';
    const isSA = u.role === 'superadmin';
    const editBtn = '<button class="btn-table-edit" onclick="openEditUserModal(\'' + escapeHTML(u.email) + '\')">✏️ Edit</button>';
    const delBtn = isSA
      ? '<button class="btn-table-delete" disabled style="opacity:0.3;cursor:not-allowed;" title="Superadmin tidak bisa dihapus">🔒</button>'
      : '<button class="btn-table-delete" onclick="askDeletePic(\'' + escapeHTML(u.email) + '\')">🗑️ Hapus</button>';
    const approveBtn = (!u.approved && !isSA)
      ? '<button class="pic-approve-superadmin" style="background:var(--status-done);color:#0b0f19;border:none;padding:4px 10px;border-radius:6px;font-size:0.78rem;font-weight:700;cursor:pointer;margin-right:6px;" onclick="approvePic(\'' + escapeHTML(u.email) + '\')">✓ Approve</button>'
      : '';

    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td><div style="display:flex;align-items:center;gap:10px;">' +
      '<div class="pic-avatar-lg" style="background:var(--color-antam);color:#0b0f19;">' + initials + '</div>' +
      '<div><div style="font-weight:600;font-size:0.9rem;">' + escapeHTML(u.name) + '</div>' +
      '<div style="font-size:0.77rem;color:var(--text-muted);">' + escapeHTML(u.email) + '</div></div>' +
      '</div></td>' +
      '<td>' + roleBadge + '</td>' +
      '<td><span class="user-stream-tag ' + streamCls + '">' + u.stream + '</span></td>' +
      '<td style="font-size:0.85rem;">' + escapeHTML(u.position) + '</td>' +
      '<td>' + approvedBadge + '</td>' +
      '<td>' + (u.createdAt ? new Date(u.createdAt).toLocaleDateString('id-ID') : '-') + '</td>' +
      '<td style="text-align:right;white-space:nowrap;">' + approveBtn + editBtn + ' ' + delBtn + '</td>';
    body.appendChild(tr);
  });
}

// ---- TAMBAH USER (oleh superadmin) ----------------------------------------
function openAddUserModal() {
  editingUserEmail = null;
  document.getElementById('um-modal-title').textContent = '➕ Tambah User Baru';
  document.getElementById('um-modal-submit-label').textContent = 'Simpan User';
  document.getElementById('um-form').reset();
  document.getElementById('um-email').disabled = false;
  document.getElementById('um-password-row').style.display = '';
  document.getElementById('um-modal-error').classList.add('hidden');

  // Reset stream options
  document.querySelectorAll('#um-stream-selector .stream-option').forEach(o => o.classList.remove('selected'));
  document.getElementById('um-stream').value = '';

  document.getElementById('um-modal').classList.remove('hidden');
}

function openEditUserModal(email) {
  const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) return;

  editingUserEmail = user.email;
  document.getElementById('um-modal-title').textContent = '✏️ Edit User';
  document.getElementById('um-modal-submit-label').textContent = 'Perbarui User';
  document.getElementById('um-modal-error').classList.add('hidden');

  // Isi form
  document.getElementById('um-name').value = user.name;
  document.getElementById('um-position').value = user.position;
  document.getElementById('um-email').value = user.email;
  document.getElementById('um-email').disabled = true; // email tidak boleh diubah
  document.getElementById('um-role').value = user.role || 'user';
  document.getElementById('um-approved').value = user.approved ? '1' : '0';
  document.getElementById('um-password').value = '';
  document.getElementById('um-password-row').style.display = ''; // tampilkan (opsional saat edit)

  // Set stream
  document.querySelectorAll('#um-stream-selector .stream-option').forEach(o => {
    o.classList.toggle('selected', o.getAttribute('data-stream') === user.stream);
  });
  document.getElementById('um-stream').value = user.stream || '';

  document.getElementById('um-modal').classList.remove('hidden');
}

function closeUmModal() {
  document.getElementById('um-modal').classList.add('hidden');
  editingUserEmail = null;
}
function closeUmModalOutside(e) {
  if (e.target.id === 'um-modal') closeUmModal();
}

function selectUmStream(el) {
  document.querySelectorAll('#um-stream-selector .stream-option').forEach(o => o.classList.remove('selected'));
  el.classList.add('selected');
  document.getElementById('um-stream').value = el.getAttribute('data-stream');
  document.getElementById('um-modal-error').classList.add('hidden');
}

async function handleUmSubmit(e) {
  e.preventDefault();
  const errDiv = document.getElementById('um-modal-error');
  const name = document.getElementById('um-name').value.trim();
  const pos = document.getElementById('um-position').value.trim();
  const email = document.getElementById('um-email').value.trim().toLowerCase();
  const stream = document.getElementById('um-stream').value;
  const pass = document.getElementById('um-password').value;
  const role = document.getElementById('um-role').value;
  const approved = document.getElementById('um-approved').value === '1';

  if (!email.endsWith('@antam.com')) {
    errDiv.textContent = 'Email harus menggunakan domain @antam.com';
    errDiv.classList.remove('hidden'); return;
  }
  if (!stream) {
    errDiv.textContent = 'Pilih stream terlebih dahulu';
    errDiv.classList.remove('hidden'); return;
  }

  if (editingUserEmail) {
    // ---- MODE EDIT ----
    const idx = db.users.findIndex(u => u.email.toLowerCase() === editingUserEmail.toLowerCase());
    if (idx === -1) return;
    db.users[idx].name = name;
    db.users[idx].position = pos;
    db.users[idx].stream = stream;
    db.users[idx].role = role;
    db.users[idx].approved = approved;
    if (pass) db.users[idx].password = pass; // update password hanya jika diisi
    logAction("EDIT_USER", "Memperbarui data user: " + email);
    await saveUsersToServer(db.users);
    showToast('User ' + name + ' berhasil diperbarui!', 'success');
  } else {
    // ---- MODE TAMBAH ----
    if (!pass || pass.length < 6) {
      errDiv.textContent = 'Password minimal 6 karakter';
      errDiv.classList.remove('hidden'); return;
    }
    const exists = db.users.some(u => u.email.toLowerCase() === email);
    if (exists) {
      errDiv.textContent = 'Email sudah terdaftar';
      errDiv.classList.remove('hidden'); return;
    }
    const newUser = { name, email, position: pos, stream, password: pass, role, approved, createdAt: new Date().toISOString() };
    db.users.push(newUser);
    logAction("ADD_USER", "Menambahkan user baru: " + email);
    await saveUsersToServer(db.users);
    showToast('User ' + name + ' berhasil ditambahkan!', 'success');
  }

  closeUmModal();
  renderUserManagement();
  renderPicList(); // refresh daftar PIC juga
}

// ==========================================================================
// AUDIT LOG SYSTEM
// ==========================================================================

function logAction(action, detail) {
  if (!db.currentUser) return;

  const currentLang = localStorage.getItem('preferredLanguage') || 'id';

  const newLog = {
    id: Date.now().toString(),
    timestamp: new Date().toISOString(),
    user: db.currentUser.name,
    action: action,
    detail: detail
  };
  db.auditLogs.unshift(newLog); // Add to beginning
  // Limit to 500 logs to prevent memory overflow
  if (db.auditLogs.length > 500) db.auditLogs.pop();
  saveToStorage('audit', db.auditLogs);
}

function renderAuditLog() {
  const tbody = document.getElementById("audit-log-body");
  if (!tbody) return;

  const search = document.getElementById("audit-search") ? document.getElementById("audit-search").value.toLowerCase() : '';

  let filtered = db.auditLogs;
  if (search) {
    filtered = filtered.filter(l =>
      l.user.toLowerCase().includes(search) ||
      l.action.toLowerCase().includes(search) ||
      l.detail.toLowerCase().includes(search)
    );
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="text-center">Belum ada riwayat aktivitas</td></tr>`;
    return;
  }

  const currentLang = localStorage.getItem('preferredLanguage') || 'id';
  const locale = currentLang === 'en' ? 'en-US' : 'id-ID';

  tbody.innerHTML = filtered.map(l => {
    const timeFormatted = new Date(l.timestamp).toLocaleString(locale, {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
    return `
      <tr>
        <td style="font-size:0.85rem; color:var(--text-muted);">${timeFormatted}</td>
        <td style="font-weight:600;">${escapeHTML(l.user)}</td>
        <td><span class="task-card-badge" style="background:var(--bg-hover); color:var(--text-primary); border:1px solid rgba(255,255,255,0.1)">${escapeHTML(l.action)}</span></td>
        <td style="font-size:0.9rem;">${escapeHTML(l.detail)}</td>
      </tr>
    `;
  }).join('');
}

window.clearAuditLog = function () {
  if (confirm("Apakah Anda yakin ingin menghapus SELURUH riwayat audit log? Aksi ini tidak dapat dibatalkan.")) {
    db.auditLogs = [];
    saveToStorage('audit', db.auditLogs);
    renderAuditLog();
    showToast("Audit log berhasil dikosongkan.", "success");
    logAction("CLEAR_AUDIT", "Mengosongkan seluruh riwayat audit log");
  }
};

// ==========================================================================
// SENIOR MANAGER (SM) PRIORITY MONITORING
// ==========================================================================

let smActiveTab = 'active'; // 'active' | 'completed'
let smStatFilter = 'all';   // 'all' | 'critical' | 'high' | 'overdue' | 'near'

function normalizeTaskPriority(prio) {
  if (prio === 'Signifikan' || prio === 'Kritis' || prio === 'Tinggi') return 'Signifikan';
  return 'Biasa';
}

function isSignificantPriority(prio) {
  return normalizeTaskPriority(prio) === 'Signifikan';
}

function updateSmCriticalBadge() {
  const badge = document.getElementById("count-sm-critical");
  if (!badge) return;
  const criticalActive = db.tasks.filter(t => isSignificantPriority(t.priority) && t.status !== 'Selesai').length;
  if (criticalActive > 0) {
    badge.textContent = criticalActive;
    badge.style.display = 'inline-block';
  } else {
    badge.style.display = 'none';
  }
}

function switchSmTab(tab) {
  smActiveTab = tab;
  const activeBtn = document.getElementById("sm-tab-active-btn");
  const completedBtn = document.getElementById("sm-tab-completed-btn");
  const containerActive = document.getElementById("sm-container-active");
  const containerCompleted = document.getElementById("sm-container-completed");

  if (activeBtn && completedBtn && containerActive && containerCompleted) {
    if (tab === 'active') {
      activeBtn.classList.add("active");
      completedBtn.classList.remove("active");
      containerActive.classList.remove("hidden");
      containerCompleted.classList.add("hidden");
    } else {
      activeBtn.classList.remove("active");
      completedBtn.classList.add("active");
      containerActive.classList.add("hidden");
      containerCompleted.classList.remove("hidden");
    }
  }
  renderSmMonitoring();
}

function filterSmByStat(type) {
  if (type === 'completed') {
    switchSmTab('completed');
    return;
  }
  switchSmTab('active');
  const prioSelect = document.getElementById("sm-filter-priority");
  if (type === 'critical') {
    if (prioSelect) prioSelect.value = 'Signifikan';
    smStatFilter = 'critical';
  } else if (type === 'high') {
    if (prioSelect) prioSelect.value = 'Biasa';
    smStatFilter = 'high';
  } else if (type === 'overdue') {
    if (prioSelect) prioSelect.value = '';
    smStatFilter = smStatFilter === 'overdue' ? 'all' : 'overdue';
  } else if (type === 'near') {
    if (prioSelect) prioSelect.value = '';
    smStatFilter = smStatFilter === 'near' ? 'all' : 'near';
  } else {
    smStatFilter = 'all';
  }
  renderSmMonitoring();
}

function getTaskDaysDiff(endDateStr) {
  if (!endDateStr) return null;
  const target = new Date(endDateStr);
  if (isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  const diffTime = target.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

function renderSmMonitoring() {
  const containerActive = document.getElementById("sm-container-active");
  const containerCompleted = document.getElementById("sm-container-completed");
  if (!containerActive || !containerCompleted) return;

  // Include all tasks (Signifikan & Biasa) in SM monitoring
  const allPriorityTasks = db.tasks.slice();

  const activeTasks = allPriorityTasks.filter(t => t.status !== 'Selesai');
  const completedTasks = allPriorityTasks.filter(t => t.status === 'Selesai');

  // Compute executive KPI stats: Signifikan vs Biasa
  const criticalCount = activeTasks.filter(t => normalizeTaskPriority(t.priority) === 'Signifikan').length;
  const highCount = activeTasks.filter(t => normalizeTaskPriority(t.priority) === 'Biasa').length;
  const overdueCount = activeTasks.filter(t => {
    const diff = getTaskDaysDiff(t.end);
    return diff !== null && diff < 0;
  }).length;
  const nearCount = activeTasks.filter(t => {
    const diff = getTaskDaysDiff(t.end);
    return diff !== null && diff >= 0 && diff <= 3;
  }).length;
  const completedCount = completedTasks.length;

  // Update KPI counters
  const elCrit = document.getElementById("sm-stat-critical");
  const elHigh = document.getElementById("sm-stat-high");
  const elOverdue = document.getElementById("sm-stat-overdue");
  const elNear = document.getElementById("sm-stat-near");
  const elComp = document.getElementById("sm-stat-completed");
  const elCountAct = document.getElementById("sm-count-active");
  const elCountComp = document.getElementById("sm-count-completed");

  if (elCrit) elCrit.textContent = criticalCount;
  if (elHigh) elHigh.textContent = highCount;
  if (elOverdue) elOverdue.textContent = overdueCount;
  if (elNear) elNear.textContent = nearCount;
  if (elComp) elComp.textContent = completedCount;
  if (elCountAct) elCountAct.textContent = activeTasks.length;
  if (elCountComp) elCountComp.textContent = completedCount;

  // Filter controls
  const searchVal = document.getElementById("sm-search") ? document.getElementById("sm-search").value.trim().toLowerCase() : "";
  const filterStream = document.getElementById("sm-filter-stream") ? document.getElementById("sm-filter-stream").value : "";
  const filterPriority = document.getElementById("sm-filter-priority") ? document.getElementById("sm-filter-priority").value : "";

  function filterList(list) {
    return list.filter(t => {
      if (filterStream && t.stream !== filterStream) return false;
      if (filterPriority && normalizeTaskPriority(t.priority) !== filterPriority) return false;
      if (smStatFilter === 'overdue') {
        const diff = getTaskDaysDiff(t.end);
        if (diff === null || diff >= 0) return false;
      } else if (smStatFilter === 'near') {
        const diff = getTaskDaysDiff(t.end);
        if (diff === null || diff < 0 || diff > 3) return false;
      }
      if (searchVal) {
        const matchName = t.name && t.name.toLowerCase().includes(searchVal);
        const matchDesc = t.desc && t.desc.toLowerCase().includes(searchVal);
        const matchLk = t.lkNumber && t.lkNumber.toLowerCase().includes(searchVal);
        const matchPic = t.pic && t.pic.name && t.pic.name.toLowerCase().includes(searchVal);
        if (!matchName && !matchDesc && !matchLk && !matchPic) return false;
      }
      return true;
    });
  }

  // Active tasks sorting:
  // 1. Signifikan before Biasa
  // 2. Overdue first (most overdue first)
  // 3. Near deadline (closest deadline first)
  // 4. Other deadlines ascending
  const displayedActive = filterList(activeTasks).sort((a, b) => {
    const aSig = normalizeTaskPriority(a.priority) === 'Signifikan';
    const bSig = normalizeTaskPriority(b.priority) === 'Signifikan';
    if (aSig && !bSig) return -1;
    if (!aSig && bSig) return 1;

    const diffA = getTaskDaysDiff(a.end);
    const diffB = getTaskDaysDiff(b.end);

    if (diffA !== null && diffB !== null) {
      return diffA - diffB;
    }
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });

  const displayedCompleted = filterList(completedTasks).sort((a, b) => {
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });

  // Render Active Tasks
  const tbodyActive = document.getElementById("sm-table-body-active");
  if (tbodyActive) {
    if (displayedActive.length === 0) {
      const emptyMsg = typeof translateStr === 'function' ? translateStr('sm_empty_active') : "Tidak ada pekerjaan prioritas aktif saat ini.";
      tbodyActive.innerHTML = `
        <tr>
          <td colspan="4" style="text-align: center; color: var(--text-muted); padding: 40px;">
            <div style="font-size: 2rem; margin-bottom: 8px;">🎉</div>
            ${emptyMsg}
          </td>
        </tr>
      `;
    } else {
      tbodyActive.innerHTML = "";
      displayedActive.forEach(task => {
        tbodyActive.appendChild(createSmTableRow(task, false));
      });
    }
  }

  // Render Completed Tasks
  const tbodyCompleted = document.getElementById("sm-table-body-completed");
  if (tbodyCompleted) {
    if (displayedCompleted.length === 0) {
      const emptyMsg = typeof translateStr === 'function' ? translateStr('sm_empty_completed') : "Belum ada pekerjaan prioritas yang selesai.";
      tbodyCompleted.innerHTML = `
        <tr>
          <td colspan="4" style="text-align: center; color: var(--text-muted); padding: 40px;">
            <div style="font-size: 2rem; margin-bottom: 8px;">📁</div>
            ${emptyMsg}
          </td>
        </tr>
      `;
    } else {
      tbodyCompleted.innerHTML = "";
      displayedCompleted.forEach(task => {
        tbodyCompleted.appendChild(createSmTableRow(task, true));
      });
    }
  }

  updateSmCriticalBadge();
}

function createSmTableRow(task, isCompleted) {
  const tr = document.createElement("tr");
  tr.style.cursor = "pointer";
  tr.onclick = () => openTaskDetail(task.id);

  const streamLower = (task.stream || "").toLowerCase();
  const isTeam = task.jobType === 'Tim';
  const teamChip = isTeam
    ? `<span class="task-card-badge" style="background:rgba(99,102,241,0.2); color:#a5b4fc; border:1px solid rgba(99,102,241,0.4)">👥 Tim (${task.stream})</span>`
    : `<span class="task-card-badge" style="background:var(--stream-${streamLower}-bg); color:var(--stream-${streamLower}); border:1px solid rgba(255,255,255,0.08);">${task.stream}</span>`;

  const categoryChip = task.jobCategory
    ? `<span class="task-card-badge" style="background:var(--border-color); color:var(--text-primary); border:1px solid rgba(255,255,255,0.1); padding: 2px 8px;">${task.jobCategory}</span>`
    : '';

  const normPrio = normalizeTaskPriority(task.priority);
  const prioMetaHtml = normPrio === 'Signifikan'
    ? `<span style="color:#ef4444; font-weight:700;">🔥 Prioritas: Signifikan</span>`
    : `<span style="color:#f59e0b; font-weight:600;">⚡ Prioritas: Biasa</span>`;

  const picName = (task.pic && task.pic.name) ? task.pic.name : "Unassigned";
  const picInitials = picName.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
  const picRole = (task.pic && task.pic.position) ? task.pic.position : (task.stream || "Team");

  const dateStart = formatDateString(task.start);
  const dateEnd = formatDateString(task.end);

  const statusClass = "status-" + (task.status || "Perencanaan").toLowerCase().replace(" ", "-");

  tr.innerHTML = `
    <td>
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap;">
        <div style="font-weight: 700; font-size: 1.06rem; color: var(--text-primary);">
          ${escapeHTML(task.name)}
        </div>
        ${teamChip}
        ${categoryChip}
      </div>
      <div style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.4; max-width: 400px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
        ${escapeHTML(task.desc || "")}
      </div>
      <div style="font-size: 0.875rem; color: var(--text-muted); margin-top: 4px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
        <span>📍 ${escapeHTML(task.location || task.stream || '-')}</span>
        ${task.lkNumber ? `<span>•</span><span>📄 LK: ${escapeHTML(task.lkNumber)}</span>` : ''}
        <span>•</span>
        ${prioMetaHtml}
      </div>
    </td>
    <td>
      <div style="display: flex; align-items: center; gap: 8px;">
        <div class="task-pic-avatar" style="width: 30px; height: 30px; font-size: 0.81rem;">${picInitials}</div>
        <div>
          <div style="font-size: 0.97rem; font-weight: 600;">${escapeHTML(picName)}</div>
          <div style="font-size: 0.875rem; color: var(--text-muted);">${escapeHTML(picRole)}</div>
        </div>
      </div>
    </td>
    <td>
      <div style="font-size: 0.97rem; font-weight: 500; color: var(--text-primary);">
        ${dateStart} - ${dateEnd}
      </div>
      <div style="font-size: 0.875rem; color: var(--text-muted); margin-top: 2px;">
        Target: ${formatDateString(task.end)}
      </div>
    </td>
    <td>
      <div style="display: flex; flex-direction: column; gap: 4px; max-width: 140px;">
        <span class="task-card-badge ${statusClass}" style="width: fit-content; margin-bottom: 2px;">${translateTaskStatus(task.status)}</span>
        <div style="display: flex; align-items: center; gap: 8px;">
          <div class="task-card-progress-bar" style="margin-bottom: 0; height: 5px; width: 80px;">
            <div class="task-card-progress-fill" style="width: ${task.progress || 0}%; background: var(--stream-${streamLower});"></div>
          </div>
          <span style="font-size: 0.97rem; color: var(--text-secondary); font-weight: 600;">${task.progress || 0}%</span>
        </div>
      </div>
    </td>
  `;

  return tr;
}

function createSmTaskCard(task, isCompleted) {
  return createSmTableRow(task, isCompleted);
}

