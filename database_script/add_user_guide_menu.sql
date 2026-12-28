-- Add User Guide menu under SYSTEM
INSERT INTO menus (group_name, name, path, icon, sequence, status, show_in_role_access)
SELECT 'SYSTEM', 'User Guide', '/user-guide', 'BookOpenCheck', 8, 'Active', 1
WHERE NOT EXISTS (
  SELECT 1 FROM menus WHERE path = '/user-guide'
);

