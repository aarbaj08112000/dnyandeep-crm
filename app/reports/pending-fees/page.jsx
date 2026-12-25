'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  IndianRupee,
  Search,
  Loader2,
  Download,
  Calendar,
  X,
  AlertCircle,
  Users,
  CheckCircle2,
} from 'lucide-react';
import { Card, CardContent } from '@/components/Card';
import { useApp } from '@/context/AppContext';
import { formatOpportunityCode } from '@/lib/utils';

function formatShortDate(val) {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function PendingFeesReportPage() {
  const { companySettings, showToast } = useApp();
  const [items, setItems] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totals, setTotals] = useState({ totalAssigned: 0, totalPaid: 0, totalPending: 0 });
  const [courseId, setCourseId] = useState('');
  const [customer, setCustomer] = useState('');

  useEffect(() => {
    fetch('/api/courses')
      .then((r) => r.json())
      .then((d) => setCourses(d.courses || []))
      .catch(() => {});
  }, []);

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      const q = new URLSearchParams();
      if (courseId) q.append('courseId', courseId);
      if (customer.trim()) q.append('customer', customer.trim());

      const res = await fetch(`/api/reports/pending-fees?${q.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setItems(data.items || []);
        setTotals({
          totalAssigned: data.totalAssigned || 0,
          totalPaid: data.totalPaid || 0,
          totalPending: data.totalPending || 0,
        });
      } else {
        showToast(data.error || 'Failed to load pending fees report', 'error');
      }
    } catch {
      showToast('Error loading pending fees report', 'error');
    } finally {
      setLoading(false);
    }
  }, [courseId, customer, showToast]);

  useEffect(() => {
    const t = setTimeout(fetchReport, 250);
    return () => clearTimeout(t);
  }, [fetchReport]);

  const handleExport = () => {
    const rows = items.map((r) => ({
      'Opportunity Code': formatOpportunityCode(r.opportunity_id, r.added_date, companySettings),
      'Customer Name': r.customer_name || '',
      Mobile: r.mobile_number || '',
      Course: r.course_name || '',
      Batch: r.course_batch || '',
      'Assigned Fee (INR)': r.assigned_fee,
      'Total Paid (INR)': r.total_paid,
      'Pending Amount (INR)': r.pending_amount,
      'Next Installment Date': r.next_installment_date ? formatShortDate(r.next_installment_date) : '',
      Assignee: r.assignee_name || '',
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Pending Fees');
    XLSX.writeFile(wb, `pending_fees_report_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="p-6 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 rounded-xl">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              REPORTS / PENDING FEES
            </p>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Pending Amount Report</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Outstanding fee balances for each opportunity, filterable by course and customer.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={loading || items.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          Export Excel
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pending Opportunities</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{items.length}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Assigned Fee</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 flex items-center">
                <IndianRupee className="w-5 h-5 mr-0.5 text-slate-400" />
                {totals.totalAssigned.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
              <IndianRupee className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Paid</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1 flex items-center">
                <IndianRupee className="w-5 h-5 mr-0.5" />
                {totals.totalPaid.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Pending Amount</p>
              <p className="text-2xl font-bold text-rose-600 mt-1 flex items-center">
                <IndianRupee className="w-5 h-5 mr-0.5" />
                {totals.totalPending.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertCircle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Course</label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="">All Courses</option>
                {courses.map((c) => (
                  <option key={c.course_id} value={c.course_id}>
                    {c.course_name}{c.batch ? ` (${c.batch})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Customer Name / Mobile</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={customer}
                    onChange={(e) => setCustomer(e.target.value)}
                    placeholder="Search customer name or mobile..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
                {(courseId || customer) && (
                  <button
                    type="button"
                    onClick={() => { setCourseId(''); setCustomer(''); }}
                    className="px-3 py-2 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> Clear
                  </button>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Report Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 border-b border-slate-100 dark:border-slate-700">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Opportunity</th>
                <th className="px-5 py-3.5 font-semibold">Customer</th>
                <th className="px-5 py-3.5 font-semibold">Course</th>
                <th className="px-5 py-3.5 font-semibold">Assigned Fee</th>
                <th className="px-5 py-3.5 font-semibold">Total Paid</th>
                <th className="px-5 py-3.5 font-semibold">Pending Amount</th>
                <th className="px-5 py-3.5 font-semibold">Next Installment Date</th>
                <th className="px-5 py-3.5 font-semibold">Assignee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-500">
                    No pending fees found.
                  </td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr key={r.opportunity_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-semibold text-indigo-600 whitespace-nowrap">
                      <Link href={`/opportunities/${r.opportunity_id}#tab=fees`} className="hover:underline">
                        {formatOpportunityCode(r.opportunity_id, r.added_date, companySettings)}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{r.customer_name || '-'}</div>
                      <div className="text-[11px] text-slate-400">{r.mobile_number || ''}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-700 dark:text-slate-200">{r.course_name || '-'}</div>
                      {r.course_batch && <div className="text-[11px] text-slate-400">{r.course_batch}</div>}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      ₹{r.assigned_fee.toLocaleString('en-IN')}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-emerald-600 whitespace-nowrap">
                      ₹{r.total_paid.toLocaleString('en-IN')}
                    </td>
                    <td className="px-5 py-3.5 font-bold text-rose-600 whitespace-nowrap">
                      ₹{r.pending_amount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {r.next_installment_date ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatShortDate(r.next_installment_date)}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      {r.assignee_name || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

