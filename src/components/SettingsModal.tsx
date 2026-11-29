import React, { useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Database,
  Download,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  X,
} from 'lucide-react';
import { GOOGLE_APPS_SCRIPT_CODE } from '../data/appsScriptCode';
import { AppSettings } from '../types/equipment';
import { isValidAppsScriptUrl } from '../utils/sheetsApi';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  isSyncing: boolean;
  syncError: string | null;
  authToken: string | null;
  envManagedPassword: boolean;
  onClose: () => void;
  onSaveSettings: (next: AppSettings) => void;
  onSyncNow: (overrideUrl?: string) => Promise<void>;
  onResetDemoData: () => void;
  onPasswordChanged: (newToken: string) => void;
  onLogout: () => void;
}

export function SettingsModal({
  isOpen,
  settings,
  isSyncing,
  syncError,
  authToken,
  envManagedPassword,
  onClose,
  onSaveSettings,
  onSyncNow,
  onResetDemoData,
  onPasswordChanged,
  onLogout,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'connection' | 'script' | 'security'>('connection');
  const [url, setUrl] = useState(settings.scriptUrl);
  const [autoSync, setAutoSync] = useState(settings.autoSync);
  const [warningDays, setWarningDays] = useState(settings.expiryWarningDays);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Security password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState<{ text: string; tone: 'success' | 'error' } | null>(
    null
  );

  useEffect(() => {
    if (isOpen) {
      setUrl(settings.scriptUrl);
      setAutoSync(settings.autoSync);
      setWarningDays(settings.expiryWarningDays);
      setSavedNotice(false);
      setPwMessage(null);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const urlTrimmed = url.trim();
  const urlValid = !urlTrimmed || isValidAppsScriptUrl(urlTrimmed);

  const handleSave = () => {
    if (!urlValid) return;
    onSaveSettings({
      ...settings,
      scriptUrl: urlTrimmed,
      autoSync,
      expiryWarningDays: Math.max(7, Math.min(180, Number(warningDays) || 30)),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSaveAndSync = async () => {
    if (!urlTrimmed || !urlValid) return;
    onSaveSettings({
      ...settings,
      scriptUrl: urlTrimmed,
      autoSync,
      expiryWarningDays: Math.max(7, Math.min(180, Number(warningDays) || 30)),
    });
    await onSyncNow(urlTrimmed);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = GOOGLE_APPS_SCRIPT_CODE;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([GOOGLE_APPS_SCRIPT_CODE], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'Code.gs';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMessage(null);

    if (newPassword.length < 4) {
      setPwMessage({ text: 'New password must be at least 4 characters.', tone: 'error' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwMessage({ text: 'New passwords do not match.', tone: 'error' });
      return;
    }

    setPwSaving(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.ok || !data.token) {
        setPwMessage({ text: data.error || 'Could not update password.', tone: 'error' });
        return;
      }
      onPasswordChanged(data.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPwMessage({ text: 'App password updated successfully.', tone: 'success' });
    } catch {
      setPwMessage({ text: 'Network error while updating password.', tone: 'error' });
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 id="settings-modal-title" className="text-base font-bold text-zinc-50">
              Google Sheets Backend &amp; Security Settings
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Manage Google Sheets sync, Apps Script code, and login password.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-zinc-800/80 bg-zinc-900/40 px-5 py-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('connection')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'connection'
                ? 'bg-zinc-800 text-zinc-50'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Connection &amp; Sync</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('script')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'script'
                ? 'bg-zinc-800 text-zinc-50'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Apps Script (Code.gs)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'security'
                ? 'bg-zinc-800 text-zinc-50'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Password &amp; Lock</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {activeTab === 'connection' ? (
            <div className="space-y-5">
              <div>
                <label
                  htmlFor="apps-script-url"
                  className="mb-1.5 block text-xs font-semibold text-zinc-200"
                >
                  Google Apps Script Web App URL
                </label>
                <input
                  id="apps-script-url"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className={`h-11 w-full rounded-xl border bg-zinc-900 px-3.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none ${
                    urlValid
                      ? 'border-zinc-800 focus:border-amber-500/60'
                      : 'border-red-500/60 focus:border-red-400'
                  }`}
                />
                {!urlValid ? (
                  <p className="mt-1.5 text-xs text-red-300">
                    Enter a valid HTTPS Google Apps Script Web App URL ending in /exec.
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-zinc-400">
                    Saved locally in your browser. Leave blank to operate in offline / local demo mode.
                  </p>
                )}
              </div>

              {syncError && (
                <div className="rounded-xl border border-red-500/40 bg-red-950/35 px-4 py-3 text-xs text-red-200">
                  <span className="font-semibold">Last sync error: </span>
                  {syncError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                  <input
                    type="checkbox"
                    checked={autoSync}
                    onChange={(e) => setAutoSync(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-zinc-700 bg-zinc-950 accent-amber-500"
                  />
                  <div>
                    <div className="text-xs font-semibold text-zinc-100">
                      Auto-sync CRUD edits
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      Immediately push Add, Edit/Renew, and Delete actions to Google Sheets when connected.
                    </div>
                  </div>
                </label>

                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                  <label
                    htmlFor="warning-days"
                    className="block text-xs font-semibold text-zinc-100"
                  >
                    Expiring Soon Threshold (Days)
                  </label>
                  <input
                    id="warning-days"
                    type="number"
                    min={7}
                    max={180}
                    value={warningDays}
                    onChange={(e) => setWarningDays(Number(e.target.value))}
                    className="mt-2 h-9 w-28 rounded-lg border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs tabular-nums text-zinc-100 focus:border-amber-500/60 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-4 py-3">
                <div className="text-xs text-zinc-400">
                  <div>
                    Current Mode:{' '}
                    <span className="font-semibold text-zinc-100">
                      {settings.scriptUrl ? 'Live Google Sheets' : 'Offline / Demo Mode'}
                    </span>
                  </div>
                  {settings.lastSyncedAt && (
                    <div className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums">
                      Last synced: {new Date(settings.lastSyncedAt).toLocaleString()}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onResetDemoData}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-300 hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Sample Data</span>
                </button>
              </div>
            </div>
          ) : activeTab === 'script' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 text-xs leading-relaxed text-zinc-300">
                <p className="font-semibold text-zinc-100">Quick Deployment Steps (2 minutes):</p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-zinc-400">
                  <li>
                    Import <span className="font-mono text-zinc-200">(01) EQUIPMENT DETAIL LIST_032349.xlsx</span> into Google Sheets.
                  </li>
                  <li>
                    Open <span className="font-medium text-zinc-200">Extensions → Apps Script</span>, delete existing code, and paste <span className="font-mono text-zinc-200">Code.gs</span> below.
                  </li>
                  <li>
                    Click <span className="font-medium text-zinc-200">Deploy → New deployment → Web app</span>. Set <em>Execute as: Me</em> and <em>Who has access: Anyone</em>.
                  </li>
                  <li>
                    Copy the generated <span className="font-mono text-zinc-200">/exec</span> URL and save it in the <strong>Connection &amp; Sync</strong> tab.
                  </li>
                </ol>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-zinc-300">Code.gs</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadCode}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download Code.gs</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-amber-400 transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy Code.gs</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <pre className="max-h-80 overflow-auto rounded-xl border border-zinc-800 bg-zinc-900/90 p-4 font-mono text-[11px] leading-relaxed text-zinc-300">
                <code>{GOOGLE_APPS_SCRIPT_CODE}</code>
              </pre>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
                <div>
                  <div className="text-xs font-semibold text-zinc-100">App Startup Password Lock</div>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {envManagedPassword
                      ? 'Managed permanently via the APP_PASSWORD secret in Settings → Secrets.'
                      : 'Active for this server session. Set APP_PASSWORD in Settings → Secrets for permanent persistence across deployments.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLogout();
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-500/15 px-3.5 text-xs font-semibold text-red-200 hover:bg-red-500/25 transition-colors whitespace-nowrap"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lock App Now</span>
                </button>
              </div>

              {!envManagedPassword && (
                <form
                  onSubmit={handleChangePassword}
                  className="space-y-3.5 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4"
                >
                  <h3 className="text-xs font-semibold text-zinc-200">Change Login Password</h3>

                  {pwMessage && (
                    <div
                      className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                        pwMessage.tone === 'success'
                          ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200'
                          : 'border-red-500/40 bg-red-950/35 text-red-200'
                      }`}
                    >
                      {pwMessage.text}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs text-zinc-400">Current Password</label>
                      <input
                        type="password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 focus:border-amber-500/60 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-400">New Password</label>
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 focus:border-amber-500/60 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-400">Confirm New</label>
                      <input
                        type="password"
                        required
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 focus:border-amber-500/60 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={pwSaving}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-60 transition-colors"
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{pwSaving ? 'Updating...' : 'Update Password'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-950 px-5 py-3.5">
          <div className="text-xs text-emerald-400">
            {savedNotice && 'Settings saved to localStorage.'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-zinc-800 bg-zinc-900 px-4 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 transition-colors"
            >
              Close
            </button>
            {activeTab === 'connection' && (
              <>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!urlValid}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-4 text-xs font-semibold text-zinc-100 hover:bg-zinc-700 disabled:opacity-50 transition-colors"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save</span>
                </button>
                {urlTrimmed && (
                  <button
                    type="button"
                    onClick={handleSaveAndSync}
                    disabled={!urlValid || isSyncing}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-50 transition-colors"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{isSyncing ? 'Syncing...' : 'Save & Sync Now'}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
