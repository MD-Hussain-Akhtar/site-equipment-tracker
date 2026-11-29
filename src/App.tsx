import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Database,
  FileDown,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  Lock,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import { AlertsBanner } from './components/AlertsBanner';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { EquipmentCard } from './components/EquipmentCard';
import { EquipmentDetailModal } from './components/EquipmentDetailModal';
import { EquipmentFormModal } from './components/EquipmentFormModal';
import { EquipmentTable } from './components/EquipmentTable';
import { FleetAnalyticsPanel } from './components/FleetAnalyticsPanel';
import { ImportExcelModal } from './components/ImportExcelModal';
import { LoginScreen } from './components/LoginScreen';
import { PdfPreviewModal } from './components/PdfPreviewModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { SheetSidebar } from './components/SheetSidebar';
import { createInitialSampleWorkbook } from './data/sampleData';
import {
  AppSettings,
  EquipmentRecord,
  ImportPreviewSheet,
  StatusFilter,
  WorkbookData,
  WORKBOOK_SHEETS,
} from './types/equipment';
import { evaluateRecord } from './utils/dateParser';
import { exportEntireWorkbookToExcel, exportRecordsToExcel } from './utils/excelIO';
import {
  fetchAllFromGoogleSheets,
  loadCachedWorkbook,
  loadSettings,
  remoteAddRecord,
  remoteBulkImportSheet,
  remoteDeleteRecord,
  remoteUpdateRecord,
  saveCachedWorkbook,
  saveSettings,
} from './utils/sheetsApi';

type ViewMode = 'cards' | 'table';
type SortMode = 'urgent' | 'sr' | 'equipment' | 'operator';

