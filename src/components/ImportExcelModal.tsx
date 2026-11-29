import React, { useRef, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import { ImportPreviewSheet } from '../types/equipment';
import { parseExcelFile } from '../utils/excelIO';

interface ImportExcelModalProps {
  isOpen: boolean;
  hasGoogleSheetsUrl: boolean;
  onClose: () => void;
  onConfirmImport: (
    sheets: ImportPreviewSheet[],
    mode: 'replace' | 'merge',
    pushToGoogleSheets: boolean
  ) => Promise<void>;
}

export function ImportExcelModal({
  isOpen,
  hasGoogleSheetsUrl,
  onClose,
  onConfirmImport,
}: ImportExcelModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [previewSheets, setPreviewSheets] = useState<ImportPreviewSheet[]>([]);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [pushRemote, setPushRemote] = useState(hasGoogleSheetsUrl);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setError('');
    setParsing(true);
    setFileName(file.name);
    try {
      const sheets = await parseExcelFile(file);
      if (sheets.length === 0) {
        setError('No readable worksheets were found in this file.');
        setPreviewSheets([]);
      } else {
        setPreviewSheets(sheets);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse Excel workbook.');
      setPreviewSheets([]);
    } finally {
      setParsing(false);
    }
  };

  const totalRows = previewSheets.reduce((acc, s) => acc + s.records.length, 0);

  const handleConfirm = async () => {
    if (previewSheets.length === 0) return;
    setImporting(true);
    setError('');
    try {
      await onConfirmImport(previewSheets, importMode, hasGoogleSheetsUrl && pushRemote);
      setPreviewSheets([]);
      setFileName('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import records.');
    } finally {
      setImporting(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0] || null;
    handleFileChange(dropped);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 id="import-modal-title" className="text-base font-bold text-zinc-50">
              Import Excel Workbook (.xlsx)
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Upload (01) EQUIPMENT DETAIL LIST_032349.xlsx to parse all tabs automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {/* Dropzone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/50 px-6 py-8 text-center hover:border-amber-500/50 hover:bg-zinc-900 transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
            />
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-950 text-amber-400">
              {parsing ? (
                <FileSpreadsheet className="h-6 w-6 animate-pulse" aria-hidden="true" />
              ) : (
                <Upload className="h-6 w-6" aria-hidden="true" />
              )}
            </span>
            <p className="mt-3 text-sm font-semibold text-zinc-100">
              {fileName || 'Drop your .xlsx workbook here or click to browse'}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              Auto-detects header rows, maps columns, and normalizes mixed expiry dates.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/35 px-4 py-3 text-xs text-red-200">
              {error}
            </div>
          )}

          {previewSheets.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-200">
                  Detected {previewSheets.length} tabs ({totalRows} total records)
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ready to import</span>
                </span>
              </div>

              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
                {previewSheets.map((s) => (
                  <div
                    key={s.name}
                    className="flex items-center justify-between gap-2 rounded-lg bg-zinc-950/70 px-3 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-zinc-200">{s.name}</span>
                    <span className="font-mono text-zinc-400 tabular-nums whitespace-nowrap">
                      {s.records.length} rows
                    </span>
                  </div>
                ))}
              </div>

              {/* Import Mode */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                    importMode === 'replace'
                      ? 'border-amber-500/50 bg-amber-500/10 text-amber-100'
                      : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="font-semibold">Replace matching sheets</div>
                  <div className="mt-0.5 text-[11px] opacity-80">
                    Overwrites tabs included in this file
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                    importMode === 'merge'
                      ? 'border-amber-500/50 bg-amber-500/10 text-amber-100'
                      : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="font-semibold">Append to existing</div>
                  <div className="mt-0.5 text-[11px] opacity-80">
                    Adds uploaded rows to current records
                  </div>
                </button>
              </div>

              {hasGoogleSheetsUrl && (
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/50 px-3.5 py-3 text-xs text-zinc-200">
                  <input
                    type="checkbox"
                    checked={pushRemote}
                    onChange={(e) => setPushRemote(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-700 accent-amber-500"
                  />
                  <span>Also push imported tabs to connected Google Sheet</span>
                </label>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-800 bg-zinc-950 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-zinc-800 bg-zinc-900 px-4 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={previewSheets.length === 0 || importing}
            onClick={handleConfirm}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-500 px-5 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-50 transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>{importing ? 'Importing...' : `Import ${totalRows} Records`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
