import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { jwtVerify } from 'jose';
import { pool } from '@/lib/db';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');
export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { payload } = await jwtVerify(token, JWT_SECRET);
    let userRole = payload.role || '';

    try {
      const [uRows] = await pool.query(
        'SELECT role FROM user_master WHERE user_id = ? LIMIT 1',
        [payload.userId]
      );
      if (uRows?.[0]?.role) {
        userRole = uRows[0].role;
      }
    } catch {}

    const normRole = String(userRole || '').toLowerCase().trim().replace(/\s+/g, '_');
    const includeSalesPersonCol = ['admin', 'super_admin', 'manager'].includes(normRole);

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Dnyandeep CRM';
    wb.created = new Date();

    const ws = wb.addWorksheet('Enquiries', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });

    const columns = [
      { header: 'Name', key: 'name', width: 28 },
      { header: 'Contact Person', key: 'contact_person', width: 24 },
      { header: 'Mobile Number', key: 'mobile_number', width: 20 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Address', key: 'address', width: 34 },
      { header: 'Comment', key: 'comment', width: 30 },
      { header: 'Type', key: 'type', width: 18 },
      { header: 'Source', key: 'source', width: 18 },
    ];

    if (includeSalesPersonCol) {
      columns.push({ header: 'Sales Person', key: 'sales_person', width: 26 });
    }

    ws.columns = columns;
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: columns.length },
    };

    // Modern theme header styling (Deep Indigo CRM palette)
    const headerRow = ws.getRow(1);
    headerRow.height = 32;
    headerRow.eachCell((cell) => {
      cell.font = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: { argb: 'FFFFFFFF' },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF312E81' },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: 'center',
      };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF1E1B4B' } },
        left: { style: 'thin', color: { argb: 'FF4F46E5' } },
        bottom: { style: 'medium', color: { argb: 'FF4F46E5' } },
        right: { style: 'thin', color: { argb: 'FF4F46E5' } },
      };
    });

    // Pre-format 200 empty data rows with crisp visible borders and soft zebra striping
    const totalTemplateRows = 201;
    for (let r = 2; r <= totalTemplateRows; r++) {
      const row = ws.getRow(r);
      row.height = 22;
      const bgArgb = r % 2 === 0 ? 'FFFFFFFF' : 'FFF1F5F9';
      for (let c = 1; c <= columns.length; c++) {
        const cell = row.getCell(c);
        cell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF0F172A' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        };
        if (c === 3) {
          cell.numFmt = '@';
        }
      }
    }

    // Add Sales Person dropdown for Admin / Super Admin / Manager
    if (includeSalesPersonCol) {
      const [salesRows] = await pool.query(
        `SELECT user_name
         FROM user_master
         WHERE LOWER(REPLACE(TRIM(COALESCE(role, '')), ' ', '_')) = 'sales'
           AND (status = 1 OR LOWER(COALESCE(status, '')) = 'active')
           AND COALESCE(TRIM(user_name), '') <> ''
         ORDER BY user_name ASC`
      );

      if (salesRows && salesRows.length > 0) {
        const listSheet = wb.addWorksheet('_SalesPersons', { state: 'veryHidden' });
        salesRows.forEach((s, idx) => {
          listSheet.getCell(idx + 1, 1).value = String(s.user_name).trim();
        });

        const salesColLetter = ws.getColumn(columns.length).letter;
        const formula = `'_SalesPersons'!$A$1:$A$${salesRows.length}`;
        for (let r = 2; r <= totalTemplateRows; r++) {
          ws.getCell(`${salesColLetter}${r}`).dataValidation = {
            type: 'list',
            allowBlank: true,
            formulae: [formula],
            showErrorMessage: true,
            errorStyle: 'warning',
            errorTitle: 'Invalid Sales Person',
            error: 'Please select a Sales Person from the dropdown list or leave blank.',
          };
        }
      }
    }

    const buffer = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="Enquiry_Sample.xlsx"',
      },
    });
  } catch (error) {
    console.error('GET /api/enquiries/sample error:', error);
    return NextResponse.json({ error: error.message || 'Failed to generate sample' }, { status: 500 });
  }
}

