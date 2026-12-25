'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  CreditCard,
  Search,
  Loader2,
  Download,
  IndianRupee,
  Calendar,
  X,
  ChevronLeft,
  ChevronRight,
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

export default function PaymentsPage() {
  const { companySettings, showToast } = useApp();
  const [payments, setPayments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    courseId: '',
    customer: '',
    mode: '',
  });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 20;

  useEffect(() => {
    fetch('/api/courses')
      .then((r) => r.json())
      .then((d) => setCourses(d.courses || []))
      .catch(() => {});
  }, []);

  const fetchPayments = useCallback(async () => {
    try {
      setLoading(true);
      const q = new URLSearchParams();
      if (filters.startDate) q.append('startDate', filters.startDate);
      if (filters.endDate) q.append('endDate', filters.endDate);
      if (filters.courseId) q.append('courseId', filters.courseId);
      if (filters.customer.trim()) q.append('customer', filters.customer.trim());
      if (filters.mode) q.append('mode', filters.mode);
      q.append('page', String(page));
      q.append('limit', String(limit));

      const res = await fetch(`/api/payments?${q.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setPayments(data.payments || []);
        setTotal(data.total || 0);
        setTotalAmount(data.totalAmount || 0);
        setTotalPages(data.totalPages || 1);
      } else {
        showToast(data.error || 'Failed to load payments', 'error');
      }
    } catch {
      showToast('Error loading payments', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, page, showToast]);

  useEffect(() => {
    const t = setTimeout(fetchPayments, 250);
    return () => clearTimeout(t);
  }, [fetchPayments]);

  const clearFilters = () => {
    setFilters({ startDate: '', endDate: '', courseId: '', customer: '', mode: '' });
    setPage(1);
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const q = new URLSearchParams();
      if (filters.startDate) q.append('startDate', filters.startDate);
      if (filters.endDate) q.append('endDate', filters.endDate);
      if (filters.courseId) q.append('courseId', filters.courseId);
      if (filters.customer.trim()) q.append('customer', filters.customer.trim());
      if (filters.mode) q.append('mode', filters.mode);
      q.append('page', '1');
      q.append('limit', '10000');

      const res = await fetch(`/api/payments?${q.toString()}`);
      const data = await res.json();
      const rows = (data.payments || []).map((p) => ({
        'Payment Date': formatShortDate(p.payment_date),
        'Opportunity Code': formatOpportunityCode(p.opportunity_id, p.opportunity_added_date, companySettings),
        'Customer Name': p.customer_name || '',
        Mobile: p.mobile_number || '',
        Course: p.course_name || '',
        Batch: p.course_batch || '',
        'Amount (INR)': Number(p.amount || 0),
        Mode: p.payment_mode || '',
        'Next Installment Date': p.next_installment_date ? formatShortDate(p.next_installment_date) : '',
        Reference: p.reference_no || '',
        Notes: p.notes || '',
        'Added By': p.added_by_name || '',
      }));

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Payments');
      XLSX.writeFile(wb, `payments_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch {
      showToast('Export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  const hasFilters = filters.startDate || filters.endDate || filters.courseId || filters.customer || filters.mode;

  return (
    <div className="p-6 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              MANAGEMENT / PAYMENTS
            </p>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Payments</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Track all fee payments by date range, course, and customer.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={exporting || loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-60"
        >
          {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          Export Excel
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Payments</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{total}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Collected Amount</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1 flex items-center">
                <IndianRupee className="w-5 h-5 mr-0.5" />
                {totalAmount.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
              <IndianRupee className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Start Date</label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => { setFilters((p) => ({ ...p, startDate: e.target.value })); setPage(1); }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase text-slate-500">End Date</label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => { setFilters((p) => ({ ...p, endDate: e.target.value })); setPage(1); }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Course</label>
              <select
                value={filters.courseId}
                onChange={(e) => { setFilters((p) => ({ ...p, courseId: e.target.value })); setPage(1); }}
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

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Mode</label>
              <select
                value={filters.mode}
                onChange={(e) => { setFilters((p) => ({ ...p, mode: e.target.value })); setPage(1); }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="">All Modes</option>
                <option value="UPI">UPI</option>
                <option value="Online">Online</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>

            <div className="space-y-1 lg:col-span-2">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Customer Name / Mobile</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={filters.customer}
                    onChange={(e) => { setFilters((p) => ({ ...p, customer: e.target.value })); setPage(1); }}
                    placeholder="Search customer name or mobile..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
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

      {/* Payments Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 border-b border-slate-100 dark:border-slate-700">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Payment Date</th>
                <th className="px-5 py-3.5 font-semibold">Opportunity</th>
                <th className="px-5 py-3.5 font-semibold">Customer</th>
                <th className="px-5 py-3.5 font-semibold">Course</th>
                <th className="px-5 py-3.5 font-semibold">Amount</th>
                <th className="px-5 py-3.5 font-semibold">Mode</th>
                <th className="px-5 py-3.5 font-semibold">Next Installment</th>
                <th className="px-5 py-3.5 font-semibold">Reference / Notes</th>
                <th className="px-5 py-3.5 font-semibold">Added By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" />
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center text-slate-500">
                    No payments found.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {formatShortDate(p.payment_date)}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-indigo-600 whitespace-nowrap">
                      <Link href={`/opportunities/${p.opportunity_id}#tab=fees`} className="hover:underline">
                        {formatOpportunityCode(p.opportunity_id, p.opportunity_added_date, companySettings)}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{p.customer_name || '-'}</div>
                      <div className="text-[11px] text-slate-400">{p.mobile_number || ''}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-700 dark:text-slate-200">{p.course_name || '-'}</div>
                      {p.course_batch && <div className="text-[11px] text-slate-400">{p.course_batch}</div>}
                    </td>
                    <td className="px-5 py-3.5 font-bold text-emerald-600 whitespace-nowrap">
                      ₹{Number(p.amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold text-[11px]">
                        {p.payment_mode}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {p.next_installment_date ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatShortDate(p.next_installment_date)}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 max-w-xs text-slate-600 dark:text-slate-300">
                      {p.reference_no && <div className="font-medium">Ref: {p.reference_no}</div>}
                      {p.notes && <div className="text-slate-400 truncate">{p.notes}</div>}
                      {!p.reference_no && !p.notes && <span className="text-slate-400">-</span>}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      {p.added_by_name || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Pagination */}
      {total > limit && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <div>
            Page {page} of {totalPages} ({total} payments)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

