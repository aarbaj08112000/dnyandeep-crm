-- Add Installment Reminder Email config settings
INSERT INTO config_setting (name, title, value)
SELECT 'installment_reminder_enabled', 'Enable Installment Reminder Email', 'Yes'
WHERE NOT EXISTS (SELECT 1 FROM config_setting WHERE name = 'installment_reminder_enabled');

INSERT INTO config_setting (name, title, value)
SELECT 'installment_reminder_days', 'Installment Reminder Period (Days)', '4'
WHERE NOT EXISTS (SELECT 1 FROM config_setting WHERE name = 'installment_reminder_days');

