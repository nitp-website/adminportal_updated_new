import { query } from '@/lib/db';
export { PERMISSION_CONFIG, NON_NOTICE_PERMISSIONS } from './specialPermissionsConfig';

/**
 * Retrieves the list of all faculty special permissions from the database.
 */
export async function getAllSpecialPermissions() {
  try {
    const rows = await query(
      `SELECT id, email, permissions, updated_at FROM faculty_notice_permissions ORDER BY email ASC`
    );
    if (!rows || rows.length === 0) return [];

    return rows.map((row) => ({
      id: row.id,
      email: row.email,
      permissions: typeof row.permissions === 'string' ? JSON.parse(row.permissions) : row.permissions,
      updated_at: row.updated_at,
    }));
  } catch (err) {
    console.error('[SpecialPermissions] Error fetching permissions from database:', err);
    return [];
  }
}

/**
 * Gets specific permissions for a user email from the database.
 */
export async function getFacultySpecialPermissions(email, { throwOnError = false } = {}) {
  if (!email) return [];
  const normalizedEmail = email.toLowerCase().trim();

  try {
    const rows = await query(
      `SELECT permissions FROM faculty_notice_permissions WHERE LOWER(email) = ? LIMIT 1`,
      [normalizedEmail]
    );

    if (rows && rows.length > 0) {
      const perms = typeof rows[0].permissions === 'string'
        ? JSON.parse(rows[0].permissions)
        : rows[0].permissions;
      return Array.isArray(perms)
        ? perms.map((p) => String(p).toLowerCase().trim()).filter(Boolean)
        : [];
    }
  } catch (err) {
    console.error('[SpecialPermissions] Error querying email permissions:', err);
    if (throwOnError) throw err;
  }

  return [];
}

/**
 * Saves or updates permissions for an email in the database.
 */
export async function saveFacultySpecialPermissions(email, permissions) {
  if (!email) throw new Error('Email is required');
  const normalizedEmail = email.toLowerCase().trim();
  const permsArray = Array.isArray(permissions) ? permissions : [];
  const permsJson = JSON.stringify(permsArray);

  await query(
    `INSERT INTO faculty_notice_permissions (email, permissions) 
     VALUES (?, ?) 
     ON DUPLICATE KEY UPDATE permissions = ?`,
    [normalizedEmail, permsJson, permsJson]
  );

  return { email: normalizedEmail, permissions: permsArray };
}

/**
 * Deletes permissions for an email from the database.
 */
export async function deleteFacultySpecialPermissions(email) {
  if (!email) return;
  const normalizedEmail = email.toLowerCase().trim();
  await query(`DELETE FROM faculty_notice_permissions WHERE LOWER(email) = ?`, [normalizedEmail]);
}

/**
 * Resolves authoritative special permissions for a session, preferring live DB state
 * and falling back to session permissions only if the DB query fails.
 */
export async function resolveUserSpecialPermissions(session) {
  const sessionPerms = Array.isArray(session?.user?.specialPermissions)
    ? session.user.specialPermissions.map((p) => String(p).toLowerCase().trim()).filter(Boolean)
    : [];

  if (!session?.user?.email) {
    return sessionPerms;
  }

  try {
    return await getFacultySpecialPermissions(session.user.email, { throwOnError: true });
  } catch (err) {
    return sessionPerms;
  }
}

/**
 * Synchronous check helper for a known list of permissions and a notice type.
 */
export function hasNoticePermission(permissions, noticeType) {
  if (!permissions || !Array.isArray(permissions) || !noticeType) return false;
  const normalizedType = noticeType.toLowerCase().trim();
  return permissions.includes(normalizedType);
}
