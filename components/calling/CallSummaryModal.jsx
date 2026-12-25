'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { X, FileText, Save, Loader2, UserPlus } from 'lucide-react';
import { useCalling } from '@/context/CallingContext';
import { useApp } from '@/context/AppContext';
import AddEnquiryDrawer from '@/components/AddEnquiryDrawer';

export default function CallSummaryModal() {
  const pathname = usePathname();
  const { user, showToast } = useApp();
  const { summaryModalData, setSummaryModalData } = useCalling();

  const [callSummary, setCallSummary] = useState('');
  const [addUnknownEnquiry, setAddUnknownEnquiry] = useState(false);
  const [enquiryDrawerData, setEnquiryDrawerData] = useState(null);
  const [saving, setSaving] = useState(false);
  const lastLogKeyRef = useRef('');

  useEffect(() => {
    if (summaryModalData && summaryModalData.loadingLog) {
      setCallSummary('');
      setAddUnknownEnquiry(false);
    }
  }, [summaryModalData?.loadingLog]);

  const showSummary = Boolean(summaryModalData && pathname === '/list');
  if (!showSummary && !enquiryDrawerData) return null;

  const openEnquiryIfToggled = (summaryText = '') => {
    if (addUnknownEnquiry && summaryModalData) {
      setEnquiryDrawerData({
        logId: summaryModalData.logId || null,
        toNumber: summaryModalData.toNumber || '',
        callSummary: summaryText || '',
      });
    }
  };

  const handleClose = () => {
    openEnquiryIfToggled(callSummary);
    setSummaryModalData(null);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const uid = user?.userId || user?.user_id || user?.id;
    setSaving(true);
    try {
      const res = await fetch('/api/mobile-bridge/logs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: summaryModalData.logId,
          userId: uid,
          toNumber: summaryModalData.toNumber,
          callSummary,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (!data.skipped) {
          showToast('Call summary saved to Call Logs', 'success');
        }
        openEnquiryIfToggled(callSummary);
        setSummaryModalData(null);
      } else {
        showToast(data.error || 'Failed to save call summary', 'error');
      }
    } catch (_err) {
      showToast('Error saving call summary', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {showSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            <div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">Post-Call Summary (Optional)</h3>
              <p className="text-xs text-slate-500">
                {summaryModalData.contactName ? `${summaryModalData.contactName} • ` : ''}
                {summaryModalData.toNumber || 'Call'} ({summaryModalData.durationSec || 0}s)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {summaryModalData.loadingLog && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs font-medium text-blue-700 dark:text-blue-300">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              Syncing call &amp; recording in background... You can type your summary now.
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Call Summary
            </label>
            <textarea
              rows={4}
              value={callSummary}
              onChange={(e) => setCallSummary(e.target.value)}
              placeholder="Add call summary, follow-up instructions, or customer feedback..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Toggle for Unknown Number Enquiry Capture */}
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2.5">
              <UserPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Add Enquiry for Unknown Number
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Open enquiry form after saving or closing summary
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={addUnknownEnquiry}
              onClick={() => setAddUnknownEnquiry((prev) => !prev)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                addUnknownEnquiry ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  addUnknownEnquiry ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Skip / Close
            </button>
            <button
              type="submit"
              disabled={saving || summaryModalData.loadingLog}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {saving || summaryModalData.loadingLog ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {summaryModalData.loadingLog ? 'Syncing Call...' : saving ? 'Saving...' : 'Save Summary'}
            </button>
          </div>
        </form>
      </div>
    </div>
      )}

      <AddEnquiryDrawer
        isOpen={!!enquiryDrawerData}
        onClose={() => setEnquiryDrawerData(null)}
        initialMobile={enquiryDrawerData?.toNumber || ''}
        initialComment={enquiryDrawerData?.callSummary || ''}
        callLogId={enquiryDrawerData?.logId || null}
        onSuccess={() => setEnquiryDrawerData(null)}
      />
    </>
  );
}

