-- Add Lead Assign as a role-permission menu (hidden from Sidebar, controllable in Roles & Permissions)
INSERT INTO menus (group_name, name, path, icon, sequence, status, show_in_role_access)
SELECT 'MANAGEMENT', 'Lead Assign', '/enquiries/lead-assign', 'UserPlus', 98, 'Active', 1
WHERE NOT EXISTS (
  SELECT 1 FROM menus WHERE name = 'Lead Assign' OR path = '/enquiries/lead-assign'
);

