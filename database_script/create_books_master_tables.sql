-- Book Master & Opportunity Book Tracking Tables

CREATE TABLE IF NOT EXISTS `course_books` (
  `book_id` INT NOT NULL AUTO_INCREMENT,
  `course_id` INT NOT NULL,
  `book_name` VARCHAR(255) NOT NULL,
  `author` VARCHAR(255) DEFAULT NULL,
  `isbn` VARCHAR(100) DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  `added_by` INT DEFAULT NULL,
  `updated_by` INT DEFAULT NULL,
  `added_date` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_date` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`book_id`),
  KEY `idx_cb_course_id` (`course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `opportunity_books` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `opportunity_id` INT NOT NULL,
  `book_id` INT NOT NULL,
  `is_provided` TINYINT(1) NOT NULL DEFAULT 0,
  `provided_date` DATETIME DEFAULT NULL,
  `provided_by` INT DEFAULT NULL,
  `remarks` VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_opp_book` (`opportunity_id`, `book_id`),
  KEY `idx_ob_opportunity_id` (`opportunity_id`),
  KEY `idx_ob_book_id` (`book_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Register Book Master menu under MANAGEMENT
INSERT INTO menus (group_name, name, path, icon, sequence, status, show_in_role_access)
SELECT 'MANAGEMENT', 'Book Master', '/books', 'BookMarked', 6, 'Active', 1
WHERE NOT EXISTS (
  SELECT 1 FROM menus WHERE path = '/books'
);

