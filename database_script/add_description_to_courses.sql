-- Add description column to courses table
ALTER TABLE `courses`
ADD COLUMN IF NOT EXISTS `description` TEXT DEFAULT NULL AFTER `fees`;

