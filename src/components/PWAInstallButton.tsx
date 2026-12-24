import { useState } from 'react';
import { Download, Share2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { IatxLogo } from './Logo';

interface PWAInstallButtonProps {
  className?: string;
  variant?: 'account-header' | 'account-card' | 'button';
}

export function PWAInstallButton({
  className = '',
  variant = 'account-header',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);

  // If already running standalone as an installed PWA, hide the button
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok && isIOS) {
        setShowIOSGuide(true);
      }
      return;
    }

    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }

    // Android/Chrome fallback if beforeinstallprompt is handled via browser menu
    setShowAndroidGuide(true);
  };

  const modalBackdrop = (showIOSGuide || showAndroidGuide) && (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={() => {
        setShowIOSGuide(false);
        setShowAndroidGuide(false);
      }}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-[#111115] border border-white/20 p-5 shadow-2xl space-y-4 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <IatxLogo size={32} />
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Install IATX Edge App
              </h3>
              <p className="text-[11px] text-zinc-400">Add to your phone home screen</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowIOSGuide(false);
              setShowAndroidGuide(false);
            }}
            aria-label="Close"
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {showIOSGuide ? (
          <div className="space-y-3 text-xs text-zinc-300">
            <p className="text-zinc-200">To install on iPhone or iPad Safari:</p>
            <ol className="space-y-2 list-decimal list-inside bg-white/[0.04] p-3 rounded-xl border border-white/10">
              <li>
                Tap the <Share2 className="w-3.5 h-3.5 inline mx-1 text-cyan-300" />{' '}
                <strong>Share</strong> icon in the bottom Safari toolbar.
              </li>
              <li>
                Scroll down and select <strong>Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong>Add</strong> at the top right to launch IATX Edge with the IX logo like a native app.
              </li>
            </ol>
          </div>
        ) : (
          <div className="space-y-3 text-xs text-zinc-300">
            <p className="text-zinc-200">To install on Android Chrome:</p>
            <ol className="space-y-2 list-decimal list-inside bg-white/[0.04] p-3 rounded-xl border border-white/10">
              <li>
                Tap the <strong>three dots menu (⋮)</strong> at the top right of Chrome.
              </li>
              <li>
                Select <strong>Install app</strong> (or <strong>Add to Home screen</strong>).
              </li>
              <li>
                The IATX Edge IX icon will appear directly on your phone home screen and app drawer.
              </li>
            </ol>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setShowIOSGuide(false);
            setShowAndroidGuide(false);
          }}
          className="w-full py-2.5 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 transition-colors cursor-pointer"
        >
          Got it
        </button>
      </div>
    </div>
  );

  if (variant === 'account-card') {
    return (
      <>
        <div
          className={`rounded-2xl bg-gradient-to-r from-blue-950/35 via-indigo-950/25 to-[#111114] border border-blue-400/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_12px_32px_-12px_rgba(14,165,233,0.25)] ${className}`}
        >
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#09090b] border border-white/20 flex items-center justify-center shrink-0 shadow-md">
              <IatxLogo size={32} />
            </div>
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-display text-sm sm:text-base font-bold text-white tracking-tight">
                  Install IATX Edge to Your Phone / PC
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-[10px] font-mono text-cyan-200 font-semibold uppercase">
                  PWA
                </span>
              </div>
              <p className="text-xs text-zinc-300/90 leading-relaxed">
                Add to your home screen with the official IX icon for 1-tap launcher access, full-screen view, and offline resources.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleClick()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-zinc-950 text-xs sm:text-sm font-bold hover:bg-zinc-200 transition-colors cursor-pointer shrink-0 shadow-[0_4px_16px_rgba(255,255,255,0.2)]"
          >
            <Download className="w-4 h-4 text-zinc-900" aria-hidden="true" />
            <span>Install App Now</span>
          </button>
        </div>
        {modalBackdrop}
      </>
    );
  }

  // account-header variant
  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title="Install IATX Edge app from Chrome to your device"
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-xs font-semibold hover:bg-cyan-500/25 cursor-pointer transition-colors ${className}`}
      >
        <Smartphone className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
        <span>Install App</span>
      </button>
      {modalBackdrop}
    </>
  );
}
