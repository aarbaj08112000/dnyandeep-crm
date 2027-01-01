'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  X,
  Loader2,
  User,
  Mail,
  Briefcase,
  Share2,
  CheckCircle2,
  ChevronDown,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';

function normalizePhoneForInput(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

const schema = z.object({
  name: z.string().min(2, 'Lead Name is required'),
  contact_person: z.string().optional(),
  mobile_number: z.string().min(10, 'Invalid number'),
  email: z.string().email('Invalid email').or(z.literal('')).optional(),
  address: z.string().optional(),
  comment: z.string().optional(),
  type: z.string().default('Other'),
  lead_source: z.string().default('Direct'),
  status: z.string().default('Pending'),
});

export default function EditModal({ enquiry, onClose, onSaved }) {
  const [loading, setLoading] = useState(false);
  const { showToast, showLoader } = useApp();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: enquiry.name || '',
      contact_person: enquiry.contact_person || '',
      lead_source: enquiry.lead_source || 'Direct',
      mobile_number: normalizePhoneForInput(enquiry.mobile_number),
      email: enquiry.email || '',
      address: enquiry.address || '',
      comment: enquiry.comment || '',
      type: enquiry.type || 'Other',
      status: enquiry.status || 'Pending',
    },
  });

  const onSubmit = async (data) => {
    setLoading(true);
    showLoader(true);
    try {
      const response = await fetch(`/api/enquiries/${enquiry.enquiry_id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (response.ok) {
        showToast('Lead updated successfully!', 'success');
        setLoading(false);
        showLoader(false);
        setTimeout(() => {
          onSaved();
          onClose();
          window.location.reload();
        }, 1500);
      } else {
        const errData = await response.json();
        throw new Error(errData.error || 'Update failed');
      }
    } catch (err) {
      setLoading(false);
      showLoader(false);
      showToast(err.message, 'error');
    }
  };

  const inputClass =
    'w-full pl-9 pr-3 py-2 bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272A] rounded-lg focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none transition-all text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400';
  const labelClass = 'text-xs font-semibold text-slate-700 dark:text-slate-200';

  return (
    <div className="fixed inset-0 z-[100] flex justify-end overflow-hidden">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] animate-in fade-in duration-200"
        onClick={onClose}
      />

      <div className="relative w-full max-w-[540px] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Edit Lead</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Update lead details</p>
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

        {/* Form Body */}
        <form id="edit-lead-form" noValidate onSubmit={handleSubmit(onSubmit)} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Lead Name */}
              <div className="space-y-1.5">
                <label className={labelClass}>
                  Lead Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    {...register('name')}
                    className={cn(inputClass, errors.name && 'border-rose-300 focus:border-rose-500')}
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
                    {...register('contact_person')}
                    className={inputClass}
                    placeholder="Name of contact"
                  />
                </div>
              </div>

              {/* Mobile Number */}
              <div className="space-y-1.5">
                <label className={labelClass}>
                  Mobile Number <span className="text-rose-500">*</span>
                </label>
                <div className="react-tel-input-wrapper">
                  <Controller
                    name="mobile_number"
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
                          placeholder: 'Enter mobile number',
                          className: cn(
                            'w-full pl-11 pr-3 py-2 bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272A] rounded-lg focus:border-indigo-500 outline-none text-xs font-medium text-slate-800 dark:text-slate-100',
                            errors.mobile_number && 'border-rose-300 focus:border-rose-500'
                          ),
                        }}
                        containerClass="!w-full"
                        buttonClass="!border-slate-200 dark:!border-[#27272A] !bg-slate-50 dark:!bg-slate-800 !rounded-l-lg"
                        dropdownClass="!w-60"
                      />
                    )}
                  />
                </div>
                {errors.mobile_number && (
                  <p className="text-[11px] text-rose-500 font-semibold">{errors.mobile_number.message}</p>
                )}
              </div>

              {/* Email Address */}
              <div className="space-y-1.5">
                <label className={labelClass}>Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    {...register('email')}
                    className={cn(inputClass, errors.email && 'border-rose-300 focus:border-rose-500')}
                    placeholder="example@email.com"
                  />
                </div>
                {errors.email && <p className="text-[11px] text-rose-500 font-semibold">{errors.email.message}</p>}
              </div>

              {/* Enquiry Type */}
              <div className="space-y-1.5">
                <label className={labelClass}>Enquiry Type</label>
                <div className="relative">
                  <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    {...register('type')}
                    className={inputClass}
                    placeholder="Other"
                  />
                </div>
              </div>

              {/* Lead Source */}
              <div className="space-y-1.5">
                <label className={labelClass}>Lead Source</label>
                <div className="relative">
                  <Share2 className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  <select
                    {...register('lead_source')}
                    className={cn(inputClass, 'pr-8 appearance-none cursor-pointer')}
                  >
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

              {/* Status */}
              <div className="space-y-1.5 sm:col-span-2">
                <label className={labelClass}>Status</label>
                <div className="relative">
                  <CheckCircle2 className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  <select
                    {...register('status')}
                    className={cn(inputClass, 'pr-8 appearance-none cursor-pointer')}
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

            {/* Address Details */}
            <div className="space-y-1.5">
              <label className={labelClass}>Address Details</label>
              <textarea
                {...register('address')}
                rows={2}
                placeholder="Enter full address..."
                className="w-full px-3 py-2 bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272A] rounded-lg focus:border-indigo-500 outline-none text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 resize-none"
              />
            </div>

            {/* Internal Notes */}
            <div className="space-y-1.5">
              <label className={labelClass}>Internal Notes</label>
              <textarea
                {...register('comment')}
                rows={2}
                placeholder="Private comments..."
                className="w-full px-3 py-2 bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#27272A] rounded-lg focus:border-indigo-500 outline-none text-xs font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 resize-none"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-60"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
