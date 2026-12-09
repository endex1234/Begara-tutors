import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { TranslationDict } from '../i18n/translations';

export type ActiveSection = 'directory' | 'parent-apply' | 'tutor-apply' | 'agreements' | 'admin';

interface HeaderNavProps {
  t: TranslationDict;
  activeSection: ActiveSection;
  onNavigate: (section: ActiveSection) => void;
  onGoHome?: () => void;
  user: User | null;
  isAdmin: boolean;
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
  onSignIn,
  onSignOut,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: ActiveSection; label: string }[] = [
    { id: 'directory', label: t.navBrowse },
    { id: 'parent-apply', label: t.navParentApply },
    { id: 'tutor-apply', label: t.navTutorApply },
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

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={handleBrandClick}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-[#0F766E] transition-colors text-left"
        >
          {t.brandName}
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'text-[#0F766E] border-[#0F766E]'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
                {item.id === 'admin' && isAdmin ? ' *' : ''}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 max-w-[180px] truncate"
              title={user.email || ''}
            >
              {t.signOut} · {user.displayName?.split(' ')[0] || user.email?.split('@')[0]}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
            >
              {t.signIn}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 text-slate-700 hover:text-slate-900 rounded-lg border border-slate-200"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-white border-t border-slate-200 px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                activeSection === item.id
                  ? 'bg-[#0F766E]/10 text-[#0F766E]'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
};
