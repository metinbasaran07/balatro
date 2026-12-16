import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{
  lang: 'en' | 'tr';
  compact?: boolean;
}> = ({ lang, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`flex items-center gap-1.5 rounded-xl bg-[#22c55e] text-[#052e16] font-display font-bold uppercase tracking-wide balatro-btn shadow-[0_4px_0_#15803d] cursor-pointer ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{lang === 'tr' ? 'Uygulamayı Yükle' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 rounded-xl bg-[#1a222b]/95 border-2 border-[#22c55e]/70 text-[#4ade80] font-display font-bold text-xs uppercase tracking-wide balatro-btn balatro-shadow px-3 py-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'tr' ? "iOS'a Yükle" : 'Install on iOS'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#1a222b] border-4 border-[#3a4654] p-5 balatro-shadow text-center flex flex-col gap-3">
              <h3 className="font-display font-bold text-xl text-white">
                {lang === 'tr' ? "iPhone / iPad'e Yükle" : 'Install on iPhone / iPad'}
              </h3>
              <p className="text-sm text-slate-200 leading-relaxed bg-[#11161c] rounded-xl p-3 border border-slate-700">
                {lang === 'tr' ? (
                  <>
                    1. Safari alt çubuğundaki <strong>Paylaş</strong> simgesine dokun.
                    <br />
                    2. Aşağı kaydır ve <strong>Ana Ekrana Ekle</strong> seçeneğine bas.
                  </>
                ) : (
                  <>
                    1. Tap the <strong>Share</strong> button in the Safari toolbar.
                    <br />
                    2. Scroll down and tap <strong>Add to Home Screen</strong>.
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 rounded-xl bg-[#fe5f55] text-white font-display font-bold text-sm uppercase balatro-btn cursor-pointer"
              >
                {lang === 'tr' ? 'Kapat' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ lang: 'en' | 'tr' }> = ({ lang }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-3 z-[95] flex items-center gap-2 rounded-xl bg-[#f59e0b] border-2 border-[#78350f] px-3 py-1.5 text-xs font-display font-bold text-[#1e1b08] balatro-shadow pointer-events-none">
      <span className="h-2 w-2 rounded-full bg-[#1e1b08] animate-pulse" />
      <span>
        {lang === 'tr'
          ? 'Çevrimdışı Mod — Yerel kayıt kullanılıyor'
          : 'Offline Mode — Playing with cached assets'}
      </span>
    </div>
  );
};
