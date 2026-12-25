-- Add mode column to courses table (Online / Offline / Combine)
ALTER TABLE `courses`
ADD COLUMN IF NOT EXISTS `mode` ENUM('Online', 'Offline', 'Combine') DEFAULT 'Online' AFTER `batch`;

