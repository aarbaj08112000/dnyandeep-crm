ALTER TABLE `user_master`
  ADD COLUMN IF NOT EXISTS `manager_id` INT NULL DEFAULT NULL AFTER `role_id`;

