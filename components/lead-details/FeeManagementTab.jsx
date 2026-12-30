'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  IndianRupee,
  Plus,
  Pencil,
  Loader2,
  Calendar,
  CheckCircle2,
  X,
  CreditCard,
  Save,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

const PAYMENT_MODES = ['UPI', 'Online', 'Cash', 'Card', 'Bank Transfer'];

function formatShortDate(val) {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function FeeManagementTab({
  opportunity,
  canAddPayment = true,
  canEditFee = true,
  onUpdated,
}) {
  const { showToast } = useApp();
  const oppId = opportunity?.opportunity_id || opportunity?.id;

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    course_id: null,
    fee_type: 'installment',
    course_fee: 0,
    fee_discount: 0,
    fee_note: '',
    assigned_fee: 0,
    total_paid: 0,
    remaining_balance: 0,
    installments: [],
  });

  // Fee & Discount edit state
  const [courses, setCourses] = useState([]);
  const [editingFeeConfig, setEditingFeeConfig] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [feeConfig, setFeeConfig] = useState({
    course_id: '',
    fee_type: 'installment',
    course_fee: '',
    fee_discount: '',
    fee_note: '',
  });

  // Add installment drawer state
  const [mounted, setMounted] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [savingInstallment, setSavingInstallment] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [feeConfigErrors, setFeeConfigErrors] = useState({});
  const [installmentForm, setInstallmentForm] = useState({
    amount: '',
    payment_mode: 'UPI',
    payment_date: new Date().toISOString().slice(0, 10),
    next_installment_date: '',
    reference_no: '',
    notes: '',
  });

  useEffect(() => {
    setMounted(true);
    fetch('/api/courses')
      .then((r) => r.json())
      .then((d) => setCourses(d.courses || []))
      .catch(() => {});
  }, []);

  const fetchFees = useCallback(async () => {
    if (!oppId) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/opportunities/${oppId}/fees`);
      const data = await res.json();
      if (res.ok) {
        setSummary(data);
        setFeeConfig({
          course_id: String(data.course_id ?? opportunity?.course_id ?? ''),
          fee_type: data.fee_type === 'one_time' ? 'one_time' : 'installment',
          course_fee: String(data.course_fee ?? 0),
          fee_discount: String(data.fee_discount ?? 0),
          fee_note: data.fee_note || '',
        });
      }
    } catch (err) {
      console.error('Failed to fetch fees:', err);
    } finally {
      setLoading(false);
    }
  }, [oppId]);

  useEffect(() => {
    fetchFees();
  }, [fetchFees]);

  const handleSaveFeeConfig = async (e) => {
    e.preventDefault();
    const errs = {};
    const cFee = Number(feeConfig.course_fee);
    const fDisc = Number(feeConfig.fee_discount || 0);
    if (feeConfig.course_fee === '' || Number.isNaN(cFee) || cFee < 0) {
      errs.course_fee = 'Please enter a valid fee amount';
    }
    if (Number.isNaN(fDisc) || fDisc < 0) {
      errs.fee_discount = 'Discount cannot be negative';
    } else if (!Number.isNaN(cFee) && fDisc > cFee) {
      errs.fee_discount = 'Discount cannot exceed the fee';
    }
    if (Object.keys(errs).length > 0) {
      setFeeConfigErrors(errs);
      return;
    }
    setFeeConfigErrors({});
    setSavingConfig(true);
    try {
      const res = await fetch(`/api/opportunities/${oppId}/fees`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          course_id: feeConfig.course_id ? Number(feeConfig.course_id) : undefined,
          fee_type: feeConfig.fee_type || 'installment',
          course_fee: Number(feeConfig.course_fee || 0),
          fee_discount: Number(feeConfig.fee_discount || 0),
          fee_note: feeConfig.fee_note,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update fee settings');
      setSummary(data);
      setEditingFeeConfig(false);
      showToast('Fee & discount updated', 'success');
      if (onUpdated) onUpdated();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const openAddInstallment = () => {
    setFormErrors({});
    const isOneTime = summary.fee_type === 'one_time';
    setInstallmentForm({
      amount: isOneTime ? String(summary.remaining_balance) : '',
      payment_mode: 'UPI',
      payment_date: new Date().toISOString().slice(0, 10),
      next_installment_date: '',
      reference_no: '',
      notes: '',
    });
    setDrawerOpen(true);
  };

  const enteredAmount = Number(installmentForm.amount || 0);
  const remainingAfterEntry = Math.max(0, summary.remaining_balance - (Number.isNaN(enteredAmount) ? 0 : enteredAmount));
  const needsNextDate = remainingAfterEntry > 0;

  const handleAddInstallment = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!installmentForm.amount || Number.isNaN(enteredAmount) || enteredAmount <= 0) {
      errs.amount = 'Please enter a valid amount greater than 0';
    } else if (enteredAmount > summary.remaining_balance) {
      errs.amount = `Amount cannot exceed remaining balance (₹${summary.remaining_balance.toLocaleString('en-IN')})`;
    }
    if (needsNextDate && !installmentForm.next_installment_date) {
      errs.next_installment_date = 'Please select Next Installment Date';
    }
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }
    setFormErrors({});

    setSavingInstallment(true);
    try {
      const res = await fetch(`/api/opportunities/${oppId}/fees`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(installmentForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record payment');
      setSummary(data);
      setDrawerOpen(false);
      showToast('Fee installment recorded!', 'success');
      if (onUpdated) onUpdated();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingInstallment(false);
    }
  };

  const feeStatus =
    summary.assigned_fee > 0 && summary.remaining_balance <= 0
      ? 'Paid'
      : summary.total_paid > 0
      ? 'Partial'
      : 'Unpaid';

  const statusBadgeClass =
    feeStatus === 'Paid'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : feeStatus === 'Partial'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-slate-100 text-slate-600 border-slate-200';

  if (loading) {
    return (
      <div className="py-12 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Fee Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Course Fee</div>
          <div className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center">
            <IndianRupee className="w-4 h-4 mr-0.5 text-slate-400" />
            {summary.course_fee.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Discount</div>
          <div className="text-lg font-bold text-amber-600 mt-1 flex items-center">
            {summary.fee_discount > 0 ? '- ' : ''}
            <IndianRupee className="w-4 h-4 mr-0.5" />
            {summary.fee_discount.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-indigo-100 dark:border-indigo-900/50 bg-indigo-50/60 dark:bg-indigo-950/30">
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Assigned Fee
          </div>
          <div className="text-lg font-bold text-indigo-700 dark:text-indigo-300 mt-1 flex items-center">
            <IndianRupee className="w-4 h-4 mr-0.5" />
            {summary.assigned_fee.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/30">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Total Paid</div>
          <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400 mt-1 flex items-center">
            <IndianRupee className="w-4 h-4 mr-0.5" />
            {summary.total_paid.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Remaining</span>
            <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border', statusBadgeClass)}>
              {feeStatus}
            </span>
          </div>
          <div className="text-lg font-bold text-rose-600 mt-1 flex items-center">
            <IndianRupee className="w-4 h-4 mr-0.5" />
            {summary.remaining_balance.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Fee, Discount & Note Configuration */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Course, Fee &amp; Discount Details
              </h3>
              <span
                className={cn(
                  'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border',
                  summary.fee_type === 'one_time'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800'
                )}
              >
                {summary.fee_type === 'one_time' ? 'One-Time Fee' : 'Installment Fee'}
              </span>
            </div>
            {!editingFeeConfig && summary.fee_note && (
              <p className="text-xs text-slate-500 mt-0.5">Note: {summary.fee_note}</p>
            )}
          </div>
          {!editingFeeConfig && canEditFee && summary.installments.length === 0 && (
            <button
              type="button"
              onClick={() => setEditingFeeConfig(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Course / Fee / Discount
            </button>
          )}
        </div>

        {editingFeeConfig && (
          <form noValidate onSubmit={handleSaveFeeConfig} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Course</label>
              <select
                value={feeConfig.course_id}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const matched = courses.find((c) => String(c.course_id) === nextId);
                  const nextFee = matched
                    ? (feeConfig.fee_type === 'one_time'
                        ? (matched.one_time_fee ?? matched.fees ?? 0)
                        : (matched.installment_fee ?? matched.fees ?? 0))
                    : feeConfig.course_fee;
                  setFeeConfig((p) => ({
                    ...p,
                    course_id: nextId,
                    course_fee: matched ? String(nextFee) : p.course_fee,
                  }));
                  setFeeConfigErrors((p) => ({ ...p, course_fee: undefined }));
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
              >
                <option value="">Select Course...</option>
                {courses.map((c) => (
                  <option key={c.course_id} value={String(c.course_id)}>
                    {c.course_name}
                    {c.batch ? ` (${c.batch})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Payment Plan</label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const matched = courses.find((c) => String(c.course_id) === String(feeConfig.course_id));
                    setFeeConfig((p) => ({
                      ...p,
                      fee_type: 'one_time',
                      course_fee: matched ? String(matched.one_time_fee ?? matched.fees ?? 0) : p.course_fee,
                    }));
                    setFeeConfigErrors((p) => ({ ...p, course_fee: undefined }));
                  }}
                  className={cn(
                    'px-2 py-2 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer',
                    feeConfig.fee_type === 'one_time'
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                  )}
                >
                  One-Time
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const matched = courses.find((c) => String(c.course_id) === String(feeConfig.course_id));
                    setFeeConfig((p) => ({
                      ...p,
                      fee_type: 'installment',
                      course_fee: matched ? String(matched.installment_fee ?? matched.fees ?? 0) : p.course_fee,
                    }));
                    setFeeConfigErrors((p) => ({ ...p, course_fee: undefined }));
                  }}
                  className={cn(
                    'px-2 py-2 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer',
                    feeConfig.fee_type === 'installment'
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                  )}
                >
                  Installment
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Fee (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={feeConfig.course_fee}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) => {
                  setFeeConfig((p) => ({ ...p, course_fee: e.target.value }));
                  setFeeConfigErrors((p) => ({ ...p, course_fee: undefined }));
                }}
                className={cn(
                  'w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-950 text-xs font-medium [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none',
                  feeConfigErrors.course_fee ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                )}
              />
              {feeConfigErrors.course_fee && (
                <p className="text-[11px] text-rose-500 font-semibold">{feeConfigErrors.course_fee}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Discount (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={feeConfig.fee_discount}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) => {
                  setFeeConfig((p) => ({ ...p, fee_discount: e.target.value }));
                  setFeeConfigErrors((p) => ({ ...p, fee_discount: undefined }));
                }}
                className={cn(
                  'w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-950 text-xs font-medium [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none',
                  feeConfigErrors.fee_discount ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                )}
              />
              {feeConfigErrors.fee_discount && (
                <p className="text-[11px] text-rose-500 font-semibold">{feeConfigErrors.fee_discount}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Note</label>
              <input
                type="text"
                value={feeConfig.fee_note}
                onChange={(e) => setFeeConfig((p) => ({ ...p, fee_note: e.target.value }))}
                placeholder="Reason for discount / custom fee..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
              />
            </div>

            <div className="lg:col-span-5 flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingFeeConfig(false)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingConfig}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save Fee Settings
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Installments Header + Add Button */}
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
          Installment History ({summary.installments.length})
        </h3>
        {summary.remaining_balance > 0 ? (
          canAddPayment ? (
            <button
              type="button"
              onClick={openAddInstallment}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Payment
            </button>
          ) : null
        ) : summary.assigned_fee > 0 ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            Full Fee Completed
          </span>
        ) : null}
      </div>

      {/* Installments Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3 font-semibold">#</th>
                <th className="px-4 py-3 font-semibold">Payment Date</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Mode</th>
                <th className="px-4 py-3 font-semibold">Next Installment Date</th>
                <th className="px-4 py-3 font-semibold">Reference / Notes</th>
                <th className="px-4 py-3 font-semibold">Added By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.installments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No fee installments recorded yet. Click &quot;Add Payment&quot; to record the first installment.
                  </td>
                </tr>
              ) : (
                summary.installments.map((inst, idx) => (
                  <tr key={inst.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold text-slate-500">
                      {summary.installments.length - idx}
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                      {formatShortDate(inst.payment_date)}
                    </td>
                    <td className="px-4 py-3 font-bold text-emerald-600">
                      ₹{Number(inst.amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold text-[11px]">
                        {inst.payment_mode}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {inst.next_installment_date ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatShortDate(inst.next_installment_date)}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 max-w-xs">
                      {inst.reference_no && <div className="font-medium">Ref: {inst.reference_no}</div>}
                      {inst.notes && <div className="text-slate-400 truncate">{inst.notes}</div>}
                      {!inst.reference_no && !inst.notes && <span className="text-slate-400">-</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {inst.added_by_name || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Payment Drawer */}
      {mounted && drawerOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex justify-end overflow-hidden">
          <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-full max-w-[460px] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Add Fee Payment</h3>
                  <p className="text-xs text-slate-500">
                    Remaining Balance: ₹{summary.remaining_balance.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form noValidate onSubmit={handleAddInstallment} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                {/* Amount */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Amount (₹) <span className="text-rose-500">*</span>
                    </label>
                    {summary.fee_type !== 'one_time' && (
                      <button
                        type="button"
                        onClick={() => {
                          setInstallmentForm((p) => ({ ...p, amount: String(summary.remaining_balance) }));
                          setFormErrors((p) => ({ ...p, amount: undefined }));
                        }}
                        className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                      >
                        Pay Full Balance (₹{summary.remaining_balance.toLocaleString('en-IN')})
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min="1"
                    max={summary.remaining_balance}
                    step="0.01"
                    value={installmentForm.amount}
                    readOnly={summary.fee_type === 'one_time'}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={(e) => {
                      if (summary.fee_type === 'one_time') return;
                      setInstallmentForm((p) => ({ ...p, amount: e.target.value }));
                      setFormErrors((p) => ({ ...p, amount: undefined }));
                    }}
                    placeholder="Enter installment amount"
                    className={cn(
                      'w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-950 text-xs font-medium [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none',
                      summary.fee_type === 'one_time' && 'bg-slate-100 dark:bg-slate-800 cursor-not-allowed text-slate-600 dark:text-slate-300',
                      formErrors.amount ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                    )}
                  />
                  {summary.fee_type === 'one_time' && (
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                      One-Time Fee plan: full remaining balance must be paid in a single installment.
                    </p>
                  )}
                  {formErrors.amount && (
                    <p className="text-[11px] text-rose-500 font-semibold">{formErrors.amount}</p>
                  )}
                </div>

                {/* Mode */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Mode <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {PAYMENT_MODES.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setInstallmentForm((p) => ({ ...p, payment_mode: m }))}
                        className={cn(
                          'py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer',
                          installmentForm.payment_mode === m
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Payment Date */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={installmentForm.payment_date}
                    onChange={(e) => setInstallmentForm((p) => ({ ...p, payment_date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                  />
                </div>

                {/* Next Installment Date */}
                {needsNextDate && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Next Installment Date <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      min={installmentForm.payment_date}
                      value={installmentForm.next_installment_date}
                      onChange={(e) => {
                        setInstallmentForm((p) => ({ ...p, next_installment_date: e.target.value }));
                        setFormErrors((p) => ({ ...p, next_installment_date: undefined }));
                      }}
                      className={cn(
                        'w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-950 text-xs font-medium',
                        formErrors.next_installment_date ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                      )}
                    />
                    {formErrors.next_installment_date ? (
                      <p className="text-[11px] text-rose-500 font-semibold">{formErrors.next_installment_date}</p>
                    ) : (
                      <p className="text-[11px] text-slate-400">
                        Remaining after this payment: ₹{remainingAfterEntry.toLocaleString('en-IN')}
                      </p>
                    )}
                  </div>
                )}

                {/* Reference No */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Transaction / Reference No.
                  </label>
                  <input
                    type="text"
                    value={installmentForm.reference_no}
                    onChange={(e) => setInstallmentForm((p) => ({ ...p, reference_no: e.target.value }))}
                    placeholder="UPI ref, transaction ID, receipt no..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                  />
                </div>

                {/* Notes */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Notes</label>
                  <textarea
                    rows={2}
                    value={installmentForm.notes}
                    onChange={(e) => setInstallmentForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Optional payment remarks..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                  />
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingInstallment}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-70 cursor-pointer"
                >
                  {savingInstallment && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

