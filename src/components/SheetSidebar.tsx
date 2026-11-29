import { FileSpreadsheet, Layers, X } from 'lucide-react';
import { WorkbookData } from '../types/equipment';
import { evaluateRecord } from '../utils/dateParser';

interface SheetSidebarProps {
  sheetNames: string[];
  activeSheet: string;
  workbook: WorkbookData;
  warningDays: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectSheet: (name: string) => void;
}

export function SheetSidebar({
  sheetNames,
  activeSheet,
  workbook,
  warningDays,
  mobileOpen,
  onCloseMobile,
  onSelectSheet,
}: SheetSidebarProps) {
  const getSheetCounts = (name: string) => {
    const rows = workbook[name] || [];
    let expired = 0;
    let expiring = 0;
    for (const r of rows) {
      const ev = evaluateRecord(r, warningDays);
      if (ev.overallStatus === 'expired') expired++;
      else if (ev.overallStatus === 'expiring') expiring++;
    }
    return { total: rows.length, expired, expiring };
  };

  const renderList = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-3.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
          <Layers className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span>Workbook Sheets ({sheetNames.length})</span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sheet list"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-2.5" aria-label="Workbook sheets">
        {sheetNames.map((name) => {
          const isActive = name === activeSheet;
          const counts = getSheetCounts(name);

          return (
            <button
              key={name}
              type="button"
              onClick={() => {
                onSelectSheet(name);
                onCloseMobile();
              }}
              className={`group flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors ${
                isActive
                  ? 'bg-zinc-800/90 text-zinc-50 border border-zinc-700/80'
                  : 'border border-transparent text-zinc-400 hover:bg-zinc-900/80 hover:text-zinc-200'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileSpreadsheet
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isActive ? 'text-amber-400' : 'text-zinc-600 group-hover:text-zinc-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate text-xs font-medium">{name}</span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] tabular-nums">
                {counts.expired > 0 && (
                  <span
                    className="rounded bg-red-500/20 px-1.5 py-0.5 font-semibold text-red-300"
                    title={`${counts.expired} expired`}
                  >
                    {counts.expired}
                  </span>
                )}
                {counts.expiring > 0 && (
                  <span
                    className="rounded bg-amber-500/20 px-1.5 py-0.5 font-semibold text-amber-300"
                    title={`${counts.expiring} expiring soon`}
                  >
                    {counts.expiring}
                  </span>
                )}
                <span className="min-w-[20px] text-right text-zinc-500">{counts.total}</span>
              </div>
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block lg:w-72 lg:shrink-0 lg:border-r lg:border-zinc-800/80 lg:bg-zinc-950/90">
        <div className="sticky top-14 h-[calc(100vh-3.5rem)]">{renderList()}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-r border-zinc-800 bg-zinc-950 shadow-2xl">
            {renderList()}
          </div>
        </div>
      )}
    </>
  );
}
