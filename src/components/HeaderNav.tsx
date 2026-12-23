import React, { useState } from 'react';
import { Bell, Globe, LogIn, Menu, Moon, Sun, UserPlus, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { TranslationDict } from '../i18n/translations';
import type { Language } from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import { TelegramIcon } from './TelegramIcon';
import { DEFAULT_TELEGRAM_URL, isSafeExternalHttpsUrl } from '../utils/platformConfig';

export type ActiveSection =
  | 'directory'
  | 'learn'
  | 'parent-apply'
  | 'tutor-apply'
  | 'agreements'
  | 'messages'
  | 'admin';

const LANG_OPTIONS: { code: Language; short: string; label: string }[] = [
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'am', short: 'አማ', label: 'አማርኛ' },
  { code: 'om', short: 'OM', label: 'Afaan Oromo' },
  { code: 'ti', short: 'ትግ', label: 'ትግርኛ' },
];

interface HeaderNavProps {
  t: TranslationDict;
  lang: Language;
  onChangeLang: (lang: Language) => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  activeSection: ActiveSection;
  onNavigate: (section: ActiveSection) => void;
  onGoHome?: () => void;
  onAnchorNavigate?: (sectionId: string) => void;
  onFindTutor?: () => void;
  onRegister?: () => void;
  user: User | null;
  isAdmin: boolean;
  unreadMessagesCount?: number;
  notificationsCount?: number;
  pendingAdminCount?: number;
  approvedMatchCount?: number;
  onOpenNotifications?: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  signingIn?: boolean;
  telegramUrl?: string;
}

export const BirhanLogoMark: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <span
    className={`relative inline-flex items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-[#F2B93B]/45 shadow-sm p-0.5 shrink-0 ${className}`}
  >
    <img
      src="/assets/aistudio/image_83504705.png"
      alt="Birhan Tutors logo"
      className="w-full h-full object-contain"
    />
  </span>
);

