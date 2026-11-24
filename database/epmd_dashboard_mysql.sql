-- ==========================================================================
-- MYSQL DATABASE DUMP — ANTAM EPMD DASHBOARD
-- Diekspor pada : 2026-11-24T03:36:47.026Z
-- Total Users   : 13
-- Total Tasks   : 19
-- Total Audits  : 3
-- ==========================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- Catatan: Di Niagahoster / cPanel phpMyAdmin, pilih database Anda terlebih dahulu di panel kiri lalu klik Import.
-- CREATE DATABASE IF NOT EXISTS `epmd_dashboard` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- USE `epmd_dashboard`;

-- --------------------------------------------------------------------------
-- 1. Tabel: users
-- --------------------------------------------------------------------------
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

INSERT INTO `users` (`name`, `email`, `position`, `stream`, `password`, `role`, `approved`) VALUES
  ('Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', 'Bauksit', 'bismillah', 'superadmin', 1),
  ('Mutiara Andini', 'v.mutiara.andini@antam.com', 'Mine Plan', 'Bauksit', 'Hahaha773#', 'user', 1),
  ('Bayu Ajie', 'bayu.arrasyid@antam.com', 'Engineer', 'Bauksit', 'Geomin.2026#', 'user', 1),
  ('Arif Hindarto', 'arif.hindarto@antam.com', 'Engineer', 'Bauksit', '12199013Ah', 'user', 1),
  ('Arnazt P. Adryanto', 'arnazt.adryanto@antam.com', 'Geology Resource Lead Engineer 1', 'Nikel', '220009', 'user', 1),
  ('Oni Setia Himawan', 'oni.setia@antam.com', 'Mine & Geology Data Analysis Engineer', 'Nikel', 'Groove.2578', 'user', 1),
  ('Angel Nathasya Emerald', 'minedataanalyst.engineer2@antam.com', 'Junior Resource Geologist', 'Nikel', 'Best2026@', 'user', 1),
  ('Herlando Juniansyah', 'herlando.perdana@antam.com', 'Engineer', 'Nikel', 'dashboardlandos', 'user', 1),
  ('Aerodita Mega Pertiwi Asri', 'aerodita.pertiwi@antam.com', 'Hidrogeologist', 'Geoteknik', 'Hidro.2026#', 'user', 1),
  ('Okta Christal Situmorang', 'okta.situmorang@antam.com', 'Mine Engineer', 'Emas', 'Geomin2026#', 'user', 1),
  ('Pherto', 'pherto.rimos@antam.com', 'Geoteknik', 'Geoteknik', 'Geomin2025#', 'user', 1),
  ('Halley Rionanda', 'halley@antam.com', 'Mine Strategic Lead Engineer 1', 'Emas', '20911125zZ.', 'user', 1),
  ('test_user', 'test_user@antam.com', 'test_user', 'Bauksit', 'testuser', 'user', 1)
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`), `position`=VALUES(`position`), `stream`=VALUES(`stream`), `password`=VALUES(`password`), `role`=VALUES(`role`), `approved`=VALUES(`approved`);

-- --------------------------------------------------------------------------
-- 2. Tabel: tasks
-- --------------------------------------------------------------------------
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

-- --------------------------------------------------------------------------
-- 3. Tabel Relasi Detail: task_team_members, task_milestones, task_comments
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `task_team_members` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `task_id` VARCHAR(64) NOT NULL,
  `member_email` VARCHAR(190) NOT NULL,
  `member_name` VARCHAR(150) NOT NULL,
  `member_position` VARCHAR(150) DEFAULT '',
  `member_stream` VARCHAR(50) DEFAULT '',
  INDEX `idx_ttm_task` (`task_id`),
  CONSTRAINT `fk_ttm_task` FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `task_milestones` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `task_id` VARCHAR(64) NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `milestone_text` VARCHAR(500) NOT NULL,
  `is_checked` TINYINT(1) NOT NULL DEFAULT 0,
  INDEX `idx_tm_task` (`task_id`),
  CONSTRAINT `fk_tm_task` FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `task_comments` (
  `id` VARCHAR(64) PRIMARY KEY,
  `task_id` VARCHAR(64) NOT NULL,
  `author_name` VARCHAR(150) NOT NULL,
  `author_stream` VARCHAR(50) DEFAULT '',
  `comment_text` TEXT NOT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_tc_task` (`task_id`),
  CONSTRAINT `fk_tc_task` FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `tasks` (`id`, `name`, `description`, `stream`, `status`, `location`, `lk_number`, `priority`, `start_date`, `end_date`, `progress`, `job_type`, `job_category`, `pic_name`, `pic_email`, `pic_position`, `team_members_json`, `milestones_json`, `comments_json`, `created_at`) VALUES
  ('task-1781153385729', 'Studi Kelayakan Tambang Mempawah', 'Membuat rencana penambangan hingga tahun 2032 dan membuat laporan studi kelayakan', 'Bauksit', 'Review', '', '', 'Biasa', '2026-06-17', '2026-06-19', 96, 'Tim', '', 'Mutiara Andini', 'v.mutiara.andini@antam.com', 'Mine Plan', '[{"email":"juki.sembada@antam.com","name":"Juki Sembada","position":"Mine Strategic Senior Engineer 2","stream":"Bauksit"}]', '[]', '[]', '2026-06-11 04:49:45'),
  ('task-1781774367439', 'Rekonsiliasi Periode S2 2025 Tayan', 'Mengolah data rekon S2 2025 Tayan dan menyusun dokumennya', 'Bauksit', 'Selesai', 'Tayan', '', 'Signifikan', '2026-05-04', '2026-06-30', 100, 'Tim', 'KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[{"email":"v.mutiara.andini@antam.com","name":"Mutiara Andini","position":"Mine Plan","stream":"Bauksit"},{"email":"bayu.arrasyid@antam.com","name":"Bayu Ajie","position":"Engineer","stream":"Bauksit"},{"email":"arif.hindarto@antam.com","name":"Arif Hindarto","position":"Engineer","stream":"Bauksit"}]', '[{"text":"Mengolah data rekon s2 2025","checked":true},{"text":"Pembahasan Hasil Rekon s2 2025 dengan Tayan","checked":true},{"text":"Penyusunan Dokumen Rekon S2 2025","checked":true},{"text":"Mengirim draft dokumen rekon S2 2025 Tayan","checked":true},{"text":"Saran dan Masukan terhadap Draft Dokumen dari Tayan","checked":true},{"text":"Approval dokumen rekon S2 2025","checked":true},{"text":"Arsip dokumen","checked":true}]', '[]', '2026-06-18 09:19:27'),
  ('task-1781774488348', 'Update BAB 7 Revisi FS Tayan', 'Penambahan Tabel rencana blending produk WBx', 'Bauksit', 'Selesai', 'Tayan', '', 'Signifikan', '2026-06-17', '2026-06-18', 100, 'Individu', 'Non-KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[]', '[]', '[]', '2026-06-18 09:21:28'),
  ('task-1781774832655', 'Penambahan Kapasitas Rencana Kolam Sediment Pond Tayan Bukit 30', 'Membuat boundary kolam sediment pond revisi FS Tayan WP Bukit 30. Estimasi lumpur dari 2025-2030 sebesar 9.010.000 ton. Rencana saat ini hanya menampung sekitar 3,5 juta ton lumpur (masih kurang 5,5 juta ton).', 'Bauksit', 'Selesai', 'Tayan', '', 'Signifikan', '2026-06-17', '2026-06-19', 100, 'Individu', 'Non-KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[]', '[]', '[]', '2026-06-18 09:27:12'),
  ('task-1781774889949', 'Finmod Tayan - LTMP 2026', 'Update finmod Tayan untuk LTMP 2026', 'Bauksit', 'Selesai', 'Tayan', '', 'Signifikan', '2026-06-18', '2026-07-10', 100, 'Individu', 'KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[]', '[]', '[]', '2026-06-18 09:28:09'),
  ('task-1781774941596', 'Finmod MCU - LTMP 2026', 'Update finmod MCU untuk LTMP 2026', 'Bauksit', 'Selesai', 'PT MCU', '', 'Signifikan', '2026-06-18', '2026-06-30', 100, 'Individu', 'KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[]', '[]', '[]', '2026-06-18 09:29:01'),
  ('task-1781775037191', 'Update Technical Report Kapuas Selatan - LTMP 2026', 'Update dokumen TR Kapuas Selatan - LTMP 2026 (sub bab estimasi cadangan)', 'Bauksit', 'Selesai', 'Tayan dan MCU', '', 'Signifikan', '2026-06-29', '2026-07-31', 100, 'Tim', 'KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[{"email":"arif.hindarto@antam.com","name":"Arif Hindarto","position":"Engineer","stream":"Bauksit"},{"email":"bayu.arrasyid@antam.com","name":"Bayu Ajie","position":"Engineer","stream":"Bauksit"}]', '[{"text":"BAB PHE","checked":true},{"text":"BAB ESM","checked":true},{"text":"BAB ECM - Kajian Teknis Geoteknik","checked":true},{"text":"BAB ECM - Kajian Teknis Hidrologi-Hidrogeologi","checked":true},{"text":"BAB ECM - Validasi Blok Model Sumberdaya","checked":true},{"text":"BAB ECM - Optimasi Blok Model Sumberdaya","checked":true},{"text":"BAB ECM - Desain Penambangan","checked":true},{"text":"BAB ECM - Perencanaan LOM","checked":true},{"text":"BAB ECM - Rencana Pengolahan","checked":true},{"text":"BAB ECM - Kelayakan Ekonomi","checked":true},{"text":"BAB ECM - Tinjauan Faktor Pengubah","checked":true},{"text":"BAB ECM - Kriteria Klasifikasi","checked":true},{"text":"BAB ECM - Estimasi Cadangan","checked":true},{"text":"BAB ECM - Pernyataan CP","checked":true}]', '[]', '2026-06-18 09:30:37'),
  ('task-1781863088720', 'Menghitung Luas Area Prioritas (AP) yg Tumpang Tindih dengan HGU Perkebunan', 'Menghitung luasan AP di IUP Landak, BEI, BEST, DEK dan GK yang tumpang tindih dengan SHGU Malindo dan Maiska.', 'Bauksit', 'Selesai', 'IUP Bauksit Kapuas Utara', '', 'Biasa', '2026-06-22', '2026-07-10', 100, 'Tim', 'Non-KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[{"email":"v.mutiara.andini@antam.com","name":"Mutiara Andini","position":"Mine Plan","stream":"Bauksit"},{"email":"bayu.arrasyid@antam.com","name":"Bayu Ajie","position":"Engineer","stream":"Bauksit"},{"email":"arif.hindarto@antam.com","name":"Arif Hindarto","position":"Engineer","stream":"Bauksit"}]', '[{"text":"IUP Landak","checked":true},{"text":"IUP BEI","checked":true},{"text":"IUP BEST","checked":true},{"text":"IUP DEK","checked":true},{"text":"IUP GK","checked":true}]', '[]', '2026-06-19 09:58:08'),
  ('task-1782871727992', 'Revisi Laporan ESDC FS Tayan', 'Revisi Laporan ESDC sebgaai lampiran FS Tayan BAB 4', 'Bauksit', 'Selesai', 'Tayan', '', 'Signifikan', '2026-07-01', '2026-07-03', 100, 'Tim', 'Non-KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[{"email":"arif.hindarto@antam.com","name":"Arif Hindarto","position":"Engineer","stream":"Bauksit"}]', '[{"text":"BAB ESM","checked":true},{"text":"BAB ECM","checked":true}]', '[]', '2026-07-01 02:08:47'),
  ('task-1782957003783', 'Update Kapasitas Kolam SP FS Tayan dan PETA', 'Update kapasitas kolam SP FS Tayan BAB 7 dan PETA', 'Bauksit', 'Selesai', 'Tayan', '', 'Signifikan', '2026-07-02', '2026-07-06', 100, 'Individu', 'Non-KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[]', '[{"text":"Update Kapasitas Kolam","checked":true},{"text":"Update BAB 7 Dokumen FS","checked":true},{"text":"Peta Development SP","checked":true}]', '[]', '2026-07-02 01:50:03'),
  ('task-1783331961423', 'Update Aplikasi Dashboard MRD MRE', '1. Tambahkan bahasa Inggris switch indonesia\n2. Tambahkan kartu KPI dan Non KPI\n3. Tambahkan Fitur Pendaftaran untuk management\n4. Tambahkan fitur comment untuk stream management\n5. Tema gelap dan terang\n6. Tambahkan fitur audit log untuk melacak riwayat perubahan data (who, when, & what) secara real-time', 'Bauksit', 'Selesai', 'PSS AInnovation', '', 'Signifikan', '2026-07-07', '2026-07-08', 100, 'Tim', 'Non-KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[{"email":"minedataanalyst.engineer2@antam.com","name":"Angel Nathasya Emerald","position":"Junior Resource Geologist","stream":"Nikel"}]', '[{"text":"1. Tambahkan bahasa Inggris switch indonesia","checked":true},{"text":"2. Tambahkan kartu KPI dan Non KPI","checked":true},{"text":"3. Tambahkan Fitur Pendaftaran untuk management","checked":true},{"text":"4. Tambahkan fitur comment untuk stream management","checked":true},{"text":"5. Tema gelap dan terang","checked":true},{"text":"6. Tambahkan fitur audit log untuk melacak riwayat perubahan data (who, when, & what) secara real-time","checked":true}]', '[]', '2026-07-06 09:59:21'),
  ('task-1783669155831', 'Update Materi Triwulan 2 Tahun 2026', 'Update materi presentasi untuk Triwulan 2 Tahun 2026', 'Bauksit', 'Selesai', 'Triwulan Geomin', '', 'Signifikan', '2026-07-09', '2026-07-13', 100, 'Tim', 'Non-KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[{"email":"v.mutiara.andini@antam.com","name":"Mutiara Andini","position":"Mine Plan","stream":"Bauksit"},{"email":"bayu.arrasyid@antam.com","name":"Bayu Ajie","position":"Engineer","stream":"Bauksit"},{"email":"arif.hindarto@antam.com","name":"Arif Hindarto","position":"Engineer","stream":"Bauksit"}]', '[{"text":"Update Pekerjaan Sampai dengan TW 2","checked":true},{"text":"Mencantumkan Evidence SMK","checked":true},{"text":"Menghitung Perolehan Sumberdaya dari hasil Eksplorasi","checked":true},{"text":"Update Rencana Kerja TW3 dan TW4","checked":true}]', '[]', '2026-07-10 07:39:15'),
  ('task-1784344416749', 'Menghitung luasan lahan expand LTMP 2026 Tayan', 'Permintaan data dari tim lahan UBPB Kalbar', 'Bauksit', 'Selesai', 'Tayan', '', 'Signifikan', '2026-07-20', '2026-07-20', 100, 'Individu', 'Non-KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[]', '[]', '[]', '2026-07-18 03:13:36'),
  ('task-1784519247166', 'Pembuatan block model Klasifikasi Massa Batuan', '1. EDA database RMR, RQD dan Q System\n2. Pembuatan klasifikasi massa batuan menggunakan XGBoosting Gudang Handak\n3. Pembuatan klasifikasi massa batuan menggunakan XGBoosting Ciguha', 'Geoteknik', 'Perencanaan', 'Pongkor', '', 'Biasa', '2026-06-10', '2026-10-01', 0, 'Individu', 'KPI', 'Pherto', 'pherto.rimos@antam.com', 'Geoteknik', '[]', '[]', '[]', '2026-07-20 03:47:27'),
  ('task-1784538573943', 'Technical Report Emas FS', 'Menyusun Technical Report FS untuk FS 2026', 'Emas', 'Berjalan', 'Pongkor', '', 'Biasa', '2026-06-01', '2023-07-31', 51, 'Individu', 'KPI', 'Okta Christal Situmorang', 'okta.situmorang@antam.com', 'Mine Engineer', '[]', '[]', '[]', '2026-07-20 09:09:33'),
  ('task-1785118141474', 'Konsinyering Penyusunan, Evaluasi dan Submit Revisi RKAB', 'Revisi RKAB UBPB Kalbar Tayan', 'Bauksit', 'Selesai', 'Tayan', '', 'Signifikan', '2026-07-27', '2026-07-31', 100, 'Individu', 'Non-KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[]', '[]', '[]', '2026-07-27 02:09:01'),
  ('task-1785727735001', 'Optimasi Block Model Tayan AB LTMP 2027', 'Optimasi Block Model Tayan AB untuk LTMP 2027', 'Bauksit', 'Selesai', 'Tayan AB', '', 'Signifikan', '2026-08-03', '2026-08-12', 100, 'Individu', 'KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[]', '[{"text":"Update Topo Akhir Juni 2026","checked":true},{"text":"Potong BM dengan topo Akhir Juni 2026","checked":true},{"text":"Optimasi BM Tayan AB","checked":true}]', '[]', '2026-08-03 03:28:55'),
  ('task-1788343821608', 'Update Finmod LTMP 2026 Tayan', 'Update biaya eksplorasi dan man power', 'Bauksit', 'Selesai', 'Tayan', '', 'Signifikan', '2026-09-02', '2026-09-04', 100, 'Individu', 'KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[]', '[{"text":"Update biaya manpower","checked":true},{"text":"Update biaya eksplorasi","checked":true}]', '[]', '2026-09-02 10:10:21'),
  ('task-1795424454001', 'Menyusun Dokumen Rekonsiliasi Tambang Tayan S1 2026', 'Menyusun Dokumen Rekonsiliasi Tambang Tayan S1 2026', 'Bauksit', 'Berjalan', 'Tayan', '-', 'Signifikan', '2026-11-23', '2026-12-18', 0, 'Individu', 'KPI', 'Juki Sembada', 'juki.sembada@antam.com', 'Mine Strategic Senior Engineer 2', '[]', '[{"text":"Menyusun Dokumen Rekon S1 2026","checked":false},{"text":"Kirim Draft Dokumen Rekon S1 2026 ke UBPB Kalbar","checked":false},{"text":"Revisi Draft Dokumen Rekon S1 2026","checked":false},{"text":"Persetujuan GM Unit Geomin dan GM UBPB Kalbar","checked":false},{"text":"Arsip","checked":false}]', '[]', '2026-11-23 09:00:54')
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`), `description`=VALUES(`description`), `stream`=VALUES(`stream`), `status`=VALUES(`status`), `location`=VALUES(`location`), `lk_number`=VALUES(`lk_number`), `priority`=VALUES(`priority`), `start_date`=VALUES(`start_date`), `end_date`=VALUES(`end_date`), `progress`=VALUES(`progress`), `job_type`=VALUES(`job_type`), `job_category`=VALUES(`job_category`), `pic_name`=VALUES(`pic_name`), `pic_email`=VALUES(`pic_email`), `pic_position`=VALUES(`pic_position`), `team_members_json`=VALUES(`team_members_json`), `milestones_json`=VALUES(`milestones_json`), `comments_json`=VALUES(`comments_json`);

DELETE FROM `task_team_members`;
INSERT INTO `task_team_members` (`task_id`, `member_email`, `member_name`, `member_position`, `member_stream`) VALUES
  ('task-1781153385729', 'juki.sembada@antam.com', 'Juki Sembada', 'Mine Strategic Senior Engineer 2', 'Bauksit'),
  ('task-1781774367439', 'v.mutiara.andini@antam.com', 'Mutiara Andini', 'Mine Plan', 'Bauksit'),
  ('task-1781774367439', 'bayu.arrasyid@antam.com', 'Bayu Ajie', 'Engineer', 'Bauksit'),
  ('task-1781774367439', 'arif.hindarto@antam.com', 'Arif Hindarto', 'Engineer', 'Bauksit'),
  ('task-1781775037191', 'arif.hindarto@antam.com', 'Arif Hindarto', 'Engineer', 'Bauksit'),
  ('task-1781775037191', 'bayu.arrasyid@antam.com', 'Bayu Ajie', 'Engineer', 'Bauksit'),
  ('task-1781863088720', 'v.mutiara.andini@antam.com', 'Mutiara Andini', 'Mine Plan', 'Bauksit'),
  ('task-1781863088720', 'bayu.arrasyid@antam.com', 'Bayu Ajie', 'Engineer', 'Bauksit'),
  ('task-1781863088720', 'arif.hindarto@antam.com', 'Arif Hindarto', 'Engineer', 'Bauksit'),
  ('task-1782871727992', 'arif.hindarto@antam.com', 'Arif Hindarto', 'Engineer', 'Bauksit'),
  ('task-1783331961423', 'minedataanalyst.engineer2@antam.com', 'Angel Nathasya Emerald', 'Junior Resource Geologist', 'Nikel'),
  ('task-1783669155831', 'v.mutiara.andini@antam.com', 'Mutiara Andini', 'Mine Plan', 'Bauksit'),
  ('task-1783669155831', 'bayu.arrasyid@antam.com', 'Bayu Ajie', 'Engineer', 'Bauksit'),
  ('task-1783669155831', 'arif.hindarto@antam.com', 'Arif Hindarto', 'Engineer', 'Bauksit');

DELETE FROM `task_milestones`;
INSERT INTO `task_milestones` (`task_id`, `sort_order`, `milestone_text`, `is_checked`) VALUES
  ('task-1781774367439', 1, 'Mengolah data rekon s2 2025', 1),
  ('task-1781774367439', 2, 'Pembahasan Hasil Rekon s2 2025 dengan Tayan', 1),
  ('task-1781774367439', 3, 'Penyusunan Dokumen Rekon S2 2025', 1),
  ('task-1781774367439', 4, 'Mengirim draft dokumen rekon S2 2025 Tayan', 1),
  ('task-1781774367439', 5, 'Saran dan Masukan terhadap Draft Dokumen dari Tayan', 1),
  ('task-1781774367439', 6, 'Approval dokumen rekon S2 2025', 1),
  ('task-1781774367439', 7, 'Arsip dokumen', 1),
  ('task-1781775037191', 1, 'BAB PHE', 1),
  ('task-1781775037191', 2, 'BAB ESM', 1),
  ('task-1781775037191', 3, 'BAB ECM - Kajian Teknis Geoteknik', 1),
  ('task-1781775037191', 4, 'BAB ECM - Kajian Teknis Hidrologi-Hidrogeologi', 1),
  ('task-1781775037191', 5, 'BAB ECM - Validasi Blok Model Sumberdaya', 1),
  ('task-1781775037191', 6, 'BAB ECM - Optimasi Blok Model Sumberdaya', 1),
  ('task-1781775037191', 7, 'BAB ECM - Desain Penambangan', 1),
  ('task-1781775037191', 8, 'BAB ECM - Perencanaan LOM', 1),
  ('task-1781775037191', 9, 'BAB ECM - Rencana Pengolahan', 1),
  ('task-1781775037191', 10, 'BAB ECM - Kelayakan Ekonomi', 1),
  ('task-1781775037191', 11, 'BAB ECM - Tinjauan Faktor Pengubah', 1),
  ('task-1781775037191', 12, 'BAB ECM - Kriteria Klasifikasi', 1),
  ('task-1781775037191', 13, 'BAB ECM - Estimasi Cadangan', 1),
  ('task-1781775037191', 14, 'BAB ECM - Pernyataan CP', 1),
  ('task-1781863088720', 1, 'IUP Landak', 1),
  ('task-1781863088720', 2, 'IUP BEI', 1),
  ('task-1781863088720', 3, 'IUP BEST', 1),
  ('task-1781863088720', 4, 'IUP DEK', 1),
  ('task-1781863088720', 5, 'IUP GK', 1),
  ('task-1782871727992', 1, 'BAB ESM', 1),
  ('task-1782871727992', 2, 'BAB ECM', 1),
  ('task-1782957003783', 1, 'Update Kapasitas Kolam', 1),
  ('task-1782957003783', 2, 'Update BAB 7 Dokumen FS', 1),
  ('task-1782957003783', 3, 'Peta Development SP', 1),
  ('task-1783331961423', 1, '1. Tambahkan bahasa Inggris switch indonesia', 1),
  ('task-1783331961423', 2, '2. Tambahkan kartu KPI dan Non KPI', 1),
  ('task-1783331961423', 3, '3. Tambahkan Fitur Pendaftaran untuk management', 1),
  ('task-1783331961423', 4, '4. Tambahkan fitur comment untuk stream management', 1),
  ('task-1783331961423', 5, '5. Tema gelap dan terang', 1),
  ('task-1783331961423', 6, '6. Tambahkan fitur audit log untuk melacak riwayat perubahan data (who, when, & what) secara real-time', 1),
  ('task-1783669155831', 1, 'Update Pekerjaan Sampai dengan TW 2', 1),
  ('task-1783669155831', 2, 'Mencantumkan Evidence SMK', 1),
  ('task-1783669155831', 3, 'Menghitung Perolehan Sumberdaya dari hasil Eksplorasi', 1),
  ('task-1783669155831', 4, 'Update Rencana Kerja TW3 dan TW4', 1),
  ('task-1785727735001', 1, 'Update Topo Akhir Juni 2026', 1),
  ('task-1785727735001', 2, 'Potong BM dengan topo Akhir Juni 2026', 1),
  ('task-1785727735001', 3, 'Optimasi BM Tayan AB', 1),
  ('task-1788343821608', 1, 'Update biaya manpower', 1),
  ('task-1788343821608', 2, 'Update biaya eksplorasi', 1),
  ('task-1795424454001', 1, 'Menyusun Dokumen Rekon S1 2026', 0),
  ('task-1795424454001', 2, 'Kirim Draft Dokumen Rekon S1 2026 ke UBPB Kalbar', 0),
  ('task-1795424454001', 3, 'Revisi Draft Dokumen Rekon S1 2026', 0),
  ('task-1795424454001', 4, 'Persetujuan GM Unit Geomin dan GM UBPB Kalbar', 0),
  ('task-1795424454001', 5, 'Arsip', 0);

-- --------------------------------------------------------------------------
-- 4. Tabel: audit_logs & password_requests
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` VARCHAR(64) PRIMARY KEY,
  `timestamp` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `user_name` VARCHAR(150) NOT NULL,
  `action` VARCHAR(64) NOT NULL,
  `detail` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `audit_logs` (`id`, `timestamp`, `user_name`, `action`, `detail`) VALUES
  ('1795427798589', '2026-11-23 09:56:38', 'Juki Sembada', 'EDIT_TASK', 'Memperbarui pekerjaan: Konsinyering Penyusunan, Evaluasi dan Submit Revisi RKAB'),
  ('1795424454002', '2026-11-23 09:00:54', 'Juki Sembada', 'ADD_TASK', 'Membuat pekerjaan baru: Menyusun Dokumen Rekonsiliasi Tambang Tayan S1 2026'),
  ('1795417195900', '2026-11-23 06:59:55', 'Juki Sembada', 'DELETE_TASK', 'Menghapus pekerjaan dengan ID: task-1794556457092')
ON DUPLICATE KEY UPDATE `detail`=VALUES(`detail`);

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

SET FOREIGN_KEY_CHECKS = 1;
