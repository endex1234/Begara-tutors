import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { TranslationDict } from '../i18n/translations';

interface PWAInstallButtonProps {
  t: TranslationDict;
  compactOnMobile?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  t,
  compactOnMobile = true,
}) => {
  const { canInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (canInstall) {
      await promptInstall();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200/90 rounded-xl hover:bg-emerald-100/80 transition-colors whitespace-nowrap shrink-0"
        title={t.installAppBtn}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compactOnMobile ? 'hidden sm:inline' : ''}>
          {t.installAppBtn}
        </span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt={t.brandName}
                  className="w-11 h-11 rounded-xl border border-slate-200 shrink-0"
                />
                <div>
                  <h3
                    id="pwa-install-title"
                    className="font-display text-base font-bold text-slate-900"
                  >
                    {t.installModalTitle}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Birhan Tutors · KG 1–G12
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
                aria-label={t.chatCancelBtn}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#0F766E] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span className="inline-flex items-center gap-1.5 flex-wrap">
                    <Share className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                    {t.installIosStep1}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#0F766E] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>{t.installIosStep2}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#0F766E] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>{t.installIosStep3}</span>
                </li>
              </ol>
            ) : (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-start gap-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <Smartphone className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
                <p>{t.installBrowserHint}</p>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-colors"
              >
                {t.installGotItBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
