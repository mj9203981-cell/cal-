import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <div className="flex items-center justify-between rounded-2xl border border-[#3D2C33] bg-[#1E1926] px-4 py-3.5">
        <div className="flex items-center gap-3">
          <Smartphone className="h-5 w-5 text-[#4ADE80]" />
          <div>
            <p className="text-sm font-medium text-white">Home Screen App</p>
            <p className="text-xs text-zinc-400">Running in standalone mode</p>
          </div>
        </div>
        <span className="text-xs font-medium text-[#4ADE80]">Installed</span>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex min-h-[48px] w-full cursor-pointer items-center justify-between rounded-2xl border border-[#544249] bg-[#1E1926] px-4 py-3.5 text-left transition-colors hover:bg-[#282133] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
      >
        <div className="flex items-center gap-3">
          <Download className="h-5 w-5 text-[#F472B6]" />
          <div>
            <p className="text-sm font-medium text-white">Install Calc+ App</p>
            <p className="text-xs text-zinc-400">Add to home screen as a calculator</p>
          </div>
        </div>
        <span className="whitespace-nowrap shrink-0 rounded-full bg-[#F472B6] px-3.5 py-1.5 text-xs font-semibold text-[#141118]">
          Install
        </span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowIOSGuide(true)}
        className="flex min-h-[48px] w-full cursor-pointer items-center justify-between rounded-2xl border border-[#3D2C33] bg-[#1E1926] px-4 py-3.5 text-left transition-colors hover:bg-[#282133] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
      >
        <div className="flex items-center gap-3">
          <Smartphone className="h-5 w-5 text-[#F472B6]" />
          <div>
            <p className="text-sm font-medium text-white">
              {isIOS ? 'Install on iPhone' : 'Install Calc+ Home Screen'}
            </p>
            <p className="text-xs text-zinc-400">
              Standalone calculator icon
            </p>
          </div>
        </div>
        <span className="whitespace-nowrap shrink-0 text-xs font-medium text-[#F7B3D1]">
          How to add
        </span>
      </button>

      {showIOSGuide && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-[#3D2C33] bg-[#1E1926] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h3 id="pwa-guide-title" className="font-display text-2xl font-semibold text-white">
                Add Calc+ to Home Screen
              </h3>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowIOSGuide(false)}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#282133] text-zinc-300 transition-colors hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-zinc-300">
              {isIOS ? (
                <>
                  <p className="flex items-start gap-2.5">
                    <Share className="mt-0.5 h-4 w-4 shrink-0 text-[#F472B6]" />
                    <span>
                      Tap the <strong>Share</strong> icon in Safari&apos;s browser bar.
                    </span>
                  </p>
                  <p>
                    Scroll down and select <strong>Add to Home Screen</strong>. It will appear as
                    a standalone dark calculator app named <strong>Calc+</strong>.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Open your browser menu and select <strong>Install app</strong> or{' '}
                    <strong>Add to Home screen</strong>.
                  </p>
                  <p className="text-zinc-400">
                    Once added, Calc+ opens full-screen without browser bars and displays the
                    calculator icon.
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-6 min-h-[44px] w-full cursor-pointer rounded-full bg-[#F472B6] px-4 py-2.5 text-sm font-semibold text-[#141118] transition-colors hover:bg-[#F7B3D1]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
