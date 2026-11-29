import * as XLSX from 'xlsx';
import { EquipmentRecord, ImportPreviewSheet, WorkbookData } from '../types/equipment';
import { evaluateRecord, parseFlexibleDate } from './dateParser';

type FieldKey = keyof Omit<EquipmentRecord, 'id' | 'updatedAt'>;

const HEADER_RULES: Array<{ key: FieldKey; patterns: string[] }> = [
  { key: 'sr', patterns: ['sr', 'sr.', 'sr no', 's/n', 's.no', 'sno', 'item no', 'item', 'sl no', 'sl.no', 'no.', 'no'] },
  {
    key: 'equipmentType',
    patterns: ['equipment type', 'equipment name', 'equipment', 'description', 'type of equipment', 'machinery', 'category', 'designation', 'position', 'type'],
  },
  {
    key: 'plateNo',
    patterns: [
      'plate / serial', 'plate/serial', 'chassis', 'plate no', 'plate number', 'serial no',
      'serial number', 'plate', 'reg no', 'registration', 'door no', 'asset no', 'eq no', 'fleet no', 'code',
    ],
  },
  {
    key: 'operatorName',
    patterns: ['operator name', 'driver name', 'rigger name', 'operator', 'driver', 'rigger', 'employee name', 'name'],
  },
  {
    key: 'contactNumber',
    patterns: ['contact number', 'contact no', 'mobile no', 'mobile', 'phone no', 'phone', 'contact', 'tel', 'cell'],
  },
  {
    key: 'operatorId',
    patterns: ['operator id', 'iqama no', 'iqama', 'id / iqama', 'id no', 'id number', 'badge no', 'emp id', 'national id'],
  },
  {
    key: 'drivingLicenceExpiry',
    patterns: [
      'driving licence', 'driving license', 'licence exp', 'license exp',
      'dl exp', 'driving lic', 'lic. exp', 'licence', 'license',
    ],
  },
  {
    key: 'equipmentTuvExpiry',
    patterns: [
      'equipment tuv', 'eq tuv', 'eq. tuv', 'tuv / sticker', 'tuv sticker',
      'tuv exp', 'third party', '3rd party', 'equipment inspection', 'tuv',
    ],
  },
  {
    key: 'operatorTuvExpiry',
    patterns: [
      'operator tuv', 'op tuv', 'op. tuv', 'operator cert', 'certificate exp',
      'rigger cert', 'competency', 'card exp', 'cert exp',
    ],
  },
  {
    key: 'prvStickerExpiry',
    patterns: ['prv', 'site sticker', 'gate pass', 'aramco sticker', 'sticker exp'],
  },
  { key: 'location', patterns: ['location', 'work area', 'area', 'site', 'zone', 'yard', 'section'] },
  { key: 'shift', patterns: ['shift', 'day/night', 'duty'] },
  { key: 'nationality', patterns: ['nationality', 'nat.', 'nat', 'country'] },
  { key: 'brand', patterns: ['brand', 'make', 'manufacturer'] },
  { key: 'model', patterns: ['model year', 'model', 'year'] },
  { key: 'remarks', patterns: ['remarks', 'remark', 'notes', 'comment', 'comments', 'status'] },
];

function normalizeHeader(cell: unknown): string {
  return String(cell ?? '')
    .toLowerCase()
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchColumnField(headerText: string): FieldKey | null {
  if (!headerText) return null;
  // Exact match pass first
  for (const rule of HEADER_RULES) {
    for (const pat of rule.patterns) {
      if (headerText === pat) return rule.key;
    }
  }
  // Substring match pass (ordered specifically so "operator tuv" wins before generic "tuv")
  const orderedRules: Array<{ key: FieldKey; patterns: string[] }> = [
    HEADER_RULES.find((r) => r.key === 'operatorTuvExpiry')!,
    HEADER_RULES.find((r) => r.key === 'equipmentTuvExpiry')!,
    HEADER_RULES.find((r) => r.key === 'drivingLicenceExpiry')!,
    HEADER_RULES.find((r) => r.key === 'prvStickerExpiry')!,
    ...HEADER_RULES.filter(
      (r) => !['operatorTuvExpiry', 'equipmentTuvExpiry', 'drivingLicenceExpiry', 'prvStickerExpiry'].includes(r.key)
    ),
  ];

  for (const rule of orderedRules) {
    for (const pat of rule.patterns) {
      if (pat.length >= 3 && headerText.includes(pat)) {
        return rule.key;
      }
    }
  }
  return null;
}

function formatCellToString(value: unknown, isDateField: boolean): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date && !isNaN(value.getTime())) {
    return parseFlexibleDate(value).displayDate;
  }
  if (isDateField && typeof value === 'number' && value > 25000 && value < 80000) {
    return parseFlexibleDate(value).displayDate;
  }
  return String(value).replace(/\s+/g, ' ').trim();
}

