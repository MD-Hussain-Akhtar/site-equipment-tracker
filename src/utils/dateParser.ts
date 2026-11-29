import {
  EquipmentRecord,
  ExpiryEvaluation,
  ExpiryStatus,
  ParsedDateResult,
  RecordEvaluation,
} from '../types/equipment';

const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const EMPTY_MARKERS = new Set([
  '', '-', '--', '---', 'n/a', 'na', 'nil', 'none', 'null', 'undefined', 'tbd', 'pending', 'not applicable',
]);

function normalizeYear(rawYear: string): { year: number | null; wasCorrected: boolean; note?: string } {
  const digits = rawYear.replace(/\D/g, '');
  if (!digits) return { year: null, wasCorrected: false };

  // Handle 5-digit typos like "20260", "20255", "20026", "20270"
  if (digits.length === 5) {
    if (digits.startsWith('202') || digits.startsWith('201') || digits.startsWith('203')) {
      const fixed = parseInt(digits.slice(0, 4), 10);
      return {
        year: fixed,
        wasCorrected: true,
        note: `Auto-corrected year "${digits}" to ${fixed}`,
      };
    }
    if (digits.startsWith('200') && digits.length === 5) {
      const fixed = parseInt(`20${digits.slice(3)}`, 10);
      return {
        year: fixed,
        wasCorrected: true,
        note: `Auto-corrected year "${digits}" to ${fixed}`,
      };
    }
  }

  // Handle 6-digit typos like "202600"
  if (digits.length > 4 && digits.startsWith('20')) {
    const fixed = parseInt(digits.slice(0, 4), 10);
    return {
      year: fixed,
      wasCorrected: true,
      note: `Auto-corrected year "${digits}" to ${fixed}`,
    };
  }

  // Handle 2-digit year like "26" -> 2026
  if (digits.length === 2) {
    const num = parseInt(digits, 10);
    const fixed = num >= 70 ? 1900 + num : 2000 + num;
    return { year: fixed, wasCorrected: false };
  }

  // Handle truncated 3-digit year like "202" -> assume current decade or flag
  if (digits.length === 3 && digits.startsWith('20')) {
    const currentYear = new Date().getFullYear();
    const fixed = Math.max(2020, Math.min(2029, currentYear));
    return {
      year: fixed,
      wasCorrected: true,
      note: `Auto-corrected truncated year "${digits}" to ${fixed}`,
    };
  }

  if (digits.length === 4) {
    const num = parseInt(digits, 10);
    if (num >= 1990 && num <= 2099) {
      return { year: num, wasCorrected: false };
    }
  }

  return { year: null, wasCorrected: false };
}

function buildValidDate(year: number, monthIndex: number, day: number): Date | null {
  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) return null;
  const dt = new Date(year, monthIndex, day);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== monthIndex ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = SHORT_MONTHS[date.getMonth()];
  const y = date.getFullYear();
  return `${d}-${m}-${y}`;
}

/**
 * Tolerant date parser supporting:
 * - DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY
 * - DD-MMM-YYYY, DD MMM YYYY, DD-MMM-YY
 * - MM/DD/YYYY (auto-disambiguated)
 * - MONTH.DD.YYYY, MMM.DD.YYYY, MONTH DD, YYYY
 * - YYYY-MM-DD (ISO)
 * - Excel numeric serial dates (e.g., 46125)
 * - Typos such as 20-04-20260 or duplicate separators
 */
