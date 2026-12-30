'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { cn, formatLeadCode, formatOpportunityCode, formatDate } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import { useCalling } from '@/context/CallingContext';
import ActivitiesTab from '@/components/lead-details/ActivitiesTab';
import EmailsTab from '@/components/lead-details/EmailsTab';
import ScheduledEmailsTab from '@/components/lead-details/ScheduledEmailsTab';
import FeeManagementTab from '@/components/lead-details/FeeManagementTab';
import BooksTab from '@/components/lead-details/BooksTab';
import EditOpportunityModal from '@/components/EditOpportunityModal';
import EmailModal from '@/components/EmailModal';
import WhatsAppModal from '@/components/WhatsAppModal';
import UserDetailsDrawer from '@/components/UserDetailsDrawer';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import {
  ArrowLeft,
  Pencil,
  Phone,
  MapPin,
  User,
  MessageSquare,
  Mail,
  BookOpen,
  IndianRupee,
} from 'lucide-react';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'OP';
}

const TRACKING_STEPS = [
  { key: 'pending', label: 'New / Pending', sub: 'Initial opportunity' },
  { key: 'contacted', label: 'Contacted', sub: 'First outreach' },
  { key: 'in progress', label: 'In Progress', sub: 'Demo & proposal' },
  { key: 'converted', label: 'Won / Closed', sub: 'Deal finalized' },
];

function getStepIndex(status = '') {
  const s = status.toLowerCase();
  if (s.includes('won') || s.includes('converted') || s.includes('closed')) return 3;
  if (s.includes('progress')) return 2;
  if (s.includes('contact')) return 1;
  return 0;
}

