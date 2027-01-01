import { pool } from '@/lib/db';

/**
 * Resolves which user_ids a caller can see across Dashboard, Reports, and Listings.
 * - Admin / Super Admin: sees all records ({ isAdmin: true, userIds: null }).
 * - Manager (or any user with direct reports): sees their own data + all users whose manager_id = userId.
 * - Sales / User with no direct reports: sees only their own data ([userId]).
 */
export async function getVisibleUserIds(userId, role) {
  const normRole = String(role || '').toLowerCase().trim().replace(/\s+/g, '_');
  if (normRole === 'admin' || normRole === 'super_admin') {
    return { isAdmin: true, userIds: null };
  }

  const uid = Number(userId);
  if (!uid) {
    return { isAdmin: false, userIds: [] };
  }

  const [teamRows] = await pool.query(
    'SELECT user_id FROM user_master WHERE manager_id = ?',
    [uid]
  );

  const ids = Array.from(
    new Set([uid, ...teamRows.map((r) => Number(r.user_id)).filter(Boolean)])
  );
  return { isAdmin: false, userIds: ids };
}

