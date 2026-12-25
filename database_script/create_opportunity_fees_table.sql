-- Add fee, discount, and fee_note columns to opportunities + create opportunity_fees table

ALTER TABLE `opportunities`
  ADD COLUMN IF NOT EXISTS `course_fee` DECIMAL(12, 2) DEFAULT NULL AFTER `course_id`,
  ADD COLUMN IF NOT EXISTS `fee_discount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 AFTER `course_fee`,
  ADD COLUMN IF NOT EXISTS `fee_note` TEXT DEFAULT NULL AFTER `fee_discount`;

CREATE TABLE IF NOT EXISTS `opportunity_fees` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `opportunity_id` INT NOT NULL,
  `amount` DECIMAL(12, 2) NOT NULL,
  `payment_mode` ENUM('UPI', 'Online', 'Cash', 'Card', 'Bank Transfer') NOT NULL DEFAULT 'UPI',
  `payment_date` DATE NOT NULL,
  `next_installment_date` DATE DEFAULT NULL,
  `reference_no` VARCHAR(150) DEFAULT NULL,
  `notes` TEXT DEFAULT NULL,
  `added_by` INT DEFAULT NULL,
  `added_date` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_opp_fees_opportunity_id` (`opportunity_id`),
  KEY `idx_opp_fees_next_date` (`next_installment_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

