import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition-colors whitespace-nowrap shrink-0"
        title="Install SiteFleet as an app on your phone or PC"
      >
        <Download className="h-3.5 w-3.5 text-sky-300 shrink-0" aria-hidden="true" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md overflow-hidden rounded-t-3xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="SiteFleet App Icon"
                  className="h-10 w-10 rounded-xl border border-zinc-700 object-cover"
                />
                <div>
                  <h2 id="pwa-install-title" className="text-base font-bold text-zinc-50">
                    Install SiteFleet App
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Add to your Home Screen for full-screen &amp; offline use.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4 px-5 py-5 text-xs leading-relaxed text-zinc-300">
              {isInIframe && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 p-3.5 text-amber-100">
                  <p className="font-semibold">Open directly in your browser first</p>
                  <p className="mt-1 text-[11px] text-amber-200/90">
                    Preview frames block browser install popups. Open the live app URL directly in Chrome or Safari, then tap <strong>Install App</strong>.
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <a
                      href={currentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-500 px-3 text-xs font-bold text-zinc-950 hover:bg-amber-400 transition-colors"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open in New Tab</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-500/35 bg-zinc-950/70 px-3 text-xs font-medium text-amber-100 hover:bg-zinc-900 transition-colors"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                          <span>Link Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy App Link</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {isIOS ? (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-zinc-100">
                    <Share className="h-4 w-4 text-sky-400" aria-hidden="true" />
                    <span>iPhone / iPad (Safari)</span>
                  </div>
                  <ol className="list-decimal space-y-1.5 pl-4 text-zinc-300">
                    <li>Tap the <strong>Share</strong> icon in Safari&apos;s bottom toolbar.</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    <li>Tap <strong>Add</strong> in the top-right corner.</li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 font-semibold text-zinc-100">
                      <Smartphone className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                      <span>Android (Chrome)</span>
                    </div>
                    <p className="text-zinc-400">
                      Tap the <strong>⋮ menu</strong> at top-right → <strong>Install app</strong> (or <strong>Add to Home screen</strong>).
                    </p>
                  </div>

                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 font-semibold text-zinc-100">
                      <Share className="h-4 w-4 text-sky-400" aria-hidden="true" />
                      <span>iPhone / iPad (Safari)</span>
                    </div>
                    <p className="text-zinc-400">
                      Tap <strong>Share</strong> → <strong>Add to Home Screen</strong> → <strong>Add</strong>.
                    </p>
                  </div>

                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 font-semibold text-zinc-100">
                      <Download className="h-4 w-4 text-amber-400" aria-hidden="true" />
                      <span>Desktop (Chrome / Edge)</span>
                    </div>
                    <p className="text-zinc-400">
                      Click the <strong>Install</strong> icon on the right side of the browser address bar.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-zinc-800 bg-zinc-950 px-5 py-3">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] rounded-xl bg-zinc-800 px-4 text-xs font-semibold text-zinc-100 hover:bg-zinc-700 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/95 px-3.5 py-2 text-xs font-semibold text-amber-200 shadow-lg backdrop-blur-md"
    >
      <WifiOff className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
      <span>Offline Mode — Using cached site data</span>
    </div>
  );
}
