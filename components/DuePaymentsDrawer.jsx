'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  IndianRupee,
  X,
  Calendar,
  Loader2,
  RefreshCcw,
  ArrowUpRight,
  Phone,
  BookOpen,
} from 'lucide-react';
import { cn, formatOpportunityCode } from '@/lib/utils';
import { useApp } from '@/context/AppContext';

function formatShortDate(val) {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function DuePaymentsDrawer({ isOpen, onClose, onCountChange }) {
  const { companySettings, showLoader } = useApp();
  const [mounted, setMounted] = useState(false);
  const [items, setItems] = useState([]);
  const [days, setDays] = useState(4);
  const [totalRemaining, setTotalRemaining] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchDuePayments = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/due-payments');
      const data = await res.json();
      if (res.ok) {
        const list = data.items || [];
        setItems(list);
        setDays(data.days || 4);
        setTotalRemaining(data.totalRemaining || 0);
        if (onCountChange) onCountChange(list.length);
      }
    } catch {
      // Ignore transient network errors during server reload
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    if (isOpen) {
      showLoader(false);
      fetchDuePayments();
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
      };
    }
  }, [isOpen, fetchDuePayments, showLoader]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex justify-end overflow-hidden">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] animate-in fade-in duration-200"
        onClick={onClose}
      />
      <div className="relative w-full max-w-[540px] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Due Payments (Next {days} Days)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {items.length} due installment(s) · Total Due: ₹{totalRemaining.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={fetchDuePayments}
              className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              title="Refresh"
            >
              <RefreshCcw className={cn('w-4 h-4', loading && 'animate-spin')} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-3 bg-slate-50/50 dark:bg-slate-950/30">
          {loading ? (
            <div className="h-full min-h-[300px] flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
              No due installments in the next {days} days.
            </div>
          ) : (
            items.map((item) => {
              const oppCode = formatOpportunityCode(item.opportunity_id, item.added_date, companySettings);
              return (
                <div
                  key={item.opportunity_id}
                  className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/opportunities/${item.opportunity_id}#tab=fees`}
                        onClick={onClose}
                        className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        {oppCode}
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                        {item.customer_name || '-'}
                      </h4>
                      {item.mobile_number && (
                        <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3" />
                          {item.mobile_number}
                        </div>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Due Amount</div>
                      <div className="text-base font-bold text-rose-600">
                        ₹{Number(item.remaining_fee || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                      <span className="font-medium">
                        {item.course_name || '-'}
                        {item.course_batch ? ` (${item.course_batch})` : ''}
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold">
                      <Calendar className="w-3 h-3" />
                      Due: {formatShortDate(item.next_installment_date)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Assigned: ₹{Number(item.assigned_fee || 0).toLocaleString('en-IN')}</span>
                    <span>Paid: ₹{Number(item.total_paid || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

