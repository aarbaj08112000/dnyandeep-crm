'use client';

import { useState } from 'react';
import { Printer, Search, BookOpenCheck, Download } from 'lucide-react';
import { useApp } from '@/context/AppContext';

const SECTIONS = [
  {
    num: 1,
    title: 'Interface & Navigation Overview',
    intro:
      'The CRM pairs a persistent left sidebar with a global top bar so your team can switch modules and monitor urgent tasks from any screen.',
    cards: [
      {
        heading: 'TOP HEADER BAR',
        items: [
          ['Global Search', 'Quickly search across CRM records.'],
          ['Planned Activity', 'Live badge & right-side drawer showing today’s scheduled follow-ups with Mark as Done / Cancel actions.'],
          ['Due Payments', 'Live badge & drawer listing upcoming fee installments within your configured reminder window.'],
          ['Bind Phone (QR)', 'Link your Android phone via QR for SIM calling & recording sync.'],
          ['Theme & Alerts', 'Light/dark toggle, notifications bell, and user profile menu.'],
        ],
      },
      {
        heading: 'SIDEBAR MODULES',
        items: [
          ['Main', 'Dashboard, Calendar'],
          ['Management', 'Add Enquiry, Enquiry List, Opportunities, Courses, Book Master, Payments, Quotations'],
          ['Communication', 'WhatsApp, Email Logs, Scheduled Emails, Call Logs, Contacts'],
          ['Reports & Templates', 'Reports, Pending Fees, Call Pitches, WhatsApp & Email Templates'],
          ['System', 'Mobile App, User Guide'],
        ],
      },
    ],
  },
  {
    num: 2,
    title: 'Dashboard Overview',
    path: '/',
    intro: 'Monitor real-time enquiry velocity, team activity, and your conversion pipeline from the main dashboard.',
    bullets: [
      ['Timeframe & Quick Add', 'Filter metrics by TODAY, YESTERDAY, WEEK, MONTH, or YEAR, or click + NEW ENQUIRY.'],
      ['Quick Stats & KPIs', 'Track Total Calls, Emails Sent, Scheduled Tasks, Active Users, Total Enquiries, Pending Review, Converted Leads, and Disqualified / Lost.'],
      ['Recent Leads & Funnel', 'Review incoming leads with counselor assignment, lead score, and stage-by-stage conversion metrics.'],
      ['Role-Based Visibility', 'Admin and Super Admin see organization-wide totals; Sales and other roles see only their assigned and self-added data.'],
    ],
  },
  {
    num: 3,
    title: 'Calendar',
    path: '/calendar',
    intro: 'View all scheduled follow-up activities, calls, meetings, and tasks in a unified monthly/weekly calendar.',
    bullets: [
      ['Schedule Overview', 'Track planned activities across Enquiries and Opportunities by date and time.'],
      ['Quick Navigation', 'Click any scheduled event to jump directly to the associated lead or opportunity record.'],
    ],
  },
  {
    num: 4,
    title: 'Adding a New Enquiry & Unknown Call Capture',
    path: '/add',
    intro: 'Go to Management → Add Enquiry (or click + Add Enquiry) to log a single lead, import in bulk, or capture unknown callers.',
    bullets: [
      ['Manual Entry', 'Enter Company / Lead Name, Contact Person, Mobile Number, Email, Enquiry Type, Lead Source, Initial Status, Follow-up Communication Status, Address, and Internal Notes, then click + ADD NEW ENQUIRY.'],
      ['Excel Upload & Sample', 'Download the ready-made Sample Excel template and bulk import multiple enquiries at once.'],
      ['Unknown Number Call Capture', 'From Call Logs (click Add Enquiry on an unlinked call) or the Post-Call Summary modal (enable "Add Enquiry for Unknown Number"), a right-side drawer opens with the caller’s phone number pre-filled and links the new enquiry back to the call log.'],
    ],
  },
  {
    num: 5,
    title: 'Enquiry Management (Enquiry List)',
    path: '/list',
    intro: 'Go to Management → Enquiry List to browse, search, filter, and take quick action on all incoming leads.',
    bullets: [
      ['Search & Filters', 'Search by name, lead code, or mobile number, and filter by Type, Status, or Assignee.'],
      ['Views & Backup', 'Switch between Cards and Table views, or click Export Backup to download your enquiry records (permission-gated).'],
      ['Quick Card Actions', 'Reach out directly via Call, WhatsApp, or Email icons, open the Quick Preview Drawer (View Details →), or click Convert to Opportunity from the action menu.'],
    ],
  },
  {
    num: 6,
    title: 'Lead Overview & Activity Tracking',
    path: '/admin/crm/lead-management/view/[id]',
    intro: 'The Overview page brings together lead specifications, lifecycle stages, activity history, and planned follow-ups.',
    stages: [
      { stage: 'STAGE 1', name: 'New / Pending', sub: 'Initial enquiry' },
      { stage: 'STAGE 2', name: 'Contacted', sub: 'First outreach' },
      { stage: 'STAGE 3', name: 'In Progress', sub: 'Demo & proposal' },
      { stage: 'STAGE 4', name: 'Won / Closed', sub: 'Deal finalized' },
    ],
    bullets: [
      ['Header Actions', 'Use Call (auto-routes to Virtual SIP or Mobile SIM based on settings), WhatsApp, Email, Convert to Opportunity, or Edit Lead.'],
      ['Activities & Emails', 'Switch between Activities, Emails, and Scheduled Emails tabs to review communication history.'],
      ['Planned Activities', 'Click + Add Activity to schedule a follow-up, and use Mark Done, Edit, or Cancel on each task.'],
    ],
    tip: 'Update or mark Planned Activities as done after every call so the Planned Activity badge in the top header stays accurate for your team.',
  },
  {
    num: 7,
    title: 'Opportunities & Conversion',
    path: '/opportunities',
    intro: 'Manage course-linked opportunities converted from enquiries or added directly, with unique codes (e.g. DA/OP/YYYY/MM/00001).',
    bullets: [
      ['Convert or Add Directly', 'Convert an enquiry via Convert to Opportunity (showing enquiry summary + required Course, optional Discount & Fee Note) or click + Add Opportunity directly.'],
      ['Filters & Views', 'Filter by Course, Status, Assignee, or search term; switch between Cards and Table views, and export to Excel.'],
      ['Source Lead Link', 'Opportunities converted from an enquiry display the clickable Source Lead code to open the Lead Quick Preview drawer.'],
      ['Opportunity Detail Workspace', 'Click More Details → in Opportunity Preview to access Activities, Fee Management, Books, Emails, and Scheduled Emails tabs.'],
    ],
  },
  {
    num: 8,
    title: 'Fee Management (Inside Opportunity)',
    path: '/opportunities/[id]#tab=fees',
    intro: 'Track course fees, discounts, and multi-installment payments per opportunity. Controlled by the "Fee Management" role permission.',
    bullets: [
      ['Fee & Discount Setup', 'Auto-populates Course Fee from the selected course. Before the first installment is recorded, authorized users can edit Fee, Discount, and Fee Note (locked once the first payment is added).'],
      ['Add Payment Installments', 'Click + Add Payment to record Amount (with Pay Full Balance shortcut), Mode (UPI, Online, Cash, Card, Bank Transfer), Payment Date, Next Installment Date (required when balance remains), Reference No., and Notes.'],
      ['Auto Completion', 'Once Remaining Balance reaches ₹0, the Add Payment button automatically locks and displays "Full Fee Completed".'],
    ],
  },
  {
    num: 9,
    title: 'Courses & Book Master',
    path: '/courses  |  /books',
    intro: 'Configure your academic catalog and course-wise study materials.',
    bullets: [
      ['Courses (/courses)', 'Add and manage Course Name, Batch, Mode (Online / Offline / Combine), Start–End Dates, Fees, and Description with Added/Updated audit logs.'],
      ['Book Master (/books)', 'Select a Course and add one or multiple books at once (Book Name, Author, ISBN, Description). Includes Course & Search filters and Excel export.'],
      ['Dynamic Books Tab', 'Every Opportunity with an assigned course gets a Books tab that dynamically lists all books under that course—including books added later—with Mark Provided / Mark Not Provided tracking.'],
    ],
  },
  {
    num: 10,
    title: 'Payments & Pending Amount Reports',
    path: '/payments  |  /reports/pending-fees',
    intro: 'Monitor collected fee installments, outstanding balances, and automated reminder alerts.',
    bullets: [
      ['Payments (/payments)', 'Filter all recorded installments by Date Range, Course, Payment Mode, and Customer Name/Mobile, and export to Excel.'],
      ['Pending Fees Report (/reports/pending-fees)', 'View all opportunities with remaining fee > 0, filtered by Course and Customer Name/Mobile, with Assigned, Paid, and Pending totals.'],
      ['Automated Due Alerts', 'Users with Daily Report enabled receive a separate Upcoming Fee Installments email + Excel attachment for dues within the configured reminder days (excluding customers who already paid).'],
    ],
  },
  {
    num: 11,
    title: 'Communication: WhatsApp, Emails & Call Logs',
    path: '/whatsapp-web-api  |  /email-logs  |  /calling/logs',
    intro: 'Centralize customer conversations across WhatsApp, Email, and Phone Calls.',
    bullets: [
      ['WhatsApp & Groups', 'Message leads directly, use templates, and create WhatsApp groups. Admin/Super Admin see all groups; other roles see only groups they created.'],
      ['Email Logs & Scheduled Emails', 'Track sent/received email threads, send templated emails, and schedule future emails (automatically sent by the background cron).'],
      ['Call Logs', 'Review incoming/outgoing call history, duration, call summaries, and audio recordings, with Excel export and Unknown Number Enquiry Capture.'],
      ['Contacts & Templates', 'Manage AI/WhatsApp contacts, Call Pitches, WhatsApp Templates, and Email Templates.'],
    ],
  },
  {
    num: 12,
    title: 'Mobile App & Phone Setup',
    path: '/mobile-app',
    intro: 'Install the Android companion app via QR code and configure required phone permissions for seamless SIM calling and recording sync.',
    bullets: [
      ['Android Phone Settings', 'Enable Auto Call Recording, grant Phone / Call Logs / Contacts / Microphone / Storage / Notifications permissions, set Battery to Unrestricted + Auto-Start, and allow Unknown Sources.'],
      ['Inside Mobile App', 'Scan Bind Phone (QR) from the CRM header, select your active SIM & recording folder, and keep SIM Bridge / Sync toggled ON.'],
    ],
  },
];

