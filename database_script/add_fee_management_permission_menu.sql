-- Add Fee Management as a role-permission menu (hidden from Sidebar, controllable in Roles & Permissions)
INSERT INTO menus (group_name, name, path, icon, sequence, status, show_in_role_access)
SELECT 'MANAGEMENT', 'Fee Management', '/opportunities/fee-management', 'IndianRupee', 99, 'Active', 1
WHERE NOT EXISTS (
  SELECT 1 FROM menus WHERE name = 'Fee Management' OR path = '/opportunities/fee-management'
);

