import { AppSettings, EquipmentRecord, WorkbookData, WORKBOOK_SHEETS } from '../types/equipment';

const STORAGE_DATA_KEY = 'sitefleet_workbook_data_v1';
const STORAGE_SETTINGS_KEY = 'sitefleet_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  scriptUrl: '',
  autoSync: true,
  lastSyncedAt: null,
  expiryWarningDays: 30,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota errors
  }
}

export function loadCachedWorkbook(): WorkbookData | null {
  try {
    const raw = localStorage.getItem(STORAGE_DATA_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkbookData;
    if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCachedWorkbook(data: WorkbookData): void {
  try {
    localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

export function isValidAppsScriptUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.includes('google.com');
  } catch {
    return false;
  }
}

export interface SheetsGetResponse {
  ok: boolean;
  spreadsheetName?: string;
  sheetNames?: string[];
  sheets?: WorkbookData;
  updatedAt?: string;
  error?: string;
}

export interface SheetsPostResponse {
  ok: boolean;
  action?: string;
  sheetName?: string;
  record?: EquipmentRecord;
  deleted?: boolean;
  count?: number;
  error?: string;
}

export async function fetchAllFromGoogleSheets(scriptUrl: string): Promise<SheetsGetResponse> {
  const trimmed = scriptUrl.trim();
  if (!trimmed) {
    throw new Error('No Google Apps Script Web App URL configured.');
  }

  const separator = trimmed.includes('?') ? '&' : '?';
  const res = await fetch(`${trimmed}${separator}t=${Date.now()}`, {
    method: 'GET',
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`Google Sheets returned HTTP ${res.status}`);
  }

  const json = (await res.json()) as SheetsGetResponse;
  if (!json.ok) {
    throw new Error(json.error || 'Apps Script returned an error');
  }

  // Ensure all 12 standard workbook sheets exist as keys even if empty in the remote sheet
  const merged: WorkbookData = {};
  for (const name of WORKBOOK_SHEETS) {
    merged[name] = [];
  }
  if (json.sheets) {
    for (const [k, rows] of Object.entries(json.sheets)) {
      merged[k] = Array.isArray(rows) ? rows : [];
    }
  }

  return {
    ...json,
    sheets: merged,
  };
}

/**
 * Uses Content-Type: text/plain;charset=utf-8 to avoid browser CORS preflight (OPTIONS)
 * which Google Apps Script Web Apps do not support directly.
 */
async function postToGoogleSheets(
  scriptUrl: string,
  payload: Record<string, unknown>
): Promise<SheetsPostResponse> {
  const trimmed = scriptUrl.trim();
  if (!trimmed) {
    throw new Error('No Google Apps Script Web App URL configured.');
  }

  const res = await fetch(trimmed, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Google Sheets POST failed (HTTP ${res.status})`);
  }

  const json = (await res.json()) as SheetsPostResponse;
  if (!json.ok) {
    throw new Error(json.error || 'Apps Script write failed');
  }
  return json;
}

export async function remoteAddRecord(
  scriptUrl: string,
  sheetName: string,
  record: EquipmentRecord
): Promise<SheetsPostResponse> {
  return postToGoogleSheets(scriptUrl, { action: 'add', sheetName, record });
}

export async function remoteUpdateRecord(
  scriptUrl: string,
  sheetName: string,
  record: EquipmentRecord
): Promise<SheetsPostResponse> {
  return postToGoogleSheets(scriptUrl, { action: 'update', sheetName, record });
}

export async function remoteDeleteRecord(
  scriptUrl: string,
  sheetName: string,
  record: EquipmentRecord
): Promise<SheetsPostResponse> {
  return postToGoogleSheets(scriptUrl, {
    action: 'delete',
    sheetName,
    id: record.id,
    sr: record.sr,
    plateNo: record.plateNo,
  });
}

export async function remoteBulkImportSheet(
  scriptUrl: string,
  sheetName: string,
  records: EquipmentRecord[],
  mode: 'replace' | 'merge'
): Promise<SheetsPostResponse> {
  return postToGoogleSheets(scriptUrl, {
    action: 'bulkImport',
    sheetName,
    records,
    mode,
  });
}
