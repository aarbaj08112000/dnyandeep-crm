-- Track which CRM user created each WhatsApp Gateway group
CREATE TABLE IF NOT EXISTS `whatsapp_gateway_groups` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `group_jid` VARCHAR(150) NOT NULL,
  `subject` VARCHAR(255) DEFAULT NULL,
  `created_by` INT DEFAULT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_wgg_group_jid` (`group_jid`),
  KEY `idx_wgg_created_by` (`created_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

