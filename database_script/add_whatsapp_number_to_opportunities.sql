-- Add whatsapp_number column to opportunities table
ALTER TABLE `opportunities`
  ADD COLUMN IF NOT EXISTS `whatsapp_number` VARCHAR(20) DEFAULT NULL AFTER `mobile_number`;

