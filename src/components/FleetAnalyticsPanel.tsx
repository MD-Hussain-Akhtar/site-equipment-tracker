import { useMemo } from 'react';
import { CalendarClock, MapPin, ShieldCheck } from 'lucide-react';
import { EvaluatedRow } from './EquipmentTable';
import { StatusFilter } from '../types/equipment';

interface FleetAnalyticsPanelProps {
  rows: EvaluatedRow[];
  warningDays: number;
  selectedLocation: string;
  onSelectLocation: (loc: string) => void;
  onSelectStatus: (status: StatusFilter) => void;
}

export function FleetAnalyticsPanel({
  rows,
  warningDays,
  selectedLocation,
  onSelectLocation,
  onSelectStatus,
}: FleetAnalyticsPanelProps) {
  const stats = useMemo(() => {
    let valid = 0;
    let expiring = 0;
    let expired = 0;
    let missing = 0;

    const docCategories = [
      { key: 'equipmentTuvExpiry', label: 'Equipment TUV', valid: 0, expiring: 0, expired: 0, total: 0 },
      { key: 'operatorTuvExpiry', label: 'Operator TUV', valid: 0, expiring: 0, expired: 0, total: 0 },
      { key: 'drivingLicenceExpiry', label: 'Driving Licence', valid: 0, expiring: 0, expired: 0, total: 0 },
    ] as const;

    const mutableDocs = docCategories.map((d) => ({ ...d }));

    const zoneMap = new Map<string, { total: number; expired: number; expiring: number }>();

    const buckets = {
      overdue: 0,
      days7: 0,
      days15: 0,
      days30: 0,
    };

    for (const { record, evaluation } of rows) {
      if (evaluation.overallStatus === 'valid') valid++;
      else if (evaluation.overallStatus === 'expiring') expiring++;
      else if (evaluation.overallStatus === 'expired') expired++;
      else missing++;

      // Zone breakdown
      const zone = (record.location || 'Unspecified').trim() || 'Unspecified';
      const currZone = zoneMap.get(zone) || { total: 0, expired: 0, expiring: 0 };
      currZone.total++;
      if (evaluation.overallStatus === 'expired') currZone.expired++;
      else if (evaluation.overallStatus === 'expiring') currZone.expiring++;
      zoneMap.set(zone, currZone);

      // Document category health + timeline buckets
      for (const check of evaluation.checks) {
        const cat = mutableDocs.find((d) => d.key === check.fieldKey);
        if (cat && check.status !== 'missing') {
          cat.total++;
          if (check.status === 'valid') cat.valid++;
          else if (check.status === 'expiring') cat.expiring++;
          else if (check.status === 'expired') cat.expired++;
        }

        if (check.daysRemaining !== null) {
          if (check.daysRemaining < 0) buckets.overdue++;
          else if (check.daysRemaining <= 7) buckets.days7++;
          else if (check.daysRemaining <= 15) buckets.days15++;
          else if (check.daysRemaining <= warningDays) buckets.days30++;
        }
      }
    }

    const total = rows.length;
    const complianceRate = total > 0 ? Math.round((valid / total) * 100) : 0;

    const zones = Array.from(zoneMap.entries())
      .map(([name, info]) => ({ name, ...info }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);

    return {
      total,
      valid,
      expiring,
      expired,
      missing,
      complianceRate,
      docs: mutableDocs,
      zones,
      buckets,
    };
  }, [rows, warningDays]);

  if (rows.length === 0) return null;

  // SVG Donut calculations
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const validLen = stats.total > 0 ? (stats.valid / stats.total) * circumference : 0;
  const expiringLen = stats.total > 0 ? (stats.expiring / stats.total) * circumference : 0;
  const expiredLen = stats.total > 0 ? (stats.expired / stats.total) * circumference : 0;

  const totalTimelineAlerts =
    stats.buckets.overdue + stats.buckets.days7 + stats.buckets.days15 + stats.buckets.days30;

  return (
    <section
      aria-label="Fleet Compliance Analytics"
      className="grid grid-cols-1 gap-4 lg:grid-cols-12"
    >
      {/* Card 1: Fleet Compliance Ring */}
      <div className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 backdrop-blur-md lg:col-span-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-zinc-300">Fleet Compliance Score</h2>
          <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
        </div>

        <div className="mt-3 flex items-center gap-5">
          <div className="relative h-24 w-24 shrink-0">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="#27272a"
                strokeWidth="10"
              />
              {validLen > 0 && (
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="10"
                  strokeDasharray={`${validLen} ${circumference}`}
                  strokeDashoffset={0}
                  strokeLinecap="butt"
                />
              )}
              {expiringLen > 0 && (
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="10"
                  strokeDasharray={`${expiringLen} ${circumference}`}
                  strokeDashoffset={-validLen}
                  strokeLinecap="butt"
                />
              )}
              {expiredLen > 0 && (
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="10"
                  strokeDasharray={`${expiredLen} ${circumference}`}
                  strokeDashoffset={-(validLen + expiringLen)}
                  strokeLinecap="butt"
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-lg font-bold tabular-nums text-zinc-50">
                {stats.complianceRate}%
              </span>
              <span className="text-[10px] text-zinc-400">Valid</span>
            </div>
          </div>

          <div className="flex-1 space-y-2 text-xs">
            <button
              type="button"
              onClick={() => onSelectStatus('valid')}
              className="flex w-full items-center justify-between rounded-lg px-2 py-1 hover:bg-zinc-800/70 transition-colors"
            >
              <span className="flex items-center gap-2 text-zinc-300">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />
                <span>Compliant</span>
              </span>
              <span className="font-mono font-semibold tabular-nums text-emerald-300">
                {stats.valid}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onSelectStatus('expiring')}
              className="flex w-full items-center justify-between rounded-lg px-2 py-1 hover:bg-zinc-800/70 transition-colors"
            >
              <span className="flex items-center gap-2 text-zinc-300">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" aria-hidden="true" />
                <span>Due ≤ {warningDays}d</span>
              </span>
              <span className="font-mono font-semibold tabular-nums text-amber-300">
                {stats.expiring}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onSelectStatus('expired')}
              className="flex w-full items-center justify-between rounded-lg px-2 py-1 hover:bg-zinc-800/70 transition-colors"
            >
              <span className="flex items-center gap-2 text-zinc-300">
                <span className="h-2.5 w-2.5 rounded-sm bg-red-500" aria-hidden="true" />
                <span>Overdue</span>
              </span>
              <span className="font-mono font-semibold tabular-nums text-red-300">
                {stats.expired}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Card 2: Certificate Health by Category + Renewal Horizon */}
      <div className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 backdrop-blur-md lg:col-span-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-zinc-300">Certificate Health Breakdown</h2>
          <CalendarClock className="h-4 w-4 text-amber-400" aria-hidden="true" />
        </div>

        <div className="mt-3 space-y-3">
          {stats.docs.map((doc) => {
            const validPct = doc.total > 0 ? (doc.valid / doc.total) * 100 : 0;
            const expSoonPct = doc.total > 0 ? (doc.expiring / doc.total) * 100 : 0;
            const expiredPct = doc.total > 0 ? (doc.expired / doc.total) * 100 : 0;

            return (
              <div key={doc.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-200">{doc.label}</span>
                  <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                    {doc.expired > 0 && <span className="text-red-300">{doc.expired} exp</span>}
                    {doc.expired > 0 && doc.expiring > 0 && ' · '}
                    {doc.expiring > 0 && <span className="text-amber-300">{doc.expiring} soon</span>}
                    {doc.expired === 0 && doc.expiring === 0 && (
                      <span className="text-emerald-400">
                        {doc.total > 0 ? `${doc.valid}/${doc.total} valid` : 'N/A'}
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  {validPct > 0 && (
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${validPct}%` }}
                    />
                  )}
                  {expSoonPct > 0 && (
                    <div
                      className="h-full bg-amber-500 transition-all"
                      style={{ width: `${expSoonPct}%` }}
                    />
                  )}
                  {expiredPct > 0 && (
                    <div
                      className="h-full bg-red-500 transition-all"
                      style={{ width: `${expiredPct}%` }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {totalTimelineAlerts > 0 && (
          <div className="mt-3.5 grid grid-cols-4 gap-1.5 border-t border-zinc-800/80 pt-3 text-center">
            <div className="rounded-lg bg-red-950/40 px-1.5 py-1.5 border border-red-500/25">
              <div className="font-mono text-xs font-bold tabular-nums text-red-300">
                {stats.buckets.overdue}
              </div>
              <div className="text-[10px] text-zinc-400">Overdue</div>
            </div>
            <div className="rounded-lg bg-amber-950/40 px-1.5 py-1.5 border border-amber-500/25">
              <div className="font-mono text-xs font-bold tabular-nums text-amber-300">
                {stats.buckets.days7}
              </div>
              <div className="text-[10px] text-zinc-400">≤ 7d</div>
            </div>
            <div className="rounded-lg bg-amber-950/25 px-1.5 py-1.5 border border-amber-500/20">
              <div className="font-mono text-xs font-bold tabular-nums text-amber-200">
                {stats.buckets.days15}
              </div>
              <div className="text-[10px] text-zinc-400">8–15d</div>
            </div>
            <div className="rounded-lg bg-zinc-900 px-1.5 py-1.5 border border-zinc-800">
              <div className="font-mono text-xs font-bold tabular-nums text-zinc-200">
                {stats.buckets.days30}
              </div>
              <div className="text-[10px] text-zinc-400">16–{warningDays}d</div>
            </div>
          </div>
        )}
      </div>

      {/* Card 3: Site Zones Distribution (Interactive Filter) */}
      <div className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 backdrop-blur-md lg:col-span-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-zinc-300">Active Site Zones</h2>
          <MapPin className="h-4 w-4 text-sky-400" aria-hidden="true" />
        </div>

        <div className="mt-3 space-y-2">
          {stats.zones.map((zone) => {
            const isSelected = selectedLocation === zone.name;
            const widthPct = Math.max(12, Math.round((zone.total / stats.total) * 100));
            return (
              <button
                key={zone.name}
                type="button"
                onClick={() => onSelectLocation(isSelected ? 'ALL' : zone.name)}
                className={`w-full rounded-xl border px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? 'border-amber-500/50 bg-amber-500/10'
                    : 'border-zinc-800/80 bg-zinc-950/60 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-zinc-100">{zone.name}</span>
                  <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] tabular-nums">
                    {zone.expired > 0 && (
                      <span className="text-red-300">{zone.expired} exp</span>
                    )}
                    {zone.expiring > 0 && (
                      <span className="text-amber-300">{zone.expiring} due</span>
                    )}
                    <span className="font-semibold text-zinc-300">{zone.total}</span>
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full ${
                      zone.expired > 0
                        ? 'bg-red-500/80'
                        : zone.expiring > 0
                        ? 'bg-amber-500/80'
                        : 'bg-sky-500/80'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
