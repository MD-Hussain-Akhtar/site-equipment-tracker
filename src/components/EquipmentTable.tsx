import { Edit3, Eye, Phone, Sparkles, Trash2 } from 'lucide-react';
import { EquipmentRecord, ExpiryEvaluation, RecordEvaluation } from '../types/equipment';
import { getEquipmentVisualMeta } from '../utils/equipmentMeta';
import { StatusBadge } from './StatusBadge';

export interface EvaluatedRow {
  record: EquipmentRecord;
  evaluation: RecordEvaluation;
}

interface EquipmentTableProps {
  rows: EvaluatedRow[];
  onInspect: (record: EquipmentRecord) => void;
  onEdit: (record: EquipmentRecord) => void;
  onDelete: (record: EquipmentRecord) => void;
}

function TableDateCell({ check }: { check?: ExpiryEvaluation }) {
  if (!check) {
    return <span className="text-xs text-zinc-500">—</span>;
  }

  const textTone =
    check.status === 'expired'
      ? 'text-red-300'
      : check.status === 'expiring'
      ? 'text-amber-300'
      : check.status === 'valid'
      ? 'text-emerald-300'
      : 'text-zinc-500';

  return (
    <div className="space-y-0.5" title={check.parsed.correctionNote || check.message}>
      <div className="flex items-center gap-1 font-mono text-xs font-medium tabular-nums text-zinc-100 whitespace-nowrap">
        <span>{check.parsed.displayDate}</span>
        {check.parsed.wasCorrected && (
          <Sparkles className="h-3 w-3 text-sky-400 shrink-0" aria-label="Auto-corrected typo" />
        )}
      </div>
      <div className={`text-[11px] font-medium whitespace-nowrap ${textTone}`}>
        {check.status === 'missing' ? 'Not Set' : check.message}
      </div>
    </div>
  );
}

export function EquipmentTable({ rows, onInspect, onEdit, onDelete }: EquipmentTableProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/55 backdrop-blur-md">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-zinc-800/90 bg-zinc-950/70 text-[11px] font-semibold tracking-wide text-zinc-400">
              <th className="py-3 pl-4 pr-3 whitespace-nowrap">SR</th>
              <th className="px-3 py-3 whitespace-nowrap">Equipment &amp; Model</th>
              <th className="px-3 py-3 whitespace-nowrap">Plate / Serial</th>
              <th className="px-3 py-3 whitespace-nowrap">Operator &amp; Contact</th>
              <th className="px-3 py-3 whitespace-nowrap">ID / Iqama</th>
              <th className="px-3 py-3 whitespace-nowrap">Location / Shift</th>
              <th className="px-3 py-3 whitespace-nowrap">Driving Licence</th>
              <th className="px-3 py-3 whitespace-nowrap">Equipment TUV</th>
              <th className="px-3 py-3 whitespace-nowrap">Operator TUV</th>
              <th className="px-3 py-3 whitespace-nowrap">Status</th>
              <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70 text-sm">
            {rows.map(({ record, evaluation }) => {
              const eqTuv = evaluation.checks.find((c) => c.fieldKey === 'equipmentTuvExpiry');
              const opTuv = evaluation.checks.find((c) => c.fieldKey === 'operatorTuvExpiry');
              const drvLic = evaluation.checks.find((c) => c.fieldKey === 'drivingLicenceExpiry');
              const cleanPhone = record.contactNumber.replace(/[^\d+]/g, '');
              const visual = getEquipmentVisualMeta(record.equipmentType);
              const Icon = visual.icon;

              const rowTint =
                evaluation.overallStatus === 'expired'
                  ? 'bg-red-950/15 hover:bg-red-950/25'
                  : evaluation.overallStatus === 'expiring'
                  ? 'bg-amber-950/10 hover:bg-amber-950/20'
                  : 'hover:bg-zinc-800/40';

              return (
                <tr key={record.id} className={`transition-colors ${rowTint}`}>
                  <td className="py-3 pl-4 pr-3 font-mono text-xs tabular-nums text-zinc-400 whitespace-nowrap">
                    {record.sr || '—'}
                  </td>
                  <td className="px-3 py-3 min-w-[195px]">
                    <button
                      type="button"
                      onClick={() => onInspect(record)}
                      className="flex items-center gap-2.5 text-left group"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${visual.accentBorder} ${visual.accentBg} ${visual.accentText}`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <div className="font-semibold text-zinc-100 leading-snug group-hover:text-amber-300 transition-colors">
                          {record.equipmentType || '—'}
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-400">
                          {[record.brand, record.model].filter(Boolean).join(' · ') || '—'}
                        </div>
                      </div>
                    </button>
                  </td>
                  <td className="px-3 py-3 font-mono text-xs font-semibold tabular-nums text-amber-300 whitespace-nowrap">
                    {record.plateNo || '—'}
                  </td>
                  <td className="px-3 py-3 min-w-[185px]">
                    <div className="font-medium text-zinc-100">
                      {record.operatorName || '—'}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-400">
                      {cleanPhone ? (
                        <a
                          href={`tel:${cleanPhone}`}
                          className="inline-flex items-center gap-1 font-mono tabular-nums text-emerald-400 hover:text-emerald-300 hover:underline whitespace-nowrap"
                        >
                          <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{record.contactNumber}</span>
                        </a>
                      ) : (
                        <span>—</span>
                      )}
                      {record.nationality && (
                        <>
                          <span aria-hidden="true" className="text-zinc-600">·</span>
                          <span>{record.nationality}</span>
                        </>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono text-xs tabular-nums text-zinc-300 whitespace-nowrap">
                    {record.operatorId || '—'}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <div className="text-xs font-medium text-zinc-200">{record.location || '—'}</div>
                    <div className="text-[11px] text-zinc-400">{record.shift || '—'}</div>
                  </td>
                  <td className="px-3 py-3">
                    <TableDateCell check={drvLic} />
                  </td>
                  <td className="px-3 py-3">
                    <TableDateCell check={eqTuv} />
                  </td>
                  <td className="px-3 py-3">
                    <TableDateCell check={opTuv} />
                  </td>
                  <td className="px-3 py-3">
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
                      compact
                    />
                  </td>
                  <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onInspect(record)}
                        aria-label={`Inspect ${record.equipmentType}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(record)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-800/80 px-2.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700 transition-colors"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Renew</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(record)}
                        aria-label={`Delete ${record.equipmentType}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-red-500/40 hover:bg-red-950/40 hover:text-red-300 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
