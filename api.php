<?php
// ==========================================================================
// ANTAM EPMD DASHBOARD — PHP MYSQL API ADAPTER (Hostinger / Shared Hosting)
// Menangani seluruh endpoint /api/* ketika aplikasi di-hosting di Apache/PHP
// Membaca konfigurasi dari file .env atau Environment Variables hPanel.
// ==========================================================================

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache, no-store, must-revalidate');
header('Pragma: no-cache');
header('Expires: 0');

// ---- Load .env if exists -------------------------------------------------
function loadEnvFile($path) {
    if (!is_file($path)) return;
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (!$lines) return;
    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || $trimmed[0] === '#') continue;
        $eqPos = strpos($trimmed, '=');
        if ($eqPos === false) continue;
        $key = trim(substr($trimmed, 0, $eqPos));
        $val = trim(substr($trimmed, $eqPos + 1));
        if ((strlen($val) >= 2) && (($val[0] === '"' && $val[strlen($val) - 1] === '"') || ($val[0] === "'" && $val[strlen($val) - 1] === "'"))) {
            $val = substr($val, 1, -1);
        }
        if ($key !== '' && getenv($key) === false) {
            putenv("$key=$val");
            $_ENV[$key] = $val;
        }
    }
}

loadEnvFile(__DIR__ . '/.env');

function envVal($keys, $default = '') {
    foreach ((array)$keys as $k) {
        if (isset($_ENV[$k]) && $_ENV[$k] !== '') return $_ENV[$k];
        $v = getenv($k);
        if ($v !== false && $v !== '') return $v;
    }
    return $default;
}

// ---- Constants & JSON Fallback Paths -------------------------------------
$DATA_DIR = __DIR__ . '/data';
$USERS_FILE = $DATA_DIR . '/users.json';
$TASKS_FILE = $DATA_DIR . '/tasks.json';
$AUDIT_FILE = $DATA_DIR . '/audit.json';
$REQUESTS_FILE = $DATA_DIR . '/password-requests.json';
$VERSION_FILE = $DATA_DIR . '/.version';

$SUPERADMIN_SEED = [
    'name' => 'Juki Sembada',
    'email' => 'juki.sembada@antam.com',
    'position' => 'Mine Strategic Senior Engineer 2',
    'stream' => 'Bauksit',
    'password' => 'bismillah',
    'role' => 'superadmin',
    'approved' => true
];

