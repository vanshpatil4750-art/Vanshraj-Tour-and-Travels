import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'menu' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-sm font-bold transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 text-emerald-700" />
            Install Mobile App
          </span>
          <Download className="w-4 h-4 text-emerald-700" />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl vtt-search-gradient text-white text-xs sm:text-sm font-bold shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="Install Vanshraj mobile app"
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">Install App</span>
          <span className="sm:hidden">App</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071426]/70 backdrop-blur-xs no-print">
          <div className="bg-white rounded-2xl max-w-sm w-full shadow-2xl overflow-hidden animate-vtt-in">
            <div className="vtt-navy-gold-bg px-5 py-4 text-white flex items-center justify-between border-b-2 border-[#d4af37]">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-5 h-5 text-[#f0d77b]" />
                <h3 className="font-display font-bold text-base">Install Vanshraj App</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm text-slate-700">
              {isIOS ? (
                <ol className="space-y-2.5 list-decimal list-inside">
                  <li>
                    Tap the <strong>Share</strong>{' '}
                    <Share className="inline w-3.5 h-3.5 -mt-0.5 text-slate-500" /> button in Safari.
                  </li>
                  <li>
                    Scroll down and choose <strong>Add to Home Screen</strong>.
                  </li>
                  <li>
                    Tap <strong>Add</strong> to launch <strong>Vanshraj</strong> like a native app.
                  </li>
                </ol>
              ) : (
                <ol className="space-y-2.5 list-decimal list-inside">
                  <li>
                    Open your browser menu (<strong>⋮</strong> in Chrome or Edge).
                  </li>
                  <li>
                    Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </li>
                  <li>
                    Launch <strong>Vanshraj</strong> full-screen from your phone home screen.
                  </li>
                </ol>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full h-10 rounded-xl bg-[#071426] hover:bg-slate-800 text-white text-sm font-bold cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
