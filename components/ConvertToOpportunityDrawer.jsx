'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Target, X, BookOpen, ChevronDown, Loader2, Phone, Mail, User, Briefcase, CheckCircle2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatLeadCode } from '@/lib/utils';

export default function ConvertToOpportunityDrawer({ enquiry, onClose, onConverted }) {
  const [mounted, setMounted] = useState(false);
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState('');
  const [feeType, setFeeType] = useState('installment');
  const [feeDiscount, setFeeDiscount] = useState('');
  const [feeNote, setFeeNote] = useState('');
  const [status, setStatus] = useState('Pending');
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const { showToast, showLoader, companySettings } = useApp();
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!enquiry) return;
    setCourseId('');
    setFeeType('installment');
    setFeeDiscount('');
    setFeeNote('');
    setFormErrors({});
    setStatus('Pending');
    setComment(enquiry.comment || '');
    fetch('/api/courses')
      .then((r) => r.json())
      .then((d) => setCourses(d.courses || []))
      .catch(() => {});
  }, [enquiry]);

  if (!enquiry || !mounted) return null;

  const selectedCourse = courses.find((c) => String(c.course_id) === String(courseId));
  const oneTimeFee = Number(selectedCourse?.one_time_fee ?? selectedCourse?.fees ?? 0);
  const installmentFee = Number(selectedCourse?.installment_fee ?? selectedCourse?.fees ?? 0);
  const baseFee = feeType === 'one_time' ? oneTimeFee : installmentFee;
  const discountNum = Math.max(0, Number(feeDiscount || 0) || 0);
  const finalFee = Math.max(0, baseFee - discountNum);

  const handleConvert = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!courseId) {
      errs.courseId = 'Please select a Course';
    }
    if (selectedCourse && discountNum > baseFee) {
      errs.feeDiscount = `Discount cannot exceed course fee (₹${baseFee.toLocaleString('en-IN')})`;
    }
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }
    setFormErrors({});
    setLoading(true);
    showLoader(true);
    try {
      const res = await fetch('/api/opportunities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enquiry_id: enquiry.enquiry_id,
          course_id: courseId,
          fee_type: feeType,
          fee_discount: discountNum,
          fee_note: feeNote,
          name: enquiry.name,
          contact_person: enquiry.contact_person || '',
          mobile_number: enquiry.mobile_number || '',
          email: enquiry.email || '',
          address: enquiry.address || '',
          comment,
          type: enquiry.type || 'Other',
          lead_source: enquiry.lead_source || 'Direct',
          msg_sent: enquiry.msg_sent || 'No',
          status,
          assigned_to: enquiry.assigned_to || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Conversion failed');

      showToast('Enquiry converted to Opportunity!', 'success');
      if (onConverted) onConverted(data);
      onClose();
      router.push(data?.id ? `/opportunities/${data.id}` : '/opportunities');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
      showLoader(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex justify-end overflow-hidden">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] animate-in fade-in duration-200"
        onClick={onClose}
      />
      <div className="relative w-full max-w-[500px] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Convert to Opportunity</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {formatLeadCode(enquiry.enquiry_id, enquiry.added_date, companySettings)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleConvert} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-5 space-y-5">
            {/* Top: Enquiry Information Summary */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Enquiry Information
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                  {enquiry.status || 'Pending'}
                </span>
              </div>

              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{enquiry.name || '-'}</div>
                {enquiry.contact_person && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <User className="w-3.5 h-3.5" />
                    {enquiry.contact_person}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                <div className="flex items-center gap-1.5 truncate">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{enquiry.mobile_number || '-'}</span>
                </div>
                <div className="flex items-center gap-1.5 truncate">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{enquiry.email || '-'}</span>
                </div>
                <div className="flex items-center gap-1.5 truncate">
                  <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{enquiry.type || 'Other'}</span>
                </div>
                <div className="flex items-center gap-1.5 truncate">
                  <span className="text-slate-400">Source:</span>
                  <span className="truncate font-medium">{enquiry.lead_source || 'Direct'}</span>
                </div>
              </div>
            </div>

            {/* Below: Required Course Selection */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Course <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  <select
                    value={courseId}
                    onChange={(e) => {
                      setCourseId(e.target.value);
                      setFormErrors((p) => ({ ...p, courseId: undefined }));
                    }}
                    className={`w-full pl-9 pr-8 py-2.5 bg-white dark:bg-slate-950 border rounded-lg focus:border-indigo-500 outline-none text-xs font-medium text-slate-800 dark:text-slate-100 appearance-none cursor-pointer ${
                      formErrors.courseId ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <option value="">Select Course...</option>
                    {courses.map((c) => (
                      <option key={c.course_id} value={String(c.course_id)}>
                        {c.course_name}
                        {c.batch ? ` (${c.batch})` : ''}
                        {` — One-Time: ₹${Number(c.one_time_fee ?? c.fees ?? 0).toLocaleString('en-IN')} | Installment: ₹${Number(c.installment_fee ?? c.fees ?? 0).toLocaleString('en-IN')}`}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                </div>
                {formErrors.courseId && (
                  <p className="text-[11px] text-rose-500 font-semibold">{formErrors.courseId}</p>
                )}
              </div>

              {selectedCourse && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Fee Payment Plan <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFeeType('one_time');
                          setFormErrors((p) => ({ ...p, feeDiscount: undefined }));
                        }}
                        className={`px-3 py-2 rounded-lg border text-xs font-semibold text-left transition-all cursor-pointer ${
                          feeType === 'one_time'
                            ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-600/20'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <div>One-Time Fee</div>
                        <div className="text-[11px] font-bold mt-0.5">₹{oneTimeFee.toLocaleString('en-IN')}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFeeType('installment');
                          setFormErrors((p) => ({ ...p, feeDiscount: undefined }));
                        }}
                        className={`px-3 py-2 rounded-lg border text-xs font-semibold text-left transition-all cursor-pointer ${
                          feeType === 'installment'
                            ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-600/20'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <div>Installment Fee</div>
                        <div className="text-[11px] font-bold mt-0.5">₹{installmentFee.toLocaleString('en-IN')}</div>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 p-3 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                    <div className="font-semibold text-indigo-700 dark:text-indigo-300">
                      {selectedCourse.course_name} ({feeType === 'one_time' ? 'One-Time' : 'Installment'})
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                      {selectedCourse.batch && <span>Batch: {selectedCourse.batch}</span>}
                      <span>Fee: ₹{baseFee.toLocaleString('en-IN')}</span>
                      {discountNum > 0 && (
                        <>
                          <span className="text-amber-600 font-semibold">Discount: -₹{discountNum.toLocaleString('en-IN')}</span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold">Final Fee: ₹{finalFee.toLocaleString('en-IN')}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Discount (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max={baseFee}
                        step="0.01"
                        value={feeDiscount}
                        onWheel={(e) => e.currentTarget.blur()}
                        onChange={(e) => {
                          setFeeDiscount(e.target.value);
                          setFormErrors((p) => ({ ...p, feeDiscount: undefined }));
                        }}
                        placeholder="0"
                        className={`w-full px-3 py-2 bg-white dark:bg-slate-950 border rounded-lg focus:border-indigo-500 outline-none text-xs font-medium text-slate-800 dark:text-slate-100 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                          formErrors.feeDiscount ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                        }`}
                      />
                      {formErrors.feeDiscount && (
                        <p className="text-[11px] text-rose-500 font-semibold">{formErrors.feeDiscount}</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Fee / Discount Note
                      </label>
                      <input
                        type="text"
                        value={feeNote}
                        onChange={(e) => setFeeNote(e.target.value)}
                        placeholder="Scholarship / discount reason..."
                        className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:border-indigo-500 outline-none text-xs font-medium text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Opportunity Status
                </label>
                <div className="relative">
                  <CheckCircle2 className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full pl-9 pr-8 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:border-indigo-500 outline-none text-xs font-medium text-slate-800 dark:text-slate-100 appearance-none cursor-pointer"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Converted">Converted</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Notes</label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Optional conversion notes..."
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:border-indigo-500 outline-none text-xs font-medium text-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-70 cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Target className="w-3.5 h-3.5" />}
              {loading ? 'Converting...' : 'Convert to Opportunity'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

