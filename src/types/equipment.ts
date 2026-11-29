export const WORKBOOK_SHEETS = [
  'CURRENT EQUIPMENT DETAIL LIST',
  'TCF EQUIPMENT DETAIL 18.SEP.202',
  'CURRENT EQUIPMENT IN SITE LIST',
  'DISPOSAL FORMAT OF OP&EQ. 4',
  'rigger recrds',
  'DUMP TRUCK',
  'RS CASTING AREA EQUIPMENT',
  'RC FORMAT OF OP&EQ. 5',
  'DISPOSAL AREA EQUIPMENT',
  'WL-5492EAA',
  'EQUIPMENT LIST OF WP ATTACHMENT',
  'INDEX OF CHECHLIST SR NUMBER',
] as const;

export type ExpiryStatus = 'expired' | 'expiring' | 'valid' | 'missing';

export interface EquipmentRecord {
  id: string;
  sr: string;
  equipmentType: string;
  plateNo: string;
  operatorName: string;
  contactNumber: string;
  operatorId: string;
  drivingLicenceExpiry: string;
  equipmentTuvExpiry: string;
  operatorTuvExpiry: string;
  prvStickerExpiry?: string;
  location: string;
  shift: string;
  nationality: string;
  brand: string;
  model: string;
  remarks: string;
  updatedAt?: string;
}

export type WorkbookData = Record<string, EquipmentRecord[]>;

export interface ParsedDateResult {
  raw: string;
  date: Date | null;
  isoDate: string | null;
  displayDate: string;
  wasCorrected: boolean;
  correctionNote?: string;
}

export interface ExpiryEvaluation {
  fieldKey: 'equipmentTuvExpiry' | 'operatorTuvExpiry' | 'drivingLicenceExpiry' | 'prvStickerExpiry';
  fieldLabel: string;
  shortLabel: string;
  parsed: ParsedDateResult;
  status: ExpiryStatus;
  daysRemaining: number | null;
  message: string;
}

export interface RecordEvaluation {
  overallStatus: ExpiryStatus;
  checks: ExpiryEvaluation[];
  mostUrgent: ExpiryEvaluation | null;
  expiredCount: number;
  expiringCount: number;
  validCount: number;
  sortPriority: number; // lower = more urgent
}

export type StatusFilter = 'all' | 'expiring' | 'expired' | 'valid';

export interface AppSettings {
  scriptUrl: string;
  autoSync: boolean;
  lastSyncedAt: string | null;
  expiryWarningDays: number;
}

export interface ImportPreviewSheet {
  name: string;
  records: EquipmentRecord[];
  matchedColumns: number;
}
