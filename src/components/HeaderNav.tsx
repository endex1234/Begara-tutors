import React, { useState } from 'react';
import { LogIn, Menu, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { TranslationDict } from '../i18n/translations';
import { PWAInstallButton } from './PWAInstallButton';

export type ActiveSection =
  | 'directory'
  | 'learn'
  | 'parent-apply'
  | 'tutor-apply'
  | 'agreements'
  | 'messages'
  | 'admin';

interface HeaderNavProps {
  t: TranslationDict;
  activeSection: ActiveSection;
  onNavigate: (section: ActiveSection) => void;
  onGoHome?: () => void;
  user: User | null;
  isAdmin: boolean;
  unreadMessagesCount?: number;
  pendingAdminCount?: number;
  approvedMatchCount?: number;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const HeaderNav: React.FC<HeaderNavProps> = ({
  t,
  activeSection,
  onNavigate,
  onGoHome,
  user,
  isAdmin,
  unreadMessagesCount = 0,
  pendingAdminCount = 0,
  approvedMatchCount = 0,
  onSignIn,
  onSignOut,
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
    <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-200/80 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={handleBrandClick}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-[#0F766E] transition-colors text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F766E] rounded-sm"
        >
          Birhan Tutors · ብርሃን ቲውተርስ
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav className="hidden lg:flex items-center gap-5 xl:gap-6 text-sm font-medium text-slate-600">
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
                className={`relative whitespace-nowrap shrink-0 py-1.5 inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F766E] rounded-sm ${
                  active ? 'text-[#0F766E] font-semibold' : 'hover:text-slate-900'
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
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#0F766E] rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Install App & Primary Auth Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton t={t} />
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 pl-2 pr-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100/90 border border-slate-200/90 rounded-xl hover:bg-slate-200/70 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 max-w-[200px]"
              title={user.email || ''}
            >
              <span className="w-6 h-6 rounded-lg bg-[#0F766E] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                {initialLetter}
              </span>
              <span className="truncate">
                {t.signOut} · {displayFirst}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59] transition-all shadow-xs hover:-translate-y-[1px] whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t.signIn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl border border-slate-200 transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-3 space-y-1">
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
                    ? 'bg-[#0F766E]/10 text-[#0F766E] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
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
          <div className="pt-2 mt-1 border-t border-slate-100 sm:hidden">
            <PWAInstallButton t={t} compactOnMobile={false} />
          </div>
        </div>
      )}
    </header>
  );
};
