import {
  CalendarClock,
  Edit3,
  IdCard,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { EquipmentRecord, RecordEvaluation } from '../types/equipment';
import { buildWhatsAppReminderUrl, getEquipmentVisualMeta } from '../utils/equipmentMeta';
import { StatusBadge } from './StatusBadge';

interface EquipmentDetailModalProps {
  record: EquipmentRecord | null;
  evaluation: RecordEvaluation | null;
  sheetName: string;
  onClose: () => void;
  onEdit: (record: EquipmentRecord) => void;
  onDelete: (record: EquipmentRecord) => void;
}

export function EquipmentDetailModal({
  record,
  evaluation,
  sheetName,
  onClose,
  onEdit,
  onDelete,
}: EquipmentDetailModalProps) {
  if (!record || !evaluation) return null;

  const visual = getEquipmentVisualMeta(record.equipmentType);
  const Icon = visual.icon;
  const cleanPhone = record.contactNumber.replace(/[^\d+]/g, '');
  const whatsAppUrl = buildWhatsAppReminderUrl(record, evaluation);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-2xl">
        {/* Header Banner */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800 bg-zinc-900/50 px-5 py-4">
          <div className="flex min-w-0 items-start gap-3.5">
            <span
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${visual.accentBorder} ${visual.accentBg} ${visual.accentText}`}
            >
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <span className="font-mono tabular-nums text-zinc-300">SR #{record.sr || '—'}</span>
                <span aria-hidden="true">·</span>
                <span>{visual.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{sheetName}</span>
              </div>
              <h2 id="detail-modal-title" className="mt-0.5 text-lg font-bold text-zinc-50">
                {record.equipmentType}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {record.plateNo && (
                  <span className="font-mono text-xs font-semibold text-amber-300 tabular-nums">
                    {record.plateNo}
                  </span>
                )}
                {(record.brand || record.model) && (
                  <span className="text-xs text-zinc-400">
                    {[record.brand, record.model].filter(Boolean).join(' · ')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspection dossier"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Dossier Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Status + Site Allocation Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800/90 bg-zinc-900/50 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <span className="font-semibold text-zinc-100">{record.location || 'Site Unspecified'}</span>
              </span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>{record.shift || 'DAY'} Shift</span>
            </div>
            <StatusBadge
              status={evaluation.overallStatus}
              label={
                evaluation.mostUrgent && evaluation.overallStatus !== 'valid'
                  ? evaluation.mostUrgent.message
                  : evaluation.overallStatus === 'valid'
                  ? 'All Certificates Valid'
                  : 'Dates Pending'
              }
            />
          </div>

          {/* Operator Profile + Direct Call & WhatsApp Alert */}
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Assigned Operator</span>
                </div>
                <div className="text-base font-bold text-zinc-50">
                  {record.operatorName || 'Unassigned Operator'}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-zinc-300">
                    <IdCard className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                    <span>Iqama / ID: {record.operatorId || '—'}</span>
                  </span>
                  {record.nationality && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{record.nationality}</span>
                    </>
                  )}
                  {record.contactNumber && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-zinc-300">{record.contactNumber}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {cleanPhone && (
                  <a
                    href={`tel:${cleanPhone}`}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    <span>Call</span>
                  </a>
                )}
                {whatsAppUrl && (
                  <a
                    href={whatsAppUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/15 px-3.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>WhatsApp Alert</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Visual Document Countdown Bars */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
              <CalendarClock className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Certificate &amp; Licence Validity</span>
            </div>

            <div className="space-y-2.5">
              {evaluation.checks.map((check) => {
                // Visual bar percentage (365 days = 100%, expired = 100% red)
                const barWidth =
                  check.status === 'expired'
                    ? 100
                    : check.daysRemaining === null
                    ? 0
                    : Math.max(8, Math.min(100, Math.round((check.daysRemaining / 365) * 100)));

                const barColor =
                  check.status === 'expired'
                    ? 'bg-red-500'
                    : check.status === 'expiring'
                    ? 'bg-amber-500'
                    : check.status === 'valid'
                    ? 'bg-emerald-500'
                    : 'bg-zinc-700';

                const textColor =
                  check.status === 'expired'
                    ? 'text-red-300'
                    : check.status === 'expiring'
                    ? 'text-amber-300'
                    : check.status === 'valid'
                    ? 'text-emerald-300'
                    : 'text-zinc-500';

                return (
                  <div
                    key={check.fieldKey}
                    className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-zinc-200">{check.fieldLabel}</div>
                        <div className={`mt-0.5 text-xs font-medium ${textColor}`}>
                          {check.message}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-sm font-bold tabular-nums text-zinc-100">
                          {check.parsed.displayDate}
                        </div>
                        {check.parsed.wasCorrected && (
                          <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-sky-300">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            <span>{check.parsed.correctionNote}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Remarks */}
          {record.remarks && (
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-4 py-3">
              <div className="text-xs font-semibold text-zinc-400">Site Remarks</div>
              <p className="mt-1 text-sm leading-relaxed text-zinc-200">{record.remarks}</p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-950 px-5 py-3.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onDelete(record);
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 text-xs font-semibold text-red-300 hover:border-red-500/40 hover:bg-red-950/40 transition-colors"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Delete</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-zinc-800 bg-zinc-900 px-4 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(record);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-zinc-950 hover:bg-amber-400 transition-colors"
            >
              <Edit3 className="h-4 w-4" aria-hidden="true" />
              <span>Edit / Renew Dates</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
