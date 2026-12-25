-- Add opportunity_id support to planned_activities, email_logs, and scheduled_emails
ALTER TABLE `planned_activities`
  MODIFY COLUMN `enquiry_id` INT NULL,
  ADD COLUMN IF NOT EXISTS `opportunity_id` INT NULL AFTER `enquiry_id`,
  ADD KEY `idx_pa_opportunity_id` (`opportunity_id`);

ALTER TABLE `email_logs`
  MODIFY COLUMN `enquiry_id` INT NULL,
  ADD COLUMN IF NOT EXISTS `opportunity_id` INT NULL AFTER `enquiry_id`,
  ADD KEY `idx_el_opportunity_id` (`opportunity_id`);

ALTER TABLE `scheduled_emails`
  MODIFY COLUMN `enquiry_id` INT NULL,
  ADD COLUMN IF NOT EXISTS `opportunity_id` INT NULL AFTER `enquiry_id`,
  ADD KEY `idx_se_opportunity_id` (`opportunity_id`);

