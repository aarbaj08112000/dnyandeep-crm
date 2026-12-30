'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  Calendar,
  IndianRupee,
  X,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import { Card, CardContent } from '@/components/Card';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

function formatDateDisplay(val) {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTimeDisplay(val) {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toInputDate(val) {
  if (!val) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(String(val))) return String(val).slice(0, 10);
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default function CoursesPage() {
  const { showToast, user, permissions } = useApp();
  const isSuperAdmin = String(user?.role || '').toLowerCase().trim().replace(/\s+/g, '_') === 'super_admin';
  const coursePerm = permissions?.find((p) => p.menu_path === '/courses' || p.menu_name === 'Courses');
  const canAddCourse = isSuperAdmin ? true : Boolean(coursePerm?.can_add);
  const canUpdateCourse = isSuperAdmin ? true : Boolean(coursePerm?.can_update);
  const canDeleteCourse = isSuperAdmin ? true : Boolean(coursePerm?.can_delete);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  const [form, setForm] = useState({
    course_name: '',
    batch: '',
    mode: 'Online',
    start_date: '',
    end_date: '',
    one_time_fee: '',
    installment_fee: '',
    description: '',
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchCourses = useCallback(async () => {
    try {
      setLoading(true);
      const q = new URLSearchParams();
      if (search.trim()) q.append('search', search.trim());
      const res = await fetch(`/api/courses?${q.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setCourses(data.courses || []);
      } else {
        showToast(data.error || 'Failed to load courses', 'error');
      }
    } catch {
      showToast('Error loading courses', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCourses();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchCourses]);

  const openAddDrawer = () => {
    setEditingCourse(null);
    setFormErrors({});
    setForm({ course_name: '', batch: '', mode: 'Online', start_date: '', end_date: '', one_time_fee: '', installment_fee: '', description: '' });
    setDrawerOpen(true);
  };

  const openEditDrawer = (course) => {
    setEditingCourse(course);
    setFormErrors({});
    const fallbackFee = course.fees !== null && course.fees !== undefined ? String(course.fees) : '';
    setForm({
      course_name: course.course_name || '',
      batch: course.batch || '',
      mode: course.mode || 'Online',
      start_date: toInputDate(course.start_date),
      end_date: toInputDate(course.end_date),
      one_time_fee: course.one_time_fee !== null && course.one_time_fee !== undefined ? String(course.one_time_fee) : fallbackFee,
      installment_fee: course.installment_fee !== null && course.installment_fee !== undefined ? String(course.installment_fee) : fallbackFee,
      description: course.description || '',
    });
    setDrawerOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.course_name.trim()) {
      errs.course_name = 'Course name is required';
    }
    if (form.one_time_fee === '' || Number.isNaN(Number(form.one_time_fee)) || Number(form.one_time_fee) < 0) {
      errs.one_time_fee = 'One-Time Fee is required';
    }
    if (form.installment_fee === '' || Number.isNaN(Number(form.installment_fee)) || Number(form.installment_fee) < 0) {
      errs.installment_fee = 'Installment Fee is required';
    }
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      errs.end_date = 'End date must be after start date';
    }
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }
    setFormErrors({});
    setSaving(true);
    try {
      const url = editingCourse ? `/api/courses/${editingCourse.course_id}` : '/api/courses';
      const method = editingCourse ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save course');

      showToast(editingCourse ? 'Course updated successfully' : 'Course added successfully', 'success');
      setDrawerOpen(false);
      fetchCourses();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/courses/${deleteTarget.course_id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete course');
      showToast('Course deleted successfully', 'success');
      setDeleteTarget(null);
      fetchCourses();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Courses</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Manage courses, batches, time periods, and fees.
            </p>
          </div>
        </div>
        {canAddCourse && (
          <button
            type="button"
            onClick={openAddDrawer}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Course
          </button>
        )}
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by course name or batch..."
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </CardContent>
      </Card>

      {/* Courses Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-700">
              <tr>
                <th className="px-6 py-3.5 font-semibold">Course</th>
                <th className="px-6 py-3.5 font-semibold">Batch</th>
                <th className="px-6 py-3.5 font-semibold">Mode</th>
                <th className="px-6 py-3.5 font-semibold">Time Period (Start - End)</th>
                <th className="px-6 py-3.5 font-semibold">Fees</th>
                <th className="px-6 py-3.5 font-semibold">Added By / Date</th>
                <th className="px-6 py-3.5 font-semibold">Updated By / Date</th>
                <th className="px-6 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto" />
                  </td>
                </tr>
              ) : courses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-500">
                    No courses found. Click &quot;Add Course&quot; to create one.
                  </td>
                </tr>
              ) : (
                courses.map((course) => (
                  <tr key={course.course_id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">
                        {course.course_name}
                      </div>
                      {course.description && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1 max-w-xs">
                          {course.description}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                      {course.batch ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium">
                          <Layers className="w-3 h-3 text-indigo-500" />
                          {course.batch}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        'px-2.5 py-0.5 rounded-full text-xs font-semibold border',
                        course.mode === 'Online'
                          ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800'
                          : course.mode === 'Offline'
                          ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                          : 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800'
                      )}>
                        {course.mode || 'Online'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600 dark:text-slate-300">
                      {course.start_date || course.end_date ? (
                        <div className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {formatDateDisplay(course.start_date)} — {formatDateDisplay(course.end_date)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs">
                      <div className="space-y-1">
                        <div className="font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                          <span className="text-[10px] uppercase text-slate-400 font-bold">One-Time:</span>
                          <IndianRupee className="w-3 h-3" />
                          {Number(course.one_time_fee ?? course.fees ?? 0).toLocaleString('en-IN')}
                        </div>
                        <div className="font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                          <span className="text-[10px] uppercase text-slate-400 font-bold">Installment:</span>
                          <IndianRupee className="w-3 h-3" />
                          {Number(course.installment_fee ?? course.fees ?? 0).toLocaleString('en-IN')}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600 dark:text-slate-300">
                      <div className="font-medium text-slate-700 dark:text-slate-200">
                        {course.added_by_name || '-'}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {formatDateTimeDisplay(course.added_date)}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600 dark:text-slate-300">
                      <div className="font-medium text-slate-700 dark:text-slate-200">
                        {course.updated_by_name || '-'}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {formatDateTimeDisplay(course.updated_date)}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {canUpdateCourse && (
                          <button
                            type="button"
                            onClick={() => openEditDrawer(course)}
                            className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                            title="Edit Course"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {canDeleteCourse && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(course)}
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title="Delete Course"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add / Edit Course Drawer */}
      {mounted && drawerOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex justify-end overflow-hidden">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] animate-in fade-in duration-200"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-full max-w-[460px] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {editingCourse ? 'Edit Course' : 'Add Course'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {editingCourse ? 'Update course batch & fee details' : 'Create a new course'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form noValidate onSubmit={handleSave} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Course Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.course_name}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, course_name: e.target.value }));
                      setFormErrors((p) => ({ ...p, course_name: undefined }));
                    }}
                    placeholder="e.g. Full Stack Web Development"
                    className={cn(
                      'w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-500',
                      formErrors.course_name ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                    )}
                  />
                  {formErrors.course_name && (
                    <p className="text-[11px] text-rose-500 font-semibold">{formErrors.course_name}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Batch
                  </label>
                  <input
                    type="text"
                    value={form.batch}
                    onChange={(e) => setForm((p) => ({ ...p, batch: e.target.value }))}
                    placeholder="e.g. Morning Batch A / Jan 2027"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {['Online', 'Offline', 'Combine'].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, mode: m }))}
                        className={cn(
                          'py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer',
                          form.mode === m
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={form.start_date}
                      onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={form.end_date}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, end_date: e.target.value }));
                        setFormErrors((p) => ({ ...p, end_date: undefined }));
                      }}
                      className={cn(
                        'w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-500',
                        formErrors.end_date ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                      )}
                    />
                    {formErrors.end_date && (
                      <p className="text-[11px] text-rose-500 font-semibold">{formErrors.end_date}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      One-Time Fee (₹) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.one_time_fee}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, one_time_fee: e.target.value }));
                        setFormErrors((p) => ({ ...p, one_time_fee: undefined }));
                      }}
                      placeholder="e.g. 22000"
                      className={cn(
                        'w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none',
                        formErrors.one_time_fee ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                      )}
                    />
                    {formErrors.one_time_fee && (
                      <p className="text-[11px] text-rose-500 font-semibold">{formErrors.one_time_fee}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Installment Fee (₹) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.installment_fee}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, installment_fee: e.target.value }));
                        setFormErrors((p) => ({ ...p, installment_fee: undefined }));
                      }}
                      placeholder="e.g. 25000"
                      className={cn(
                        'w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none',
                        formErrors.installment_fee ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                      )}
                    />
                    {formErrors.installment_fee && (
                      <p className="text-[11px] text-rose-500 font-semibold">{formErrors.installment_fee}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Enter course syllabus or description..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-500 resize-y"
                  />
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-70 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingCourse ? 'Update Course' : 'Save Course'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Delete Confirmation Modal */}
      {mounted && deleteTarget && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100">Delete Course</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Are you sure you want to delete <span className="font-semibold">{deleteTarget.course_name}</span>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-70 cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

