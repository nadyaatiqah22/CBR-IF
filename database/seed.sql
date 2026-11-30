-- Seed Data Awal Sistem Temu Kembali Informasi (IR)
-- Hanya Akun Admin Awal dan Kategori Dasar Minimal (Tanpa Data Dummy Permanen)

-- Akun Administrator Awal
-- Username: admin
-- Password default: admin123 (wajib segera diubah saat deployment)
INSERT INTO `users` (`id`, `username`, `password_hash`, `role`, `nama_lengkap`, `email`, `is_active`, `created_at`, `updated_at`)
VALUES 
(1, 'admin', '$2y$12$vAQZMxXDpoMzN2M.O6zhSeul9H7eg/2HyiTz0S.Qv5hcSXWKN7gzy', 'admin', 'Administrator Sistem', 'admin@ir-research.local', 1, NOW(), NOW())
ON DUPLICATE KEY UPDATE `username` = `username`;

-- Kategori Awal Minimal
INSERT INTO `categories` (`id`, `nama_kategori`, `slug`, `deskripsi`, `created_at`, `updated_at`)
VALUES
(1, 'Umum', 'umum', 'Kategori umum untuk dokumen dan query awal', NOW(), NOW())
ON DUPLICATE KEY UPDATE `nama_kategori` = `nama_kategori`;