export function parseFlexibleDate(input: unknown): ParsedDateResult {
  if (input === null || input === undefined) {
    return { raw: '', date: null, isoDate: null, displayDate: '—', wasCorrected: false };
  }

  // Handle JS Date objects directly
  if (input instanceof Date && !isNaN(input.getTime())) {
    const clean = new Date(input.getFullYear(), input.getMonth(), input.getDate());
    return {
      raw: formatDisplayDate(clean),
      date: clean,
      isoDate: formatIsoDate(clean),
      displayDate: formatDisplayDate(clean),
      wasCorrected: false,
    };
  }

  // Handle Excel serial numbers (e.g., 44000–60000)
  if (typeof input === 'number' && input > 25000 && input < 80000) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const dt = new Date(excelEpoch.getTime() + Math.round(input) * 86400000);
    const localDt = new Date(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
    return {
      raw: String(input),
      date: localDt,
      isoDate: formatIsoDate(localDt),
      displayDate: formatDisplayDate(localDt),
      wasCorrected: false,
    };
  }

  const raw = String(input).trim();
  const lower = raw.toLowerCase();
  if (EMPTY_MARKERS.has(lower)) {
    return { raw, date: null, isoDate: null, displayDate: '—', wasCorrected: false };
  }

  // Pure numeric string representing Excel serial
  if (/^\d{5}$/.test(raw)) {
    const serial = parseInt(raw, 10);
    if (serial > 30000 && serial < 70000) {
      return parseFlexibleDate(serial);
    }
  }

  // Clean stray spaces and duplicate separators
  const cleaned = raw
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[-/.]{2,}/g, (m) => m[0])
    .trim();

  // 1. ISO YYYY-MM-DD (or YYYY/MM/DD or with 5-digit typo year)
  const isoMatch = cleaned.match(/^(\d{4,6})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    const yInfo = normalizeYear(isoMatch[1]);
    const month = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    if (yInfo.year !== null) {
      const dt = buildValidDate(yInfo.year, month, day);
      if (dt) {
        return {
          raw,
          date: dt,
          isoDate: formatIsoDate(dt),
          displayDate: formatDisplayDate(dt),
          wasCorrected: yInfo.wasCorrected,
          correctionNote: yInfo.note,
        };
      }
    }
  }

  // 2. DD-MMM-YYYY / DD MMM YYYY / DD.MMM.YYYY (e.g. 18-SEP-2026, 05 APR 2027, 20-Apr-20260)
  const dmyTextMatch = cleaned.match(/^(\d{1,2})[\s\-/.]+([A-Za-z]{3,9})[\s\-/.]+(\d{2,6})$/);
  if (dmyTextMatch) {
    const day = parseInt(dmyTextMatch[1], 10);
    const monthKey = dmyTextMatch[2].toLowerCase();
    const monthIndex = MONTH_MAP[monthKey];
    const yInfo = normalizeYear(dmyTextMatch[3]);
    if (monthIndex !== undefined && yInfo.year !== null) {
      const dt = buildValidDate(yInfo.year, monthIndex, day);
      if (dt) {
        return {
          raw,
          date: dt,
          isoDate: formatIsoDate(dt),
          displayDate: formatDisplayDate(dt),
          wasCorrected: yInfo.wasCorrected,
          correctionNote: yInfo.note,
        };
      }
    }
  }

  // 3. MONTH.DD.YYYY / MMM DD YYYY / MONTH-DD-YYYY (e.g. SEP.18.2026, APRIL.05.2027)
  const mdyTextMatch = cleaned.match(/^([A-Za-z]{3,9})[\s\-/.]+(\d{1,2})[\s\-/.]+(\d{2,6})$/);
  if (mdyTextMatch) {
    const monthKey = mdyTextMatch[1].toLowerCase();
    const monthIndex = MONTH_MAP[monthKey];
    const day = parseInt(mdyTextMatch[2], 10);
    const yInfo = normalizeYear(mdyTextMatch[3]);
    if (monthIndex !== undefined && yInfo.year !== null) {
      const dt = buildValidDate(yInfo.year, monthIndex, day);
      if (dt) {
        return {
          raw,
          date: dt,
          isoDate: formatIsoDate(dt),
          displayDate: formatDisplayDate(dt),
          wasCorrected: yInfo.wasCorrected,
          correctionNote: yInfo.note,
        };
      }
    }
  }

  // 4. Numeric DD-MM-YYYY or MM/DD/YYYY (supports typos like 20-04-20260)
  const numMatch = cleaned.match(/^(\d{1,2})([-/.])(\d{1,2})[-/.](\d{2,6})$/);
  if (numMatch) {
    const first = parseInt(numMatch[1], 10);
    const sep = numMatch[2];
    const second = parseInt(numMatch[3], 10);
    const yInfo = normalizeYear(numMatch[4]);

    if (yInfo.year !== null) {
      let day: number;
      let monthIndex: number;

      if (first > 12 && second <= 12) {
        // Unambiguously DD-MM-YYYY
        day = first;
        monthIndex = second - 1;
      } else if (second > 12 && first <= 12) {
        // Unambiguously MM/DD/YYYY
        monthIndex = first - 1;
        day = second;
      } else if (sep === '/') {
        // For slash format when both <= 12: prefer MM/DD/YYYY only if US-style,
        // wait: in GCC/site Excel sheets DD/MM/YYYY is very common too, while MM/DD/YYYY is also used.
        // We treat '-' and '.' as DD-MM-YYYY, and '/' as MM/DD/YYYY when first <= 12 & second <= 12
        // unless second > 12 which is already handled above.
        monthIndex = first - 1;
        day = second;
      } else {
        // Default DD-MM-YYYY for dashes and dots
        day = first;
        monthIndex = second - 1;
      }

      const dt = buildValidDate(yInfo.year, monthIndex, day);
      if (dt) {
        return {
          raw,
          date: dt,
          isoDate: formatIsoDate(dt),
          displayDate: formatDisplayDate(dt),
          wasCorrected: yInfo.wasCorrected,
          correctionNote: yInfo.note,
        };
      }
    }
  }

  // 5. Fallback native Date parse (for full strings like "Tue Apr 20 2026")
  const fallbackMs = Date.parse(cleaned);
  if (!isNaN(fallbackMs)) {
    const dt = new Date(fallbackMs);
    if (dt.getFullYear() >= 1990 && dt.getFullYear() <= 2099) {
      const localDt = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
      return {
        raw,
        date: localDt,
        isoDate: formatIsoDate(localDt),
        displayDate: formatDisplayDate(localDt),
        wasCorrected: false,
      };
    }
  }

  return { raw, date: null, isoDate: null, displayDate: raw, wasCorrected: false };
}

