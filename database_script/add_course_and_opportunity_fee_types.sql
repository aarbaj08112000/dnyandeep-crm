ALTER TABLE `courses`
  ADD COLUMN IF NOT EXISTS `one_time_fee` DECIMAL(12, 2) NOT NULL DEFAULT 0 AFTER `fees`,
  ADD COLUMN IF NOT EXISTS `installment_fee` DECIMAL(12, 2) NOT NULL DEFAULT 0 AFTER `one_time_fee`;

UPDATE `courses`
SET `one_time_fee` = COALESCE(`fees`, 0),
    `installment_fee` = COALESCE(`fees`, 0)
WHERE `one_time_fee` = 0 AND `installment_fee` = 0 AND COALESCE(`fees`, 0) > 0;

ALTER TABLE `opportunities`
  ADD COLUMN IF NOT EXISTS `fee_type` ENUM('one_time', 'installment') NOT NULL DEFAULT 'installment' AFTER `course_fee`;

