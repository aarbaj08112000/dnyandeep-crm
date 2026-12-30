'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import * as XLSX from 'xlsx';
import {
  BookMarked,
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  Download,
  X,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';
import { Card, CardContent } from '@/components/Card';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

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

const emptyBookRow = () => ({ book_name: '', author: '', isbn: '', description: '' });

export default function BookMasterPage() {
  const { showToast, user, permissions } = useApp();
  const isSuperAdmin = String(user?.role || '').toLowerCase().trim().replace(/\s+/g, '_') === 'super_admin';
  const bookPerm = permissions?.find((p) => p.menu_path === '/books' || p.menu_name === 'Book Master');
  const canAddBook = isSuperAdmin ? true : Boolean(bookPerm?.can_add);
  const canUpdateBook = isSuperAdmin ? true : Boolean(bookPerm?.can_update);
  const canDeleteBook = isSuperAdmin ? true : Boolean(bookPerm?.can_delete);
  const [books, setBooks] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [courseFilter, setCourseFilter] = useState('');
  const [search, setSearch] = useState('');
  const [mounted, setMounted] = useState(false);

  // Add multiple books for one course drawer
  const [addOpen, setAddOpen] = useState(false);
  const [addCourseId, setAddCourseId] = useState('');
  const [bookRows, setBookRows] = useState([emptyBookRow()]);
  const [addErrors, setAddErrors] = useState({});
  const [savingAdd, setSavingAdd] = useState(false);

  // Edit single book drawer
  const [editingBook, setEditingBook] = useState(null);
  const [editForm, setEditForm] = useState({ course_id: '', book_name: '', author: '', isbn: '', description: '' });
  const [editErrors, setEditErrors] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setMounted(true);
    fetch('/api/courses')
      .then((r) => r.json())
      .then((d) => setCourses(d.courses || []))
      .catch(() => {});
  }, []);

  const fetchBooks = useCallback(async () => {
    try {
      setLoading(true);
      const q = new URLSearchParams();
      if (courseFilter) q.append('courseId', courseFilter);
      if (search.trim()) q.append('search', search.trim());
      const res = await fetch(`/api/books?${q.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setBooks(data.books || []);
      } else {
        showToast(data.error || 'Failed to load books', 'error');
      }
    } catch {
      showToast('Error loading books', 'error');
    } finally {
      setLoading(false);
    }
  }, [courseFilter, search, showToast]);

  useEffect(() => {
    const t = setTimeout(fetchBooks, 250);
    return () => clearTimeout(t);
  }, [fetchBooks]);

  const openAddDrawer = () => {
    setAddCourseId(courseFilter || '');
    setBookRows([emptyBookRow()]);
    setAddErrors({});
    setAddOpen(true);
  };

  const handleSaveAdd = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!addCourseId) errs.course_id = 'Please select a Course';
    const hasEmptyName = bookRows.some((r) => !r.book_name.trim());
    if (hasEmptyName) errs.books = 'Please enter Book Name for all rows';
    if (Object.keys(errs).length > 0) {
      setAddErrors(errs);
      return;
    }

    setSavingAdd(true);
    try {
      const res = await fetch('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          course_id: addCourseId,
          books: bookRows,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add books');

      showToast(data.message || 'Books added successfully', 'success');
      setAddOpen(false);
      fetchBooks();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingAdd(false);
    }
  };

  const openEditDrawer = (book) => {
    setEditingBook(book);
    setEditForm({
      course_id: String(book.course_id || ''),
      book_name: book.book_name || '',
      author: book.author || '',
      isbn: book.isbn || '',
      description: book.description || '',
    });
    setEditErrors({});
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!editForm.course_id) errs.course_id = 'Please select a Course';
    if (!editForm.book_name.trim()) errs.book_name = 'Book name is required';
    if (Object.keys(errs).length > 0) {
      setEditErrors(errs);
      return;
    }

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/books/${editingBook.book_id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update book');

      showToast('Book updated successfully', 'success');
      setEditingBook(null);
      fetchBooks();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/books/${deleteTarget.book_id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete book');
      showToast('Book deleted successfully', 'success');
      setDeleteTarget(null);
      fetchBooks();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = () => {
    const rows = books.map((b) => ({
      'Book Name': b.book_name || '',
      Course: b.course_name || '',
      Batch: b.course_batch || '',
      Author: b.author || '',
      ISBN: b.isbn || '',
      Description: b.description || '',
      'Added By': b.added_by_name || '',
      'Added Date': formatDateTimeDisplay(b.added_date),
      'Updated By': b.updated_by_name || '',
      'Updated Date': formatDateTimeDisplay(b.updated_date),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Book Master');
    XLSX.writeFile(wb, `book_master_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="p-6 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <BookMarked className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              MANAGEMENT / BOOK MASTER
            </p>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Book Master</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Manage course-wise books, export lists, and track distribution in opportunities.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            disabled={loading || books.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            Export Excel
          </button>
          {canAddBook && (
            <button
              type="button"
              onClick={openAddDrawer}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Books
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Course</label>
              <select
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="">All Courses</option>
                {courses.map((c) => (
                  <option key={c.course_id} value={c.course_id}>
                    {c.course_name}{c.batch ? ` (${c.batch})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Search Book / Author / ISBN</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by book name, author, ISBN, or course..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
                {(courseFilter || search) && (
                  <button
                    type="button"
                    onClick={() => { setCourseFilter(''); setSearch(''); }}
                    className="px-3 py-2 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> Clear
                  </button>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Books Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 border-b border-slate-100 dark:border-slate-700">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Book Name</th>
                <th className="px-5 py-3.5 font-semibold">Course</th>
                <th className="px-5 py-3.5 font-semibold">Author / ISBN</th>
                <th className="px-5 py-3.5 font-semibold">Added By / Date</th>
                <th className="px-5 py-3.5 font-semibold">Updated By / Date</th>
                <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" />
                  </td>
                </tr>
              ) : books.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-500">
                    No books found. Click &quot;Add Books&quot; to add books for a course.
                  </td>
                </tr>
              ) : (
                books.map((book) => (
                  <tr key={book.book_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{book.book_name}</div>
                      {book.description && (
                        <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1 max-w-xs">{book.description}</div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold">
                        <BookOpen className="w-3 h-3" />
                        {book.course_name || '-'}
                        {book.course_batch ? ` (${book.course_batch})` : ''}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      <div>{book.author || '-'}</div>
                      {book.isbn && <div className="text-[11px] text-slate-400">ISBN: {book.isbn}</div>}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-700 dark:text-slate-200">{book.added_by_name || '-'}</div>
                      <div className="text-[11px] text-slate-400">{formatDateTimeDisplay(book.added_date)}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-700 dark:text-slate-200">{book.updated_by_name || '-'}</div>
                      <div className="text-[11px] text-slate-400">{formatDateTimeDisplay(book.updated_date)}</div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canUpdateBook && (
                          <button
                            type="button"
                            onClick={() => openEditDrawer(book)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                            title="Edit Book"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {canDeleteBook && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(book)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete Book"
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

      {/* Add Books Drawer (Multiple books for 1 course at a time) */}
      {mounted && addOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex justify-end overflow-hidden">
          <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]" onClick={() => setAddOpen(false)} />
          <div className="relative w-full max-w-[540px] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center">
                  <BookMarked className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Add Course Books</h3>
                  <p className="text-xs text-slate-500">Add one or multiple books for a course</p>
                </div>
              </div>
              <button type="button" onClick={() => setAddOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form noValidate onSubmit={handleSaveAdd} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Course <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={addCourseId}
                    onChange={(e) => {
                      setAddCourseId(e.target.value);
                      setAddErrors((p) => ({ ...p, course_id: undefined }));
                    }}
                    className={cn(
                      'w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-950 text-xs font-medium',
                      addErrors.course_id ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                    )}
                  >
                    <option value="">Select Course...</option>
                    {courses.map((c) => (
                      <option key={c.course_id} value={String(c.course_id)}>
                        {c.course_name}{c.batch ? ` (${c.batch})` : ''}
                      </option>
                    ))}
                  </select>
                  {addErrors.course_id && (
                    <p className="text-[11px] text-rose-500 font-semibold">{addErrors.course_id}</p>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Books <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setBookRows((p) => [...p, emptyBookRow()])}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Another Book
                    </button>
                  </div>

                  {addErrors.books && (
                    <p className="text-[11px] text-rose-500 font-semibold">{addErrors.books}</p>
                  )}

                  {bookRows.map((row, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-3 bg-slate-50/60 dark:bg-slate-800/30"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase text-slate-400">Book #{idx + 1}</span>
                        {bookRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setBookRows((p) => p.filter((_, i) => i !== idx))}
                            className="text-rose-500 hover:text-rose-700 text-[11px] font-semibold cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        <input
                          type="text"
                          value={row.book_name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBookRows((p) => p.map((r, i) => (i === idx ? { ...r, book_name: val } : r)));
                            setAddErrors((p) => ({ ...p, books: undefined }));
                          }}
                          placeholder="Book Name *"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={row.author}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBookRows((p) => p.map((r, i) => (i === idx ? { ...r, author: val } : r)));
                          }}
                          placeholder="Author (optional)"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                        />
                        <input
                          type="text"
                          value={row.isbn}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBookRows((p) => p.map((r, i) => (i === idx ? { ...r, isbn: val } : r)));
                          }}
                          placeholder="ISBN / Code (optional)"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                        />
                      </div>

                      <input
                        type="text"
                        value={row.description}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBookRows((p) => p.map((r, i) => (i === idx ? { ...r, description: val } : r)));
                        }}
                        placeholder="Short description (optional)"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAdd}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-70 cursor-pointer"
                >
                  {savingAdd && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Books ({bookRows.length})
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Edit Book Drawer */}
      {mounted && editingBook && createPortal(
        <div className="fixed inset-0 z-[9999] flex justify-end overflow-hidden">
          <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]" onClick={() => setEditingBook(null)} />
          <div className="relative w-full max-w-[460px] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <BookMarked className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Edit Book</h3>
                  <p className="text-xs text-slate-500">Update book details</p>
                </div>
              </div>
              <button type="button" onClick={() => setEditingBook(null)} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form noValidate onSubmit={handleSaveEdit} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Course <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={editForm.course_id}
                    onChange={(e) => {
                      setEditForm((p) => ({ ...p, course_id: e.target.value }));
                      setEditErrors((p) => ({ ...p, course_id: undefined }));
                    }}
                    className={cn(
                      'w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-950 text-xs font-medium',
                      editErrors.course_id ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                    )}
                  >
                    <option value="">Select Course...</option>
                    {courses.map((c) => (
                      <option key={c.course_id} value={String(c.course_id)}>
                        {c.course_name}{c.batch ? ` (${c.batch})` : ''}
                      </option>
                    ))}
                  </select>
                  {editErrors.course_id && (
                    <p className="text-[11px] text-rose-500 font-semibold">{editErrors.course_id}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Book Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={editForm.book_name}
                    onChange={(e) => {
                      setEditForm((p) => ({ ...p, book_name: e.target.value }));
                      setEditErrors((p) => ({ ...p, book_name: undefined }));
                    }}
                    className={cn(
                      'w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-950 text-xs font-medium',
                      editErrors.book_name ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                    )}
                  />
                  {editErrors.book_name && (
                    <p className="text-[11px] text-rose-500 font-semibold">{editErrors.book_name}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Author</label>
                  <input
                    type="text"
                    value={editForm.author}
                    onChange={(e) => setEditForm((p) => ({ ...p, author: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">ISBN / Code</label>
                  <input
                    type="text"
                    value={editForm.isbn}
                    onChange={(e) => setEditForm((p) => ({ ...p, isbn: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Description</label>
                  <textarea
                    rows={3}
                    value={editForm.description}
                    onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                  />
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingBook(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-70 cursor-pointer"
                >
                  {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Update Book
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
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-bold text-slate-900 dark:text-slate-100">Delete Book</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Are you sure you want to delete <span className="font-semibold">{deleteTarget.book_name}</span>?
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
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
        </div>,
        document.body
      )}
    </div>
  );
}

