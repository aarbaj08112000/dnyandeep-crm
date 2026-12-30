'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Target,
  X,
  User,
  Mail,
  Briefcase,
  Share2,
  CheckCircle2,
  ChevronDown,
  BookOpen,
  Plus,
  Loader2,
} from 'lucide-react';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

const schema = z.object({
  name: z.string().trim().min(2, 'Lead Name must be at least 2 characters'),
  contact_person: z.string().optional(),
  mobile: z
    .string({ required_error: 'Mobile number is required' })
    .refine((val) => String(val || '').replace(/\D/g, '').length >= 10, 'Enter a valid mobile number'),
  email: z.string().email('Enter a valid email').or(z.literal('')).optional(),
  course_id: z.string().min(1, 'Course is required'),
  fee_discount: z.string().optional(),
  fee_note: z.string().optional(),
  type: z.string().default('Other'),
  lead_source: z.string().default('Direct'),
  status: z.string().default('Pending'),
  msg_sent: z.string().default('No'),
  address: z.string().optional(),
  comment: z.string().optional(),
});

export default function AddOpportunityDrawer({ isOpen, onClose, onSuccess }) {
  const [mounted, setMounted] = useState(false);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(false);
  const { showToast, showLoader } = useApp();
  const contactAutoSyncRef = useRef(true);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      contact_person: '',
      mobile: '',
      email: '',
      course_id: '',
      fee_type: 'installment',
      fee_discount: '',
      fee_note: '',
      type: 'Other',
      lead_source: 'Direct',
      status: 'Pending',
      msg_sent: 'No',
      address: '',
      comment: '',
    },
  });

  const selectedCourseId = watch('course_id');
  const selectedFeeType = watch('fee_type') || 'installment';
  const enteredDiscount = Math.max(0, Number(watch('fee_discount') || 0) || 0);
  const selectedCourseObj = courses.find((c) => String(c.course_id) === String(selectedCourseId));
  const oneTimeCourseFee = Number(selectedCourseObj?.one_time_fee ?? selectedCourseObj?.fees ?? 0);
  const installmentCourseFee = Number(selectedCourseObj?.installment_fee ?? selectedCourseObj?.fees ?? 0);
  const activeBaseFee = selectedFeeType === 'one_time' ? oneTimeCourseFee : installmentCourseFee;
  const activeFinalFee = Math.max(0, activeBaseFee - enteredDiscount);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/courses')
      .then((r) => r.json())
      .then((d) => setCourses(d.courses || []))
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen || !mounted) return null;

  const onSubmit = async (data) => {
    setLoading(true);
    showLoader(true);
    try {
      const res = await fetch('/api/opportunities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || 'Failed to create opportunity');

      showToast('Opportunity added successfully!', 'success');
      reset();
      if (onSuccess) onSuccess(resData);
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
      showLoader(false);
    }
  };

  const inputClass =
    'w-full pl-9 pr-3 py-2 bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272A] rounded-lg focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-all text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400';
  const labelClass = 'text-xs font-semibold text-slate-700 dark:text-slate-200';

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex justify-end overflow-hidden">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] animate-in fade-in duration-200"
        onClick={onClose}
      />
      <div className="relative w-full max-w-[540px] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Add Opportunity</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Create a new opportunity with course</p>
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

        <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Name */}
              <div className="space-y-1.5">
                <label className={labelClass}>
                  Lead Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    {...register('name', {
                      onChange: (e) => {
                        const val = e.target.value;
                        if (contactAutoSyncRef.current || !String(getValues('contact_person') || '').trim()) {
                          contactAutoSyncRef.current = true;
                          setValue('contact_person', val);
                        }
                      },
                    })}
                    className={inputClass}
                    placeholder="Enter lead name"
                  />
                </div>
                {errors.name && <p className="text-[11px] text-rose-500 font-semibold">{errors.name.message}</p>}
              </div>

              {/* Contact Person */}
              <div className="space-y-1.5">
                <label className={labelClass}>Contact Person</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    {...register('contact_person', {
                      onChange: (e) => {
                        const val = e.target.value;
                        if (!val.trim()) {
                          contactAutoSyncRef.current = true;
                        } else if (val !== getValues('name')) {
                          contactAutoSyncRef.current = false;
                        }
                      },
                    })}
                    className={inputClass}
                    placeholder="Name of contact"
                  />
                </div>
              </div>

              {/* Mobile */}
              <div className="space-y-1.5">
                <label className={labelClass}>
                  Mobile Number <span className="text-rose-500">*</span>
                </label>
                <Controller
                  name="mobile"
                  control={control}
                  render={({ field }) => (
                    <PhoneInput
                      country="in"
                      onlyCountries={['in']}
                      disableDropdown={true}
                      countryCodeEditable={false}
                      value={field.value}
                      onChange={field.onChange}
                      inputProps={{
                        required: true,
                        className:
                          '!w-full !h-[34px] !pl-12 !pr-3 !py-2 !bg-white dark:!bg-[#121212] !border !border-slate-200 dark:!border-[#27272A] !rounded-lg focus:!border-indigo-500 !outline-none !text-xs !font-medium !text-slate-800 dark:!text-slate-100',
                      }}
                      containerClass="!w-full"
                      buttonClass="!border !border-slate-200 dark:!border-[#27272A] !bg-slate-50/70 dark:!bg-[#18181B] !rounded-l-lg"
                      dropdownClass="!w-64"
                    />
                  )}
                />
                {errors.mobile && <p className="text-[11px] text-rose-500 font-semibold">{errors.mobile.message}</p>}
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <label className={labelClass}>Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input {...register('email')} className={inputClass} placeholder="example@email.com" />
                </div>
                {errors.email && <p className="text-[11px] text-rose-500 font-semibold">{errors.email.message}</p>}
              </div>

              {/* Course (Required) */}
              <div className="space-y-1.5 sm:col-span-2">
                <label className={labelClass}>
                  Course <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  <select
                    {...register('course_id')}
                    className={cn(inputClass, 'pr-8 appearance-none cursor-pointer')}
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
                {errors.course_id && (
                  <p className="text-[11px] text-rose-500 font-semibold">{errors.course_id.message}</p>
                )}
              </div>

              {selectedCourseObj && (
                <div className="sm:col-span-2 space-y-2.5">
                  <div className="space-y-1.5">
                    <label className={labelClass}>
                      Fee Payment Plan <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setValue('fee_type', 'one_time')}
                        className={cn(
                          'px-3 py-2 rounded-lg border text-xs font-semibold text-left transition-all cursor-pointer',
                          selectedFeeType === 'one_time'
                            ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-600/20'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                        )}
                      >
                        <div>One-Time Fee</div>
                        <div className="text-[11px] font-bold mt-0.5">₹{oneTimeCourseFee.toLocaleString('en-IN')}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setValue('fee_type', 'installment')}
                        className={cn(
                          'px-3 py-2 rounded-lg border text-xs font-semibold text-left transition-all cursor-pointer',
                          selectedFeeType === 'installment'
                            ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-600/20'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                        )}
                      >
                        <div>Installment Fee</div>
                        <div className="text-[11px] font-bold mt-0.5">₹{installmentCourseFee.toLocaleString('en-IN')}</div>
                      </button>
                    </div>
                  </div>
                  <div className="rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap gap-3">
                    <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                      {selectedCourseObj.course_name} ({selectedFeeType === 'one_time' ? 'One-Time' : 'Installment'})
                    </span>
                    <span>Fee: ₹{activeBaseFee.toLocaleString('en-IN')}</span>
                    {enteredDiscount > 0 && (
                      <>
                        <span className="text-amber-600 font-semibold">Discount: -₹{enteredDiscount.toLocaleString('en-IN')}</span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold">Final: ₹{activeFinalFee.toLocaleString('en-IN')}</span>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Discount & Fee Note */}
              <div className="space-y-1.5">
                <label className={labelClass}>Discount (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  onWheel={(e) => e.currentTarget.blur()}
                  {...register('fee_discount')}
                  className={cn(inputClass, 'pl-3 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none')}
                  placeholder="0"
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelClass}>Fee / Discount Note</label>
                <input
                  type="text"
                  {...register('fee_note')}
                  className={cn(inputClass, 'pl-3')}
                  placeholder="Optional discount reason..."
                />
              </div>

              {/* Enquiry Type */}
              <div className="space-y-1.5">
                <label className={labelClass}>Enquiry Type</label>
                <div className="relative">
                  <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input {...register('type')} className={inputClass} placeholder="e.g. School, Office" />
                </div>
              </div>

              {/* Lead Source */}
              <div className="space-y-1.5">
                <label className={labelClass}>Lead Source</label>
                <div className="relative">
                  <Share2 className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  <select {...register('lead_source')} className={cn(inputClass, 'pr-8 appearance-none cursor-pointer')}>
                    <option value="Direct">Direct</option>
                    <option value="Website">Website</option>
                    <option value="Referral">Referral</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Social Media">Social Media</option>
                    <option value="Cold Call">Cold Call</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                </div>
              </div>

              {/* Initial Status */}
              <div className="space-y-1.5 sm:col-span-2">
                <label className={labelClass}>Initial Status</label>
                <div className="relative">
                  <CheckCircle2 className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  <select {...register('status')} className={cn(inputClass, 'pr-8 appearance-none cursor-pointer')}>
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Converted">Converted</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Follow-up Communication Status */}
            <div className="space-y-2 pt-1">
              <label className={labelClass}>Follow-up Communication Status</label>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: 'No', label: 'Not Sent' },
                  { value: 'Email', label: 'Email Sent' },
                  { value: 'WhatsApp', label: 'WhatsApp Sent' },
                  { value: 'Both', label: 'Both Sent' },
                ].map((opt) => (
                  <label key={opt.value} className="cursor-pointer">
                    <input type="radio" {...register('msg_sent')} value={opt.value} className="peer sr-only" />
                    <div className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#27272A] font-bold text-[11px] uppercase tracking-wider bg-white dark:bg-[#1A1A1A] text-slate-600 dark:text-slate-400 peer-checked:bg-slate-900 dark:peer-checked:bg-indigo-600 peer-checked:text-white peer-checked:border-slate-900">
                      {opt.label}
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Address */}
            <div className="space-y-1.5">
              <label className={labelClass}>Address Details</label>
              <textarea
                {...register('address')}
                rows={2}
                className="w-full px-3.5 py-2.5 bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272A] rounded-lg focus:border-indigo-500 outline-none text-xs font-medium text-slate-800 dark:text-slate-100"
                placeholder="Enter full address..."
              />
            </div>

            {/* Comment */}
            <div className="space-y-1.5">
              <label className={labelClass}>Internal Notes</label>
              <textarea
                {...register('comment')}
                rows={2}
                className="w-full px-3.5 py-2.5 bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272A] rounded-lg focus:border-indigo-500 outline-none text-xs font-medium text-slate-800 dark:text-slate-100"
                placeholder="Private comments..."
              />
            </div>
          </div>

          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#27272A] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-70 cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              {loading ? 'Creating...' : 'Add Opportunity'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

