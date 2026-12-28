'use client';

import { useState, useEffect, useCallback } from 'react';
import { BookMarked, CheckCircle2, Clock, Loader2, RefreshCcw } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

function formatShortDate(val) {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function BooksTab({ opportunity }) {
  const { showToast } = useApp();
  const oppId = opportunity?.opportunity_id || opportunity?.id;

  const [loading, setLoading] = useState(true);
  const [courseName, setCourseName] = useState('');
  const [courseBatch, setCourseBatch] = useState('');
  const [books, setBooks] = useState([]);
  const [togglingId, setTogglingId] = useState(null);

  const fetchBooks = useCallback(async () => {
    if (!oppId) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/opportunities/${oppId}/books`);
      const data = await res.json();
      if (res.ok) {
        setCourseName(data.course_name || '');
        setCourseBatch(data.course_batch || '');
        setBooks(data.books || []);
      }
    } catch (err) {
      console.error('Failed to load opportunity books:', err);
    } finally {
      setLoading(false);
    }
  }, [oppId]);

  useEffect(() => {
    fetchBooks();
  }, [fetchBooks]);

  const handleToggleProvided = async (book) => {
    const nextProvided = book.is_provided ? 0 : 1;
    setTogglingId(book.book_id);
    try {
      const res = await fetch(`/api/opportunities/${oppId}/books`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          book_id: book.book_id,
          is_provided: nextProvided,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update book status');

      showToast(
        nextProvided ? `"${book.book_name}" marked as Provided` : `"${book.book_name}" marked as Not Provided`,
        'success'
      );
      fetchBooks();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setTogglingId(null);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
      </div>
    );
  }

  const providedCount = books.filter((b) => Boolean(b.is_provided)).length;
  const pendingCount = books.length - providedCount;

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 col-span-2 md:col-span-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Assigned Course</div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
            {courseName || '-'}
            {courseBatch ? ` (${courseBatch})` : ''}
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Books</div>
          <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">{books.length}</div>
        </div>

        <div className="p-3.5 rounded-xl border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/30">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Provided</div>
          <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400 mt-1">{providedCount}</div>
        </div>

        <div className="p-3.5 rounded-xl border border-amber-100 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/30">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600">Pending</div>
          <div className="text-lg font-bold text-amber-700 dark:text-amber-400 mt-1">{pendingCount}</div>
        </div>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
          <BookMarked className="w-4 h-4 text-indigo-600" />
          Course Books List
        </div>
        <button
          type="button"
          onClick={fetchBooks}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCcw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Books Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3 font-semibold">#</th>
                <th className="px-4 py-3 font-semibold">Book Name</th>
                <th className="px-4 py-3 font-semibold">Author / ISBN</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Provided Date / By</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {books.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No books added under this course yet.
                  </td>
                </tr>
              ) : (
                books.map((book, idx) => {
                  const isProvided = Boolean(book.is_provided);
                  const isToggling = togglingId === book.book_id;
                  return (
                    <tr key={book.book_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-semibold text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800 dark:text-slate-100">{book.book_name}</div>
                        {book.description && (
                          <div className="text-[11px] text-slate-400 mt-0.5">{book.description}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        <div>{book.author || '-'}</div>
                        {book.isbn && <div className="text-[11px] text-slate-400">ISBN: {book.isbn}</div>}
                      </td>
                      <td className="px-4 py-3">
                        {isProvided ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[11px]">
                            <CheckCircle2 className="w-3 h-3" />
                            Provided
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold text-[11px]">
                            <Clock className="w-3 h-3" />
                            Not Provided
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {isProvided ? (
                          <div>
                            <div className="font-medium">{formatShortDate(book.provided_date)}</div>
                            {book.provided_by_name && (
                              <div className="text-[11px] text-slate-400">By {book.provided_by_name}</div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleToggleProvided(book)}
                          className={cn(
                            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60',
                            isProvided
                              ? 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200'
                              : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                          )}
                        >
                          {isToggling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          {isProvided ? 'Mark Not Provided' : 'Mark Provided'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

