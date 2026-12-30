'use client';

import { useState, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import {
  Search,
  Mail,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCcw,
  Pencil,
  Trash2,
  AlertTriangle,
  MoreVertical,
  UserPlus,
  Check,
  CheckCircle2,
  Plus,
  PhoneCall,
  LayoutGrid,
  List,
  Phone,
  ArrowRight,
  Download,
  Users,
  Clock,
  BookOpen,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useCalling } from '@/context/CallingContext';
import { cn, formatLeadCode, formatOpportunityCode } from '@/lib/utils';
import EmailModal from '@/components/EmailModal';
import AssignModal from '@/components/AssignModal';
import StatusModal from '@/components/StatusModal';
import WhatsAppModal from '@/components/WhatsAppModal';
import WhatsAppRPModal from '@/components/WhatsAppRPModal';
import EmailThreadModal from '@/components/EmailThreadModal';
import AddOpportunityDrawer from '@/components/AddOpportunityDrawer';
import EditOpportunityModal from '@/components/EditOpportunityModal';
import OpportunityPreviewDrawer from '@/components/OpportunityPreviewDrawer';
import LeadPreviewDrawer from '@/components/LeadPreviewDrawer';
import UserDetailsDrawer from '@/components/UserDetailsDrawer';

const statusColors = {
  Pending: 'text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/50 dark:bg-amber-900/20',
  'In Progress': 'text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/50 dark:bg-blue-900/20',
  Converted: 'text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50 dark:bg-emerald-900/20',
  Rejected: 'text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/50 dark:bg-rose-900/20',
};

const msgSentColors = {
  No: 'text-slate-400 dark:text-slate-500 border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900',
  Email: 'text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/30 bg-white dark:bg-blue-900/10',
  WhatsApp: 'text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30 bg-white dark:bg-emerald-900/10',
  Both: 'text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/30 bg-white dark:bg-blue-900/10',
};

const msgSentLabels = {
  No: 'Not Sent',
  Email: 'Email',
  WhatsApp: 'WhatsApp',
  Both: 'Both',
};

export default function OpportunitiesPage() {
  const [opportunities, setOpportunities] = useState([]);
  const [courses, setCourses] = useState([]);
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [courseId, setCourseId] = useState('');
  const [status, setStatus] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [viewMode, setViewMode] = useState('cards');

  const [showAddDrawer, setShowAddDrawer] = useState(false);
  const [selectedOpp, setSelectedOpp] = useState(null);
  const [previewOpp, setPreviewOpp] = useState(null);
  const [selectedSourceLead, setSelectedSourceLead] = useState(null);
  const [viewingUserId, setViewingUserId] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showEmailThreadModal, setShowEmailThreadModal] = useState(false);
  const [showWaModal, setShowWaModal] = useState(false);
  const [showWaRPModal, setShowWaRPModal] = useState(false);
  const [openActionId, setOpenActionId] = useState(null);
  const [openStatusId, setOpenStatusId] = useState(null);
  const [exporting, setExporting] = useState(false);

  const { showToast, showLoader, companySettings } = useApp();
  const { virtualCallingEnabled, mobileBridgeEnabled, mobileDevices, setMobileModalOpen, makeCall, makeMobileCall } = useCalling();
  const limit = 12;

  useEffect(() => {
    const closeMenus = () => {
      setOpenActionId(null);
      setOpenStatusId(null);
    };
    window.addEventListener('click', closeMenus);
    return () => window.removeEventListener('click', closeMenus);
  }, []);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => setCurrentUser(d.user || d))
      .catch(() => {});

    fetch('/api/courses')
      .then((r) => r.json())
      .then((d) => setCourses(d.courses || []))
      .catch(() => {});

    fetch('/api/users')
      .then((r) => r.json())
      .then((d) => setUsers(Array.isArray(d) ? d : d.users || []))
      .catch(() => {});
  }, []);

  const hasWaRPAccess = currentUser?.permissions && currentUser.permissions.length > 0
    ? currentUser.permissions.some((p) => p.menu_name === 'WhatsApp RP' && p.can_view)
    : ['admin', 'super_admin'].includes(String(currentUser?.role || '').toLowerCase());

  const isSuperAdmin = String(currentUser?.role || '').toLowerCase().trim().replace(/\s+/g, '_') === 'super_admin';
  const isAdminRole = isSuperAdmin || String(currentUser?.role || '').toLowerCase().trim() === 'admin';
  const oppPerm = currentUser?.permissions?.find((p) => p.menu_path === '/opportunities' || p.menu_name === 'Opportunities');
  const canAddOpp = isSuperAdmin ? true : Boolean(oppPerm?.can_add);
  const canUpdateOpp = isSuperAdmin ? true : Boolean(oppPerm?.can_update);
  const canDeleteOpp = isSuperAdmin ? true : Boolean(oppPerm?.can_delete);
  const leadAssignPerm = currentUser?.permissions?.find((p) => p.menu_name === 'Lead Assign');
  const hasLeadAssignAccess = isSuperAdmin
    ? true
    : (leadAssignPerm ? Boolean(leadAssignPerm.can_view || leadAssignPerm.can_add || leadAssignPerm.can_update) : isAdminRole);

  const fetchOpportunities = useCallback(async () => {
    setLoading(true);
    showLoader(true);
    try {
      const q = new URLSearchParams({
        search,
        course_id: courseId,
        status,
        assignedTo,
        page: String(page),
        limit: String(limit),
      });
      const res = await fetch(`/api/opportunities?${q.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setOpportunities(data.opportunities || []);
        setTotal(data.total || 0);
      } else {
        showToast(data.error || 'Failed to load opportunities', 'error');
      }
    } catch {
      showToast('Error loading opportunities', 'error');
    } finally {
      setLoading(false);
      showLoader(false);
    }
  }, [search, courseId, status, assignedTo, page, showLoader, showToast]);

  useEffect(() => {
    const t = setTimeout(fetchOpportunities, 250);
    return () => clearTimeout(t);
  }, [fetchOpportunities]);

  const handleStatusChange = async (oppId, newStatus) => {
    try {
      const res = await fetch(`/api/opportunities/${oppId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        showToast('Status updated', 'success');
        fetchOpportunities();
      } else {
        const d = await res.json();
        showToast(d.error || 'Failed to update status', 'error');
      }
    } catch {
      showToast('Error updating status', 'error');
    }
  };

  const handleDelete = async () => {
    if (!selectedOpp) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/opportunities/${selectedOpp.opportunity_id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showToast('Opportunity deleted', 'success');
        setShowDeleteModal(false);
        setSelectedOpp(null);
        fetchOpportunities();
      } else {
        const d = await res.json();
        showToast(d.error || 'Delete failed', 'error');
      }
    } catch {
      showToast('Error deleting opportunity', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const q = new URLSearchParams({
        search,
        course_id: courseId,
        status,
        assignedTo,
        page: '1',
        limit: '10000',
      });
      const res = await fetch(`/api/opportunities?${q.toString()}`);
      const data = await res.json();
      const rows = (data.opportunities || []).map((o) => ({
        Code: formatOpportunityCode(o.opportunity_id, o.added_date, companySettings),
        Name: o.name || '',
        'Contact Person': o.contact_person || '',
        Mobile: o.mobile_number || '',
        Email: o.email || '',
        Course: o.course_name || '',
        Batch: o.course_batch || '',
        Fees: o.course_fees ?? '',
        Type: o.type || '',
        Source: o.lead_source || '',
        Status: o.status || '',
        Assignee: o.assignee_name || '',
        'Added Date': o.added_date ? new Date(o.added_date).toLocaleString() : '',
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Opportunities');
      XLSX.writeFile(wb, `opportunities_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch {
      showToast('Export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const isAdmin = ['admin', 'super_admin'].includes(String(currentUser?.role || '').toLowerCase());

  const openMobileSimCall = (opp) => {
    setOpenActionId(null);
    if (mobileDevices && mobileDevices.length > 0) {
      makeMobileCall(opp.mobile_number, 'LEAD', opp.opportunity_id || opp.enquiry_id);
    } else {
      setMobileModalOpen(true);
    }
  };

  const openSourceLeadDrawer = (opp) => {
    if (!opp?.enquiry_id) return;
    setSelectedSourceLead({
      enquiry_id: opp.enquiry_id,
      added_date: opp.enquiry_added_date || opp.added_date,
      name: opp.enquiry_name || opp.name || '',
      contact_person: opp.enquiry_contact_person || opp.contact_person || '',
      mobile_number: opp.enquiry_mobile || opp.mobile_number || '',
      email: opp.enquiry_email || opp.email || '',
      address: opp.enquiry_address || opp.address || '',
      comment: opp.enquiry_comment || opp.comment || '',
      type: opp.enquiry_type || opp.type || 'Other',
      status: opp.enquiry_status || 'Converted',
    });
  };

  return (
    <div className="p-6 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            MANAGEMENT / OPPORTUNITIES
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            Opportunity Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Browse, filter, and follow up on opportunities with quick call, email, and WhatsApp actions
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-60"
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Export Backup
          </button>

          {canAddOpp && (
            <button
              type="button"
              onClick={() => setShowAddDrawer(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Opportunity
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Opportunities</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{total}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Showing {opportunities.length} on page</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-900/30 text-violet-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pending Review</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">
              {opportunities.filter((o) => String(o.status || '').toLowerCase() === 'pending').length}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Awaiting follow-up</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Converted / Won</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {opportunities.filter((o) => ['converted', 'won'].includes(String(o.status || '').toLowerCase())).length}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Closed successfully</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Assigned Opportunities</p>
            <p className="text-2xl font-bold text-blue-600 mt-1">
              {opportunities.filter((o) => Boolean(o.assigned_to)).length}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Active counselor ownership</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center">
            <UserPlus className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search name, code, or mobile..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={courseId}
              onChange={(e) => { setCourseId(e.target.value); setPage(1); }}
              className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.course_name}{c.batch ? ` (${c.batch})` : ''}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="">All Status</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Converted">Converted</option>
              <option value="Rejected">Rejected</option>
            </select>

            {isAdmin && (
              <select
                value={assignedTo}
                onChange={(e) => { setAssignedTo(e.target.value); setPage(1); }}
                className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
              >
                <option value="">All Assignees</option>
                <option value="unassigned">Unassigned</option>
                <option value="only_assigned">All Assigned</option>
                {Array.isArray(users) && users.map((user) => (
                  <option key={user.user_id} value={user.user_id}>
                    {user.user_name || user.name || 'Unknown'}
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer',
                  viewMode === 'cards'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                )}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer',
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                )}
              >
                <List className="w-3.5 h-3.5" />
                Table
              </button>
            </div>

            <button
              type="button"
              onClick={fetchOpportunities}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors text-slate-400 hover:text-indigo-600 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer"
              title="Refresh"
            >
              <RefreshCcw className={cn('w-4 h-4', loading && 'animate-spin')} />
            </button>
          </div>
        </div>
      </div>

      {/* Cards / Table View */}
      {viewMode === 'cards' ? (
        <div className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
            </div>
          ) : opportunities.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-12 text-center text-sm text-slate-400">
              No opportunities found.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {opportunities.map((item) => {
                const st = item.status || 'Pending';
                const msgKey = item.msg_sent || 'No';
                const oppAsEnquiry = { ...item, enquiry_id: item.opportunity_id, isOpportunity: true };

                return (
                  <div
                    key={item.opportunity_id}
                    className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={() => setPreviewOpp(oppAsEnquiry)}
                            className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 cursor-pointer shrink-0"
                          >
                            {formatOpportunityCode(item.opportunity_id, item.added_date, companySettings)}
                          </button>
                          {item.enquiry_id && (
                            <button
                              type="button"
                              onClick={() => openSourceLeadDrawer(item)}
                              className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-full hover:underline truncate cursor-pointer"
                              title="Open Source Lead Details"
                            >
                              {formatLeadCode(item.enquiry_id, item.enquiry_added_date || item.added_date, companySettings)}
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border',
                              statusColors[st] || statusColors.Pending
                            )}
                          >
                            {st}
                          </span>
                          <div className="relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenActionId(openActionId === item.opportunity_id ? null : item.opportunity_id);
                              }}
                              className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {openActionId === item.opportunity_id && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-0 mt-1 w-52 bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 z-30 py-1 text-xs"
                              >
                                <button
                                  type="button"
                                  onClick={() => { setOpenActionId(null); setPreviewOpp(oppAsEnquiry); }}
                                  className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-500 shrink-0" /> View Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setSelectedOpp(oppAsEnquiry); setShowStatusModal(true); setOpenActionId(null); }}
                                  className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                >
                                  <Check className="w-3.5 h-3.5 text-slate-500 shrink-0" /> Update Msg Sent
                                </button>
                                {hasLeadAssignAccess && (
                                  <button
                                    type="button"
                                    onClick={() => { setSelectedOpp(oppAsEnquiry); setShowAssignModal(true); setOpenActionId(null); }}
                                    className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                  >
                                    <UserPlus className="w-3.5 h-3.5 text-slate-500 shrink-0" /> Assign Opportunity
                                  </button>
                                )}
                                {canUpdateOpp && (
                                  <button
                                    type="button"
                                    onClick={() => { setSelectedOpp(item); setShowEditModal(true); setOpenActionId(null); }}
                                    className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-slate-500 shrink-0" /> Edit Details
                                  </button>
                                )}
                                {item.email && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => { setSelectedOpp(oppAsEnquiry); setShowEmailModal(true); setOpenActionId(null); }}
                                      className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                    >
                                      <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" /> Send Email
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => { setSelectedOpp(oppAsEnquiry); setShowEmailThreadModal(true); setOpenActionId(null); }}
                                      className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                                    >
                                      <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" /> View Email Thread
                                    </button>
                                  </>
                                )}
                                {item.mobile_number && (
                                  <>
                                    {mobileBridgeEnabled && (
                                      <button
                                        type="button"
                                        onClick={() => openMobileSimCall(item)}
                                        className="w-full px-3 py-2 text-left flex items-center gap-2 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30"
                                      >
                                        <PhoneCall className="w-3.5 h-3.5 shrink-0" /> Call via Mobile SIM
                                      </button>
                                    )}
                                    {hasWaRPAccess && (
                                      <button
                                        type="button"
                                        onClick={() => { setSelectedOpp(oppAsEnquiry); setShowWaRPModal(true); setOpenActionId(null); }}
                                        className="w-full px-3 py-2 text-left flex items-center gap-2 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30"
                                      >
                                        <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" /> WhatsApp RP
                                      </button>
                                    )}
                                  </>
                                )}
                                {canDeleteOpp && (
                                  <>
                                    <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
                                    <button
                                      type="button"
                                      onClick={() => { setSelectedOpp(item); setShowDeleteModal(true); setOpenActionId(null); }}
                                      className="w-full px-3 py-2 text-left flex items-center gap-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 shrink-0" /> Delete
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                        {item.name}
                      </h3>

                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        {item.course_name && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-[10px] font-semibold">
                            <BookOpen className="w-3 h-3" />
                            {item.course_name}
                            {item.course_batch ? ` (${item.course_batch})` : ''}
                          </span>
                        )}
                        {item.type && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-semibold">
                            {item.type}
                          </span>
                        )}
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border',
                            msgSentColors[msgKey] || msgSentColors.No
                          )}
                        >
                          {msgSentLabels[msgKey] || 'Not Sent'}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1 text-xs text-slate-500">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            {item.mobile_number || '-'}
                          </span>
                          {item.assignee_name ? (
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 text-[10px] font-semibold shrink-0">
                              {item.assignee_name}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 shrink-0">Unassigned</span>
                          )}
                        </div>
                        {item.email && (
                          <div className="inline-flex items-center gap-1.5 truncate max-w-full">
                            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{item.email}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {item.mobile_number && (
                          <>
                            {(virtualCallingEnabled || mobileBridgeEnabled) && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (virtualCallingEnabled) makeCall(item.mobile_number, 'LEAD', item.opportunity_id);
                                  else openMobileSimCall(item);
                                }}
                                title="Call"
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                              >
                                <Phone className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => { setSelectedOpp(oppAsEnquiry); setShowWaModal(true); }}
                              title="WhatsApp"
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                            >
                              <WhatsAppIcon className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {item.email && (
                          <button
                            type="button"
                            onClick={() => { setSelectedOpp(oppAsEnquiry); setShowEmailModal(true); }}
                            title="Email"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewOpp(oppAsEnquiry)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:opacity-80 cursor-pointer"
                      >
                        View Details
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-visible">
          <div className="overflow-x-auto overflow-y-visible">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="px-6 py-4">Code</th>
                  <th className="px-6 py-4">Opportunity Info</th>
                  <th className="px-6 py-4">Course</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Assigned</th>
                  <th className="px-6 py-4">Msg Sent</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-20 text-center">
                      <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto" />
                    </td>
                  </tr>
                ) : opportunities.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                      No opportunities found.
                    </td>
                  </tr>
                ) : (
                  opportunities.map((opp) => {
                    const oppAsEnquiry = { ...opp, enquiry_id: opp.opportunity_id, isOpportunity: true };
                    return (
                      <tr key={opp.opportunity_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-4 font-bold text-indigo-600 text-xs">
                          <button type="button" onClick={() => setPreviewOpp(oppAsEnquiry)} className="hover:underline cursor-pointer block">
                            {formatOpportunityCode(opp.opportunity_id, opp.added_date, companySettings)}
                          </button>
                          {opp.enquiry_id && (
                            <button
                              type="button"
                              onClick={() => openSourceLeadDrawer(opp)}
                              className="mt-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer block"
                              title="Open Source Lead Details"
                            >
                              Lead: {formatLeadCode(opp.enquiry_id, opp.enquiry_added_date || opp.added_date, companySettings)}
                            </button>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{opp.name}</div>
                          <div className="text-xs text-slate-400">
                            {opp.mobile_number || '-'}{opp.contact_person ? ` | ${opp.contact_person}` : ''}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-xs">
                          {opp.course_name ? (
                            <div>
                              <span className="font-semibold text-slate-700 dark:text-slate-200">{opp.course_name}</span>
                              {opp.course_batch && <div className="text-slate-400">{opp.course_batch}</div>}
                            </div>
                          ) : '-'}
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-600 dark:text-slate-300">{opp.email || '-'}</td>
                        <td className="px-6 py-4">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium">
                            {opp.type || 'Other'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {opp.assignee_name ? (
                            <span className="px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 text-xs font-semibold">
                              {opp.assignee_name}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Unassigned</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <button
                            type="button"
                            onClick={() => { setSelectedOpp(oppAsEnquiry); setShowStatusModal(true); }}
                            className={cn(
                              'px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border cursor-pointer',
                              msgSentColors[opp.msg_sent] || msgSentColors.No
                            )}
                          >
                            {msgSentLabels[opp.msg_sent] || 'Not Sent'}
                          </button>
                        </td>
                        <td className="px-6 py-4">
                          <div className="relative" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setOpenStatusId(openStatusId === opp.opportunity_id ? null : opp.opportunity_id)}
                              className={cn(
                                'px-3 py-1 rounded-full text-xs font-bold border cursor-pointer',
                                statusColors[opp.status] || statusColors.Pending
                              )}
                            >
                              {opp.status || 'Pending'}
                            </button>
                            {openStatusId === opp.opportunity_id && (
                              <div className="absolute left-0 mt-1 w-36 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl py-1 z-30 text-xs">
                                {['Pending', 'In Progress', 'Converted', 'Rejected'].map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => { handleStatusChange(opp.opportunity_id, st); setOpenStatusId(null); }}
                                    className="w-full px-3 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-slate-700 font-medium"
                                  >
                                    {st}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="relative inline-block text-left">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenActionId(openActionId === opp.opportunity_id ? null : opp.opportunity_id);
                              }}
                              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors text-blue-500 cursor-pointer"
                            >
                              <MoreVertical className="w-5 h-5" />
                            </button>
                            {openActionId === opp.opportunity_id && (
                              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-100 dark:border-slate-800 z-[100] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                                <div className="py-1 text-left">
                                  <button
                                    type="button"
                                    onClick={() => { setOpenActionId(null); setPreviewOpp(oppAsEnquiry); }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left whitespace-nowrap text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                                  >
                                    <CheckCircle2 className="w-4 h-4 shrink-0" /> View Details
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => { setOpenActionId(null); setSelectedOpp(oppAsEnquiry); setShowStatusModal(true); }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left whitespace-nowrap text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                                  >
                                    <Check className="w-4 h-4 shrink-0" /> Update Msg Sent
                                  </button>
                                  {hasLeadAssignAccess && (
                                    <button
                                      type="button"
                                      onClick={() => { setOpenActionId(null); setSelectedOpp(oppAsEnquiry); setShowAssignModal(true); }}
                                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left whitespace-nowrap text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:text-blue-600"
                                    >
                                      <UserPlus className="w-4 h-4 shrink-0" /> Assign Opportunity
                                    </button>
                                  )}
                                  {canUpdateOpp && (
                                    <button
                                      type="button"
                                      onClick={() => { setOpenActionId(null); setSelectedOpp(opp); setShowEditModal(true); }}
                                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left whitespace-nowrap text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-900/30 hover:text-amber-600"
                                    >
                                      <Pencil className="w-4 h-4 shrink-0" /> Edit Details
                                    </button>
                                  )}
                                  {opp.email && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => { setOpenActionId(null); setSelectedOpp(oppAsEnquiry); setShowEmailModal(true); }}
                                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left whitespace-nowrap text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:text-blue-600"
                                      >
                                        <Mail className="w-4 h-4 shrink-0" /> Send Email
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => { setOpenActionId(null); setSelectedOpp(oppAsEnquiry); setShowEmailThreadModal(true); }}
                                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left whitespace-nowrap text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:text-blue-600"
                                      >
                                        <Mail className="w-4 h-4 shrink-0" /> View Email Thread
                                      </button>
                                    </>
                                  )}
                                  {opp.mobile_number && (
                                    <>
                                      {mobileBridgeEnabled && (
                                        <button
                                          type="button"
                                          onClick={() => openMobileSimCall(opp)}
                                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left whitespace-nowrap text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30"
                                        >
                                          <PhoneCall className="w-4 h-4 shrink-0" /> Call via Mobile SIM
                                        </button>
                                      )}
                                      {hasWaRPAccess && (
                                        <button
                                          type="button"
                                          onClick={() => { setOpenActionId(null); setSelectedOpp(oppAsEnquiry); setShowWaRPModal(true); }}
                                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left whitespace-nowrap text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30"
                                        >
                                          <WhatsAppIcon className="w-4 h-4 shrink-0" /> WhatsApp Message RP
                                        </button>
                                      )}
                                    </>
                                  )}
                                  {canDeleteOpp && (
                                    <>
                                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                                      <button
                                        type="button"
                                        onClick={() => { setOpenActionId(null); setSelectedOpp(opp); setShowDeleteModal(true); }}
                                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left whitespace-nowrap text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20"
                                      >
                                        <Trash2 className="w-4 h-4 shrink-0" /> Delete
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Footer */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-5 py-3 flex items-center justify-between text-xs text-slate-500">
        <div>
          Total: <span className="font-bold text-slate-700 dark:text-slate-200">{total}</span> opportunities (showing {opportunities.length} on page {page})
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-semibold text-slate-700 dark:text-slate-200">Page {page}</span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Drawers & Modals */}
      <OpportunityPreviewDrawer
        opportunity={previewOpp}
        companySettings={companySettings}
        onClose={() => setPreviewOpp(null)}
        onCall={(item) => {
          setPreviewOpp(null);
          if (virtualCallingEnabled) makeCall(item.mobile_number, 'LEAD', item.opportunity_id);
          else openMobileSimCall(item);
        }}
        onWhatsApp={(item) => { setPreviewOpp(null); setSelectedOpp(item); setShowWaModal(true); }}
        onEmail={(item) => { setPreviewOpp(null); setSelectedOpp(item); setShowEmailModal(true); }}
        onAssign={(item) => { setPreviewOpp(null); setSelectedOpp(item); setShowAssignModal(true); }}
        onEdit={(item) => { setPreviewOpp(null); setSelectedOpp(item); setShowEditModal(true); }}
        onUserClick={(uid) => { setPreviewOpp(null); setViewingUserId(uid); }}
      />

      <UserDetailsDrawer
        isOpen={!!viewingUserId}
        userId={viewingUserId}
        onClose={() => setViewingUserId(null)}
      />

      {selectedSourceLead && (
        <LeadPreviewDrawer
          enquiry={selectedSourceLead}
          companySettings={companySettings}
          onClose={() => setSelectedSourceLead(null)}
          onCall={(item) => {
            setSelectedSourceLead(null);
            if (virtualCallingEnabled) makeCall(item.mobile_number, 'LEAD', item.enquiry_id);
            else openMobileSimCall(item);
          }}
          onWhatsApp={(item) => { setSelectedSourceLead(null); setSelectedOpp(item); setShowWaModal(true); }}
          onEmail={(item) => { setSelectedSourceLead(null); setSelectedOpp(item); setShowEmailModal(true); }}
          onUserClick={(uid) => { setSelectedSourceLead(null); setViewingUserId(uid); }}
        />
      )}

      <AddOpportunityDrawer
        isOpen={showAddDrawer}
        onClose={() => setShowAddDrawer(false)}
        onSuccess={fetchOpportunities}
      />

      {showEditModal && selectedOpp && (
        <EditOpportunityModal
          opportunity={selectedOpp}
          onClose={() => { setShowEditModal(false); setSelectedOpp(null); }}
          onSaved={fetchOpportunities}
        />
      )}

      {showAssignModal && selectedOpp && (
        <AssignModal
          enquiry={selectedOpp}
          apiEndpoint={`/api/opportunities/${selectedOpp.opportunity_id}`}
          onClose={() => { setShowAssignModal(false); setSelectedOpp(null); }}
          onAssigned={fetchOpportunities}
        />
      )}

      {showStatusModal && selectedOpp && (
        <StatusModal
          enquiry={selectedOpp}
          apiEndpoint={`/api/opportunities/${selectedOpp.opportunity_id}`}
          onClose={() => { setShowStatusModal(false); setSelectedOpp(null); }}
          onUpdated={fetchOpportunities}
        />
      )}

      {showEmailModal && selectedOpp && (
        <EmailModal
          enquiry={selectedOpp}
          onClose={() => { setShowEmailModal(false); setSelectedOpp(null); fetchOpportunities(); }}
        />
      )}

      {showEmailThreadModal && selectedOpp && (
        <EmailThreadModal
          enquiry={selectedOpp}
          onClose={() => { setShowEmailThreadModal(false); setSelectedOpp(null); }}
        />
      )}

      {showWaModal && selectedOpp && (
        <WhatsAppModal
          enquiry={selectedOpp}
          onClose={() => { setShowWaModal(false); setSelectedOpp(null); fetchOpportunities(); }}
        />
      )}

      {showWaRPModal && selectedOpp && (
        <WhatsAppRPModal
          enquiry={selectedOpp}
          onClose={() => { setShowWaRPModal(false); setSelectedOpp(null); fetchOpportunities(); }}
        />
      )}

      {showDeleteModal && selectedOpp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-bold text-slate-900 dark:text-slate-100">Delete Opportunity</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Are you sure you want to delete <span className="font-semibold">{selectedOpp.name}</span>?
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => { setShowDeleteModal(false); setSelectedOpp(null); }}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
