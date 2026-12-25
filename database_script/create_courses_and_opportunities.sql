-- Courses & Opportunities Modules Migration

-- 1. Courses table
CREATE TABLE IF NOT EXISTS `courses` (
  `course_id` INT NOT NULL AUTO_INCREMENT,
  `course_name` VARCHAR(255) NOT NULL,
  `batch` VARCHAR(100) DEFAULT NULL,
  `start_date` DATE DEFAULT NULL,
  `end_date` DATE DEFAULT NULL,
  `fees` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `added_by` INT DEFAULT NULL,
  `updated_by` INT DEFAULT NULL,
  `added_date` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_date` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`course_id`),
  KEY `idx_courses_added_by` (`added_by`),
  KEY `idx_courses_updated_by` (`updated_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Opportunities table
CREATE TABLE IF NOT EXISTS `opportunities` (
  `opportunity_id` INT NOT NULL AUTO_INCREMENT,
  `enquiry_id` INT DEFAULT NULL,
  `course_id` INT DEFAULT NULL,
  `name` VARCHAR(255) DEFAULT NULL,
  `contact_person` VARCHAR(255) DEFAULT NULL,
  `mobile_number` VARCHAR(20) DEFAULT NULL,
  `email` VARCHAR(255) DEFAULT NULL,
  `address` TEXT,
  `comment` TEXT,
  `type` VARCHAR(50) DEFAULT 'Other',
  `lead_source` VARCHAR(100) DEFAULT 'Direct',
  `msg_sent` ENUM('No','Email','WhatsApp','Both') DEFAULT 'No',
  `msg_sent_at` DATETIME DEFAULT NULL,
  `status` VARCHAR(50) DEFAULT 'Pending',
  `added_by` INT DEFAULT NULL,
  `assigned_to` INT DEFAULT NULL,
  `updated_by` INT DEFAULT NULL,
  `added_date` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_date` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`opportunity_id`),
  KEY `idx_opp_enquiry_id` (`enquiry_id`),
  KEY `idx_opp_course_id` (`course_id`),
  KEY `idx_opp_assigned_to` (`assigned_to`),
  KEY `idx_opp_added_by` (`added_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Register Opportunities & Courses menus under MANAGEMENT
INSERT INTO menus (group_name, name, path, icon, sequence, status)
SELECT 'MANAGEMENT', 'Opportunities', '/opportunities', 'Target', 3, 'Active'
WHERE NOT EXISTS (
  SELECT 1 FROM menus WHERE path = '/opportunities'
);

INSERT INTO menus (group_name, name, path, icon, sequence, status)
SELECT 'MANAGEMENT', 'Courses', '/courses', 'BookOpen', 4, 'Active'
WHERE NOT EXISTS (
  SELECT 1 FROM menus WHERE path = '/courses'
);

