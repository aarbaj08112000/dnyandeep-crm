'use client';
// Force refresh: 2026-05-12T00:30:00

import { useState, useRef } from 'react';
import { Upload, FileSpreadsheet, Loader2, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

export default function ExcelUpload() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef(null);
  const { showToast, showLoader } = useApp();

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    showLoader(true);

    try {
      const XLSX = (await import('xlsx')).default || (await import('xlsx'));
      const reader = new FileReader();
      
      reader.onload = (event) => {
        try {
          const arrayBuffer = event.target?.result;
          const wb = XLSX.read(arrayBuffer, { type: 'array' });
          const wsname = wb.SheetNames[0];
          const ws = wb.Sheets[wsname];
          const jsonData = XLSX.utils.sheet_to_json(ws);

          const normalizeMobileNumber = (raw) => {
            const digits = String(raw || '').replace(/\D/g, '');
            if (!digits) return '';
            if (digits.length === 10) return `91${digits}`;
            if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
            if (digits.startsWith('91') && digits.length >= 12) return digits;
            return digits.length > 10 ? `91${digits.slice(-10)}` : digits;
          };

          const normalized = jsonData.map(row => {
            const rawMobile = row['Mobile Number'] || row.Mobile || row.mobile || row.mobile_number || '';
            const normalizedMobile = normalizeMobileNumber(rawMobile);
            return {
              name: row.Name || row.name || '',
              contact_person: row['Contact Person'] || row.contact_person || '',
              mobile_number: normalizedMobile,
              email: row.Email || row.email || '',
              address: row.Address || row.address || '',
              comment: row.Comment || row.comment || '',
              type: row.Type || row.type || 'Other',
              lead_source: row.Source || row.source || row['Lead Source'] || row.lead_source || 'Direct',
              sales_person: String(row['Sales Person'] || row.Salesperson || row.sales_person || row.salesperson || '').trim(),
              msg_sent: 'No',
              status: 'Pending'
            };
          }).filter(row => row.name && row.mobile_number.replace(/\D/g, '').length >= 10);

          if (normalized.length === 0) {
            throw new Error('No valid enquiries found. Check headers (Name, Mobile Number).');
          }

          setData(normalized);
          showToast(`Found ${normalized.length} enquiries!`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setLoading(false);
          showLoader(false);
        }
      };
      reader.readAsArrayBuffer(file);
    } catch (err) {
      showToast('Error processing file', 'error');
      setLoading(false);
      showLoader(false);
    }
  };

  const handleImport = async () => {
    setLoading(true);
    showLoader(true);
    try {
      const response = await fetch('/api/enquiries/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || 'Failed to import data');
      }

      showToast('Import successful!', 'success');
      setData([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
      showLoader(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {data.length === 0 ? (
        <div 
          onClick={() => fileInputRef.current?.click()}
          className="border-4 border-dashed border-slate-100 rounded-[2rem] p-20 text-center hover:border-blue-400 hover:bg-blue-50/30 transition-all group cursor-pointer"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileUpload}
            className="hidden"
          />
          <div className="flex flex-col items-center gap-6">
            <div className="w-24 h-24 bg-blue-600 text-white rounded-3xl shadow-xl shadow-blue-600/20 flex items-center justify-center group-hover:rotate-6 transition-transform">
              <Upload className="w-12 h-12" />
            </div>
            <div>
              <p className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">Drop your Excel here</p>
              <p className="text-sm text-slate-400 font-bold uppercase tracking-widest mt-2 italic">Support: .xlsx, .xls, .csv</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 p-6 rounded-2xl border border-slate-100">
            <h4 className="font-black text-slate-800 dark:text-slate-100 flex items-center gap-3 text-lg tracking-tight">
              <FileSpreadsheet className="w-6 h-6 text-blue-600" />
              Previewing {data.length} Enquiries
            </h4>
            <button 
              onClick={() => { setData([]); if (fileInputRef.current) fileInputRef.current.value = ''; }}
              className="text-slate-400 hover:text-rose-500 flex items-center gap-2 font-black text-xs uppercase tracking-widest transition-colors"
            >
              <X className="w-5 h-5" /> DISCARD
            </button>
          </div>

          <div className="max-h-[400px] overflow-auto border-2 border-slate-50 rounded-2xl shadow-inner bg-slate-50 dark:bg-slate-800/30">
            <table className="w-full text-left text-sm">
              <thead className="bg-white dark:bg-slate-900 border-b border-slate-100 sticky top-0 z-10">
                <tr>
                  <th className="px-6 py-4 font-black text-slate-400 uppercase tracking-widest text-[10px]">#</th>
                  <th className="px-6 py-4 font-black text-slate-800 dark:text-slate-100">NAME</th>
                  <th className="px-6 py-4 font-black text-slate-800 dark:text-slate-100 text-center">MOBILE</th>
                  <th className="px-6 py-4 font-black text-slate-800 dark:text-slate-100">TYPE</th>
                  <th className="px-6 py-4 font-black text-slate-800 dark:text-slate-100">SALES PERSON</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {data.map((row, i) => (
                  <tr key={i} className="hover:bg-white dark:bg-slate-900 transition-colors">
                    <td className="px-6 py-4 text-slate-300 font-mono text-xs">{i + 1}</td>
                    <td className="px-6 py-4 text-slate-900 font-bold">{row.name}</td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300 text-center font-mono">{row.mobile_number}</td>
                    <td className="px-6 py-4">
                      <span className="px-3 py-1 bg-slate-100 rounded-lg text-[10px] font-black uppercase tracking-wider text-slate-500">{row.type}</span>
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300 text-xs">
                      {row.sales_person || <span className="text-slate-400">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleImport}
              disabled={loading}
              className="px-6 py-2.5 bg-emerald-600 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-md shadow-emerald-600/20 hover:bg-emerald-500 transition-all inline-flex items-center justify-center gap-2 disabled:opacity-70 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "FINALIZE IMPORT"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