export default function OpportunityDetailsPage() {
  const { companySettings, user, permissions } = useApp();
  const { makeCall, makeMobileCall, virtualCallingEnabled, mobileBridgeEnabled, mobileDevices, setMobileModalOpen } = useCalling();

  const handleSmartCall = () => {
    if (!displayOpp?.mobile_number) return;
    if (virtualCallingEnabled) {
      makeCall(displayOpp.mobile_number, 'LEAD', displayOpp.id);
    } else if (mobileBridgeEnabled) {
      if (mobileDevices && mobileDevices.length > 0) {
        makeMobileCall(displayOpp.mobile_number, 'LEAD', displayOpp.id);
      } else {
        setMobileModalOpen(true);
      }
    }
  };
  const params = useParams();
  const [opportunity, setOpportunity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('activities');
  const [showEditModal, setShowEditModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showWaModal, setShowWaModal] = useState(false);
  const [viewingUserId, setViewingUserId] = useState(null);

  const normalizedRole = String(user?.role || '').toLowerCase().trim().replace(/\s+/g, '_');
  const isSuperAdmin = normalizedRole === 'super_admin';
  const isAdmin = normalizedRole === 'admin' || isSuperAdmin;
  const oppPerm = permissions?.find((p) => p.menu_path === '/opportunities' || p.menu_name === 'Opportunities');
  const canUpdateOpp = isSuperAdmin ? true : Boolean(oppPerm?.can_update);
  const feePerm = permissions?.find((p) => p.menu_name === 'Fee Management');
  const canViewFee = isSuperAdmin ? true : (feePerm ? Boolean(feePerm.can_view) : isAdmin);
  const canAddFeePayment = isSuperAdmin ? true : (feePerm ? Boolean(feePerm.can_add ?? feePerm.can_create) : isAdmin);
  const canEditFeeConfig = isSuperAdmin ? true : (feePerm ? Boolean(feePerm.can_update ?? feePerm.can_edit) : isAdmin);

  const TABS = useMemo(() => {
    const base = [{ id: 'activities', label: 'Activities' }];
    if (canViewFee) base.push({ id: 'fees', label: 'Fee Management' });
    if (opportunity?.course_id) base.push({ id: 'books', label: 'Books' });
    base.push({ id: 'emails', label: 'Emails' });
    base.push({ id: 'scheduled-emails', label: 'Scheduled Emails' });
    return base;
  }, [canViewFee, opportunity?.course_id]);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#tab=', '');
      if (hash && TABS.some((t) => t.id === hash)) {
        setActiveTab(hash);
      }
    };
    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    window.location.hash = `tab=${tabId}`;
  };

  async function fetchOpportunity() {
    try {
      const response = await fetch(`/api/opportunities/${params.id}`);
      const data = await response.json();
      if (!data.error) {
        setOpportunity(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (params.id) {
      fetchOpportunity();
    }
  }, [params.id]);

  const displayOpp = useMemo(() => {
    if (!opportunity) return null;
    return {
      ...opportunity,
      id: opportunity.opportunity_id,
      enquiry_id: opportunity.opportunity_id,
      isOpportunity: true,
      formatted_id: formatOpportunityCode(opportunity.opportunity_id, opportunity.added_date, companySettings),
      company: opportunity.name,
      client_name: opportunity.name,
      contact_name: opportunity.contact_person,
      owner: opportunity.assignee_name,
      requirement_type: opportunity.type,
      added_date_formatted: formatDate(opportunity.added_date, true),
    };
  }, [opportunity]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-64px)] text-sm text-slate-500">
        Loading opportunity details...
      </div>
    );
  }

  if (!displayOpp) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-64px)] gap-3 text-sm text-slate-500">
        <p>Opportunity not found.</p>
        <Link href="/opportunities" className="text-indigo-600 font-semibold hover:underline">
          Back to Opportunities
        </Link>
      </div>
    );
  }

  const currentStepIdx = getStepIndex(displayOpp.status || 'Pending');
  const progressPct = (currentStepIdx + 1) * 25;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-slate-50 dark:bg-[#0A0A0A] p-6 space-y-5">
      {/* Top Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Link
            href="/opportunities"
            className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:opacity-80"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Opportunities
          </Link>
          <span className="text-slate-300">/</span>
          <span className="font-semibold text-slate-500">{displayOpp.formatted_id}</span>
        </div>
        {displayOpp.added_date_formatted && (
          <span className="text-slate-400">Added {displayOpp.added_date_formatted}</span>
        )}
      </div>

      {/* Hero Opportunity Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 font-bold text-sm flex items-center justify-center shrink-0">
              {getInitials(displayOpp.company)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-xs font-semibold text-indigo-600">{displayOpp.formatted_id}</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold uppercase">
                  {displayOpp.status || 'Pending'}
                </span>
                {displayOpp.course_name && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                    <BookOpen className="w-3 h-3" />
                    {displayOpp.course_name}
                    {displayOpp.course_batch ? ` (${displayOpp.course_batch})` : ''}
                  </span>
                )}
                {opportunity.enquiry_id && (
                  <Link
                    href={`/admin/crm/lead-management/view/${opportunity.enquiry_id}`}
                    className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 text-[10px] font-semibold hover:underline"
                  >
                    Source Lead: {formatLeadCode(opportunity.enquiry_id, opportunity.added_date, companySettings)}
                  </Link>
                )}
              </div>

              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                {displayOpp.company || 'Opportunity Details'}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {displayOpp.mobile_number && (
              <>
                {(virtualCallingEnabled || mobileBridgeEnabled) && (
                  <button
                    type="button"
                    onClick={handleSmartCall}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-indigo-600 text-xs font-semibold hover:bg-indigo-50 transition cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowWaModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-emerald-600 text-xs font-semibold hover:bg-emerald-50 transition cursor-pointer"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" />
                  WhatsApp
                </button>
              </>
            )}
            {displayOpp.email && (
              <button
                type="button"
                onClick={() => setShowEmailModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                Email
              </button>
            )}
            {canUpdateOpp && (
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Opportunity
              </button>
            )}
          </div>
        </div>

        {/* Contact & Course Summary Strip */}
        <div className="flex flex-wrap items-center gap-6 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-600 dark:text-slate-300">
          {displayOpp.mobile_number && (
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-indigo-600" />
              {displayOpp.mobile_number}
            </span>
          )}
          {displayOpp.email && (
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-indigo-600" />
              {displayOpp.email}
            </span>
          )}
          {displayOpp.course_fees !== null && displayOpp.course_fees !== undefined && (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
              <IndianRupee className="w-3.5 h-3.5" />
              {Number(displayOpp.course_fees).toLocaleString('en-IN')}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            {displayOpp.address || 'Not provided'}
          </span>
          {displayOpp.assigned_to ? (
            <button
              type="button"
              onClick={() => setViewingUserId(displayOpp.assigned_to)}
              className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:opacity-80 cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              {displayOpp.owner || 'Assigned'}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-slate-400" />
              Unassigned
            </span>
          )}
        </div>

        {/* Tracking Stepper */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
            <span className="text-slate-400">Opportunity Tracking</span>
            <span className="text-indigo-600">Step {currentStepIdx + 1} of 4 · {progressPct}%</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {TRACKING_STEPS.map((step, i) => (
              <div key={step.key} className="space-y-1.5">
                <div
                  className={cn(
                    'h-1.5 rounded-full',
                    i <= currentStepIdx ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-800'
                  )}
                />
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">{step.label}</div>
                <div className="text-[11px] text-slate-400">{step.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="flex items-center gap-1 px-5 pt-3 border-b border-slate-200 dark:border-slate-800">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={cn(
                'px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer',
                activeTab === tab.id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-5">
          {activeTab === 'activities' && <ActivitiesTab lead={displayOpp} />}
          {activeTab === 'fees' && canViewFee && (
            <FeeManagementTab
              opportunity={displayOpp}
              canAddPayment={canAddFeePayment}
              canEditFee={canEditFeeConfig}
              onUpdated={fetchOpportunity}
            />
          )}
          {activeTab === 'books' && opportunity?.course_id && (
            <BooksTab opportunity={displayOpp} />
          )}
          {activeTab === 'emails' && <EmailsTab lead={displayOpp} />}
          {activeTab === 'scheduled-emails' && <ScheduledEmailsTab lead={displayOpp} />}
        </div>
      </div>

      {showEditModal && opportunity && (
        <EditOpportunityModal
          opportunity={opportunity}
          onClose={() => setShowEditModal(false)}
          onSaved={fetchOpportunity}
        />
      )}

      {showEmailModal && displayOpp && (
        <EmailModal
          enquiry={displayOpp}
          onClose={() => {
            setShowEmailModal(false);
            fetchOpportunity();
          }}
        />
      )}

      {showWaModal && displayOpp && (
        <WhatsAppModal
          enquiry={displayOpp}
          onClose={() => {
            setShowWaModal(false);
            fetchOpportunity();
          }}
        />
      )}

      <UserDetailsDrawer
        isOpen={!!viewingUserId}
        userId={viewingUserId}
        onClose={() => setViewingUserId(null)}
      />
    </div>
  );
}