export async function parseExcelFile(file: File): Promise<ImportPreviewSheet[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const results: ImportPreviewSheet[] = [];

  for (const sheetName of workbook.SheetNames) {
    const ws = workbook.Sheets[sheetName];
    if (!ws) continue;

    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    if (rows.length < 2) {
      results.push({ name: sheetName, records: [], matchedColumns: 0 });
      continue;
    }

    // Scan first 10 rows to detect the real header row (skips title banners)
    const maxScan = Math.min(rows.length, 10);
    let bestHeaderRow = 0;
    let bestScore = -1;

    for (let r = 0; r < maxScan; r++) {
      const row = rows[r] || [];
      let score = 0;
      const seen = new Set<FieldKey>();
      for (let c = 0; c < row.length; c++) {
        const matched = matchColumnField(normalizeHeader(row[c]));
        if (matched && !seen.has(matched)) {
          seen.add(matched);
          score++;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestHeaderRow = r;
      }
    }

    const headerRow = rows[bestHeaderRow] || [];
    const colMap: Partial<Record<FieldKey, number>> = {};

    for (let c = 0; c < headerRow.length; c++) {
      const matched = matchColumnField(normalizeHeader(headerRow[c]));
      if (matched && colMap[matched] === undefined) {
        colMap[matched] = c;
      }
    }

    const records: EquipmentRecord[] = [];
    const slug = sheetName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10) || 'sheet';

    for (let r = bestHeaderRow + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const hasData = row.some((cell) => String(cell ?? '').trim() !== '');
      if (!hasData) continue;

      const get = (key: FieldKey, isDate = false): string => {
        const idx = colMap[key];
        if (idx === undefined) return '';
        return formatCellToString(row[idx], isDate);
      };

      const equipmentType = get('equipmentType');
      const plateNo = get('plateNo');
      const operatorName = get('operatorName');

      // Skip subtotal or empty separator rows
      if (!equipmentType && !plateNo && !operatorName) continue;
      if (equipmentType.toLowerCase() === 'total' || operatorName.toLowerCase() === 'total') continue;

      records.push({
        id: `${slug}-imp-${Date.now()}-${r}`,
        sr: get('sr') || String(records.length + 1).padStart(2, '0'),
        equipmentType: equipmentType || 'Site Equipment',
        plateNo,
        operatorName,
        contactNumber: get('contactNumber'),
        operatorId: get('operatorId'),
        drivingLicenceExpiry: get('drivingLicenceExpiry', true),
        equipmentTuvExpiry: get('equipmentTuvExpiry', true),
        operatorTuvExpiry: get('operatorTuvExpiry', true),
        prvStickerExpiry: get('prvStickerExpiry', true),
        location: get('location'),
        shift: get('shift') || 'DAY',
        nationality: get('nationality'),
        brand: get('brand'),
        model: get('model'),
        remarks: get('remarks'),
      });
    }

    results.push({
      name: sheetName,
      records,
      matchedColumns: Object.keys(colMap).length,
    });
  }

  return results;
}

function buildExportRows(records: EquipmentRecord[], warningDays: number) {
  return records.map((rec, idx) => {
    const ev = evaluateRecord(rec, warningDays);
    const statusLabel =
      ev.overallStatus === 'expired'
        ? 'EXPIRED'
        : ev.overallStatus === 'expiring'
        ? 'EXPIRING SOON'
        : ev.overallStatus === 'valid'
        ? 'VALID'
        : 'NO DATES';

    return {
      SR: rec.sr || String(idx + 1).padStart(2, '0'),
      'Equipment Type': rec.equipmentType,
      'Plate / Serial No': rec.plateNo,
      'Operator Name': rec.operatorName,
      'Contact Number': rec.contactNumber,
      'Operator ID / Iqama': rec.operatorId,
      'Driving Licence Expiry': rec.drivingLicenceExpiry,
      'Equipment TUV Expiry': rec.equipmentTuvExpiry,
      'Operator TUV Expiry': rec.operatorTuvExpiry,
      'PRV / Sticker Expiry': rec.prvStickerExpiry || '',
      Location: rec.location,
      Shift: rec.shift,
      Nationality: rec.nationality,
      Brand: rec.brand,
      Model: rec.model,
      Remarks: rec.remarks,
      'Expiry Status': statusLabel,
      'Next Alert': ev.mostUrgent ? `${ev.mostUrgent.shortLabel}: ${ev.mostUrgent.message}` : '—',
    };
  });
}

function createFormattedWorksheet(records: EquipmentRecord[], warningDays: number): XLSX.WorkSheet {
  const rows = buildExportRows(records, warningDays);
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 7 },  // SR
    { wch: 22 }, // Equipment Type
    { wch: 16 }, // Plate
    { wch: 24 }, // Operator
    { wch: 18 }, // Contact
    { wch: 15 }, // Iqama
    { wch: 16 }, // Licence
    { wch: 16 }, // Eq TUV
    { wch: 16 }, // Op TUV
    { wch: 15 }, // PRV
    { wch: 16 }, // Location
    { wch: 8 },  // Shift
    { wch: 13 }, // Nationality
    { wch: 15 }, // Brand
    { wch: 14 }, // Model
    { wch: 28 }, // Remarks
    { wch: 15 }, // Expiry Status
    { wch: 28 }, // Next Alert
  ];
  return ws;
}

function sanitizeSheetTabName(name: string): string {
  return name.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet1';
}

export function exportRecordsToExcel(
  sheetName: string,
  records: EquipmentRecord[],
  warningDays = 30,
  filterSuffix = ''
): void {
  const wb = XLSX.utils.book_new();
  const ws = createFormattedWorksheet(records, warningDays);
  XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetTabName(sheetName));

  const dateStamp = new Date().toISOString().slice(0, 10);
  const cleanName = sheetName.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 32);
  const suffix = filterSuffix ? `_${filterSuffix}` : '';
  XLSX.writeFile(wb, `${cleanName}${suffix}_${dateStamp}.xlsx`);
}

export function exportEntireWorkbookToExcel(workbook: WorkbookData, warningDays = 30): void {
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  for (const [sheetName, records] of Object.entries(workbook)) {
    let safe = sanitizeSheetTabName(sheetName);
    let counter = 1;
    while (usedNames.has(safe)) {
      safe = `${safe.slice(0, 28)}_${counter++}`;
    }
    usedNames.add(safe);
    const ws = createFormattedWorksheet(records, warningDays);
    XLSX.utils.book_append_sheet(wb, ws, safe);
  }

  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `EQUIPMENT_DETAIL_LIST_${dateStamp}.xlsx`);
}
