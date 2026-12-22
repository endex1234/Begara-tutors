import React, { useState } from 'react';
import { Bell, Globe, LogIn, Menu, Moon, Sun, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { TranslationDict } from '../i18n/translations';
import type { Language } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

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
}

export const BirhanLogoMark: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <span
    className={`relative inline-flex items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-blue-200/80 dark:ring-slate-700/80 shadow-sm p-0.5 shrink-0 ${className}`}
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
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: ActiveSection; label: string }[] = [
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

  const handleBrandClick = () => {
    setMobileOpen(false);
    if (onGoHome) {
      onGoHome();
    } else {
      onNavigate('directory');
    }
  };

  const displayFirst = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || '';
  const initialLetter = displayFirst ? displayFirst.charAt(0).toUpperCase() : 'U';

  return (
    <header className="sticky top-0 z-40 bg-white/92 dark:bg-[#0B1120]/90 backdrop-blur-md border-b border-blue-100/90 dark:border-slate-800/90 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Birhan Tutors logo + wordmark */}
        <button
          type="button"
          onClick={handleBrandClick}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8] dark:focus-visible:outline-blue-400 rounded-lg"
        >
          <BirhanLogoMark className="w-9 h-9 shrink-0 transition-transform duration-200 group-hover:scale-105" />
          <span className="flex flex-col leading-none">
            <span className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-100 group-hover:text-[#1D4ED8] dark:group-hover:text-blue-400 transition-colors">
              Birhan Tutors
            </span>
            <span className="text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 mt-0.5">
              ብርሃን ቱተርስ
            </span>
          </span>
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav className="hidden xl:flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300">
          {navItems.map((item) => {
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
                className={`relative whitespace-nowrap shrink-0 py-1.5 inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8] dark:focus-visible:outline-blue-400 rounded-sm ${
                  active
                    ? 'text-[#1D4ED8] dark:text-blue-400 font-semibold'
                    : 'hover:text-[#1D4ED8] dark:hover:text-blue-300'
                }`}
              >
                <span>
                  {item.label}
                  {item.id === 'admin' && isAdmin ? ' *' : ''}
                </span>
                {badgeCount > 0 && (
                  <span className="font-mono-nums text-[10px] font-bold leading-none px-1.5 py-0.5 rounded-full bg-red-600 text-white">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#1D4ED8] dark:bg-blue-400 rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language Selector, Theme Toggle, Install App & Auth Action */}
        <div className="flex items-center gap-2 shrink-0">
          <label className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-50/90 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800/70 rounded-xl text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 hover:border-blue-400 transition-colors">
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span className="sr-only">Select language</span>
            <select
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as Language)}
              className="bg-transparent text-xs font-semibold text-[#1D4ED8] dark:text-blue-200 focus:outline-none cursor-pointer pr-0.5"
              aria-label="Language"
            >
              {LANG_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code} className="text-slate-900 bg-white">
                  {opt.short} · {opt.label}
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
              className="p-2 text-slate-600 dark:text-slate-300 bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700 rounded-xl hover:bg-blue-50 dark:hover:bg-slate-700 hover:text-[#1D4ED8] dark:hover:text-white transition-colors shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>
          )}
          {user && onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Notifications"
              title="Notifications"
              className="relative p-2 text-slate-600 dark:text-slate-300 bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700 rounded-xl hover:bg-blue-50 dark:hover:bg-slate-700 hover:text-[#1D4ED8] dark:hover:text-white transition-colors shrink-0"
            >
              <Bell className="w-4 h-4" />
              {notificationsCount > 0 && (
                <span className="font-mono-nums absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                  {notificationsCount > 9 ? '9+' : notificationsCount}
                </span>
              )}
            </button>
          )}
          <PWAInstallButton t={t} />
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 pl-2 pr-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700 rounded-xl hover:bg-blue-50 dark:hover:bg-slate-700 hover:text-[#1D4ED8] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 max-w-[180px]"
              title={user.email || ''}
            >
              <span className="w-6 h-6 rounded-lg bg-[#1D4ED8] dark:bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                {initialLetter}
              </span>
              <span className="truncate hidden sm:inline">
                {t.signOut} · {displayFirst}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              aria-busy={signingIn}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] dark:bg-blue-600 rounded-xl hover:bg-[#1E40AF] dark:hover:bg-blue-500 transition-all shadow-xs hover:-translate-y-[1px] whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{signingIn ? 'Signing in...' : t.signIn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="xl:hidden p-2 text-slate-700 dark:text-slate-200 hover:text-[#1D4ED8] dark:hover:text-white hover:bg-blue-50 dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="xl:hidden bg-white/98 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-blue-100 dark:border-slate-800 px-4 py-3 space-y-1.5">
          {/* Mobile Language Selector */}
          <div className="sm:hidden pb-2 mb-1 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 px-1">
              <Globe className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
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
                      ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                      : 'bg-blue-50/60 dark:bg-slate-800 border-blue-100 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {opt.short}
                </button>
              ))}
            </div>
          </div>

          {navItems.map((item) => {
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
                className={`flex items-center justify-between w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  activeSection === item.id
                    ? 'bg-blue-50 dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-blue-50/50 dark:hover:bg-slate-800/70'
                }`}
              >
                <span>
                  {item.label}
                  {item.id === 'admin' && isAdmin ? ' *' : ''}
                </span>
                {badgeCount > 0 && (
                  <span className="font-mono-nums text-[10px] font-bold leading-none px-1.5 py-0.5 rounded-full bg-red-600 text-white">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}
              </button>
            );
          })}
          <div className="pt-2 mt-1 border-t border-slate-100 dark:border-slate-800 sm:hidden">
            <PWAInstallButton t={t} compactOnMobile={false} />
          </div>
        </div>
      )}
    </header>
  );
};