function jsonResponse($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function getJsonBody() {
    $raw = file_get_contents('php://input');
    if (!$raw) return null;
    $decoded = json_decode($raw, true);
    return json_last_error() === JSON_ERROR_NONE ? $decoded : null;
}

function readJsonFile($path, $defaultVal) {
    if (!is_file($path)) return $defaultVal;
    $raw = file_get_contents($path);
    if ($raw === false) return $defaultVal;
    $decoded = json_decode($raw, true);
    return (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) ? $decoded : $defaultVal;
}

function writeJsonFile($path, $data) {
    global $DATA_DIR, $VERSION_FILE;
    if (!is_dir($DATA_DIR)) @mkdir($DATA_DIR, 0755, true);
    $ok = @file_put_contents($path, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    @file_put_contents($VERSION_FILE, (string)round(microtime(true) * 1000));
    return $ok !== false;
}

function ensureSuperadmin($users) {
    global $SUPERADMIN_SEED;
    if (!is_array($users)) $users = [];
    $found = false;
    foreach ($users as &$u) {
        if (isset($u['email']) && strtolower($u['email']) === strtolower($SUPERADMIN_SEED['email'])) {
            $u['role'] = 'superadmin';
            $u['approved'] = true;
            $found = true;
        }
    }
    unset($u);
    if (!$found) {
        array_unshift($users, $SUPERADMIN_SEED);
    }
    return array_values($users);
}

function normalizePriority($p) {
    return in_array($p, ['Signifikan', 'Kritis', 'Tinggi'], true) ? 'Signifikan' : 'Biasa';
}

function toNullableDate($val) {
    if (!$val) return null;
    $s = trim((string)$val);
    if ($s === '') return null;
    if (preg_match('/^(\d{4}-\d{2}-\d{2})/', $s, $m)) return $m[1];
    return null;
}

function toMySQLDateTime($val) {
    if (!$val) return gmdate('Y-m-d H:i:s');
    $s = trim((string)$val);
    if (preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $s)) return $s;
    $ts = strtotime($s);
    return $ts !== false ? gmdate('Y-m-d H:i:s', $ts) : gmdate('Y-m-d H:i:s');
}

// ---- Connect to MySQL (PDO) ----------------------------------------------
$pdo = null;
$isMySQLActive = false;
$mysqlError = null;

function initMySQL() {
    global $pdo, $isMySQLActive, $mysqlError, $USERS_FILE, $TASKS_FILE, $AUDIT_FILE, $SUPERADMIN_SEED;

    $host = envVal(['MYSQLHOST', 'DB_HOST'], 'localhost');
    $port = envVal(['MYSQLPORT', 'DB_PORT'], '3306');
    $user = envVal(['MYSQLUSER', 'DB_USER'], '');
    $pass = envVal(['MYSQLPASSWORD', 'DB_PASSWORD'], '');
    $db   = envVal(['MYSQLDATABASE', 'DB_NAME'], '');

    if ($db === '' || $user === '') {
        $mysqlError = 'DB_NAME atau DB_USER belum dikonfigurasi di .env / Environment Variables';
        return;
    }

    $hostsToTry = [$host];
    if (preg_match('/\.hstgr\.io$/i', $host)) {
        $hostsToTry[] = 'localhost';
        $hostsToTry[] = '127.0.0.1';
    } elseif ($host === 'localhost') {
        $hostsToTry[] = '127.0.0.1';
    }
    $hostsToTry = array_values(array_unique($hostsToTry));

    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 5
    ];

    foreach ($hostsToTry as $h) {
        try {
            $dsn = "mysql:host={$h};port={$port};dbname={$db};charset=utf8mb4";
            $pdo = new PDO($dsn, $user, $pass, $options);
            $isMySQLActive = true;
            $mysqlError = null;
            break;
        } catch (Throwable $e) {
            $mysqlError = $e->getMessage();
            $pdo = null;
        }
    }

    if (!$isMySQLActive || !$pdo) return;

    try {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `users` (
                `id` INT AUTO_INCREMENT PRIMARY KEY,
                `name` VARCHAR(150) NOT NULL,
                `email` VARCHAR(190) NOT NULL UNIQUE,
                `position` VARCHAR(150) DEFAULT '',
                `stream` VARCHAR(50) NOT NULL DEFAULT 'Bauksit',
                `password` VARCHAR(255) NOT NULL,
                `role` VARCHAR(30) NOT NULL DEFAULT 'user',
                `approved` TINYINT(1) NOT NULL DEFAULT 1,
                `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");

        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `tasks` (
                `id` VARCHAR(64) PRIMARY KEY,
                `name` VARCHAR(255) NOT NULL,
                `description` TEXT,
                `stream` VARCHAR(50) NOT NULL,
                `status` VARCHAR(50) NOT NULL DEFAULT 'Perencanaan',
                `location` VARCHAR(190) DEFAULT '',
                `lk_number` VARCHAR(120) DEFAULT '',
                `priority` VARCHAR(30) NOT NULL DEFAULT 'Biasa',
                `start_date` DATE DEFAULT NULL,
                `end_date` DATE DEFAULT NULL,
                `progress` INT NOT NULL DEFAULT 0,
                `job_type` VARCHAR(30) NOT NULL DEFAULT 'Individu',
                `job_category` VARCHAR(30) DEFAULT '',
                `pic_name` VARCHAR(150) DEFAULT '',
                `pic_email` VARCHAR(190) DEFAULT '',
                `pic_position` VARCHAR(150) DEFAULT '',
                `team_members_json` JSON DEFAULT NULL,
                `milestones_json` JSON DEFAULT NULL,
                `comments_json` JSON DEFAULT NULL,
                `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
                INDEX `idx_tasks_stream` (`stream`),
                INDEX `idx_tasks_status` (`status`),
                INDEX `idx_tasks_priority` (`priority`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");

        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `task_team_members` (
                `id` INT AUTO_INCREMENT PRIMARY KEY,
                `task_id` VARCHAR(64) NOT NULL,
                `member_email` VARCHAR(190) NOT NULL,
                `member_name` VARCHAR(150) NOT NULL,
                `member_position` VARCHAR(150) DEFAULT '',
                `member_stream` VARCHAR(50) DEFAULT '',
                INDEX `idx_ttm_task` (`task_id`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");

        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `task_milestones` (
                `id` INT AUTO_INCREMENT PRIMARY KEY,
                `task_id` VARCHAR(64) NOT NULL,
                `sort_order` INT NOT NULL DEFAULT 0,
                `milestone_text` VARCHAR(500) NOT NULL,
                `is_checked` TINYINT(1) NOT NULL DEFAULT 0,
                INDEX `idx_tm_task` (`task_id`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");

        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `task_comments` (
                `id` VARCHAR(64) PRIMARY KEY,
                `task_id` VARCHAR(64) NOT NULL,
                `author_name` VARCHAR(150) NOT NULL,
                `author_stream` VARCHAR(50) DEFAULT '',
                `comment_text` TEXT NOT NULL,
                `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
                INDEX `idx_tc_task` (`task_id`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");

        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `audit_logs` (
                `id` VARCHAR(64) PRIMARY KEY,
                `timestamp` DATETIME DEFAULT CURRENT_TIMESTAMP,
                `user_name` VARCHAR(150) NOT NULL,
                `action` VARCHAR(64) NOT NULL,
                `detail` TEXT
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");

        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `password_requests` (
                `id` VARCHAR(64) PRIMARY KEY,
                `email` VARCHAR(190) NOT NULL,
                `name` VARCHAR(150) NOT NULL,
                `new_password` VARCHAR(255) NOT NULL,
                `position` VARCHAR(150) DEFAULT '',
                `stream` VARCHAR(50) DEFAULT '',
                `status` VARCHAR(30) NOT NULL DEFAULT 'pending',
                `requested_at` DATETIME DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");

        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `app_meta` (
                `meta_key` VARCHAR(64) PRIMARY KEY,
                `meta_value` VARCHAR(255) NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        ");

        // Auto-seed from data/*.json if tables are empty
        if ((int)$pdo->query('SELECT COUNT(*) FROM `users`')->fetchColumn() === 0) {
            $initialUsers = ensureSuperadmin(readJsonFile($USERS_FILE, [$SUPERADMIN_SEED]));
            saveUsersToMySQL($initialUsers);
        }
        if ((int)$pdo->query('SELECT COUNT(*) FROM `tasks`')->fetchColumn() === 0) {
            $initialTasks = readJsonFile($TASKS_FILE, []);
            if (count($initialTasks) > 0) saveTasksToMySQL($initialTasks);
        }
        if ((int)$pdo->query('SELECT COUNT(*) FROM `audit_logs`')->fetchColumn() === 0) {
            $initialAudits = readJsonFile($AUDIT_FILE, []);
            if (count($initialAudits) > 0) saveAuditsToMySQL($initialAudits);
        }
    } catch (Throwable $e) {
        $mysqlError = $e->getMessage();
        $isMySQLActive = false;
        $pdo = null;
    }
}

function bumpDataVersion() {
    global $pdo, $isMySQLActive, $VERSION_FILE;
    $ver = (string)round(microtime(true) * 1000);
    @file_put_contents($VERSION_FILE, $ver);
    if ($isMySQLActive && $pdo) {
        try {
            $stmt = $pdo->prepare("INSERT INTO `app_meta` (`meta_key`, `meta_value`) VALUES ('data_version', ?) ON DUPLICATE KEY UPDATE `meta_value` = VALUES(`meta_value`)");
            $stmt->execute([$ver]);
        } catch (Throwable $e) { /* ignore */ }
    }
    return (int)$ver;
}

function getDataVersion() {
    global $pdo, $isMySQLActive, $VERSION_FILE;
    if ($isMySQLActive && $pdo) {
        try {
            $val = $pdo->query("SELECT `meta_value` FROM `app_meta` WHERE `meta_key` = 'data_version'")->fetchColumn();
            if ($val !== false) return (int)$val;
            return bumpDataVersion();
        } catch (Throwable $e) { /* ignore */ }
    }
    if (is_file($VERSION_FILE)) {
        return (int)trim((string)file_get_contents($VERSION_FILE));
    }
    return (int)round(microtime(true) * 1000);
}

// ---- MySQL CRUD Helpers --------------------------------------------------
function getUsersFromMySQL() {
    global $pdo;
    $rows = $pdo->query('SELECT `name`, `email`, `position`, `stream`, `password`, `role`, `approved` FROM `users` ORDER BY `id` ASC')->fetchAll();
    $users = array_map(function ($r) {
        return [
            'name' => $r['name'],
            'email' => $r['email'],
            'position' => $r['position'] ?? '',
            'stream' => $r['stream'] ?? 'Bauksit',
            'password' => $r['password'],
            'role' => $r['role'] ?? 'user',
            'approved' => (bool)$r['approved']
        ];
    }, $rows);
    return ensureSuperadmin($users);
}

function saveUsersToMySQL($users) {
    global $pdo, $USERS_FILE, $SUPERADMIN_SEED;
    $users = ensureSuperadmin($users);
    try {
        $pdo->beginTransaction();
        $emails = array_values(array_filter(array_map(function ($u) {
            return isset($u['email']) ? strtolower($u['email']) : '';
        }, $users)));

        if (count($emails) > 0) {
            $placeholders = implode(',', array_fill(0, count($emails), '?'));
            $delStmt = $pdo->prepare("DELETE FROM `users` WHERE LOWER(`email`) NOT IN ($placeholders)");
            $delStmt->execute($emails);
        }

        $insStmt = $pdo->prepare("
            INSERT INTO `users` (`name`, `email`, `position`, `stream`, `password`, `role`, `approved`)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
              `name` = VALUES(`name`),
              `position` = VALUES(`position`),
              `stream` = VALUES(`stream`),
              `password` = VALUES(`password`),
              `role` = VALUES(`role`),
              `approved` = VALUES(`approved`)
        ");

        foreach ($users as $u) {
            $email = strtolower($u['email'] ?? '');
            $role = $u['role'] ?? ($email === strtolower($SUPERADMIN_SEED['email']) ? 'superadmin' : 'user');
            $approved = (!isset($u['approved']) || $u['approved'] !== false) ? 1 : 0;
            $insStmt->execute([
                $u['name'] ?? '',
                $email,
                $u['position'] ?? '',
                $u['stream'] ?? 'Bauksit',
                $u['password'] ?? '',
                $role,
                $approved
            ]);
        }
        $pdo->commit();
        writeJsonFile($USERS_FILE, $users);
        bumpDataVersion();
        return true;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        return false;
    }
}

function getTasksFromMySQL() {
    global $pdo;
    $rows = $pdo->query('SELECT * FROM `tasks` ORDER BY `created_at` DESC')->fetchAll();
    return array_map(function ($r) {
        $tm = !empty($r['team_members_json']) ? json_decode($r['team_members_json'], true) : [];
        $ms = !empty($r['milestones_json']) ? json_decode($r['milestones_json'], true) : [];
        $cm = !empty($r['comments_json']) ? json_decode($r['comments_json'], true) : [];
        return [
            'id' => $r['id'],
            'name' => $r['name'] ?? '',
            'desc' => $r['description'] ?? '',
            'stream' => $r['stream'] ?? 'Bauksit',
            'status' => $r['status'] ?? 'Perencanaan',
            'location' => $r['location'] ?? '',
            'lkNumber' => $r['lk_number'] ?? '',
            'priority' => normalizePriority($r['priority'] ?? 'Biasa'),
            'start' => $r['start_date'] ?? '',
            'end' => $r['end_date'] ?? '',
            'progress' => (int)($r['progress'] ?? 0),
            'jobType' => $r['job_type'] ?? 'Individu',
            'jobCategory' => $r['job_category'] ?? '',
            'pic' => [
                'name' => $r['pic_name'] ?? '',
                'email' => $r['pic_email'] ?? '',
                'position' => $r['pic_position'] ?? ''
            ],
            'teamMembers' => is_array($tm) ? $tm : [],
            'milestones' => is_array($ms) ? $ms : [],
            'comments' => is_array($cm) ? $cm : [],
            'createdAt' => $r['created_at'] ?? gmdate('c')
        ];
    }, $rows);
}

function saveTasksToMySQL($tasks) {
    global $pdo, $TASKS_FILE;
    try {
        $pdo->beginTransaction();
        $pdo->exec('DELETE FROM `task_team_members`');
        $pdo->exec('DELETE FROM `task_milestones`');
        $pdo->exec('DELETE FROM `task_comments`');
        $pdo->exec('DELETE FROM `tasks`');

        $insTask = $pdo->prepare("
            INSERT INTO `tasks` (
                `id`, `name`, `description`, `stream`, `status`, `location`, `lk_number`,
                `priority`, `start_date`, `end_date`, `progress`, `job_type`, `job_category`,
                `pic_name`, `pic_email`, `pic_position`, `team_members_json`, `milestones_json`,
                `comments_json`, `created_at`
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $insTm = $pdo->prepare('INSERT INTO `task_team_members` (`task_id`, `member_email`, `member_name`, `member_position`, `member_stream`) VALUES (?, ?, ?, ?, ?)');
        $insMs = $pdo->prepare('INSERT INTO `task_milestones` (`task_id`, `sort_order`, `milestone_text`, `is_checked`) VALUES (?, ?, ?, ?)');
        $insCm = $pdo->prepare('INSERT INTO `task_comments` (`id`, `task_id`, `author_name`, `author_stream`, `comment_text`, `created_at`) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE `comment_text`=VALUES(`comment_text`)');

        foreach ($tasks as $t) {
            $tmArr = isset($t['teamMembers']) && is_array($t['teamMembers']) ? $t['teamMembers'] : [];
            $msArr = isset($t['milestones']) && is_array($t['milestones']) ? $t['milestones'] : [];
            $cmArr = isset($t['comments']) && is_array($t['comments']) ? $t['comments'] : [];

            $insTask->execute([
                $t['id'],
                $t['name'] ?? '',
                $t['desc'] ?? '',
                $t['stream'] ?? 'Bauksit',
                $t['status'] ?? 'Perencanaan',
                $t['location'] ?? '',
                $t['lkNumber'] ?? '',
                normalizePriority($t['priority'] ?? 'Biasa'),
                toNullableDate($t['start'] ?? ''),
                toNullableDate($t['end'] ?? ''),
                (int)($t['progress'] ?? 0),
                $t['jobType'] ?? 'Individu',
                $t['jobCategory'] ?? '',
                $t['pic']['name'] ?? '',
                $t['pic']['email'] ?? '',
                $t['pic']['position'] ?? '',
                json_encode($tmArr, JSON_UNESCAPED_UNICODE),
                json_encode($msArr, JSON_UNESCAPED_UNICODE),
                json_encode($cmArr, JSON_UNESCAPED_UNICODE),
                toMySQLDateTime($t['createdAt'] ?? '')
            ]);

            foreach ($tmArr as $m) {
                if (is_array($m)) {
                    $insTm->execute([$t['id'], $m['email'] ?? '', $m['name'] ?? '', $m['position'] ?? '', $m['stream'] ?? '']);
                }
            }
            foreach ($msArr as $i => $m) {
                if (is_array($m) && !empty($m['text'])) {
                    $insMs->execute([$t['id'], $i + 1, $m['text'], !empty($m['checked']) ? 1 : 0]);
                }
            }
            foreach ($cmArr as $i => $c) {
                if (is_array($c) && !empty($c['text'])) {
                    $cid = $c['id'] ?? ($t['id'] . '-cmt-' . ($i + 1));
                    $insCm->execute([
                        $cid,
                        $t['id'],
                        $c['author'] ?? '',
                        $c['stream'] ?? '',
                        $c['text'],
                        toMySQLDateTime($c['timestamp'] ?? ($c['createdAt'] ?? ''))
                    ]);
                }
            }
        }
        $pdo->commit();
        writeJsonFile($TASKS_FILE, $tasks);
        bumpDataVersion();
        return true;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        return false;
    }
}

function getAuditsFromMySQL() {
    global $pdo;
    $rows = $pdo->query('SELECT `id`, `timestamp`, `user_name`, `action`, `detail` FROM `audit_logs` ORDER BY `timestamp` DESC LIMIT 500')->fetchAll();
    return array_map(function ($r) {
        return [
            'id' => $r['id'],
            'timestamp' => $r['timestamp'],
            'user' => $r['user_name'],
            'action' => $r['action'],
            'detail' => $r['detail'] ?? ''
        ];
    }, $rows);
}

function saveAuditsToMySQL($logs) {
    global $pdo, $AUDIT_FILE;
    try {
        $pdo->beginTransaction();
        $pdo->exec('DELETE FROM `audit_logs`');
        $stmt = $pdo->prepare('INSERT INTO `audit_logs` (`id`, `timestamp`, `user_name`, `action`, `detail`) VALUES (?, ?, ?, ?, ?)');
        foreach ($logs as $i => $a) {
            $aid = (string)($a['id'] ?? ('audit-' . round(microtime(true) * 1000) . '-' . $i));
            $stmt->execute([
                $aid,
                toMySQLDateTime($a['timestamp'] ?? ''),
                $a['user'] ?? '',
                $a['action'] ?? '',
                $a['detail'] ?? ''
            ]);
        }
        $pdo->commit();
        writeJsonFile($AUDIT_FILE, $logs);
        bumpDataVersion();
        return true;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        return false;
    }
}

// ---- Initialize MySQL & Resolve Route ------------------------------------
initMySQL();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$route = '';
if (isset($_GET['_route'])) {
    $route = trim((string)$_GET['_route'], '/');
} else {
    $uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $route = preg_replace('#^.*/api/?#', '', (string)$uriPath);
    $route = trim($route, '/');
}

// ---- Route Dispatch ------------------------------------------------------
if ($route === 'health' && $method === 'GET') {
    jsonResponse([
        'ok' => true,
        'storage' => $isMySQLActive ? 'mysql' : 'json',
        'runtime' => 'php',
        'time' => gmdate('c'),
        'version' => '3.1.0',
        'mysqlError' => $isMySQLActive ? null : $mysqlError
    ]);
}

if ($route === 'data-version' && $method === 'GET') {
    jsonResponse([
        'version' => getDataVersion(),
        'storage' => $isMySQLActive ? 'mysql' : 'json'
    ]);
}

// ---- Users ---------------------------------------------------------------
if ($route === 'users' && $method === 'GET') {
    if ($isMySQLActive) {
        jsonResponse(getUsersFromMySQL());
    }
    $users = ensureSuperadmin(readJsonFile($USERS_FILE, [$SUPERADMIN_SEED]));
    writeJsonFile($USERS_FILE, $users);
    jsonResponse($users);
}

if ($route === 'users' && $method === 'POST') {
    $users = getJsonBody();
    if (!is_array($users)) jsonResponse(['error' => 'Body harus berupa array user'], 400);
    $users = ensureSuperadmin($users);
    $ok = $isMySQLActive ? saveUsersToMySQL($users) : writeJsonFile($USERS_FILE, $users);
    if ($ok) {
        jsonResponse(['success' => true, 'count' => count($users), 'storage' => $isMySQLActive ? 'mysql' : 'json']);
    }
    jsonResponse(['error' => 'Gagal menyimpan data user ke database'], 500);
}

if ($route === 'users/add' && $method === 'POST') {
    $newUser = getJsonBody();
    if (!is_array($newUser) || empty($newUser['email'])) {
        jsonResponse(['error' => 'Email user diperlukan'], 400);
    }
    $users = $isMySQLActive ? getUsersFromMySQL() : ensureSuperadmin(readJsonFile($USERS_FILE, [$SUPERADMIN_SEED]));
    foreach ($users as $u) {
        if (strtolower($u['email']) === strtolower($newUser['email'])) {
            jsonResponse(['error' => 'Email sudah terdaftar'], 409);
        }
    }
    $users[] = $newUser;
    $ok = $isMySQLActive ? saveUsersToMySQL($users) : writeJsonFile($USERS_FILE, $users);
    jsonResponse($ok ? ['success' => true, 'user' => $newUser] : ['error' => 'Gagal menyimpan'], $ok ? 200 : 500);
}

if (preg_match('#^users/(.+)$#', $route, $m)) {
    $targetEmail = strtolower(urldecode($m[1]));
    if ($method === 'PUT') {
        $body = getJsonBody() ?: [];
        $users = $isMySQLActive ? getUsersFromMySQL() : ensureSuperadmin(readJsonFile($USERS_FILE, [$SUPERADMIN_SEED]));
        $foundIdx = -1;
        foreach ($users as $i => $u) {
            if (strtolower($u['email']) === $targetEmail) {
                $foundIdx = $i;
                break;
            }
        }
        if ($foundIdx === -1) jsonResponse(['error' => 'User tidak ditemukan'], 404);
        if (($users[$foundIdx]['role'] ?? '') === 'superadmin') {
            $body['role'] = 'superadmin';
            $body['approved'] = true;
        }
        $users[$foundIdx] = array_merge($users[$foundIdx], $body, ['email' => $users[$foundIdx]['email']]);
        $ok = $isMySQLActive ? saveUsersToMySQL($users) : writeJsonFile($USERS_FILE, $users);
        jsonResponse($ok ? ['success' => true, 'user' => $users[$foundIdx]] : ['error' => 'Gagal menyimpan'], $ok ? 200 : 500);
    }
    if ($method === 'DELETE') {
        if ($targetEmail === strtolower($SUPERADMIN_SEED['email'])) {
            jsonResponse(['error' => 'Superadmin tidak bisa dihapus'], 403);
        }
        $users = $isMySQLActive ? getUsersFromMySQL() : ensureSuperadmin(readJsonFile($USERS_FILE, [$SUPERADMIN_SEED]));
        $before = count($users);
        $users = array_values(array_filter($users, function ($u) use ($targetEmail) {
            return strtolower($u['email']) !== $targetEmail;
        }));
        if (count($users) === $before) jsonResponse(['error' => 'User tidak ditemukan'], 404);
        $ok = $isMySQLActive ? saveUsersToMySQL($users) : writeJsonFile($USERS_FILE, $users);
        jsonResponse($ok ? ['success' => true] : ['error' => 'Gagal menyimpan'], $ok ? 200 : 500);
    }
}

// ---- Forgot / Reset Password ---------------------------------------------
if ($route === 'forgot-password' && $method === 'POST') {
    $body = getJsonBody() ?: [];
    $email = $body['email'] ?? '';
    $newPassword = $body['newPassword'] ?? '';
    if (!$email) jsonResponse(['error' => 'Email diperlukan'], 400);
    if (!$newPassword || strlen((string)$newPassword) < 6) {
        jsonResponse(['error' => 'Password baru minimal 6 karakter.'], 400);
    }
    $users = $isMySQLActive ? getUsersFromMySQL() : readJsonFile($USERS_FILE, [$SUPERADMIN_SEED]);
    $user = null;
    foreach ($users as $u) {
        if (strtolower($u['email']) === strtolower($email)) {
            $user = $u;
            break;
        }
    }
    if (!$user) jsonResponse(['error' => 'Email tidak terdaftar dalam sistem.'], 404);

    $nowSql = gmdate('Y-m-d H:i:s');
    if ($isMySQLActive) {
        $chk = $pdo->prepare("SELECT `id` FROM `password_requests` WHERE LOWER(`email`) = ? AND `status` = 'pending'");
        $chk->execute([strtolower($user['email'])]);
        $existingId = $chk->fetchColumn();
        if ($existingId !== false) {
            $upd = $pdo->prepare('UPDATE `password_requests` SET `new_password` = ?, `requested_at` = ? WHERE `id` = ?');
            $upd->execute([$newPassword, $nowSql, $existingId]);
        } else {
            $ins = $pdo->prepare('INSERT INTO `password_requests` (`id`, `email`, `name`, `new_password`, `position`, `stream`, `status`, `requested_at`) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
            $ins->execute([
                (string)round(microtime(true) * 1000),
                $user['email'],
                $user['name'],
                $newPassword,
                $user['position'] ?? '',
                $user['stream'] ?? '',
                'pending',
                $nowSql
            ]);
        }
        bumpDataVersion();
    } else {
        $requests = readJsonFile($REQUESTS_FILE, []);
        $updated = false;
        foreach ($requests as &$r) {
            if (strtolower($r['email']) === strtolower($email) && ($r['status'] ?? '') === 'pending') {
                $r['newPassword'] = $newPassword;
                $r['requestedAt'] = gmdate('c');
                $updated = true;
            }
        }
        unset($r);
        if (!$updated) {
            $requests[] = [
                'id' => (string)round(microtime(true) * 1000),
                'email' => $user['email'],
                'name' => $user['name'],
                'newPassword' => $newPassword,
                'position' => $user['position'] ?? '',
                'stream' => $user['stream'] ?? '',
                'status' => 'pending',
                'requestedAt' => gmdate('c')
            ];
        }
        writeJsonFile($REQUESTS_FILE, $requests);
    }

    jsonResponse([
        'success' => true,
        'message' => 'Permintaan berhasil dikirim! Password baru Anda akan langsung aktif setelah disetujui (Approve) oleh Superadmin.'
    ]);
}

if ($route === 'password-requests' && $method === 'GET') {
    if ($isMySQLActive) {
        $stmt = $pdo->prepare("SELECT * FROM `password_requests` WHERE `status` = 'pending' ORDER BY `requested_at` DESC");
        $stmt->execute();
        $rows = $stmt->fetchAll();
        $out = array_map(function ($r) {
            return [
                'id' => $r['id'],
                'email' => $r['email'],
                'name' => $r['name'],
                'newPassword' => $r['new_password'],
                'position' => $r['position'],
                'stream' => $r['stream'],
                'status' => $r['status'],
                'requestedAt' => $r['requested_at']
            ];
        }, $rows);
        jsonResponse($out);
    }
    jsonResponse(readJsonFile($REQUESTS_FILE, []));
}

if (preg_match('#^password-requests/([^/]+)/approve$#', $route, $m) && $method === 'POST') {
    $reqId = $m[1];
    $reqItem = null;
    if ($isMySQLActive) {
        $stmt = $pdo->prepare('SELECT * FROM `password_requests` WHERE `id` = ?');
        $stmt->execute([$reqId]);
        $row = $stmt->fetch();
        if ($row) {
            $reqItem = ['id' => $row['id'], 'email' => $row['email'], 'newPassword' => $row['new_password']];
        }
    } else {
        foreach (readJsonFile($REQUESTS_FILE, []) as $r) {
            if ((string)$r['id'] === (string)$reqId) {
                $reqItem = $r;
                break;
            }
        }
    }
    if (!$reqItem) jsonResponse(['error' => 'Permintaan tidak ditemukan.'], 404);

    $users = $isMySQLActive ? getUsersFromMySQL() : readJsonFile($USERS_FILE, [$SUPERADMIN_SEED]);
    $userIdx = -1;
    foreach ($users as $i => $u) {
        if (strtolower($u['email']) === strtolower($reqItem['email'])) {
            $userIdx = $i;
            break;
        }
    }
    if ($userIdx === -1) jsonResponse(['error' => 'User tidak ditemukan.'], 404);
    if (!empty($reqItem['newPassword'])) {
        $users[$userIdx]['password'] = $reqItem['newPassword'];
    }
    $okUser = $isMySQLActive ? saveUsersToMySQL($users) : writeJsonFile($USERS_FILE, ensureSuperadmin($users));
    if (!$okUser) jsonResponse(['error' => 'Gagal memperbarui password user.'], 500);

    if ($isMySQLActive) {
        $del = $pdo->prepare('DELETE FROM `password_requests` WHERE `id` = ?');
        $del->execute([$reqId]);
        bumpDataVersion();
    } else {
        $reqs = array_values(array_filter(readJsonFile($REQUESTS_FILE, []), function ($r) use ($reqId) {
            return (string)$r['id'] !== (string)$reqId;
        }));
        writeJsonFile($REQUESTS_FILE, $reqs);
    }
    jsonResponse(['success' => true, 'user' => $users[$userIdx]]);
}

if (preg_match('#^password-requests/([^/]+)$#', $route, $m) && $method === 'DELETE') {
    $reqId = $m[1];
    if ($isMySQLActive) {
        $del = $pdo->prepare('DELETE FROM `password_requests` WHERE `id` = ?');
        $del->execute([$reqId]);
        bumpDataVersion();
    } else {
        $reqs = array_values(array_filter(readJsonFile($REQUESTS_FILE, []), function ($r) use ($reqId) {
            return (string)$r['id'] !== (string)$reqId;
        }));
        writeJsonFile($REQUESTS_FILE, $reqs);
    }
    jsonResponse(['success' => true]);
}

// ---- Tasks ---------------------------------------------------------------
if ($route === 'tasks' && $method === 'GET') {
    if ($isMySQLActive) {
        jsonResponse(getTasksFromMySQL());
    }
    jsonResponse(readJsonFile($TASKS_FILE, []));
}

if ($route === 'tasks' && $method === 'POST') {
    $tasks = getJsonBody();
    if (!is_array($tasks)) jsonResponse(['error' => 'Body harus berupa array task'], 400);
    $ok = $isMySQLActive ? saveTasksToMySQL($tasks) : writeJsonFile($TASKS_FILE, $tasks);
    if ($ok) {
        jsonResponse(['success' => true, 'count' => count($tasks), 'storage' => $isMySQLActive ? 'mysql' : 'json']);
    }
    jsonResponse(['error' => 'Gagal menyimpan data task ke database'], 500);
}

// ---- Audit Logs ----------------------------------------------------------
if ($route === 'audit' && $method === 'GET') {
    if ($isMySQLActive) {
        jsonResponse(getAuditsFromMySQL());
    }
    jsonResponse(readJsonFile($AUDIT_FILE, []));
}

if ($route === 'audit' && $method === 'POST') {
    $logs = getJsonBody();
    if (!is_array($logs)) jsonResponse(['error' => 'Body harus berupa array audit log'], 400);
    $ok = $isMySQLActive ? saveAuditsToMySQL($logs) : writeJsonFile($AUDIT_FILE, $logs);
    jsonResponse($ok ? ['success' => true, 'count' => count($logs)] : ['error' => 'Gagal menyimpan audit log'], $ok ? 200 : 500);
}

// ---- Notify Critical -----------------------------------------------------
if ($route === 'notify-critical' && $method === 'POST') {
    $body = getJsonBody() ?: [];
    $task = $body['task'] ?? null;
    if (!$task) jsonResponse(['error' => 'Data task diperlukan'], 400);

    $users = $isMySQLActive ? getUsersFromMySQL() : readJsonFile($USERS_FILE, [$SUPERADMIN_SEED]);
    $recipients = [];
    foreach ($users as $u) {
        if (($u['stream'] ?? '') === 'Management' || ($u['role'] ?? '') === 'superadmin') {
            if (!empty($u['email'])) $recipients[] = $u['email'];
        }
    }
    $recipients = array_values(array_unique($recipients));
    $reporterName = $body['creator'] ?? ($body['user']['name'] ?? ($task['pic']['name'] ?? 'User'));
    $subject = '[URGENT - PRIORITAS SIGNIFIKAN] Pekerjaan Stream ' . ($task['stream'] ?? '') . ': ' . ($task['name'] ?? '');
    $bodyText = "Yth. Senior Manager & Management EPMD,\n\nPekerjaan dengan prioritas SIGNIFIKAN baru saja dilaporkan:\n• Nama Pekerjaan : " . ($task['name'] ?? '-') . "\n• Stream         : " . ($task['stream'] ?? '-') . "\n• Dilaporkan oleh: $reporterName\n";

    jsonResponse([
        'success' => true,
        'sent' => false,
        'notifiedCount' => count($recipients),
        'recipients' => $recipients,
        'subject' => $subject,
        'body' => $bodyText
    ]);
}

// ---- AI Chat Proxy -------------------------------------------------------
if ($route === 'ai-chat' && $method === 'POST') {
    $apiKey = envVal(['GEMINI_API_KEY'], '');
    if ($apiKey === '') {
        jsonResponse(['error' => 'GEMINI_API_KEY belum dikonfigurasi di .env'], 500);
    }
    $body = getJsonBody() ?: [];
    $message = $body['message'] ?? '';
    $context = $body['context'] ?? '';
    $history = $body['history'] ?? [];
    $image = $body['image'] ?? null;

    if (!$message && !$image) jsonResponse(['error' => 'Pesan atau gambar diperlukan'], 400);

    $parts = [];
    if (is_array($history) && count($history) > 0) {
        $histLines = array_map(function ($h) {
            return (($h['role'] ?? '') === 'user' ? 'User' : 'AI') . ': ' . ($h['text'] ?? '');
        }, $history);
        $parts[] = ['text' => "Riwayat percakapan sebelumnya:\n" . implode("\n", $histLines) . "\n\nPertanyaan terbaru:"];
    }
    $parts[] = ['text' => $message ?: 'Analisis gambar ini.'];
    if ($image && preg_match('#^data:image/(.*?);base64,(.*)$#', $image, $im)) {
        $parts[] = ['inlineData' => ['mimeType' => 'image/' . $im[1], 'data' => $im[2]]];
    }

    $payload = [
        'systemInstruction' => ['parts' => [['text' => "Kamu adalah Asisten AI untuk EPMD Dashboard PT ANTAM Tbk.\n" . $context]]],
        'contents' => [['role' => 'user', 'parts' => $parts]]
    ];

    $ch = curl_init('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' . urlencode($apiKey));
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode($payload),
        CURLOPT_TIMEOUT => 30
    ]);
    $resp = curl_exec($ch);
    $err = curl_error($ch);
    curl_close($ch);

    if ($resp === false) jsonResponse(['error' => 'Gagal menghubungi Gemini: ' . $err], 500);
    $decoded = json_decode($resp, true);
    $reply = $decoded['candidates'][0]['content']['parts'][0]['text'] ?? null;
    if ($reply !== null) jsonResponse(['reply' => $reply]);
    jsonResponse(['error' => $decoded['error']['message'] ?? 'Respon AI tidak valid'], 500);
}

jsonResponse(['error' => 'Endpoint API tidak ditemukan: ' . $route], 404);