export const HeaderNav: React.FC<HeaderNavProps> = ({
  t,
  lang,
  onChangeLang,
  theme = 'light',
  onToggleTheme,
  activeSection,
  onNavigate,
  onGoHome,
  onAnchorNavigate,
  onFindTutor,
  onRegister,
  user,
  isAdmin,
  unreadMessagesCount = 0,
  notificationsCount = 0,
  pendingAdminCount = 0,
  approvedMatchCount = 0,
  onOpenNotifications,
  onSignIn,
  onSignOut,
  signingIn = false,
  telegramUrl,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const safeTelegramUrl =
    telegramUrl && isSafeExternalHttpsUrl(telegramUrl) ? telegramUrl : DEFAULT_TELEGRAM_URL;

  const isAm = lang === 'am';

  const publicLinks: { id: string; label: string; isFindTutor?: boolean }[] = [
    { id: 'home', label: isAm ? 'መነሻ' : 'Home' },
    { id: 'about', label: isAm ? 'ስለ እኛ' : 'About Us' },
    { id: 'services', label: isAm ? 'አገልግሎቶች' : 'Services' },
    { id: 'find-tutor', label: isAm ? 'መምህር ፈልግ' : 'Find a Tutor', isFindTutor: true },
    { id: 'how-it-works', label: isAm ? 'እንዴት ይሰራል' : 'How It Works' },
    { id: 'contact', label: isAm ? 'ያግኙን' : 'Contact' },
  ];

  const appNavItems: { id: ActiveSection; label: string }[] = [
    { id: 'directory', label: t.navBrowse },
    { id: 'learn', label: t.navLearnOnline },
    { id: 'parent-apply', label: t.navParentApply },
    { id: 'tutor-apply', label: t.navTutorApply },
    { id: 'messages', label: t.navMessages },
    { id: 'agreements', label: t.navAgreements },
    { id: 'admin', label: t.navAdmin },
  ];

  const handleNav = (id: ActiveSection) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const handleAnchor = (id: string, isFindTutor?: boolean) => {
    setMobileOpen(false);
    if (isFindTutor && onFindTutor) {
      onFindTutor();
      return;
    }
    if (id === 'home') {
      if (onGoHome) onGoHome();
      else onNavigate('directory');
      return;
    }
    if (onAnchorNavigate) {
      onAnchorNavigate(id);
      return;
    }
    onNavigate('directory');
  };

  const handleBrandClick = () => {
    setMobileOpen(false);
    if (onGoHome) onGoHome();
    else onNavigate('directory');
  };

  const handleFindTutorClick = () => {
    setMobileOpen(false);
    if (onFindTutor) onFindTutor();
    else onNavigate('directory');
  };

  const handleRegisterClick = () => {
    setMobileOpen(false);
    if (onRegister) onRegister();
    else onNavigate('parent-apply');
  };

  const displayFirst = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || '';
  const initialLetter = displayFirst ? displayFirst.charAt(0).toUpperCase() : 'U';

  return (
    <header className="sticky top-0 z-40 bg-[#0B1F3A]/96 backdrop-blur-md border-b border-white/10 shadow-[0_6px_24px_-12px_rgba(11,31,58,0.45)] no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={handleBrandClick}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F2B93B] rounded-lg"
        >
          <BirhanLogoMark className="w-9 h-9 shrink-0 transition-transform duration-200 group-hover:scale-105" />
          <span className="flex flex-col leading-none">
            <span className="font-display text-base font-bold tracking-tight text-white group-hover:text-[#F2B93B] transition-colors">
              Birhan Tutors
            </span>
            <span className="text-[11px] font-medium text-[#F2B93B] mt-0.5">
              ብርሃን ቱተርስ
            </span>
          </span>
        </button>

        {/* Desktop Primary Links */}
        {!user ? (
          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-5 text-[13px] font-medium text-slate-200"
          >
            {publicLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleAnchor(item.id, item.isFindTutor)}
                className="whitespace-nowrap shrink-0 py-1.5 text-slate-200 hover:text-[#F2B93B] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F2B93B] rounded-sm"
              >
                {item.label}
              </button>
            ))}
          </nav>
        ) : (
          <nav
            aria-label="Workspace navigation"
            className="hidden xl:flex items-center gap-4 text-[13px] font-medium text-slate-200"
          >
            {appNavItems.map((item) => {
              const active = activeSection === item.id;
              const badgeCount =
                item.id === 'messages'
                  ? unreadMessagesCount
                  : item.id === 'admin' && isAdmin
                    ? pendingAdminCount
                    : item.id === 'agreements'
                      ? approvedMatchCount
                      : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`relative whitespace-nowrap shrink-0 py-1.5 inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F2B93B] rounded-sm ${
                    active ? 'text-[#F2B93B] font-semibold' : 'text-slate-200 hover:text-white'
                  }`}
                >
                  <span>
                    {item.label}
                    {item.id === 'admin' && isAdmin ? ' *' : ''}
                  </span>
                  {badgeCount > 0 && (
                    <span className="font-mono-nums text-[10px] font-bold leading-none px-1.5 py-0.5 rounded-full bg-[#F2B93B] text-[#0B1F3A]">
                      {badgeCount > 9 ? '9+' : badgeCount}
                    </span>
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#F2B93B] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Right Actions: Lang, Theme, Notifications, Auth, Highlighted Find a Tutor */}
        <div className="flex items-center gap-2 shrink-0">
          <label className="hidden lg:inline-flex items-center gap-1 px-2 py-1.5 bg-white/8 border border-white/15 rounded-lg text-xs font-medium text-slate-200 hover:border-[#F2B93B]/60 transition-colors">
            <Globe className="w-3.5 h-3.5 text-[#F2B93B] shrink-0" />
            <span className="sr-only">Select language</span>
            <select
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as Language)}
              className="bg-transparent text-xs font-medium text-white focus:outline-none cursor-pointer pr-0.5"
              aria-label="Language"
            >
              {LANG_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code} className="text-[#0B1F3A] bg-white">
                  {opt.short}
                </option>
              ))}
            </select>
          </label>

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 text-slate-200 bg-white/8 border border-white/15 rounded-lg hover:bg-white/15 hover:text-[#F2B93B] transition-colors shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#F2B93B]" /> : <Moon className="w-4 h-4" />}
            </button>
          )}

          {user && onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Notifications"
              title="Notifications"
              className="relative p-2 text-slate-200 bg-white/8 border border-white/15 rounded-lg hover:bg-white/15 hover:text-[#F2B93B] transition-colors shrink-0"
            >
              <Bell className="w-4 h-4" />
              {notificationsCount > 0 && (
                <span className="font-mono-nums absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#F2B93B] text-[#0B1F3A] text-[10px] font-bold flex items-center justify-center leading-none">
                  {notificationsCount > 9 ? '9+' : notificationsCount}
                </span>
              )}
            </button>
          )}

          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 text-xs font-medium text-white bg-white/10 border border-white/15 rounded-lg hover:bg-white/20 transition-colors whitespace-nowrap shrink-0 max-w-[160px]"
              title={user.email || ''}
            >
              <span className="w-6 h-6 rounded-md bg-[#F2B93B] text-[#0B1F3A] text-[11px] font-bold flex items-center justify-center shrink-0">
                {initialLetter}
              </span>
              <span className="truncate hidden sm:inline">
                {t.signOut} · {displayFirst}
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onSignIn}
                aria-busy={signingIn}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-white/10 border border-white/20 rounded-lg hover:bg-white/18 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{signingIn ? '...' : isAm ? 'ግባ' : 'Login'}</span>
              </button>
              <button
                type="button"
                onClick={handleRegisterClick}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white border border-[#F2B93B]/60 rounded-lg hover:bg-[#F2B93B]/15 transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#F2B93B]" />
                <span>{isAm ? 'ተመዝገብ' : 'Register'}</span>
              </button>
            </>
          )}

          {/* Highlighted Find a Tutor CTA */}
          <button
            type="button"
            onClick={handleFindTutorClick}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#0B1F3A] bg-[#F2B93B] hover:bg-[#E0A625] rounded-lg shadow-sm transition-all hover:-translate-y-[1px] whitespace-nowrap shrink-0"
          >
            <span>{isAm ? 'መምህር ፈልግ' : 'Find a Tutor'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="xl:hidden p-2 text-white hover:text-[#F2B93B] bg-white/10 rounded-lg border border-white/15 transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="xl:hidden bg-[#0B1F3A] border-t border-white/10 px-4 py-4 space-y-2 max-h-[82vh] overflow-y-auto">
          <div className="pb-2 mb-1 border-b border-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-2 px-1">
              <Globe className="w-3.5 h-3.5 text-[#F2B93B]" />
              <span>Language</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onChangeLang(opt.code)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                    lang === opt.code
                      ? 'bg-[#F2B93B] border-[#F2B93B] text-[#0B1F3A]'
                      : 'bg-white/8 border-white/15 text-slate-200'
                  }`}
                >
                  {opt.short}
                </button>
              ))}
            </div>
          </div>

          {!user ? (
            <div className="space-y-1">
              {publicLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleAnchor(item.id, item.isFindTutor)}
                  className="flex items-center justify-between w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-100 hover:bg-white/10 hover:text-[#F2B93B] transition-colors"
                >
                  <span>{item.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleNav('learn')}
                className="flex items-center justify-between w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-100 hover:bg-white/10 hover:text-[#F2B93B] transition-colors"
              >
                <span>{t.navLearnOnline}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-1">
              {appNavItems.map((item) => {
                const badgeCount =
                  item.id === 'messages'
                    ? unreadMessagesCount
                    : item.id === 'admin' && isAdmin
                      ? pendingAdminCount
                      : item.id === 'agreements'
                        ? approvedMatchCount
                        : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`flex items-center justify-between w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      activeSection === item.id
                        ? 'bg-white/12 text-[#F2B93B] font-semibold'
                        : 'text-slate-100 hover:bg-white/10'
                    }`}
                  >
                    <span>
                      {item.label}
                      {item.id === 'admin' && isAdmin ? ' *' : ''}
                    </span>
                    {badgeCount > 0 && (
                      <span className="font-mono-nums text-[10px] font-bold leading-none px-1.5 py-0.5 rounded-full bg-[#F2B93B] text-[#0B1F3A]">
                        {badgeCount > 9 ? '9+' : badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div className="pt-3 mt-2 border-t border-white/10 space-y-2">
            {!user && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onSignIn();
                  }}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-white/10 border border-white/20 text-white text-sm font-semibold"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{isAm ? 'ግባ' : 'Login'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRegisterClick}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg border border-[#F2B93B]/60 text-[#F2B93B] text-sm font-semibold"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{isAm ? 'ተመዝገብ' : 'Register'}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleFindTutorClick}
              className="flex items-center justify-center w-full py-2.5 rounded-lg bg-[#F2B93B] text-[#0B1F3A] text-sm font-bold"
            >
              {isAm ? 'መምህር ፈልግ' : 'Find a Tutor'}
            </button>

            <a
              href={safeTelegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-[#229ED9] text-white text-sm font-semibold"
            >
              <TelegramIcon className="w-4 h-4" />
              <span>Official Telegram</span>
            </a>
            <PWAInstallButton t={t} compactOnMobile={false} />
          </div>
        </div>
      )}
    </header>
  );
};
