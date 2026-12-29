import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { logActivity } from '@/lib/activity';

export async function GET(req, { params }) {
  try {
    const { id } = await params;
    
    // Get basic user info
    const [userRows] = await pool.query('SELECT user_id, user_name as name, email, mobile, role, status, image, added_date, updated_date, sip_username, sip_password, calling_enabled, daily_report_enabled FROM user_master WHERE user_id = ?', [id]);
    if (userRows.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    const user = userRows[0];

    // Get assigned enquiries
    const [enquiries] = await pool.query('SELECT * FROM enquiries WHERE assigned_to = ? ORDER BY added_date DESC', [id]);
    
    // Get activity logs
    const [activities] = await pool.query('SELECT * FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC', [id]);

    return NextResponse.json({ user, enquiries, activities });
  } catch (err) {
    console.error('Fetch user detail error:', err);
    return NextResponse.json({ error: 'Failed to fetch user context' }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { name, email, mobile, role, status, image, password, sip_username, sip_password, calling_enabled, daily_report_enabled } = body;

    const updates = [];
    const values = [];

    if (name !== undefined) {
      updates.push('user_name = ?');
      values.push(name);
    }
    if (email !== undefined) {
      updates.push('email = ?');
      values.push(email);
    }
    if (mobile !== undefined) {
      updates.push('mobile = ?');
      values.push(mobile);
    }
    if (role !== undefined) {
      let roleId = null;
      if (role) {
        const [roles] = await pool.query('SELECT id FROM roles WHERE LOWER(name) = LOWER(?)', [role]);
        if (roles.length > 0) {
          roleId = roles[0].id;
        }
      }
      updates.push('role = ?', 'role_id = ?');
      values.push(role, roleId);
    }
    if (status !== undefined) {
      const normalizedStatus =
        status === 0 || status === '0' || status === false || String(status || '').toLowerCase() === 'inactive' ? 0 : 1;
      updates.push('status = ?');
      values.push(normalizedStatus);
    }
    if (image !== undefined) {
      updates.push('image = ?');
      values.push(image || null);
    }
    if (password !== undefined && String(password).trim() !== '') {
      updates.push('password = ?');
      values.push(password);
    }
    if (sip_username !== undefined) {
      updates.push('sip_username = ?');
      values.push(sip_username || null);
    }
    if (sip_password !== undefined) {
      updates.push('sip_password = ?');
      values.push(sip_password || null);
    }
    if (calling_enabled !== undefined) {
      updates.push('calling_enabled = ?');
      values.push(calling_enabled ? 1 : 0);
    }
    if (daily_report_enabled !== undefined) {
      updates.push('daily_report_enabled = ?');
      values.push(daily_report_enabled ? 1 : 0);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'No fields provided to update' }, { status: 400 });
    }

    values.push(id);
    await pool.query(`UPDATE user_master SET ${updates.join(', ')} WHERE user_id = ?`, values);

    await logActivity({
      req,
      action: updates.length === 1 && updates[0] === 'password = ?' ? 'Change Password' : 'Update User',
      module: 'User Management',
      recordId: id,
      description:
        updates.length === 1 && updates[0] === 'password = ?'
          ? `Changed password for user #${id}`
          : `Updated details for user ${name || email || `#${id}`}`
    });

    return NextResponse.json({ message: 'User updated successfully' });
  } catch (err) {
    console.error('Update user error:', err);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}
