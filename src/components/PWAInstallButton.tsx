import React, { useState } from 'react';
import { Download, PlusSquare, Share } from 'lucide-react';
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
          className={`flex items-center gap-1.5 rounded-xl bg-[#1a222b]/95 border-2 border-[#22c55e]/70 text-[#4ade80] font-display font-bold uppercase tracking-wide balatro-btn balatro-shadow cursor-pointer ${
            compact ? 'px-3 py-1.5 text-xs' : 'px-3 py-1.5 text-xs'
          }`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'tr' ? "iPhone'a Ekle" : 'Add to iPhone'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm safe-modal"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-[#1a222b] border-4 border-[#3a4654] p-4 sm:p-5 balatro-shadow text-center flex flex-col gap-3 max-h-[90dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-center gap-2.5">
                <img
                  src="/apple-touch-icon.png"
                  alt="Balatro"
                  className="w-11 h-11 rounded-xl border border-slate-600 shadow-md shrink-0"
                  draggable={false}
                />
                <div className="text-left">
                  <h3 className="font-display font-bold text-xl text-white leading-tight">
                    {lang === 'tr' ? "iPhone'a Yükle" : 'Install on iPhone'}
                  </h3>
                  <p className="text-xs text-slate-300 leading-tight">
                    {lang === 'tr'
                      ? 'Tam ekran, çubuksuz ve çevrimdışı oyna'
                      : 'Play full-screen and offline'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 text-left text-xs sm:text-sm text-slate-100">
                <div className="flex items-center gap-2.5 bg-[#11161c] rounded-xl p-2.5 border border-slate-700">
                  <div className="w-8 h-8 rounded-lg bg-[#009dff]/20 border border-[#009dff]/50 flex items-center justify-center text-[#38bdf8] shrink-0">
                    <Share className="w-4 h-4" />
                  </div>
                  <span>
                    {lang === 'tr' ? (
                      <>
                        1. Safari&apos;de <strong>Paylaş</strong> simgesine dokun.
                      </>
                    ) : (
                      <>
                        1. Tap the <strong>Share</strong> icon in Safari.
                      </>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 bg-[#11161c] rounded-xl p-2.5 border border-slate-700">
                  <div className="w-8 h-8 rounded-lg bg-[#22c55e]/20 border border-[#22c55e]/50 flex items-center justify-center text-[#4ade80] shrink-0">
                    <PlusSquare className="w-4 h-4" />
                  </div>
                  <span>
                    {lang === 'tr' ? (
                      <>
                        2. Aşağı kaydır ve <strong>Ana Ekrana Ekle</strong>&apos;ye bas.
                      </>
                    ) : (
                      <>
                        2. Scroll down and tap <strong>Add to Home Screen</strong>.
                      </>
                    )}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 min-h-[42px] rounded-xl bg-[#fe5f55] text-white font-display font-bold text-sm uppercase balatro-btn shadow-[0_4px_0_#a32821] cursor-pointer"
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
    <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] z-[95] flex items-center gap-2 rounded-xl bg-[#f59e0b] border-2 border-[#78350f] px-3 py-1.5 text-xs font-display font-bold text-[#1e1b08] balatro-shadow pointer-events-none">
      <span className="h-2 w-2 rounded-full bg-[#1e1b08] animate-pulse" />
      <span>
        {lang === 'tr'
          ? 'Çevrimdışı Mod — Yerel kayıt kullanılıyor'
          : 'Offline Mode — Playing with cached assets'}
      </span>
    </div>
  );
};
