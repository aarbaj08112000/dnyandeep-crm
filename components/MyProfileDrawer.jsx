'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { X, LogOut } from 'lucide-react';
import { useApp } from '@/context/AppContext';

function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatPhoneDisplay(mobile) {
  const digits = String(mobile || '').replace(/\D/g, '');
  if (!digits) return '-';
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return `+${digits}`;
}

export default function MyProfileDrawer({ isOpen, onClose, userId, onLogout }) {
  const { showToast } = useApp();
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen && userId) {
      setLoading(true);
      fetch(`/api/users/${userId}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.user) setUser(d.user);
          else showToast('Could not load profile', 'error');
        })
        .catch(() => showToast('Error loading profile', 'error'))
        .finally(() => setLoading(false));
    } else {
      setUser(null);
    }
  }, [isOpen, userId]);

  if (!isOpen) return null;

  const handleSignOut = async () => {
    onClose();
    if (onLogout) {
      await onLogout();
      return;
    }
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch {}
  };

  const empCode = `EMP-${String(user?.user_id || userId || 1).padStart(3, '0')}`;

  return (
    <>
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-[100] animate-in fade-in duration-200"
        onClick={onClose}
      />
      <div className="fixed top-0 right-0 h-full w-full max-w-[400px] bg-white dark:bg-slate-900 shadow-2xl z-[110] flex flex-col animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">My Profile</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-7 custom-scrollbar">
          {loading || !user ? (
            <div className="text-center text-slate-400 pt-16 text-sm font-medium">Loading profile...</div>
          ) : (
            <div>
              {/* Avatar + Name + Role + EMP Code */}
              <div className="flex flex-col items-center text-center pb-6">
                {user.image ? (
                  <img
                    src={user.image}
                    alt={user.name}
                    className="w-20 h-20 rounded-full object-cover ring-4 ring-violet-100 dark:ring-violet-900/40 shadow-sm"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-white text-2xl font-bold flex items-center justify-center ring-4 ring-violet-100 dark:ring-violet-900/40 shadow-sm">
                    {getInitials(user.name)}
                  </div>
                )}

                <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">{user.name}</h3>

                <div className="mt-1.5 flex items-center justify-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 text-[10px] font-bold uppercase tracking-wider">
                    {String(user.role || 'User').replace(/_/g, ' ')}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">{empCode}</span>
                </div>
              </div>

              {/* Details List */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-100 dark:border-slate-800">
                <DetailRow label="Email" value={user.email} />
                <DetailRow label="Work Email" value={user.work_email} />
                <DetailRow label="Username" value={user.username || user.name} />
                <DetailRow label="Phone Number" value={formatPhoneDisplay(user.mobile)} />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer shadow-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="py-3.5">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100 break-all">
        {value || '-'}
      </div>
    </div>
  );
}
