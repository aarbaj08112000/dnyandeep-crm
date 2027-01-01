import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');

async function isCallerSuperAdmin(req) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) return false;
    const { payload } = await jwtVerify(token, JWT_SECRET);
    let rawRole = payload?.role;
    const userId = payload?.userId || payload?.id;
    if (userId) {
      const [rows] = await pool.query('SELECT role FROM user_master WHERE user_id = ? LIMIT 1', [userId]);
      if (rows.length > 0 && rows[0].role) rawRole = rows[0].role;
    }
    return String(rawRole || '').toLowerCase().replace(/\s+/g, '_') === 'super_admin';
  } catch {
    return false;
  }
}

export async function GET(req) {
  try {
    const isSuperAdmin = await isCallerSuperAdmin(req);
    const whereClause = isSuperAdmin
      ? ''
      : "WHERE LOWER(REPLACE(COALESCE(u.role, ''), ' ', '_')) != 'super_admin'";
    const [rows] = await pool.query(
      `SELECT u.user_id, u.user_name as name, u.email, u.work_email, u.mobile, u.role, u.manager_id, m.user_name as manager_name, u.status, u.image, u.is_synced, u.sip_username, u.sip_password, u.calling_enabled, u.daily_report_enabled
       FROM user_master u
       LEFT JOIN user_master m ON u.manager_id = m.user_id
       ${whereClause}`
    );
    return NextResponse.json({ users: rows });
  } catch (err) {
    console.error('Fetch users error:', err);
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { name, email, work_email, mobile, password, role, manager_id, image, status, sip_username, sip_password, calling_enabled, daily_report_enabled } = body;
    if (String(role || '').toLowerCase().replace(/\s+/g, '_') === 'super_admin') {
      const isSuperAdmin = await isCallerSuperAdmin(req);
      if (!isSuperAdmin) {
        return NextResponse.json({ error: 'Only Super Admin can create a Super Admin user' }, { status: 403 });
      }
    }
    let roleId = null;
    if (role) {
      const [roles] = await pool.query('SELECT id FROM roles WHERE LOWER(name) = LOWER(?)', [role]);
      if (roles.length > 0) {
        roleId = roles[0].id;
      }
    }

    const managerIdVal = manager_id ? parseInt(manager_id, 10) || null : null;
    const [result] = await pool.query(
      'INSERT INTO user_master (user_name, email, work_email, mobile, password, role, role_id, manager_id, status, image, sip_username, sip_password, calling_enabled, daily_report_enabled) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [name, email, work_email ? String(work_email).trim() : null, mobile, password, role || 'user', roleId, managerIdVal, status !== undefined ? status : 1, image || null, sip_username || null, sip_password || null, calling_enabled ? 1 : 0, daily_report_enabled ? 1 : 0]
    );

    await logActivity({
      req,
      action: 'Create User',
      module: 'User Management',
      recordId: result.insertId,
      description: `Created new user ${name || email}`
    });

    // Sync to CloudTelephony API if enabled
    const [configRows] = await pool.query(
      "SELECT name, value FROM config_setting WHERE name IN ('sync_cloudtelephony_member', 'cloudtelephony_api_username', 'cloudtelephony_api_password')"
    );
    const sysConfig = {};
    configRows.forEach(r => sysConfig[r.name] = r.value);

    if (sysConfig.sync_cloudtelephony_member === 'Yes') {
      try {
        const apiUser = sysConfig.cloudtelephony_api_username;
        const apiPass = sysConfig.cloudtelephony_api_password;
        
        if (apiUser && apiPass) {
          // Construct the payload as per the screenshot
          const formData = new URLSearchParams();
          formData.append('member_name', name || email);
          formData.append('member_num', mobile);
          formData.append('access', role === 'admin' ? '1' : '2'); // 1 = Admin, 2 = Regular
          formData.append('active', status !== undefined ? status.toString() : '1');

          // Basic Auth header encoding
          const basicAuth = Buffer.from(`${apiUser}:${apiPass}`).toString('base64');

          const syncRes = await fetch('https://indiavoice.rpdigitalphone.com/api_v3/addmember_v2', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              'Authorization': `Basic ${basicAuth}`
            },
            body: formData.toString()
          });
          
          if (!syncRes.ok) {
            console.error('CloudTelephony Sync failed with status:', syncRes.status);
          } else {
            const syncData = await syncRes.text();
            console.log('CloudTelephony Sync Response:', syncData);
            
            // Mark user as synced in the database
            await pool.query('UPDATE user_master SET is_synced = 1 WHERE user_id = ?', [result.insertId]);
          }
        } else {
          console.error('CloudTelephony Sync is enabled but API credentials are missing from config_setting');
        }
      } catch (e) {
        console.error('Failed to sync to CloudTelephony API:', e);
      }
    }

    return NextResponse.json({ id: result.insertId, message: 'User created successfully' });
  } catch (err) {
    console.error('Create user error:', err);
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}