export default function UserGuidePage() {
  const { companySettings } = useApp();
  const [search, setSearch] = useState('');

  const companyName = companySettings?.company_name || 'Dnyandeep Academy CRM';

  const filteredSections = SECTIONS.filter((sec) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const text = [
      sec.title,
      sec.intro,
      sec.path || '',
      sec.tip || '',
      ...(sec.bullets || []).flat(),
      ...(sec.cards || []).flatMap((c) => [c.heading, ...c.items.flat()]),
    ]
      .join(' ')
      .toLowerCase();
    return text.includes(q);
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0A0A0A] p-4 sm:p-8 print:bg-white print:p-0">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Action Bar (hidden when printing) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user guide modules or features..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex items-center gap-2.5">
            <a
              href="/Dnyandeep-Academy-CRM-User-Guide.pdf"
              download="Dnyandeep-Academy-CRM-User-Guide.pdf"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download PDF
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
          </div>
        </div>

        {/* Hero Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-blue-900 to-blue-700 text-white p-7 sm:p-9 shadow-lg print:shadow-none">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold uppercase tracking-widest mb-3">
            <BookOpenCheck className="w-3.5 h-3.5" />
            Customer Relationship Management
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {companyName} — Complete User Guide
          </h1>
          <p className="text-sm text-blue-100 mt-2 max-w-2xl leading-relaxed">
            A clean walkthrough for navigating every CRM module—from capturing enquiries and unknown calls to managing opportunities, courses, books, fee installments, communication, and system administration.
          </p>
        </div>

        {/* Sections */}
        <div className="space-y-6">
          {filteredSections.map((sec) => (
            <section
              key={sec.num}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4 break-inside-avoid print:shadow-none print:border-slate-300"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                    {sec.num}
                  </span>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">{sec.title}</h2>
                </div>
                {sec.path && (
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                    {sec.path}
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{sec.intro}</p>

              {/* Two-column summary cards (Section 1) */}
              {sec.cards && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {sec.cards.map((card) => (
                    <div
                      key={card.heading}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2.5"
                    >
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                        {card.heading}
                      </h3>
                      <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4 leading-relaxed">
                        {card.items.map(([label, desc]) => (
                          <li key={label}>
                            <strong className="text-slate-800 dark:text-slate-100">{label}:</strong> {desc}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              {/* 4-stage pipeline cards (Section 6) */}
              {sec.stages && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {sec.stages.map((st) => (
                    <div
                      key={st.stage}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 border-t-2 border-t-blue-600 p-3 bg-slate-50/50 dark:bg-slate-800/30"
                    >
                      <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">{st.stage}</div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{st.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{st.sub}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Bullet points */}
              {sec.bullets && (
                <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 list-disc pl-5 leading-relaxed">
                  {sec.bullets.map(([label, desc]) => (
                    <li key={label}>
                      <strong className="text-slate-800 dark:text-slate-100">{label}:</strong> {desc}
                    </li>
                  ))}
                </ul>
              )}

              {/* Tip callout */}
              {sec.tip && (
                <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 px-4 py-3 text-xs text-blue-900 dark:text-blue-200">
                  <strong>Tip:</strong> {sec.tip}
                </div>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

