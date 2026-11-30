-- Skema Database Sistem Temu Kembali Informasi (IR) Berbasis Query Expansion
-- Charset: utf8mb4, Collation: utf8mb4_unicode_ci
-- Total 11 Tabel dengan Foreign Key, Indeks, dan Constraint Unik

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `search_history`;
DROP TABLE IF EXISTS `evaluation_metrics`;
DROP TABLE IF EXISTS `experiment_results`;
DROP TABLE IF EXISTS `experiments`;
DROP TABLE IF EXISTS `relevance_labels`;
DROP TABLE IF EXISTS `queries`;
DROP TABLE IF EXISTS `synonyms`;
DROP TABLE IF EXISTS `synonym_groups`;
DROP TABLE IF EXISTS `documents`;
DROP TABLE IF EXISTS `categories`;
DROP TABLE IF EXISTS `users`;

SET FOREIGN_KEY_CHECKS = 1;

-- 1. TABEL USERS
CREATE TABLE `users` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `username` VARCHAR(50) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('admin', 'user') NOT NULL DEFAULT 'user',
    `nama_lengkap` VARCHAR(100) NOT NULL,
    `email` VARCHAR(100) NOT NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY `uk_users_username` (`username`),
    UNIQUE KEY `uk_users_email` (`email`),
    INDEX `idx_users_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. TABEL CATEGORIES
CREATE TABLE `categories` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `nama_kategori` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `deskripsi` TEXT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY `uk_categories_nama` (`nama_kategori`),
    UNIQUE KEY `uk_categories_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. TABEL DOCUMENTS
CREATE TABLE `documents` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `category_id` INT UNSIGNED NULL,
    `judul` VARCHAR(255) NOT NULL,
    `isi` MEDIUMTEXT NOT NULL,
    `tokens` MEDIUMTEXT NULL COMMENT 'Token hasil preprocessing (case folding, clean, stopword, stem)',
    `sumber_url` VARCHAR(500) NULL,
    `tanggal_publikasi` DATE NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_documents_category` (`category_id`),
    INDEX `idx_documents_tanggal` (`tanggal_publikasi`),
    CONSTRAINT `fk_documents_category` FOREIGN KEY (`category_id`)
        REFERENCES `categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. TABEL SYNONYM_GROUPS
CREATE TABLE `synonym_groups` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `kata_utama` VARCHAR(100) NOT NULL,
    `deskripsi` TEXT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY `uk_synonym_groups_kata_utama` (`kata_utama`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. TABEL SYNONYMS
CREATE TABLE `synonyms` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `group_id` INT UNSIGNED NOT NULL,
    `kata_sinonim` VARCHAR(100) NOT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_synonyms_group` (`group_id`),
    INDEX `idx_synonyms_kata` (`kata_sinonim`),
    UNIQUE KEY `uk_group_synonym` (`group_id`, `kata_sinonim`),
    CONSTRAINT `fk_synonyms_group` FOREIGN KEY (`group_id`)
        REFERENCES `synonym_groups` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. TABEL QUERIES
CREATE TABLE `queries` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `category_id` INT UNSIGNED NULL,
    `teks_query` VARCHAR(255) NOT NULL,
    `deskripsi` TEXT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_queries_category` (`category_id`),
    CONSTRAINT `fk_queries_category` FOREIGN KEY (`category_id`)
        REFERENCES `categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. TABEL RELEVANCE_LABELS (Ground Truth Independen)
CREATE TABLE `relevance_labels` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `query_id` INT UNSIGNED NOT NULL,
    `document_id` INT UNSIGNED NOT NULL,
    `is_relevant` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1: Relevan, 0: Tidak Relevan',
    `catatan` TEXT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY `uk_query_document` (`query_id`, `document_id`),
    INDEX `idx_rel_query` (`query_id`),
    INDEX `idx_rel_document` (`document_id`),
    CONSTRAINT `fk_rel_query` FOREIGN KEY (`query_id`)
        REFERENCES `queries` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_rel_document` FOREIGN KEY (`document_id`)
        REFERENCES `documents` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. TABEL EXPERIMENTS
CREATE TABLE `experiments` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `nama_eksperimen` VARCHAR(150) NOT NULL,
    `deskripsi` TEXT NULL,
    `nilai_k` INT UNSIGNED NOT NULL DEFAULT 10,
    `total_queries` INT UNSIGNED NOT NULL DEFAULT 0,
    `waktu_eksekusi` DECIMAL(8, 4) NOT NULL DEFAULT 0.0000 COMMENT 'Durasi eksekusi dalam detik',
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_experiments_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. TABEL EXPERIMENT_RESULTS
CREATE TABLE `experiment_results` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `experiment_id` INT UNSIGNED NOT NULL,
    `query_id` INT UNSIGNED NOT NULL,
    `document_id` INT UNSIGNED NOT NULL,
    `metode` ENUM('original', 'expansion') NOT NULL,
    `ranking` INT UNSIGNED NOT NULL,
    `skor_similarity` DECIMAL(7, 5) NOT NULL DEFAULT 0.00000,
    `is_relevant` TINYINT(1) NOT NULL DEFAULT 0,
    INDEX `idx_exp_res_exp` (`experiment_id`),
    INDEX `idx_exp_res_query` (`query_id`),
    INDEX `idx_exp_res_doc` (`document_id`),
    INDEX `idx_exp_res_metode` (`metode`),
    CONSTRAINT `fk_exp_res_experiment` FOREIGN KEY (`experiment_id`)
        REFERENCES `experiments` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_exp_res_query` FOREIGN KEY (`query_id`)
        REFERENCES `queries` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_exp_res_document` FOREIGN KEY (`document_id`)
        REFERENCES `documents` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. TABEL EVALUATION_METRICS
CREATE TABLE `evaluation_metrics` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `experiment_id` INT UNSIGNED NOT NULL,
    `query_id` INT UNSIGNED NULL COMMENT 'NULL jika baris merupakan nilai agregasi rata-rata (MAP)',
    `metode` ENUM('original', 'expansion') NOT NULL,
    `precision_k` DECIMAL(7, 5) NOT NULL DEFAULT 0.00000,
    `recall_k` DECIMAL(7, 5) NOT NULL DEFAULT 0.00000,
    `f1_k` DECIMAL(7, 5) NOT NULL DEFAULT 0.00000,
    `average_precision` DECIMAL(7, 5) NOT NULL DEFAULT 0.00000,
    `ndcg_k` DECIMAL(7, 5) NOT NULL DEFAULT 0.00000,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_metrics_exp` (`experiment_id`),
    INDEX `idx_metrics_query` (`query_id`),
    INDEX `idx_metrics_metode` (`metode`),
    CONSTRAINT `fk_metrics_experiment` FOREIGN KEY (`experiment_id`)
        REFERENCES `experiments` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_metrics_query` FOREIGN KEY (`query_id`)
        REFERENCES `queries` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. TABEL SEARCH_HISTORY
CREATE TABLE `search_history` (
    `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT UNSIGNED NULL,
    `kata_kunci` VARCHAR(255) NOT NULL,
    `metode_dipilih` VARCHAR(50) NOT NULL DEFAULT 'both',
    `total_hasil` INT UNSIGNED NOT NULL DEFAULT 0,
    `waktu_pencarian` DECIMAL(8, 4) NOT NULL DEFAULT 0.0000,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `idx_history_user` (`user_id`),
    INDEX `idx_history_created` (`created_at`),
    CONSTRAINT `fk_history_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

