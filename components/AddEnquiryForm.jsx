'use client';
// Force refresh: 2026-05-12T01:45:00

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useState, useEffect, useRef } from 'react';
import { Loader2, User, Phone, Mail, MapPin, MessageSquare, Briefcase, Plus, Send, CheckCircle2, ChevronDown, Share2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import { Controller } from 'react-hook-form';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';

const schema = z.object({
  name: z
    .string({ required_error: 'Lead Name is required' })
    .trim()
    .min(1, 'Lead Name is required')
    .min(2, 'Lead Name must be at least 2 characters'),
  contact_person: z.string().optional(),
  mobile: z
    .string({ required_error: 'Mobile number is required' })
    .refine(
      (val) => String(val || '').replace(/\D/g, '').length >= 10,
      'Please enter a valid mobile number (at least 10 digits)'
    ),
  email: z.string().email('Please enter a valid email address').or(z.literal('')).optional(),
  address: z.string().optional(),
  comment: z.string().optional(),
  type: z.string().default('Other'),
  lead_source: z.string().default('Direct'),
  msg_sent: z.string().default('No'),
  status: z.string().default('Pending'),
});

function normalizePhoneForInput(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export default function AddEnquiryForm({
  initialMobile = '',
  initialComment = '',
  callLogId = null,
  onSuccess,
  onCancel,
  isDrawer = false,
}) {
  const [loading, setLoading] = useState(false);
  const { showLoader, showToast } = useApp();
  const contactAutoSyncRef = useRef(true);

  const { register, control, handleSubmit, reset, setValue, getValues, formState: { errors }, watch } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      mobile: normalizePhoneForInput(initialMobile),
      comment: initialComment || '',
      type: 'Other',
      lead_source: callLogId ? 'Cold Call' : 'Direct',
      status: 'Pending',
      msg_sent: 'No',
      email: '',
    }
  });

  useEffect(() => {
    reset({
      name: '',
      contact_person: '',
      mobile: normalizePhoneForInput(initialMobile),
      email: '',
      address: '',
      comment: initialComment || '',
      type: 'Other',
      lead_source: callLogId ? 'Cold Call' : 'Direct',
      msg_sent: 'No',
      status: 'Pending',
    });
  }, [initialMobile, initialComment, callLogId, reset]);

  const msgSentValue = watch('msg_sent');

  const onSubmit = async (data) => {
    setLoading(true);
    showLoader(true);
    try {
      const payload = callLogId ? { ...data, call_log_id: callLogId } : data;
      const response = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const resData = await response.json();
      if (!response.ok) {
        throw new Error(resData.error || 'Failed to create enquiry');
      }

      showToast('Enquiry added successfully!', 'success');
      setLoading(false);
      showLoader(false);
      reset();

      if (onSuccess) {
        onSuccess(resData);
      } else {
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      }

    } catch (err) {
      setLoading(false);
      showLoader(false);
      showToast(err.message, 'error');
    }
  };

  const drawerInputClass = "w-full pl-9 pr-3 py-2 bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272A] rounded-lg focus:border-indigo-500 dark:focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-all text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400";
  const drawerLabelClass = "text-xs font-semibold text-slate-700 dark:text-slate-200";

  if (isDrawer) {
    return (
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col h-full min-h-0">
        <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
            {/* Name */}
            <div className="space-y-1.5">
              <label className={drawerLabelClass}>Lead Name <span className="text-rose-500">*</span></label>
              <div className="relative group">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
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
                  className={cn(drawerInputClass, errors.name && "border-rose-300 bg-rose-50/50")}
                  placeholder="Enter lead name"
                />
              </div>
              {errors.name && <p className="text-[11px] text-rose-500 font-semibold">{errors.name.message}</p>}
            </div>

            {/* Contact Person */}
            <div className="space-y-1.5">
              <label className={drawerLabelClass}>Contact Person</label>
              <div className="relative group">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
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
                  className={drawerInputClass}
                  placeholder="Name of contact"
                />
              </div>
            </div>

            {/* Mobile */}
            <div className="space-y-1.5">
              <label className={drawerLabelClass}>Mobile Number <span className="text-rose-500">*</span></label>
              <div className="react-tel-input-wrapper relative group">
                <Controller
                  name="mobile"
                  control={control}
                  render={({ field }) => (
                    <PhoneInput
                      country={'in'}
                      onlyCountries={['in']}
                      disableDropdown={true}
                      countryCodeEditable={false}
                      value={field.value}
                      onChange={field.onChange}
                      inputProps={{
                        required: true,
                        className: cn(
                          "!w-full !h-[34px] !pl-12 !pr-3 !py-2 !bg-white dark:!bg-[#121212] !border !border-slate-200 dark:!border-[#27272A] !rounded-lg focus:!border-indigo-500 !outline-none !transition-all !text-xs !font-medium !text-slate-800 dark:!text-slate-100",
                          errors.mobile && "!border-rose-300 !bg-rose-50/50"
                        )
                      }}
                      containerClass="!w-full"
                      buttonClass="!border !border-slate-200 dark:!border-[#27272A] !bg-slate-50/70 dark:!bg-[#18181B] !rounded-l-lg hover:!bg-slate-100 dark:hover:!bg-[#27272A]"
                      dropdownClass="!w-64"
                    />
                  )}
                />
              </div>
              {errors.mobile && <p className="text-[11px] text-rose-500 font-semibold">{errors.mobile.message}</p>}
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <label className={drawerLabelClass}>Email Address</label>
              <div className="relative group">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
                <input
                  {...register('email')}
                  className={drawerInputClass}
                  placeholder="example@email.com"
                />
              </div>
              {errors.email && <p className="text-[11px] text-rose-500 font-semibold">{errors.email.message}</p>}
            </div>

            {/* Enquiry Type */}
            <div className="space-y-1.5">
              <label className={drawerLabelClass}>Enquiry Type</label>
              <div className="relative group">
                <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
                <input
                  {...register('type')}
                  className={drawerInputClass}
                  placeholder="e.g. Other, School, Office"
                />
              </div>
            </div>

            {/* Lead Source */}
            <div className="space-y-1.5">
              <label className={drawerLabelClass}>Lead Source</label>
              <div className="relative group">
                <Share2 className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 group-focus-within:text-indigo-600 transition-colors pointer-events-none" />
                <select
                  {...register('lead_source')}
                  className={cn(drawerInputClass, "pr-8 appearance-none cursor-pointer")}
                >
                  <option value="Cold Call">Cold Call</option>
                  <option value="Direct">Direct</option>
                  <option value="Website">Website</option>
                  <option value="Referral">Referral</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Social Media">Social Media</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
              </div>
            </div>

            {/* Initial Status - Full Width */}
            <div className="space-y-1.5 sm:col-span-2">
              <label className={drawerLabelClass}>Initial Status</label>
              <div className="relative group">
                <CheckCircle2 className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 group-focus-within:text-indigo-600 transition-colors pointer-events-none" />
                <select
                  {...register('status')}
                  className={cn(drawerInputClass, "pr-8 appearance-none cursor-pointer")}
                >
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
            <label className={drawerLabelClass}>Follow-up Communication Status</label>
            <div className="flex flex-wrap gap-2">
              {[
                { value: 'No', label: 'Not Sent' },
                { value: 'Email', label: 'Email Sent' },
                { value: 'WhatsApp', label: 'WhatsApp Sent' },
                { value: 'Both', label: 'Both Sent' },
              ].map(option => (
                <label key={option.value} className="cursor-pointer">
                  <input
                    type="radio"
                    {...register('msg_sent')}
                    value={option.value}
                    className="peer sr-only"
                  />
                  <div className={cn(
                    "px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#27272A] font-bold text-[11px] uppercase tracking-wider transition-all",
                    "bg-white dark:bg-[#1A1A1A] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#27272A] peer-checked:bg-slate-900 dark:peer-checked:bg-indigo-600 peer-checked:text-white peer-checked:border-slate-900 dark:peer-checked:border-indigo-600"
                  )}>
                    {option.label}
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Address Details */}
          <div className="space-y-1.5">
            <label className={drawerLabelClass}>Address Details</label>
            <textarea
              {...register('address')}
              rows={2}
              className="w-full px-3.5 py-2.5 bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272A] rounded-lg focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-all text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 resize-y"
              placeholder="Enter full address..."
            />
          </div>

          {/* Internal Notes */}
          <div className="space-y-1.5">
            <label className={drawerLabelClass}>Internal Notes</label>
            <textarea
              {...register('comment')}
              rows={2}
              className="w-full px-3.5 py-2.5 bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272A] rounded-lg focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-all text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 resize-y"
              placeholder="Private comments..."
            />
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-end gap-3 shrink-0">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#27272A] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#27272A] transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-70 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>{loading ? 'Creating...' : 'Add Enquiry'}</span>
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="w-full">
      <form noValidate onSubmit={handleSubmit(onSubmit)} className={cn(isDrawer ? "space-y-5" : "space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700")}>
        <div className={cn("grid grid-cols-1 gap-x-6 gap-y-5", isDrawer ? "sm:grid-cols-2" : "md:grid-cols-3")}>
          {/* Name */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Lead Name <span className="text-rose-500">*</span></label>
            <div className="relative group">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-blue-600 transition-colors" />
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
                className={cn(
                  "w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm",
                  errors.name && "border-rose-200 bg-rose-50"
                )}
                placeholder="Enter lead name"
              />
            </div>
            {errors.name && <p className="text-xs text-rose-500 font-bold ml-1">{errors.name.message}</p>}
          </div>

          {/* Contact Person */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Contact Person</label>
            <div className="relative group">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-blue-600 transition-colors" />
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
                className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm"
                placeholder="Name of contact"
              />
            </div>
          </div>

          {/* Mobile */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Mobile Number <span className="text-rose-500">*</span></label>
            <div className="react-tel-input-wrapper relative group">
              <Controller
                name="mobile"
                control={control}
                render={({ field }) => (
                  <PhoneInput
                    country={'in'}
                    onlyCountries={['in']}
                    disableDropdown={true}
                    countryCodeEditable={false}
                    value={field.value}
                    onChange={field.onChange}
                    inputProps={{
                      required: true,
                      className: cn(
                        "w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm",
                        errors.mobile && "border-rose-200 bg-rose-50"
                      )
                    }}
                    containerClass="!w-full"
                    buttonClass="!border-slate-50 dark:!border-[#27272A] !bg-slate-50 dark:bg-[#121212] !rounded-l-2xl hover:!bg-slate-100 dark:hover:!bg-[#1A1A1A]"
                    dropdownClass="!w-64"
                  />
                )}
              />
            </div>
            {errors.mobile && <p className="text-xs text-rose-500 font-bold ml-1">{errors.mobile.message}</p>}
          </div>

          {/* Email */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Email Address</label>
            <div className="relative group">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-blue-500 transition-colors" />
              <input
                {...register('email')}
                className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm"
                placeholder="example@email.com"
              />
            </div>
          </div>

          {/* Type */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Enquiry Type</label>
            <div className="relative group">
              <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-amber-500 transition-colors" />
              <input
                {...register('type')}
                className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm"
                placeholder="e.g. School, Office"
              />
            </div>
          </div>

          {/* Lead Source */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Lead Source</label>
            <div className="relative group">
              <select
                {...register('lead_source')}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm cursor-pointer"
              >
                <option value="Direct">Direct</option>
                <option value="Website">Website</option>
                <option value="Referral">Referral</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Social Media">Social Media</option>
                <option value="Cold Call">Cold Call</option>
              </select>
            </div>
          </div>

          {/* Status */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Initial Status</label>
            <div className="relative group">
              <CheckCircle2 className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-blue-600 transition-colors pointer-events-none" />
              <select
                {...register('status')}
                className="w-full pl-11 pr-10 py-3 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none text-sm font-medium text-slate-800 dark:text-slate-100 shadow-sm appearance-none cursor-pointer"
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Converted">Converted</option>
                <option value="Rejected">Rejected</option>
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-300">
                <Plus className="w-4 h-4 rotate-45" />
              </div>
            </div>
          </div>
        </div>

        {/* Message Sent - Tabs Style */}
        <div className="space-y-4 pt-2">
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1 block">Follow-up Communication Status</label>
          <div className="flex flex-wrap  gap-3">
            {[
              { value: 'No', label: 'Not Sent' },
              { value: 'Email', label: 'Email Sent' },
              { value: 'WhatsApp', label: 'WhatsApp Sent' },
              { value: 'Both', label: 'Both Sent' },
            ].map(option => (
              <label key={option.value} className="cursor-pointer">
                <input
                  type="radio"
                  {...register('msg_sent')}
                  value={option.value}
                  className="peer sr-only"
                />
                <div className={cn(
                  "px-6 py-2 rounded-xl border border-slate-200 dark:border-[#27272A] font-bold text-xs uppercase tracking-wider transition-all duration-300",
                  "bg-white dark:bg-[#1A1A1A] text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#27272A] peer-checked:bg-slate-900 peer-checked:hover:bg-slate-800 dark:peer-checked:bg-[#27272A] dark:peer-checked:hover:bg-[#333338] peer-checked:text-white dark:peer-checked:text-slate-100 peer-checked:border-slate-900 dark:peer-checked:border-blue-500 peer-checked:shadow-lg dark:peer-checked:shadow-none"
                )}>
                  {option.label}
                </div>
              </label>
            ))}
          </div>
        </div>

        <div className={cn("grid grid-cols-1 pt-2", isDrawer ? "gap-5" : "md:grid-cols-2 gap-8")}>
          {/* Address */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Address Details</label>
            <textarea
              {...register('address')}
              rows={4}
              className="w-full px-5 py-4 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 resize-none shadow-sm"
              placeholder="Enter full address..."
            />
          </div>

          {/* Comment */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Internal Notes</label>
            <textarea
              {...register('comment')}
              rows={4}
              className="w-full px-5 py-4 bg-slate-50 dark:bg-[#121212] border-2 border-slate-50 dark:border-[#27272A] rounded-2xl focus:bg-white dark:focus:bg-[#1A1A1A] focus:border-blue-600 dark:focus:border-blue-500 outline-none transition-all text-sm font-medium text-slate-800 dark:text-slate-100 resize-none shadow-sm"
              placeholder="Private comments..."
            />
          </div>
        </div>

        <div className={cn("pt-4", isDrawer ? "flex items-center justify-end gap-3" : "text-center")}>
          {isDrawer && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-5 py-3 rounded-xl border border-slate-200 dark:border-[#27272A] text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#27272A] transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className={cn(
              "bg-blue-600 dark:bg-blue-600 text-white font-bold shadow-md shadow-blue-600/20 dark:shadow-none hover:bg-blue-500 dark:hover:bg-blue-500 transition-all inline-flex items-center justify-center gap-2 group disabled:opacity-70 cursor-pointer",
              isDrawer
                ? "py-2.5 px-5 rounded-xl text-xs uppercase tracking-wider"
                : "py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider mx-auto"
            )}
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4 group-hover:scale-110 transition-transform" />
            )}
            <span>{loading ? 'Creating...' : 'Add New Enquiry'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
