import { useMemo, useState } from 'react';
import { Download, FileText, Printer, X } from 'lucide-react';
import { EquipmentRecord } from '../types/equipment';
import { evaluateRecord, formatDisplayDate } from '../utils/dateParser';
import { exportRecordsToPdf } from '../utils/pdfExport';

interface PdfPreviewModalProps {
  isOpen: boolean;
  sheetName: string;
  records: EquipmentRecord[];
  filterLabel: string;
  searchQuery: string;
  warningDays: number;
  onClose: () => void;
  onDownloaded: (filename: string) => void;
  onError: (msg: string) => void;
}

export function PdfPreviewModal({
  isOpen,
  sheetName,
  records,
  filterLabel,
  searchQuery,
  warningDays,
  onClose,
  onDownloaded,
  onError,
}: PdfPreviewModalProps) {
  const [downloading, setDownloading] = useState(false);

  const summary = useMemo(() => {
    let expired = 0;
    let expiring = 0;
    let valid = 0;
    const rows = records.map((rec, idx) => {
      const ev = evaluateRecord(rec, warningDays);
      if (ev.overallStatus === 'expired') expired++;
      else if (ev.overallStatus === 'expiring') expiring++;
      else if (ev.overallStatus === 'valid') valid++;
      return { rec, ev, idx };
    });
    return { expired, expiring, valid, rows };
  }, [records, warningDays]);

  if (!isOpen) return null;

  const handleDownloadPdf = () => {
    setDownloading(true);
    try {
      const filename = exportRecordsToPdf({
        sheetName,
        records,
        filterLabel,
        searchQuery,
        warningDays,
      });
      onDownloaded(filename);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not generate PDF file.');
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const now = new Date();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 px-5 py-4 print:hidden">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-500/35 bg-red-500/15 text-red-300">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="pdf-preview-title" className="text-base font-bold text-zinc-50">
                Landscape PDF Report Preview
              </h2>
              <p className="text-xs text-zinc-400">
                Verify your color-coded site compliance report before downloading or printing.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close PDF preview"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Printable Document Sheet Preview */}
        <div className="flex-1 overflow-auto bg-zinc-900/70 p-4 sm:p-6">
          <div className="mx-auto min-w-[780px] overflow-hidden rounded-xl border border-zinc-700 bg-white text-slate-900 shadow-2xl">
            {/* Dark Executive Report Header */}
            <div className="flex items-center justify-between gap-4 bg-slate-900 px-6 py-4 text-white">
              <div>
                <h3 className="font-display text-base font-bold tracking-tight">
                  EQUIPMENT &amp; EXPIRY MONITORING REPORT
                </h3>
                <p className="mt-1 text-xs text-slate-300">
                  Tab: <strong className="text-white">{sheetName}</strong> · Filter: {filterLabel}
                  {searchQuery ? ` · Search: "${searchQuery}"` : ''}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Generated: {formatDisplayDate(now)} {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Warning Window: {warningDays} Days
                </p>
              </div>

              <div className="flex items-center gap-2 font-mono tabular-nums">
                <div className="rounded-lg bg-slate-800 px-3 py-1.5 text-center">
                  <div className="text-sm font-bold text-white">{records.length}</div>
                  <div className="text-[9px] text-slate-300">TOTAL</div>
                </div>
                <div className="rounded-lg bg-red-900/90 px-3 py-1.5 text-center">
                  <div className="text-sm font-bold text-red-100">{summary.expired}</div>
                  <div className="text-[9px] text-red-200">EXPIRED</div>
                </div>
                <div className="rounded-lg bg-amber-900/90 px-3 py-1.5 text-center">
                  <div className="text-sm font-bold text-amber-100">{summary.expiring}</div>
                  <div className="text-[9px] text-amber-200">EXPIRING</div>
                </div>
                <div className="rounded-lg bg-emerald-900/90 px-3 py-1.5 text-center">
                  <div className="text-sm font-bold text-emerald-100">{summary.valid}</div>
                  <div className="text-[9px] text-emerald-200">VALID</div>
                </div>
              </div>
            </div>

            {/* Preview Table */}
            <div className="p-4">
              <table className="w-full border-collapse text-left text-[11px]">
                <thead>
                  <tr className="bg-zinc-900 text-zinc-100">
                    <th className="border border-slate-200 px-2 py-2 text-center">SR</th>
                    <th className="border border-slate-200 px-2 py-2">Equipment / Model</th>
                    <th className="border border-slate-200 px-2 py-2">Plate / Serial</th>
                    <th className="border border-slate-200 px-2 py-2">Operator / Phone</th>
                    <th className="border border-slate-200 px-2 py-2">Location</th>
                    <th className="border border-slate-200 px-2 py-2 text-center">Driving Lic.</th>
                    <th className="border border-slate-200 px-2 py-2 text-center">Eq. TUV</th>
                    <th className="border border-slate-200 px-2 py-2 text-center">Op. TUV</th>
                    <th className="border border-slate-200 px-2 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.rows.map(({ rec, ev, idx }) => {
                    const eqTuv = ev.checks.find((c) => c.fieldKey === 'equipmentTuvExpiry');
                    const opTuv = ev.checks.find((c) => c.fieldKey === 'operatorTuvExpiry');
                    const drvLic = ev.checks.find((c) => c.fieldKey === 'drivingLicenceExpiry');

                    const rowBg =
                      ev.overallStatus === 'expired'
                        ? 'bg-red-50'
                        : ev.overallStatus === 'expiring'
                        ? 'bg-amber-50'
                        : idx % 2 === 0
                        ? 'bg-white'
                        : 'bg-slate-50/70';

                    const badgeStyle =
                      ev.overallStatus === 'expired'
                        ? 'bg-red-100 text-red-800'
                        : ev.overallStatus === 'expiring'
                        ? 'bg-amber-100 text-amber-800'
                        : ev.overallStatus === 'valid'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-600';

                    return (
                      <tr key={rec.id} className={rowBg}>
                        <td className="border border-slate-200 px-2 py-1.5 text-center font-mono">
                          {rec.sr || String(idx + 1).padStart(2, '0')}
                        </td>
                        <td className="border border-slate-200 px-2 py-1.5">
                          <div className="font-semibold text-slate-900">{rec.equipmentType}</div>
                          <div className="text-[10px] text-slate-500">
                            {[rec.brand, rec.model].filter(Boolean).join(' ')}
                          </div>
                        </td>
                        <td className="border border-slate-200 px-2 py-1.5 font-mono font-semibold">
                          {rec.plateNo || '—'}
                        </td>
                        <td className="border border-slate-200 px-2 py-1.5">
                          <div className="font-medium">{rec.operatorName || '—'}</div>
                          <div className="font-mono text-[10px] text-slate-500">
                            {rec.contactNumber}
                          </div>
                        </td>
                        <td className="border border-slate-200 px-2 py-1.5">
                          <div>{rec.location || '—'}</div>
                          <div className="text-[10px] text-slate-500">{rec.shift}</div>
                        </td>
                        <td className="border border-slate-200 px-2 py-1.5 text-center font-mono">
                          {drvLic?.parsed.displayDate || '—'}
                        </td>
                        <td className="border border-slate-200 px-2 py-1.5 text-center font-mono">
                          {eqTuv?.parsed.displayDate || '—'}
                        </td>
                        <td className="border border-slate-200 px-2 py-1.5 text-center font-mono">
                          {opTuv?.parsed.displayDate || '—'}
                        </td>
                        <td className={`border border-slate-200 px-2 py-1.5 font-semibold ${badgeStyle}`}>
                          <div>
                            {ev.overallStatus === 'expired'
                              ? 'EXPIRED'
                              : ev.overallStatus === 'expiring'
                              ? 'EXPIRING SOON'
                              : ev.overallStatus === 'valid'
                              ? 'VALID'
                              : 'NOT SET'}
                          </div>
                          {ev.mostUrgent && ev.overallStatus !== 'valid' && (
                            <div className="text-[10px] font-normal">{ev.mostUrgent.message}</div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-950 px-5 py-3.5 print:hidden">
          <span className="text-xs text-zinc-400">
            Landscape A4 · Color-coded rows (Red = Expired, Amber = Expiring Soon)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 transition-colors"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print</span>
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-red-600 px-5 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-60 transition-colors"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{downloading ? 'Generating...' : 'Download PDF (.pdf)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
