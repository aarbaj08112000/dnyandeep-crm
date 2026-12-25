'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { UserPlus, X } from 'lucide-react';
import AddEnquiryForm from './AddEnquiryForm';

export default function AddEnquiryDrawer({
  isOpen,
  onClose,
  initialMobile = '',
  initialComment = '',
  callLogId = null,
  onSuccess,
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex justify-end overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-300"
        onClick={onClose}
      />

      {/* Right Side Drawer */}
      <div className="relative w-full max-w-[540px] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300 ease-out">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-tight">
                Add Enquiry
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {initialMobile ? `Unknown Call: ${initialMobile}` : 'Create New Enquiry'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body + Sticky Footer */}
        <div className="flex-1 min-h-0 flex flex-col">
          <AddEnquiryForm
            isDrawer
            initialMobile={initialMobile}
            initialComment={initialComment}
            callLogId={callLogId}
            onCancel={onClose}
            onSuccess={(resData) => {
              if (onSuccess) onSuccess(resData);
              onClose();
            }}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}

