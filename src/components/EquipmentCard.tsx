import { Edit3, Eye, MapPin, MessageCircle, Phone, Trash2, User } from 'lucide-react';
import { EquipmentRecord, RecordEvaluation } from '../types/equipment';
import { buildWhatsAppReminderUrl, getEquipmentVisualMeta } from '../utils/equipmentMeta';
import { ExpiryDateBadge, StatusBadge } from './StatusBadge';

interface EquipmentCardProps {
  record: EquipmentRecord;
  evaluation: RecordEvaluation;
  onInspect: (record: EquipmentRecord) => void;
  onEdit: (record: EquipmentRecord) => void;
  onDelete: (record: EquipmentRecord) => void;
}

export function EquipmentCard({
  record,
  evaluation,
  onInspect,
  onEdit,
  onDelete,
}: EquipmentCardProps) {
  const borderClass =
    evaluation.overallStatus === 'expired'
      ? 'border-red-500/45 bg-zinc-900/75 hover:border-red-400/70'
      : evaluation.overallStatus === 'expiring'
      ? 'border-amber-500/45 bg-zinc-900/75 hover:border-amber-400/70'
      : 'border-zinc-800/80 bg-zinc-900/60 hover:border-zinc-700';

  const visual = getEquipmentVisualMeta(record.equipmentType);
  const Icon = visual.icon;
  const cleanPhone = record.contactNumber.replace(/[^\d+]/g, '');
  const whatsAppUrl = buildWhatsAppReminderUrl(record, evaluation);

  return (
    <article
      className={`group flex flex-col rounded-2xl border p-4 backdrop-blur-md transition-colors ${borderClass}`}
    >
      {/* Top Row: Category Icon + Equipment Title + Overall Status */}
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onInspect(record)}
          className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 rounded-xl"
        >
          <span
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${visual.accentBorder} ${visual.accentBg} ${visual.accentText}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span className="font-mono font-medium tabular-nums text-zinc-300">
                #{record.sr || '—'}
              </span>
              {(record.brand || record.model) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">
                    {[record.brand, record.model].filter(Boolean).join(' ')}
                  </span>
                </>
              )}
            </div>
            <h3 className="mt-0.5 text-base font-bold text-zinc-50 leading-snug group-hover:text-amber-200 transition-colors">
              {record.equipmentType || 'Unnamed Equipment'}
            </h3>
            {record.plateNo && (
              <p className="mt-1 font-mono text-xs font-semibold tracking-wide text-amber-300 tabular-nums">
                {record.plateNo}
              </p>
            )}
          </div>
        </button>

        <StatusBadge
          status={evaluation.overallStatus}
          label={
            evaluation.overallStatus === 'expired'
              ? 'Expired'
              : evaluation.overallStatus === 'expiring'
              ? 'Expiring Soon'
              : evaluation.overallStatus === 'valid'
              ? 'Valid'
              : 'Not Set'
          }
        />
      </div>

      {/* Location, Shift & Nationality metadata line */}
      <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
        <span className="inline-flex items-center gap-1 text-zinc-300">
          <MapPin className="h-3.5 w-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
          <span>{record.location || 'Site Unspecified'}</span>
        </span>
        {record.shift && (
          <>
            <span aria-hidden="true">·</span>
            <span>{record.shift} Shift</span>
          </>
        )}
        {record.nationality && (
          <>
            <span aria-hidden="true">·</span>
            <span>{record.nationality}</span>
          </>
        )}
      </div>

      {/* Operator & Tap-to-Call / WhatsApp Bar */}
      <div className="mt-3 flex items-center justify-between gap-2 border-y border-zinc-800/80 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-sm font-medium text-zinc-100">
            <User className="h-3.5 w-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
            <span className="truncate">{record.operatorName || 'No Operator Assigned'}</span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-zinc-400 font-mono tabular-nums">
            <span>ID: {record.operatorId || '—'}</span>
            {record.contactNumber && (
              <>
                <span aria-hidden="true" className="font-sans text-zinc-600">·</span>
                <span>{record.contactNumber}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {cleanPhone && (
            <a
              href={`tel:${cleanPhone}`}
              aria-label={`Call ${record.operatorName || 'operator'}`}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Call</span>
            </a>
          )}
          {whatsAppUrl && (
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Send WhatsApp alert to ${record.operatorName || 'operator'}`}
              title="Send WhatsApp renewal reminder"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 transition-colors"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {/* Expiry Dates Grid */}
      <div
        className={`mt-3 grid gap-2 ${
          evaluation.checks.length >= 4 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'
        }`}
      >
        {evaluation.checks.map((check) => (
          <ExpiryDateBadge key={check.fieldKey} check={check} />
        ))}
      </div>

      {/* Remarks */}
      {record.remarks && (
        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-zinc-400">
          <span className="font-medium text-zinc-300">Remarks: </span>
          {record.remarks}
        </p>
      )}

      {/* Action Footer */}
      <div className="mt-4 flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onInspect(record)}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/75 px-3 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 transition-colors whitespace-nowrap"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Details</span>
        </button>
        <button
          type="button"
          onClick={() => onEdit(record)}
          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-800/80 px-4 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-700/80 active:scale-[0.99] transition-all whitespace-nowrap"
        >
          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Edit / Renew</span>
        </button>
        <button
          type="button"
          onClick={() => onDelete(record)}
          aria-label={`Delete ${record.equipmentType} ${record.plateNo}`}
          className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 text-zinc-400 hover:border-red-500/40 hover:bg-red-950/40 hover:text-red-300 transition-colors"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
