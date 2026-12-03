import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useBranding } from '../contexts/BrandingContext';

export type AppSection =
  | 'accueil'
  | 'membres'
  | 'carte'
  | 'espace'
  | 'implantation'
  | 'actualites'
  | 'anapciwi'
  | 'admin'
  | 'inscription';

interface TopBarProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
}

export const TopBar: React.FC<TopBarProps> = ({ activeSection, onNavigate }) => {
  const { firebaseUser, actorPublic, actorPrivate, isAdmin, isAnapciwiRep } = useAuth();
  const { logoUrl } = useBranding();
  const [mobileOpen, setMobileOpen] = useState(false);

  const memberPhoto = actorPublic?.photoUrl || actorPrivate?.photoUrl || '';
  const memberShortName = actorPublic?.fullName?.trim().split(/\s+/)[0] || '';

  const navItems: Array<{ id: AppSection; label: string; show: boolean }> = [
    { id: 'accueil', label: 'Accueil', show: true },
    { id: 'membres', label: 'Membres', show: true },
    { id: 'carte', label: 'Cartographie', show: true },
    { id: 'actualites', label: 'Actualités', show: true },
    { id: 'anapciwi', label: 'ANAPCIWI', show: Boolean(isAdmin || isAnapciwiRep) },
    { id: 'admin', label: 'Administration', show: isAdmin },
  ];

  const visibleNav = navItems.filter((item) => item.show);

  const handleNav = (id: AppSection) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="no-print sticky top-0 z-40 w-full max-w-full bg-[#050505] text-white border-b border-white/10">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
        {/* Zone 1: Brand mark & single-line wordmark */}
        <button
          type="button"
          onClick={() => handleNav('accueil')}
          className="flex items-center gap-2 sm:gap-3 text-left min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF8A00] rounded"
        >
          <img
            src={logoUrl}
            alt="Logo Union des Acteurs du WiFi de Bondoukou"
            referrerPolicy="no-referrer"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-md object-cover border border-white/15 shrink-0"
          />
          <span className="font-display font-bold text-sm sm:text-base tracking-tight text-white truncate">
            UAWB Bondoukou
          </span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium text-neutral-300">
          {visibleNav.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'text-white border-[#FF8A00]'
                    : 'text-neutral-300 border-transparent hover:text-white hover:border-white/30'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary CTA + Mobile drawer toggle */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav(firebaseUser ? 'espace' : 'inscription')}
            className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#FF8A00] text-[#050505] text-xs sm:text-sm font-semibold hover:bg-[#ff9c26] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] max-w-[175px] sm:max-w-none"
          >
            {firebaseUser && memberPhoto && (
              <img
                src={memberPhoto}
                alt={actorPublic?.fullName || 'Profil'}
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded object-cover border border-black/20 shrink-0"
              />
            )}
            <span className="truncate">
              {firebaseUser
                ? memberShortName
                  ? `Espace · ${memberShortName}`
                  : 'Mon espace'
                : 'Rejoindre UAWB'}
            </span>
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg border border-white/15 text-white hover:bg-white/10 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#050505] border-t border-white/10 px-4 py-3 space-y-1">
          {visibleNav.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full text-left px-3 py-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-between min-h-[44px] cursor-pointer ${
                activeSection === item.id
                  ? 'bg-white/10 text-[#FF8A00]'
                  : 'text-neutral-200 hover:bg-white/5'
              }`}
            >
              <span>{item.label}</span>
            </button>
          ))}
          {firebaseUser && (
            <button
              type="button"
              onClick={() => handleNav('implantation')}
              className={`w-full text-left px-3 py-3 rounded-lg text-sm font-medium transition-colors min-h-[44px] cursor-pointer ${
                activeSection === 'implantation'
                  ? 'bg-white/10 text-[#FF8A00]'
                  : 'text-neutral-200 hover:bg-white/5'
              }`}
            >
              Nouvelles implantations
            </button>
          )}
        </div>
      )}
    </header>
  );
};
