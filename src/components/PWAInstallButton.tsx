import React, { useState } from 'react';
import { Download, Share2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { canPromptInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  // Always offer native prompt on Chromium/Android when ready, or helpful guide on iOS Safari
  const shouldRender = canPromptInstall || isIOS;
  if (!shouldRender && compact) {
    return null;
  }

  const handleClick = async () => {
    if (canPromptInstall) {
      await promptInstall();
      return;
    }
    setShowIosGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install NEXORA AI App"
        className={`inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-700 transition-colors hover:bg-cyan-500/20 dark:text-cyan-300 whitespace-nowrap ${className}`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Install App</span>
      </button>

      {showIosGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#101726]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-300">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3
                    id="pwa-install-guide-title"
                    className="font-display text-sm font-semibold text-slate-900 dark:text-white"
                  >
                    Install NEXORA AI
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Run full-screen like a native app
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label="Close install guide"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">1.</span>
                  <span>
                    Tap the <strong>Share</strong> icon (<Share2 className="inline h-3.5 w-3.5" />) in Safari’s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">2.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">3.</span>
                  <span>
                    Tap <strong>Add</strong> to launch NEXORA AI full-screen from your home screen.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">1.</span>
                  <span>
                    Open the browser menu (<strong>⋮</strong>) in Chrome or Edge on Android/Desktop.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">2.</span>
                  <span>
                    Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">3.</span>
                  <span>
                    Ready for Google Play Store packaging via Trusted Web Activity (Bubblewrap). See Settings for details.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
