import nodemailer from 'nodemailer';
import * as XLSX from 'xlsx';
import { pool } from '@/lib/db';
import { formatOpportunityCode } from '@/lib/utils';

function formatShortDate(val) {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export async function getUpcomingInstallmentRows(days = 4) {
  const [rows] = await pool.query(
    `SELECT * FROM (
       SELECT o.opportunity_id,
              o.name AS customer_name,
              o.contact_person,
              o.mobile_number,
              o.email,
              o.added_date,
              c.course_name,
              c.batch AS course_batch,
              u.user_name AS assignee_name,
              GREATEST(0, COALESCE(o.course_fee, c.fees, 0) - COALESCE(o.fee_discount, 0)) AS assigned_fee,
              COALESCE((SELECT SUM(f3.amount) FROM opportunity_fees f3 WHERE f3.opportunity_id = o.opportunity_id), 0) AS total_paid,
              f_latest.next_installment_date,
              f_latest.payment_date AS last_payment_date,
              f_latest.amount AS last_payment_amount,
              f_latest.payment_mode AS last_payment_mode
       FROM opportunities o
       INNER JOIN opportunity_fees f_latest
         ON f_latest.id = (
           SELECT MAX(f2.id) FROM opportunity_fees f2 WHERE f2.opportunity_id = o.opportunity_id
         )
       LEFT JOIN courses c ON o.course_id = c.course_id
       LEFT JOIN user_master u ON o.assigned_to = u.user_id
       WHERE f_latest.next_installment_date IS NOT NULL
         AND f_latest.next_installment_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ? DAY)
     ) t
     WHERE (t.assigned_fee - t.total_paid) > 0
     ORDER BY t.next_installment_date ASC, t.opportunity_id DESC`,
    [days]
  );

  return (rows || []).map((r) => {
    const assignedFee = Number(r.assigned_fee || 0);
    const totalPaid = Number(r.total_paid || 0);
    const remainingFee = Math.max(0, assignedFee - totalPaid);
    return {
      ...r,
      assigned_fee: assignedFee,
      total_paid: totalPaid,
      remaining_fee: remainingFee,
    };
  });
}

async function createDefaultMailer(companyName) {
  let defaultAccount = null;
  try {
    const [accRows] = await pool.query('SELECT * FROM email_accounts WHERE is_default = 1 LIMIT 1');
    if (accRows?.length > 0) defaultAccount = accRows[0];
  } catch {}

  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const transporterOptions = defaultAccount
    ? {
        service: 'gmail',
        auth: {
          type: 'OAuth2',
          user: defaultAccount.email,
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          refreshToken: defaultAccount.refresh_token,
          accessToken: defaultAccount.access_token,
        },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 30000,
      }
    : {
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 30000,
      };

  const transporter = nodemailer.createTransport(transporterOptions);
  const fromAddress = defaultAccount
    ? `"${companyName}" <${defaultAccount.email}>`
    : process.env.EMAIL_FROM || `"${companyName}" <codecrafter.help@gmail.com>`;

  return { transporter, fromAddress };
}

export async function sendInstallmentReminderEmail({
  reportDate,
  transporter: providedTransporter = null,
  fromAddress: providedFrom = null,
  companyName: providedCompanyName = null,
  recipients: providedRecipients = null,
} = {}) {
  const dateStr = reportDate || new Date().toISOString().slice(0, 10);

  // 1. Read config_setting for installment_reminder_enabled & installment_reminder_days
  let enabled = 'Yes';
  let days = 4;
  try {
    const [cfgRows] = await pool.query(
      "SELECT name, value FROM config_setting WHERE name IN ('installment_reminder_enabled', 'installment_reminder_days')"
    );
    for (const r of cfgRows || []) {
      if (r.name === 'installment_reminder_enabled' && r.value) enabled = r.value;
      if (r.name === 'installment_reminder_days' && r.value) {
        const parsed = parseInt(r.value, 10);
        if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 60) days = parsed;
      }
    }
  } catch {}

  if (enabled === 'No') {
    return { skipped: true, reason: 'Installment Reminder Email is disabled in settings.' };
  }

  // 2. Recipients (same users marked daily_report_enabled = 1)
  let recipients = providedRecipients;
  if (!recipients) {
    const [recRows] = await pool.query(
      "SELECT user_id, user_name, email FROM user_master WHERE daily_report_enabled = 1 AND status = 1 AND email IS NOT NULL AND TRIM(email) != ''"
    );
    recipients = recRows || [];
  }
  if (!recipients || recipients.length === 0) {
    return { skipped: true, reason: 'No active users have Daily Report Email enabled.' };
  }

  // 3. Company settings for formatting codes & branding
  let settings = { company_code: 'CR', lead_code: 'LD', company_name: 'Enquiry System' };
  try {
    const [csRows] = await pool.query('SELECT company_code, lead_code, company_name FROM company_settings LIMIT 1');
    if (csRows?.length > 0) settings = csRows[0];
  } catch {}
  const companyName = providedCompanyName || settings.company_name || process.env.NEXT_PUBLIC_SYSTEM_NAME || 'Enquiry System';

  // 4. Query upcoming installments
  const items = await getUpcomingInstallmentRows(days);
  if (items.length === 0) {
    return { skipped: true, reason: `No upcoming unpaid installments in the next ${days} days.`, count: 0, days };
  }

  const totalRemaining = items.reduce((sum, r) => sum + r.remaining_fee, 0);

  // 5. Build Excel attachment
  const excelRows = items.map((r) => ({
    'Opportunity Code': formatOpportunityCode(r.opportunity_id, r.added_date, settings),
    'Customer Name': r.customer_name || '',
    Mobile: r.mobile_number || '',
    Course: r.course_name || '',
    Batch: r.course_batch || '',
    'Assigned Fee (INR)': r.assigned_fee,
    'Paid (INR)': r.total_paid,
    'Remaining Fee (INR)': r.remaining_fee,
    'Due Date': formatShortDate(r.next_installment_date),
    Counselor: r.assignee_name || '',
  }));

  const ws = XLSX.utils.json_to_sheet(excelRows);
  ws['!cols'] = [
    { wch: 22 },
    { wch: 24 },
    { wch: 16 },
    { wch: 24 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 },
    { wch: 18 },
    { wch: 16 },
    { wch: 20 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Upcoming Installments');
  const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  // 6. Build HTML Email
  const tableRowsHtml = items
    .map(
      (r) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#4f46e5;">${formatOpportunityCode(r.opportunity_id, r.added_date, settings)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">
          <div style="font-weight:600;color:#0f172a;">${r.customer_name || '-'}</div>
          <div style="font-size:11px;color:#64748b;">${r.mobile_number || ''}</div>
        </td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#334155;">${r.course_name || '-'}${r.course_batch ? ` (${r.course_batch})` : ''}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#334155;">₹${r.assigned_fee.toLocaleString('en-IN')}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#059669;">₹${r.total_paid.toLocaleString('en-IN')}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#e11d48;">₹${r.remaining_fee.toLocaleString('en-IN')}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#b45309;">${formatShortDate(r.next_installment_date)}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:780px;margin:0 auto;color:#1e293b;">
      <div style="background:#4f46e5;color:#ffffff;padding:18px 24px;border-radius:12px 12px 0 0;">
        <h2 style="margin:0;font-size:18px;">${companyName} — Upcoming Fee Installments Alert</h2>
        <p style="margin:4px 0 0;font-size:13px;opacity:0.9;">Installments due in the next ${days} days (as of ${dateStr})</p>
      </div>
      <div style="padding:20px 24px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 12px 12px;background:#ffffff;">
        <p style="font-size:13px;margin:0 0 14px;">
          <strong>${items.length}</strong> member(s) have installments due within the next <strong>${days} days</strong>, totaling
          <strong style="color:#e11d48;">₹${totalRemaining.toLocaleString('en-IN')}</strong> remaining fee.
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:12px;text-align:left;">
          <thead>
            <tr style="background:#f8fafc;color:#475569;">
              <th style="padding:8px 10px;border-bottom:2px solid #e2e8f0;">Opportunity</th>
              <th style="padding:8px 10px;border-bottom:2px solid #e2e8f0;">Customer</th>
              <th style="padding:8px 10px;border-bottom:2px solid #e2e8f0;">Course</th>
              <th style="padding:8px 10px;border-bottom:2px solid #e2e8f0;">Assigned</th>
              <th style="padding:8px 10px;border-bottom:2px solid #e2e8f0;">Paid</th>
              <th style="padding:8px 10px;border-bottom:2px solid #e2e8f0;">Remaining</th>
              <th style="padding:8px 10px;border-bottom:2px solid #e2e8f0;">Due Date</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>
      </div>
    </div>
  `;

  let transporter = providedTransporter;
  let fromAddress = providedFrom;
  if (!transporter || !fromAddress) {
    const mailer = await createDefaultMailer(companyName);
    transporter = mailer.transporter;
    fromAddress = mailer.fromAddress;
  }

  const toEmails = recipients.map((r) => r.email).join(', ');
  await transporter.sendMail({
    from: fromAddress,
    to: toEmails,
    subject: `${companyName} — Upcoming Fee Installments (Next ${days} Days) - ${dateStr}`,
    html,
    attachments: [
      {
        filename: `upcoming-installments-next-${days}-days-${dateStr}.xlsx`,
        content: Buffer.from(excelBuffer),
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    ],
  });

  return {
    success: true,
    count: items.length,
    days,
    totalRemaining,
    sentTo: recipients.map((r) => r.email),
  };
}

