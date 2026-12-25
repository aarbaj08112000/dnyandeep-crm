'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { X, PhoneCall, MessageSquare, Mail, BookOpen, IndianRupee, ArrowRight } from 'lucide-react';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import { cn, formatLeadCode, formatOpportunityCode, formatDate } from '@/lib/utils';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'OP';
}

const STEPS = ['New / Pending', 'Contacted', 'In Progress', 'Won / Closed'];

function getStepIndex(status = '') {
  const s = status.toLowerCase();
  if (s.includes('won') || s.includes('converted') || s.includes('closed')) return 3;
  if (s.includes('progress')) return 2;
  if (s.includes('contact')) return 1;
  return 0;
}

const STATUS_BADGE = {
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  Converted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function OpportunityPreviewDrawer({
  opportunity,
  companySettings,
  onClose,
  onCall,
  onWhatsApp,
  onEmail,
  onAssign,
  onEdit,
  onUserClick,
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!opportunity || !mounted) return null;

  const stepIdx = getStepIndex(opportunity.status || 'Pending');
  const pct = (stepIdx + 1) * 25;
  const st = opportunity.status || 'Pending';

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col justify-between overflow-y-auto"
      >
        <div className="p-5 space-y-5">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                {formatOpportunityCode(opportunity.opportunity_id, opportunity.added_date, companySettings)}
              </span>
              <span
                className={cn(
                  'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border',
                  STATUS_BADGE[st] || STATUS_BADGE.Pending
                )}
              >
                {st}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-[10px] font-semibold">
                Opportunity Preview
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Opportunity Identity */}
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 font-bold text-sm flex items-center justify-center shrink-0">
              {getInitials(opportunity.name)}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                {opportunity.name}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {[opportunity.type || 'Other', opportunity.lead_source || 'Direct']
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {opportunity.enquiry_id && (
                <p className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold mt-1">
                  Source Lead: {formatLeadCode(opportunity.enquiry_id, opportunity.enquiry_added_date || opportunity.added_date, companySettings)}
                </p>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          {(opportunity.mobile_number || opportunity.email) && (
            <div className="grid grid-cols-3 gap-2">
              {opportunity.mobile_number && (
                <button
                  type="button"
                  onClick={() => onCall && onCall(opportunity)}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 cursor-pointer"
                >
                  <PhoneCall className="w-3.5 h-3.5" /> Call
                </button>
              )}
              {opportunity.mobile_number && (
                <button
                  type="button"
                  onClick={() => onWhatsApp && onWhatsApp(opportunity)}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" /> WhatsApp
                </button>
              )}
              {opportunity.email && (
                <button
                  type="button"
                  onClick={() => onEmail && onEmail(opportunity)}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" /> Email
                </button>
              )}
            </div>
          )}

          {/* Opportunity Tracking */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
              <span className="text-slate-400">Opportunity Tracking</span>
              <span className="text-indigo-600 dark:text-indigo-400">Step {stepIdx + 1} of 4 · {pct}%</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {STEPS.map((label, i) => (
                <div key={label} className="space-y-1">
                  <div
                    className={cn(
                      'h-1.5 rounded-full',
                      i <= stepIdx ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'
                    )}
                  />
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-500">
              Current Stage: <span className="font-semibold text-slate-800 dark:text-slate-200">{st}</span>
            </p>
          </div>

          {/* Course Details */}
          {opportunity.course_name && (
            <div className="rounded-xl border border-indigo-100 dark:border-indigo-900/50 bg-indigo-50/60 dark:bg-indigo-950/30 p-4 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                Course Details
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {opportunity.course_name}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                {opportunity.course_batch && <span>Batch: {opportunity.course_batch}</span>}
                {opportunity.course_fees !== null && opportunity.course_fees !== undefined && (
                  <span className="inline-flex items-center font-semibold text-emerald-700 dark:text-emerald-400">
                    Fees: <IndianRupee className="w-3 h-3 ml-0.5" />
                    {Number(opportunity.course_fees).toLocaleString('en-IN')}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Contact & Opportunity Details */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Contact &amp; Opportunity Details
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Phone</div>
                <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                  {opportunity.mobile_number || '-'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Received Date</div>
                <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                  {opportunity.added_date ? formatDate(opportunity.added_date, false) : '-'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Email Address</div>
                <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5 truncate">
                  {opportunity.email || '-'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Contact Person</div>
                <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                  {opportunity.contact_person || '-'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Location</div>
                <div className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                  {opportunity.address || '-'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Assigned To</div>
                <div className="mt-0.5 flex items-center gap-2">
                  {opportunity.assigned_to ? (
                    <button
                      type="button"
                      onClick={() => onUserClick && onUserClick(opportunity.assigned_to)}
                      className="font-semibold text-indigo-600 hover:underline cursor-pointer"
                    >
                      {opportunity.assignee_name || 'Assigned'}
                    </button>
                  ) : (
                    <span className="font-semibold text-slate-500">Unassigned</span>
                  )}
                  {onAssign && (
                    <button
                      type="button"
                      onClick={() => onAssign(opportunity)}
                      className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                    >
                      Assign
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {opportunity.comment && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Notes</div>
              <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">{opportunity.comment}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          <Link
            href={`/opportunities/${opportunity.opportunity_id}`}
            onClick={onClose}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
          >
            More Details
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>,
    document.body
  );
}