function getTodayStart(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function evaluateDateField(
  fieldKey: ExpiryEvaluation['fieldKey'],
  fieldLabel: string,
  shortLabel: string,
  rawValue: string | undefined,
  warningDays = 30
): ExpiryEvaluation {
  const parsed = parseFlexibleDate(rawValue);
  if (!parsed.date) {
    return {
      fieldKey,
      fieldLabel,
      shortLabel,
      parsed,
      status: 'missing',
      daysRemaining: null,
      message: rawValue && rawValue.trim() && !EMPTY_MARKERS.has(rawValue.trim().toLowerCase())
        ? `Unparsed: ${rawValue}`
        : 'Not Set',
    };
  }

  const today = getTodayStart();
  const diffMs = parsed.date.getTime() - today.getTime();
  const daysRemaining = Math.round(diffMs / 86400000);

  if (daysRemaining < 0) {
    const overdue = Math.abs(daysRemaining);
    return {
      fieldKey,
      fieldLabel,
      shortLabel,
      parsed,
      status: 'expired',
      daysRemaining,
      message: `Expired ${overdue} ${overdue === 1 ? 'day' : 'days'} ago`,
    };
  }

  if (daysRemaining === 0) {
    return {
      fieldKey,
      fieldLabel,
      shortLabel,
      parsed,
      status: 'expiring',
      daysRemaining: 0,
      message: `${shortLabel} expires today`,
    };
  }

  if (daysRemaining <= warningDays) {
    return {
      fieldKey,
      fieldLabel,
      shortLabel,
      parsed,
      status: 'expiring',
      daysRemaining,
      message: `${shortLabel} expires in ${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'}`,
    };
  }

  return {
    fieldKey,
    fieldLabel,
    shortLabel,
    parsed,
    status: 'valid',
    daysRemaining,
    message: `Valid (${daysRemaining}d left)`,
  };
}

export function evaluateRecord(record: EquipmentRecord, warningDays = 30): RecordEvaluation {
  const checks: ExpiryEvaluation[] = [
    evaluateDateField(
      'equipmentTuvExpiry',
      'Equipment TUV / Sticker',
      'Eq. TUV',
      record.equipmentTuvExpiry,
      warningDays
    ),
    evaluateDateField(
      'operatorTuvExpiry',
      'Operator TUV Certificate',
      'Op. TUV',
      record.operatorTuvExpiry,
      warningDays
    ),
    evaluateDateField(
      'drivingLicenceExpiry',
      'Driving Licence',
      'Licence',
      record.drivingLicenceExpiry,
      warningDays
    ),
  ];

  if (record.prvStickerExpiry && record.prvStickerExpiry.trim()) {
    checks.push(
      evaluateDateField(
        'prvStickerExpiry',
        'PRV / Site Sticker',
        'PRV',
        record.prvStickerExpiry,
        warningDays
      )
    );
  }

  const expiredChecks = checks.filter((c) => c.status === 'expired');
  const expiringChecks = checks.filter((c) => c.status === 'expiring');
  const validChecks = checks.filter((c) => c.status === 'valid');

  let overallStatus: ExpiryStatus = 'missing';
  if (expiredChecks.length > 0) {
    overallStatus = 'expired';
  } else if (expiringChecks.length > 0) {
    overallStatus = 'expiring';
  } else if (validChecks.length > 0) {
    overallStatus = 'valid';
  }

  const datedChecks = checks
    .filter((c) => c.daysRemaining !== null)
    .sort((a, b) => (a.daysRemaining ?? 99999) - (b.daysRemaining ?? 99999));

  const mostUrgent = datedChecks[0] ?? null;
  const sortPriority = mostUrgent?.daysRemaining ?? 999999;

  return {
    overallStatus,
    checks,
    mostUrgent,
    expiredCount: expiredChecks.length,
    expiringCount: expiringChecks.length,
    validCount: validChecks.length,
    sortPriority,
  };
}

export function addMonthsToDate(baseDateStr: string | undefined, months: number): string {
  const parsed = parseFlexibleDate(baseDateStr);
  const start = parsed.date && parsed.date > getTodayStart() ? parsed.date : getTodayStart();
  const next = new Date(start.getFullYear(), start.getMonth() + months, start.getDate());
  return formatIsoDate(next);
}

export function relativeDateFormatted(daysFromToday: number, style: 'dmy' | 'dmmmy' | 'mdy' | 'monthdot' | 'typo' = 'dmmmy'): string {
  const today = getTodayStart();
  const dt = new Date(today.getTime() + daysFromToday * 86400000);
  const d = String(dt.getDate()).padStart(2, '0');
  const mNum = String(dt.getMonth() + 1).padStart(2, '0');
  const mShort = SHORT_MONTHS[dt.getMonth()].toUpperCase();
  const y = dt.getFullYear();

  switch (style) {
    case 'dmy':
      return `${d}-${mNum}-${y}`;
    case 'mdy':
      return `${mNum}/${d}/${y}`;
    case 'monthdot':
      return `${mShort}.${d}.${y}`;
    case 'typo':
      return `${d}-${mNum}-${y}0`;
    case 'dmmmy':
    default:
      return `${d}-${mShort}-${y}`;
  }
}
