'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Link2 } from 'lucide-react';

export default function NotFoundView({ pathOverride }) {
  const pathname = usePathname();
  const router = useRouter();
  const displayPath = pathOverride || pathname || '/';

  return (
    <div className="p-6 sm:p-10 flex items-center justify-center min-h-[75vh]">
      <div className="max-w-4xl w-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-8 sm:p-12 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        {/* Left Content */}
        <div className="space-y-4">
          <span className="inline-block px-2.5 py-1 rounded-md bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 text-[10px] font-extrabold uppercase tracking-wider">
            ERROR 404
          </span>

          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Oops...
            </h1>
            <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mt-1">
              Page not found
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
            The CRM page or module you requested could not be found. It may have been moved, or you might not have access to this route.
          </p>

          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-600 dark:text-slate-300">
              <Link2 className="w-3.5 h-3.5 text-slate-400" />
              {displayPath}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <span>Go to Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => router.back()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Go Back</span>
            </button>
          </div>
        </div>

        {/* Right Illustration */}
        <div className="flex flex-col items-center text-center">
          <div className="text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
            404
          </div>
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mt-1 mb-3">
            MODULE DISCONNECTED
          </div>
          <img
            src="/images/404-disconnected.jpg"
            alt="Module Disconnected 404"
            className="w-full max-w-[300px] h-auto object-contain rounded-xl"
          />
        </div>
      </div>
    </div>
  );
}