export default function App() {
  // Authentication state (Bearer token kept strictly in React memory)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'setup' | 'login'>('login');
  const [envManagedPassword, setEnvManagedPassword] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [workbook, setWorkbook] = useState<WorkbookData>(() => {
    const cached = loadCachedWorkbook();
    return cached || createInitialSampleWorkbook();
  });

  const [activeSheet, setActiveSheet] = useState<string>(WORKBOOK_SHEETS[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('urgent');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [showAnalytics, setShowAnalytics] = useState(true);

  // Drawers & Modals
  const [mobileSheetDrawerOpen, setMobileSheetDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [inspectingRecordId, setInspectingRecordId] = useState<string | null>(null);
  const [editingRecord, setEditingRecord] = useState<EquipmentRecord | null>(null);
  const [editingSheetTarget, setEditingSheetTarget] = useState<string>(WORKBOOK_SHEETS[0]);
  const [deletingRecord, setDeletingRecord] = useState<EquipmentRecord | null>(null);

  // Async states & toast
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSavingRecord, setIsSavingRecord] = useState(false);
  const [isDeletingRecord, setIsDeletingRecord] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'info' | 'error' } | null>(
    null
  );

  const showToast = (message: string, tone: 'success' | 'info' | 'error' = 'info') => {
    setToast({ message, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist local workbook cache on every change
  useEffect(() => {
    saveCachedWorkbook(workbook);
  }, [workbook]);

  // Check authentication status on startup
  useEffect(() => {
    let active = true;
    fetch('/api/auth/status')
      .then((res) => res.json())
      .then((data: { configured?: boolean; envManaged?: boolean }) => {
        if (!active) return;
        setAuthMode(data.configured ? 'login' : 'setup');
        setEnvManagedPassword(Boolean(data.envManaged));
      })
      .catch(() => {
        if (!active) return;
        setAuthMode('login');
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Auto-fetch from Google Sheets after login if a URL is saved
  useEffect(() => {
    if (authToken && settings.scriptUrl) {
      void handleSyncNow(settings.scriptUrl, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken]);

  const handleLogout = async () => {
    const token = authToken;
    setAuthToken(null);
    setAuthMode('login');
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch {
      // Ignore network errors on logout
    }
  };

  const sheetNames = useMemo(() => {
    const ordered: string[] = [...WORKBOOK_SHEETS];
    for (const key of Object.keys(workbook)) {
      if (!ordered.includes(key)) {
        ordered.push(key);
      }
    }
    return ordered;
  }, [workbook]);

  const activeRecords = useMemo(() => workbook[activeSheet] || [], [workbook, activeSheet]);

  const evaluatedRows = useMemo(
    () =>
      activeRecords.map((record) => ({
        record,
        evaluation: evaluateRecord(record, settings.expiryWarningDays),
      })),
    [activeRecords, settings.expiryWarningDays]
  );

  const kpiCounts = useMemo(() => {
    let expired = 0;
    let expiring = 0;
    let valid = 0;
    for (const { evaluation } of evaluatedRows) {
      if (evaluation.overallStatus === 'expired') expired++;
      else if (evaluation.overallStatus === 'expiring') expiring++;
      else if (evaluation.overallStatus === 'valid') valid++;
    }
    return {
      total: evaluatedRows.length,
      expired,
      expiring,
      valid,
    };
  }, [evaluatedRows]);

  const availableLocations = useMemo(() => {
    const set = new Set<string>();
    for (const rec of activeRecords) {
      if (rec.location && rec.location.trim()) {
        set.add(rec.location.trim());
      }
    }
    return Array.from(set).sort();
  }, [activeRecords]);

  // Reset location filter if switching to a tab that doesn't contain it
  useEffect(() => {
    if (locationFilter !== 'ALL' && !availableLocations.includes(locationFilter)) {
      setLocationFilter('ALL');
    }
  }, [availableLocations, locationFilter]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = evaluatedRows.filter(({ record, evaluation }) => {
      if (statusFilter !== 'all' && evaluation.overallStatus !== statusFilter) {
        return false;
      }
      if (locationFilter !== 'ALL' && record.location.trim() !== locationFilter) {
        return false;
      }
      if (!q) return true;

      const haystack = [
        record.sr,
        record.equipmentType,
        record.plateNo,
        record.operatorName,
        record.contactNumber,
        record.operatorId,
        record.location,
        record.shift,
        record.nationality,
        record.brand,
        record.model,
        record.remarks,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });

    return [...matched].sort((a, b) => {
      if (sortMode === 'urgent') {
        return a.evaluation.sortPriority - b.evaluation.sortPriority;
      }
      if (sortMode === 'equipment') {
        return a.record.equipmentType.localeCompare(b.record.equipmentType);
      }
      if (sortMode === 'operator') {
        return a.record.operatorName.localeCompare(b.record.operatorName);
      }
      // SR sort (numeric aware)
      return a.record.sr.localeCompare(b.record.sr, undefined, { numeric: true });
    });
  }, [evaluatedRows, statusFilter, locationFilter, searchQuery, sortMode]);

  const nextSr = useMemo(() => {
    const count = (workbook[editingSheetTarget] || []).length + 1;
    return String(count).padStart(2, '0');
  }, [workbook, editingSheetTarget]);

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleSyncNow = async (overrideUrl?: string, silent = false) => {
    const targetUrl = (overrideUrl ?? settings.scriptUrl).trim();
    if (!targetUrl) {
      setSettingsOpen(true);
      return;
    }

    setIsSyncing(true);
    setSyncError(null);
    try {
      const response = await fetchAllFromGoogleSheets(targetUrl);
      if (response.sheets) {
        setWorkbook(response.sheets);
        const updatedSettings: AppSettings = {
          ...settings,
          scriptUrl: targetUrl,
          lastSyncedAt: new Date().toISOString(),
        };
        setSettings(updatedSettings);
        saveSettings(updatedSettings);
        if (!silent) {
          showToast(
            `Synced ${response.sheetNames?.length ?? 0} sheets from Google Sheets.`,
            'success'
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Google Apps Script URL.';
      setSyncError(msg);
      if (!silent) {
        showToast(`Sync failed: ${msg}`, 'error');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const openAddModal = () => {
    setEditingSheetTarget(activeSheet);
    setEditingRecord(null);
    setFormOpen(true);
  };

  const openEditModal = (sheetName: string, record: EquipmentRecord) => {
    setEditingSheetTarget(sheetName);
    setEditingRecord(record);
    setFormOpen(true);
  };

  const handleSaveRecord = async (record: EquipmentRecord, isEdit: boolean) => {
    setIsSavingRecord(true);
    const targetSheet = editingSheetTarget;

    // Optimistic local state update
    setWorkbook((prev) => {
      const list = prev[targetSheet] || [];
      const nextList = isEdit
        ? list.map((item) => (item.id === record.id ? record : item))
        : [...list, record];
      return { ...prev, [targetSheet]: nextList };
    });

    try {
      if (settings.scriptUrl && settings.autoSync) {
        if (isEdit) {
          await remoteUpdateRecord(settings.scriptUrl, targetSheet, record);
        } else {
          await remoteAddRecord(settings.scriptUrl, targetSheet, record);
        }
        const updatedSettings = { ...settings, lastSyncedAt: new Date().toISOString() };
        setSettings(updatedSettings);
        saveSettings(updatedSettings);
        showToast(
          isEdit ? 'Record updated & synced to Google Sheets.' : 'Record added & synced to Google Sheets.',
          'success'
        );
      } else {
        showToast(isEdit ? 'Record updated locally.' : 'Equipment record added.', 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Remote write error';
      setSyncError(msg);
      showToast(`Saved locally, but Google Sheets sync failed: ${msg}`, 'error');
    } finally {
      setIsSavingRecord(false);
      setFormOpen(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingRecord) return;
    setIsDeletingRecord(true);
    const target = deletingRecord;

    setWorkbook((prev) => ({
      ...prev,
      [activeSheet]: (prev[activeSheet] || []).filter((item) => item.id !== target.id),
    }));

    try {
      if (settings.scriptUrl && settings.autoSync) {
        await remoteDeleteRecord(settings.scriptUrl, activeSheet, target);
        showToast('Record deleted from Google Sheets.', 'success');
      } else {
        showToast('Record deleted.', 'info');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Remote delete failed';
      setSyncError(msg);
      showToast(`Removed locally, but remote delete failed: ${msg}`, 'error');
    } finally {
      setIsDeletingRecord(false);
      setDeletingRecord(null);
    }
  };

  const handleConfirmImport = async (
    sheets: ImportPreviewSheet[],
    mode: 'replace' | 'merge',
    pushToGoogleSheets: boolean
  ) => {
    setWorkbook((prev) => {
      const next: WorkbookData = { ...prev };
      for (const s of sheets) {
        if (mode === 'replace') {
          next[s.name] = s.records;
        } else {
          next[s.name] = [...(next[s.name] || []), ...s.records];
        }
      }
      return next;
    });

    // Switch to the first imported sheet with records
    const firstNonEmpty = sheets.find((s) => s.records.length > 0) || sheets[0];
    if (firstNonEmpty) {
      setActiveSheet(firstNonEmpty.name);
    }

    if (pushToGoogleSheets && settings.scriptUrl) {
      let pushedTabs = 0;
      for (const s of sheets) {
        if (s.records.length === 0) continue;
        await remoteBulkImportSheet(settings.scriptUrl, s.name, s.records, mode);
        pushedTabs++;
      }
      const updatedSettings = { ...settings, lastSyncedAt: new Date().toISOString() };
      setSettings(updatedSettings);
      saveSettings(updatedSettings);
      showToast(`Imported Excel & pushed ${pushedTabs} tabs to Google Sheets.`, 'success');
    } else {
      const total = sheets.reduce((sum, s) => sum + s.records.length, 0);
      showToast(`Imported ${total} records across ${sheets.length} sheets.`, 'success');
    }
  };

  const handleResetDemoData = () => {
    const sample = createInitialSampleWorkbook();
    setWorkbook(sample);
    setActiveSheet(WORKBOOK_SHEETS[0]);
    setStatusFilter('all');
    setSearchQuery('');
    showToast('Restored pre-loaded sample data across all 12 sheets.', 'info');
  };

  const handleExportActiveExcel = () => {
    const suffix = statusFilter === 'all' ? '' : statusFilter;
    exportRecordsToExcel(
      activeSheet,
      filteredRows.map((r) => r.record),
      settings.expiryWarningDays,
      suffix
    );
    showToast(`Exported ${filteredRows.length} rows to Excel (.xlsx).`, 'success');
  };

  const handleExportWorkbookExcel = () => {
    exportEntireWorkbookToExcel(workbook, settings.expiryWarningDays);
    showToast(`Exported all ${sheetNames.length} workbook sheets to Excel (.xlsx).`, 'success');
  };

  const activeFilterLabel = useMemo(() => {
    const base =
      statusFilter === 'all'
        ? 'All Records'
        : statusFilter === 'expired'
        ? 'Expired Only'
        : statusFilter === 'expiring'
        ? `Expiring Within ${settings.expiryWarningDays}d`
        : 'Valid Only';
    return locationFilter !== 'ALL' ? `${base} · ${locationFilter}` : base;
  }, [statusFilter, locationFilter, settings.expiryWarningDays]);

  const inspectingRow = useMemo(() => {
    if (!inspectingRecordId) return null;
    return evaluatedRows.find((r) => r.record.id === inspectingRecordId) || null;
  }, [evaluatedRows, inspectingRecordId]);

  const handleOpenPdfPreview = () => {
    setPdfPreviewOpen(true);
  };

  const filterOptions: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: 'all', label: 'All', count: kpiCounts.total },
    { key: 'expiring', label: 'Expiring Soon', count: kpiCounts.expiring },
    { key: 'expired', label: 'Expired', count: kpiCounts.expired },
    { key: 'valid', label: 'Valid', count: kpiCounts.valid },
  ];

  if (!authToken) {
    return (
      <>
        <LoginScreen
          mode={authMode}
          loadingStatus={authLoading}
          onAuthenticated={(token, envManaged) => {
            setAuthToken(token);
            setAuthMode('login');
            setEnvManagedPassword(envManaged);
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Compact Sticky Top Navigation Bar (56px height) */}
      <header className="sticky top-0 z-30 h-14 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="flex h-full items-center justify-between gap-4 px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSheetDrawerOpen(true)}
              aria-label="Open workbook sheets"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-zinc-100 lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <span className="font-display text-base font-bold tracking-tight text-zinc-50 whitespace-nowrap shrink-0">
              SiteFleet TUV Monitor
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={() => (settings.scriptUrl ? handleSyncNow() : setSettingsOpen(true))}
              disabled={isSyncing}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              title={
                settings.scriptUrl
                  ? 'Sync live data from Google Sheets'
                  : 'Connect Google Sheets backend'
              }
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin text-amber-400' : 'text-zinc-400'}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {settings.scriptUrl ? (isSyncing ? 'Syncing' : 'Sync Now') : 'Demo Mode'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Google Sheets Settings and Code.gs"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Settings className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              <span className="hidden md:inline">Sheets Setup</span>
            </button>

            <button
              type="button"
              onClick={openAddModal}
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 text-xs font-bold text-zinc-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Equipment</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Lock app"
              title="Lock app & return to password screen"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/90 text-zinc-400 hover:border-red-500/40 hover:text-red-300 transition-colors shrink-0"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Shell: Desktop Sidebar + Fluid Content Area */}
      <div className="flex min-h-[calc(100vh-3.5rem)]">
        <SheetSidebar
          sheetNames={sheetNames}
          activeSheet={activeSheet}
          workbook={workbook}
          warningDays={settings.expiryWarningDays}
          mobileOpen={mobileSheetDrawerOpen}
          onCloseMobile={() => setMobileSheetDrawerOpen(false)}
          onSelectSheet={(name) => setActiveSheet(name)}
        />

        <main className="min-w-0 flex-1 px-4 py-5 pb-24 lg:px-7 lg:py-6 lg:pb-10">
          <div className="mx-auto max-w-[1440px] space-y-5">
            {/* Mobile Horizontal Sheet Selector */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:hidden">
              {sheetNames.map((name) => {
                const active = name === activeSheet;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setActiveSheet(name)}
                    className={`min-h-[38px] rounded-lg border px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                        : 'border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>

            {/* Active Sheet Header + Excel/PDF Actions */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <Database className="h-3.5 w-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
                  <span>
                    {settings.scriptUrl ? 'Connected to Google Sheets' : 'Offline / Demo Workbook'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{activeRecords.length} records in tab</span>
                </div>
                <h1 className="mt-1 truncate text-xl font-bold tracking-tight text-zinc-50 sm:text-2xl">
                  {activeSheet}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/80 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  <span>Import .xlsx</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportActiveExcel}
                  disabled={filteredRows.length === 0}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/80 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                  title="Download active sheet (or filtered rows) with Expiry Status column"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Export .xlsx</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportWorkbookExcel}
                  className="hidden xl:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/80 px-3 text-xs font-medium text-zinc-300 hover:bg-zinc-800 transition-colors whitespace-nowrap"
                  title="Download all workbook sheets in one .xlsx file"
                >
                  <FileDown className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                  <span>Full Workbook</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenPdfPreview}
                  disabled={filteredRows.length === 0}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-500/12 px-3 text-xs font-semibold text-red-200 hover:bg-red-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                  <span>PDF Report</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAnalytics((prev) => !prev)}
                  aria-pressed={showAnalytics}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                    showAnalytics
                      ? 'border-amber-500/40 bg-amber-500/12 text-amber-200'
                      : 'border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Analytics</span>
                </button>
              </div>
            </div>

            {/* Pinned Upcoming & Expired Alerts Banner/Drawer */}
            <AlertsBanner
              activeSheet={activeSheet}
              workbook={workbook}
              warningDays={settings.expiryWarningDays}
              onRenewRecord={(sheetName, rec) => openEditModal(sheetName, rec)}
              onJumpToSheet={(sheetName) => setActiveSheet(sheetName)}
            />

            {/* Top KPI Summary Bar (Clickable to Filter) */}
            <section
              aria-label="Equipment status summary"
              className="grid grid-cols-2 gap-3 lg:grid-cols-4"
            >
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left backdrop-blur-md transition-colors ${
                  statusFilter === 'all'
                    ? 'border-zinc-600 bg-zinc-900/90'
                    : 'border-zinc-800/80 bg-zinc-900/50 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
                  <span>Total Equipment</span>
                  <FileSpreadsheet className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                </div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-zinc-50 sm:text-3xl">
                  {kpiCounts.total}
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setStatusFilter((prev) => (prev === 'expiring' ? 'all' : 'expiring'))
                }
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left backdrop-blur-md transition-colors ${
                  statusFilter === 'expiring'
                    ? 'border-amber-500/60 bg-amber-950/35'
                    : 'border-amber-500/25 bg-zinc-900/55 hover:border-amber-500/45'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-medium text-amber-300">
                  <span>Expiring Soon ({settings.expiryWarningDays}d)</span>
                  <Clock className="h-4 w-4 text-amber-400" aria-hidden="true" />
                </div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-200 sm:text-3xl">
                  {kpiCounts.expiring}
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setStatusFilter((prev) => (prev === 'expired' ? 'all' : 'expired'))
                }
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left backdrop-blur-md transition-colors ${
                  statusFilter === 'expired'
                    ? 'border-red-500/60 bg-red-950/35'
                    : 'border-red-500/25 bg-zinc-900/55 hover:border-red-500/45'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-medium text-red-300">
                  <span>Expired</span>
                  <AlertTriangle className="h-4 w-4 text-red-400" aria-hidden="true" />
                </div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-red-200 sm:text-3xl">
                  {kpiCounts.expired}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter((prev) => (prev === 'valid' ? 'all' : 'valid'))}
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left backdrop-blur-md transition-colors ${
                  statusFilter === 'valid'
                    ? 'border-emerald-500/60 bg-emerald-950/30'
                    : 'border-emerald-500/25 bg-zinc-900/55 hover:border-emerald-500/45'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-medium text-emerald-300">
                  <span>Valid</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                </div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-200 sm:text-3xl">
                  {kpiCounts.valid}
                </div>
              </button>
            </section>

            {/* Visual Fleet Compliance Analytics Panel */}
            {showAnalytics && (
              <FleetAnalyticsPanel
                rows={evaluatedRows}
                warningDays={settings.expiryWarningDays}
                selectedLocation={locationFilter}
                onSelectLocation={(loc) => setLocationFilter(loc)}
                onSelectStatus={(st) => setStatusFilter((prev) => (prev === st ? 'all' : st))}
              />
            )}

            {/* Instant Search, Filter Controls & View Toggle */}
            <section
              aria-label="Search and filter equipment"
              className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3.5 backdrop-blur-md"
            >
              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                {/* Search Input */}
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search plate/serial, operator name, equipment type, location, or Iqama..."
                    className="h-11 w-full rounded-xl border border-zinc-800 bg-zinc-950/80 pl-10 pr-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Location Select, Sort & View Toggle */}
                <div className="flex flex-wrap items-center gap-2">
                  {availableLocations.length > 0 && (
                    <select
                      aria-label="Filter by location"
                      value={locationFilter}
                      onChange={(e) => setLocationFilter(e.target.value)}
                      className="h-11 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 text-xs font-medium text-zinc-200 focus:border-amber-500/60 focus:outline-none"
                    >
                      <option value="ALL">All Locations</option>
                      {availableLocations.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  )}

                  <select
                    aria-label="Sort records"
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    className="h-11 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 text-xs font-medium text-zinc-200 focus:border-amber-500/60 focus:outline-none"
                  >
                    <option value="urgent">Sort: Urgent First</option>
                    <option value="sr">Sort: SR Number</option>
                    <option value="equipment">Sort: Equipment Type</option>
                    <option value="operator">Sort: Operator Name</option>
                  </select>

                  <div className="flex h-11 items-center rounded-xl border border-zinc-800 bg-zinc-950/80 p-1">
                    <button
                      type="button"
                      onClick={() => setViewMode('cards')}
                      aria-pressed={viewMode === 'cards'}
                      className={`inline-flex h-full items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        viewMode === 'cards'
                          ? 'bg-zinc-800 text-zinc-50'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cards</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      aria-pressed={viewMode === 'table'}
                      className={`inline-flex h-full items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        viewMode === 'table'
                          ? 'bg-zinc-800 text-zinc-50'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Table</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Status Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {filterOptions.map((opt) => {
                    const active = statusFilter === opt.key;
                    const activeStyle =
                      opt.key === 'expired'
                        ? 'border-red-500/50 bg-red-500/20 text-red-200'
                        : opt.key === 'expiring'
                        ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                        : opt.key === 'valid'
                        ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                        : 'border-zinc-600 bg-zinc-800 text-zinc-50';

                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setStatusFilter(opt.key)}
                        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? activeStyle
                            : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span className="font-mono text-[11px] tabular-nums opacity-80">
                          {opt.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <span className="text-xs text-zinc-400 tabular-nums">
                  Showing <span className="font-semibold text-zinc-200">{filteredRows.length}</span>{' '}
                  of {activeRecords.length}
                </span>
              </div>
            </section>

            {/* Equipment Records Display: Cards or Table */}
            {filteredRows.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800/80 bg-zinc-900/40 px-6 py-14 text-center">
                <FileSpreadsheet className="h-10 w-10 text-zinc-600" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-zinc-200">
                  {activeRecords.length === 0
                    ? 'No records in this sheet yet'
                    : 'No matching equipment records'}
                </h3>
                <p className="mt-1 max-w-md text-xs text-zinc-400">
                  {activeRecords.length === 0
                    ? 'Add your first equipment entry manually or import your Excel workbook (.xlsx).'
                    : 'Try adjusting your search keywords, location filter, or status filter.'}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  {activeRecords.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('all');
                        setLocationFilter('ALL');
                      }}
                      className="min-h-[42px] rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 transition-colors"
                    >
                      Clear Filters
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-zinc-950 hover:bg-amber-400 transition-colors"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add Equipment</span>
                  </button>
                </div>
              </div>
            ) : viewMode === 'cards' ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {filteredRows.map(({ record, evaluation }) => (
                  <EquipmentCard
                    key={record.id}
                    record={record}
                    evaluation={evaluation}
                    onInspect={(rec) => setInspectingRecordId(rec.id)}
                    onEdit={(rec) => openEditModal(activeSheet, rec)}
                    onDelete={(rec) => setDeletingRecord(rec)}
                  />
                ))}
              </div>
            ) : (
              <EquipmentTable
                rows={filteredRows}
                onInspect={(rec) => setInspectingRecordId(rec.id)}
                onEdit={(rec) => openEditModal(activeSheet, rec)}
                onDelete={(rec) => setDeletingRecord(rec)}
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile Floating + Add Equipment Button (Thumb Zone) */}
      <button
        type="button"
        onClick={openAddModal}
        aria-label="Add Equipment"
        className="fixed bottom-5 right-5 z-30 inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-amber-500 px-4 font-display text-sm font-bold text-zinc-950 shadow-xl shadow-black/50 hover:bg-amber-400 active:scale-[0.97] transition-all sm:hidden"
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
        <span>Add Equipment</span>
      </button>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md sm:bottom-6 ${
            toast.tone === 'error'
              ? 'border-red-500/45 bg-red-950/90 text-red-100'
              : toast.tone === 'success'
              ? 'border-emerald-500/45 bg-emerald-950/90 text-emerald-100'
              : 'border-zinc-700 bg-zinc-900/95 text-zinc-100'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Modals */}
      <EquipmentFormModal
        isOpen={formOpen}
        sheetName={editingSheetTarget}
        initialRecord={editingRecord}
        nextSr={nextSr}
        warningDays={settings.expiryWarningDays}
        saving={isSavingRecord}
        onClose={() => setFormOpen(false)}
        onSave={handleSaveRecord}
      />

      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        isSyncing={isSyncing}
        syncError={syncError}
        authToken={authToken}
        envManagedPassword={envManagedPassword}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={handleSaveSettings}
        onSyncNow={handleSyncNow}
        onResetDemoData={handleResetDemoData}
        onPasswordChanged={(newToken) => {
          setAuthToken(newToken);
          showToast('Login password updated.', 'success');
        }}
        onLogout={handleLogout}
      />

      <ImportExcelModal
        isOpen={importOpen}
        hasGoogleSheetsUrl={Boolean(settings.scriptUrl)}
        onClose={() => setImportOpen(false)}
        onConfirmImport={handleConfirmImport}
      />

      <ConfirmDeleteModal
        record={deletingRecord}
        sheetName={activeSheet}
        deleting={isDeletingRecord}
        onCancel={() => setDeletingRecord(null)}
        onConfirm={handleConfirmDelete}
      />

      <EquipmentDetailModal
        record={inspectingRow?.record || null}
        evaluation={inspectingRow?.evaluation || null}
        sheetName={activeSheet}
        onClose={() => setInspectingRecordId(null)}
        onEdit={(rec) => openEditModal(activeSheet, rec)}
        onDelete={(rec) => setDeletingRecord(rec)}
      />

      <PdfPreviewModal
        isOpen={pdfPreviewOpen}
        sheetName={activeSheet}
        records={filteredRows.map((r) => r.record)}
        filterLabel={activeFilterLabel}
        searchQuery={searchQuery}
        warningDays={settings.expiryWarningDays}
        onClose={() => setPdfPreviewOpen(false)}
        onDownloaded={(filename) => {
          showToast(`Downloaded ${filename}`, 'success');
        }}
        onError={(msg) => {
          showToast(`PDF generation error: ${msg}`, 'error');
        }}
      />

      <OfflineIndicator />
    </div>
  );
}
