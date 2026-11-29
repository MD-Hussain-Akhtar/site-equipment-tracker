import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { EquipmentRecord, RecordEvaluation, WorkbookData } from '../types/equipment';
import { evaluateRecord } from '../utils/dateParser';
import { StatusBadge } from './StatusBadge';

export interface AlertItem {
  sheetName: string;
  record: EquipmentRecord;
  evaluation: RecordEvaluation;
}

interface AlertsBannerProps {
  activeSheet: string;
  workbook: WorkbookData;
  warningDays: number;
  onRenewRecord: (sheetName: string, record: EquipmentRecord) => void;
  onJumpToSheet: (sheetName: string) => void;
}

export function AlertsBanner({
  activeSheet,
  workbook,
  warningDays,
  onRenewRecord,
  onJumpToSheet,
}: AlertsBannerProps) {
  const [expanded, setExpanded] = useState(false);
  const [scope, setScope] = useState<'tab' | 'all'>('tab');

  const collectAlerts = (targetScope: 'tab' | 'all'): AlertItem[] => {
    const items: AlertItem[] = [];
    const entries =
      targetScope === 'tab'
        ? [[activeSheet, workbook[activeSheet] || []] as const]
        : Object.entries(workbook);

    for (const [sheetName, rows] of entries) {
      for (const record of rows) {
        const evaluation = evaluateRecord(record, warningDays);
        if (evaluation.overallStatus === 'expired' || evaluation.overallStatus === 'expiring') {
          items.push({ sheetName, record, evaluation });
        }
      }
    }

    return items.sort((a, b) => a.evaluation.sortPriority - b.evaluation.sortPriority);
  };

  const tabAlerts = collectAlerts('tab');
  const allAlerts = scope === 'all' ? collectAlerts('all') : tabAlerts;
  const activeAlerts = scope === 'tab' ? tabAlerts : allAlerts;

  const expiredCount = activeAlerts.filter((a) => a.evaluation.overallStatus === 'expired').length;
  const expiringCount = activeAlerts.filter((a) => a.evaluation.overallStatus === 'expiring').length;

  if (tabAlerts.length === 0 && scope === 'tab') {
    const anyAcrossWorkbook = collectAlerts('all');
    if (anyAcrossWorkbook.length === 0) {
      return null;
    }
  }

  const hasExpired = expiredCount > 0;

  return (
    <section
      aria-label="Upcoming and Expired Alerts"
      className={`rounded-xl border backdrop-blur-md transition-colors ${
        hasExpired
          ? 'border-red-500/35 bg-red-950/25'
          : 'border-amber-500/35 bg-amber-950/20'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex min-h-[40px] flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 rounded-lg"
        >
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
              hasExpired
                ? 'border-red-500/40 bg-red-500/15 text-red-300'
                : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
            }`}
          >
            {hasExpired ? (
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Clock className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="text-sm font-semibold text-zinc-100">
                Upcoming &amp; Expired Alerts
              </h2>
              <span className="text-xs text-zinc-400 tabular-nums">
                {expiredCount > 0 && (
                  <span className="font-semibold text-red-300">{expiredCount} expired</span>
                )}
                {expiredCount > 0 && expiringCount > 0 && <span className="mx-1.5 text-zinc-600">·</span>}
                {expiringCount > 0 && (
                  <span className="font-semibold text-amber-300">
                    {expiringCount} expiring within {warningDays}d
                  </span>
                )}
                {expiredCount === 0 && expiringCount === 0 && (
                  <span className="text-emerald-300">No urgent dates in this tab</span>
                )}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-zinc-400">
              {activeAlerts[0]
                ? `Most urgent: ${activeAlerts[0].record.equipmentType} (${
                    activeAlerts[0].record.plateNo || activeAlerts[0].record.operatorName
                  }) — ${activeAlerts[0].evaluation.mostUrgent?.message}`
                : 'Switch scope to view alerts across all 12 sheets.'}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center rounded-lg border border-zinc-800 bg-zinc-950/70 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setScope('tab')}
              className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                scope === 'tab'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              This Tab
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                scope === 'all'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All Sheets
            </button>
          </div>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-900/80 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
            aria-expanded={expanded}
          >
            <span>{expanded ? 'Hide' : `Review (${activeAlerts.length})`}</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-zinc-800/70 px-4 py-3">
          {activeAlerts.length === 0 ? (
            <p className="py-3 text-center text-xs text-zinc-400">
              All tracked equipment dates in this view are valid beyond {warningDays} days.
            </p>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {activeAlerts.map(({ sheetName, record, evaluation }) => {
                const urgent = evaluation.mostUrgent;
                const cleanPhone = record.contactNumber.replace(/[^\d+]/g, '');
                return (
                  <div
                    key={`${sheetName}-${record.id}`}
                    className="flex flex-col gap-2 rounded-lg border border-zinc-800/90 bg-zinc-950/75 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          status={evaluation.overallStatus}
                          label={urgent?.message || evaluation.overallStatus}
                          compact
                        />
                        <span className="font-semibold text-sm text-zinc-100 truncate">
                          {record.equipmentType}
                        </span>
                        {record.plateNo && (
                          <span className="font-mono text-xs text-zinc-300 tabular-nums">
                            {record.plateNo}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-400">
                        <span>{record.operatorName || 'Unassigned operator'}</span>
                        {record.location && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{record.location}</span>
                          </>
                        )}
                        {scope === 'all' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => onJumpToSheet(sheetName)}
                              className="text-sky-400 hover:underline"
                            >
                              {sheetName}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {cleanPhone && (
                        <a
                          href={`tel:${cleanPhone}`}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors whitespace-nowrap"
                        >
                          <Phone className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                          <span>Call</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onRenewRecord(sheetName, record)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Renew</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
