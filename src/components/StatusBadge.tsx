import { AlertTriangle, CheckCircle2, Clock, HelpCircle, Sparkles } from 'lucide-react';
import { ExpiryEvaluation, ExpiryStatus } from '../types/equipment';

interface StatusBadgeProps {
  status: ExpiryStatus;
  label?: string;
  compact?: boolean;
}

export function StatusBadge({ status, label, compact = false }: StatusBadgeProps) {
  const styles: Record<ExpiryStatus, string> = {
    expired: 'bg-red-500/15 text-red-300 border-red-500/35',
    expiring: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    valid: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    missing: 'bg-zinc-800/80 text-zinc-400 border-zinc-700/70',
  };

  const defaultLabels: Record<ExpiryStatus, string> = {
    expired: 'Expired',
    expiring: 'Expiring Soon',
    valid: 'Valid',
    missing: 'Not Set',
  };

  const Icon =
    status === 'expired'
      ? AlertTriangle
      : status === 'expiring'
      ? Clock
      : status === 'valid'
      ? CheckCircle2
      : HelpCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap shrink-0 ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${styles[status]}`}
    >
      <Icon className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} aria-hidden="true" />
      <span>{label || defaultLabels[status]}</span>
    </span>
  );
}

interface ExpiryChipProps {
  check: ExpiryEvaluation;
  showFieldLabel?: boolean;
}

export function ExpiryDateBadge({ check, showFieldLabel = true }: ExpiryChipProps) {
  const containerStyles: Record<ExpiryStatus, string> = {
    expired: 'bg-red-950/50 border-red-500/40 text-red-200',
    expiring: 'bg-amber-950/45 border-amber-500/40 text-amber-200',
    valid: 'bg-emerald-950/35 border-emerald-500/30 text-emerald-200',
    missing: 'bg-zinc-900/70 border-zinc-800 text-zinc-400',
  };

  const subStyles: Record<ExpiryStatus, string> = {
    expired: 'text-red-300',
    expiring: 'text-amber-300',
    valid: 'text-emerald-400',
    missing: 'text-zinc-500',
  };

  return (
    <div
      className={`flex flex-col justify-between rounded-lg border px-2.5 py-2 transition-colors ${containerStyles[check.status]}`}
      title={check.parsed.correctionNote || check.message}
    >
      <div className="flex items-center justify-between gap-1.5">
        {showFieldLabel && (
          <span className="text-[11px] font-medium text-zinc-400 truncate">
            {check.shortLabel}
          </span>
        )}
        {check.parsed.wasCorrected && (
          <span
            className="inline-flex items-center gap-0.5 text-[10px] text-sky-300"
            title={check.parsed.correctionNote}
          >
            <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
            <span>Fixed</span>
          </span>
        )}
      </div>

      <div className="mt-1 flex items-baseline justify-between gap-2">
        <span className="font-mono text-xs font-semibold tabular-nums text-zinc-100 whitespace-nowrap">
          {check.parsed.displayDate}
        </span>
      </div>

      <span className={`mt-0.5 text-[11px] font-medium leading-tight ${subStyles[check.status]}`}>
        {check.message}
      </span>
    </div>
  );
}
