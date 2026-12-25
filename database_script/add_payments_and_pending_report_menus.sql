-- Add Payments and Pending Fees Report menus
INSERT INTO menus (group_name, name, path, icon, sequence, status)
SELECT 'MANAGEMENT', 'Payments', '/payments', 'CreditCard', 5, 'Active'
WHERE NOT EXISTS (
  SELECT 1 FROM menus WHERE path = '/payments'
);

INSERT INTO menus (group_name, name, path, icon, sequence, status)
SELECT 'REPORTS', 'Pending Fees', '/reports/pending-fees', 'IndianRupee', 2, 'Active'
WHERE NOT EXISTS (
  SELECT 1 FROM menus WHERE path = '/reports/pending-fees'
);

