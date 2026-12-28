'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  CalendarClock,
  X,
  Check,
  XCircle,
  Loader2,
  Clock,
  RefreshCcw,
  ArrowUpRight,
} from 'lucide-react';
import { cn, formatLeadCode, formatOpportunityCode } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import MarkDoneModal from './lead-details/MarkDoneModal';
import ConfirmModal from './ConfirmModal';

const PRIORITY_COLORS = {
  High: 'bg-rose-50 text-rose-700 border-rose-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Low: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function PlannedActivitiesDrawer({ isOpen, onClose, onCountChange }) {
  const { companySettings, showToast, showLoader } = useApp();
  const [mounted, setMounted] = useState(false);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [markDoneTarget, setMarkDoneTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchTodayActivities = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/planned-activities/today');
      const data = await res.json();
      if (res.ok) {
        const list = data.activities || [];
        setActivities(list);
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
      fetchTodayActivities();
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
      };
    }
  }, [isOpen, fetchTodayActivities, showLoader]);

  const getApiBase = (item) =>
    item.record_type === 'Opportunity'
      ? `/api/opportunities/${item.record_id}`
      : `/api/enquiries/${item.record_id}`;

  const handleMarkDoneSubmit = async (data) => {
    if (!markDoneTarget) return;
    setActionLoading(true);
    try {
      const formData = new FormData();
      formData.append('action', 'mark_done');
      formData.append('remarks', data.remarks || '');
      formData.append('date', data.date || '');
      formData.append('time', data.time || '');
      (data.files || []).forEach((f) => formData.append('files', f));

      const res = await fetch(`${getApiBase(markDoneTarget)}/planned-activities/${markDoneTarget.id}`, {
        method: 'PUT',
        body: formData,
      });
      if (!res.ok) throw new Error('Failed to mark activity as done');
      showToast('Activity marked as Done', 'success');
      setMarkDoneTarget(null);
      fetchTodayActivities();
    } catch (err) {
      showToast(err.message || 'Action failed', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelActivity = async () => {
    if (!cancelTarget) return;
    setActionLoading(true);
    try {
      const res = await fetch(`${getApiBase(cancelTarget)}/planned-activities/${cancelTarget.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel' }),
      });
      if (!res.ok) throw new Error('Failed to cancel activity');
      showToast('Activity cancelled', 'success');
      setCancelTarget(null);
      fetchTodayActivities();
    } catch (err) {
      showToast(err.message || 'Cancel failed', 'error');
    } finally {
      setActionLoading(false);
    }
  };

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
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Today&apos;s Planned Activities
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activities.length} pending activity(s) scheduled for today
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={fetchTodayActivities}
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
          ) : activities.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
              No planned activities scheduled for today.
            </div>
          ) : (
            activities.map((item) => {
              const isOpp = item.record_type === 'Opportunity';
              const code = isOpp
                ? formatOpportunityCode(item.record_id, item.record_added_date, companySettings)
                : formatLeadCode(item.record_id, item.record_added_date, companySettings);
              const detailHref = isOpp
                ? `/opportunities/${item.record_id}#tab=activities`
                : `/admin/crm/lead-management/view/${item.record_id}#tab=activities`;

              return (
                <div
                  key={item.id}
                  className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={detailHref}
                          onClick={onClose}
                          className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          {code}
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border',
                            isOpp
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200'
                          )}
                        >
                          {item.record_type}
                        </span>
                        {item.priority && (
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border',
                              PRIORITY_COLORS[item.priority] || PRIORITY_COLORS.Low
                            )}
                          >
                            {item.priority}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
                        {item.record_name}
                      </h4>
                    </div>

                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                      <Clock className="w-3 h-3 text-indigo-500" />
                      {item.scheduled_time
                        ? String(item.scheduled_time).slice(0, 5)
                        : item.created_at
                        ? new Date(item.created_at).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false,
                          })
                        : 'All Day'}
                    </span>
                  </div>

                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1 text-xs">
                    <div className="font-semibold text-slate-800 dark:text-slate-100">
                      {item.activity_type ? `${item.activity_type}: ` : ''}
                      {item.summary || 'Planned Activity'}
                    </div>
                    {item.description && (
                      <div
                        className="text-slate-600 dark:text-slate-300 prose prose-xs max-w-none [&_p]:my-0.5"
                        dangerouslySetInnerHTML={{ __html: item.description }}
                      />
                    )}
                    {item.assigned_name && (
                      <div className="text-[11px] text-slate-400 pt-1">
                        Assigned to: <span className="font-medium text-slate-600 dark:text-slate-300">{item.assigned_name}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setCancelTarget(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setMarkDoneTarget(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark as Done
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <MarkDoneModal
        isOpen={!!markDoneTarget}
        onClose={() => setMarkDoneTarget(null)}
        onDone={(data) => handleMarkDoneSubmit(data)}
        loading={actionLoading}
      />

      {cancelTarget && (
        <ConfirmModal
          title="Cancel Activity"
          message={`Are you sure you want to cancel "${cancelTarget?.summary || 'this activity'}"?`}
          loading={actionLoading}
          onConfirm={handleCancelActivity}
          onCancel={() => setCancelTarget(null)}
        />
      )}
    </div>,
    document.body
  );
}

