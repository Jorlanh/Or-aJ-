import React, { useState } from 'react';
import { AppScreen, UserProfile } from '../types/orcaja';
import { getUserInitials } from '../lib/formatters';
import { Logo } from './ui/Logo';
import { Icon } from './ui/Icon';
import { ProfileModal } from './ProfileModal';

interface LayoutProps {
  profile: UserProfile;
  screen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  onSeedSample?: () => Promise<void>;
  onInsertRefusedSample?: () => Promise<void>;
  onInsertExpiredSample?: () => Promise<void>;
  autoExpireNotice?: string;
  onDismissAutoExpireNotice?: () => void;
  hasAnyData: boolean;
  pendingFollowUpsCount?: number;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  key: 'dashboard' | 'proposals' | 'clients' | 'catalog';
  label: string;
  icon: string;
}> = [
  { key: 'dashboard', label: 'Início', icon: 'home' },
  { key: 'proposals', label: 'Orçamentos', icon: 'description' },
  { key: 'clients', label: 'Clientes', icon: 'group' },
  { key: 'catalog', label: 'Serviços', icon: 'construction' },
];

export const Layout: React.FC<LayoutProps> = ({
  profile,
  screen,
  onNavigate,
  onSeedSample,
  onInsertRefusedSample,
  onInsertExpiredSample,
  autoExpireNotice,
  onDismissAutoExpireNotice,
  hasAnyData,
  pendingFollowUpsCount = 0,
  children,
}) => {
  const [showProfile, setShowProfile] = useState(false);

  const activeNavKey =
    screen.name === 'dashboard'
      ? 'dashboard'
      : screen.name === 'pending-followups'
      ? 'pending-followups'
      : screen.name === 'clients'
      ? 'clients'
      : screen.name === 'catalog'
      ? 'catalog'
      : 'proposals';

  const mobileActiveNavKey =
    activeNavKey === 'pending-followups' ? 'proposals' : activeNavKey;

  const isPrintView = screen.name === 'proposal-print';
  const isNewProposalView = screen.name === 'proposal-new';
  const initials = getUserInitials(profile.displayName, profile.email);

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0b1c30] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#E2E8F0] z-30">
        <div className="h-16 px-5 flex items-center border-b border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'dashboard' })}
            className="cursor-pointer focus-visible:outline-none"
          >
            <Logo size="md" />
          </button>
        </div>

        <div className="p-4">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'proposal-new' })}
            className="w-full h-11 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] active:scale-[0.98] transition-all text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Icon name="add_circle" className="text-xl" />
            <span>Novo Orçamento</span>
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activeNavKey === item.key;
            return (
              <React.Fragment key={item.key}>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: item.key })}
                  className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B4D68]/10 text-[#00354a] font-bold'
                      : 'text-[#41484d] hover:bg-slate-100'
                  }`}
                >
                  <Icon
                    name={item.icon}
                    filled={active}
                    className={`text-[22px] ${active ? 'text-[#0B4D68]' : 'text-[#64748B]'}`}
                  />
                  <span>{item.label}</span>
                </button>

                {item.key === 'proposals' && (
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'pending-followups' })}
                    className={`w-full h-11 px-3.5 rounded-xl flex items-center justify-between gap-2 text-sm font-semibold transition-colors cursor-pointer ${
                      activeNavKey === 'pending-followups'
                        ? 'bg-[#FEF3C7] text-[#B45309] font-bold'
                        : 'text-[#41484d] hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        name="notifications_active"
                        filled={activeNavKey === 'pending-followups'}
                        className={`text-[22px] ${
                          activeNavKey === 'pending-followups' ? 'text-[#B45309]' : 'text-[#F59E0B]'
                        }`}
                      />
                      <span className="truncate">Retornos pendentes</span>
                    </span>
                    {pendingFollowUpsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] border border-[#FCD34D] text-[#B45309] text-xs font-extrabold tabular-nums">
                        {pendingFollowUpsCount}
                      </span>
                    )}
                  </button>
                )}
              </React.Fragment>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setShowProfile(true)}
            className="w-full p-2.5 rounded-xl hover:bg-slate-100 transition-colors flex items-center gap-3 text-left cursor-pointer"
          >
            <div className="w-10 h-10 rounded-full bg-[#0B4D68] text-white font-bold text-sm flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#0b1c30] truncate">
                {profile.businessName || profile.displayName}
              </p>
              <p className="text-xs text-[#64748B] truncate">{profile.city || 'Meu perfil'}</p>
            </div>
            <Icon name="settings" className="text-lg text-[#64748B] shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Mobile & Tablet Sticky Header (Hidden on print) */}
        <header className="no-print sticky top-0 z-30 h-14 sm:h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'dashboard' })}
            className="cursor-pointer focus-visible:outline-none"
          >
            <Logo size="sm" />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowProfile(true)}
              aria-label="Perfil do prestador"
              className="w-10 h-10 rounded-full bg-[#0B4D68] text-white font-bold text-xs flex items-center justify-center shrink-0 cursor-pointer hover:bg-[#00354a] transition-colors"
            >
              {initials}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main
          className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 ${
            isNewProposalView ? 'pb-32 lg:pb-28' : isPrintView ? 'pb-10' : 'pb-24 lg:pb-10'
          }`}
        >
          {autoExpireNotice && !isPrintView && (
            <div className="no-print mb-4 p-3.5 rounded-2xl bg-[#F1F5F9] border border-[#CBD5E1] text-[#0b1c30] text-xs sm:text-sm font-semibold flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon name="event_busy" className="text-lg text-[#64748B] shrink-0" />
                <span>{autoExpireNotice}</span>
              </div>
              {onDismissAutoExpireNotice && (
                <button
                  type="button"
                  onClick={onDismissAutoExpireNotice}
                  aria-label="Fechar aviso"
                  className="w-8 h-8 rounded-lg hover:bg-slate-200 flex items-center justify-center shrink-0 text-[#64748B] cursor-pointer"
                >
                  <Icon name="close" className="text-base" />
                </button>
              )}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (hidden on desktop, hidden on print, hidden on Novo Orçamento to avoid competing with sticky Generate Proposal bar) */}
      {!isPrintView && !isNewProposalView && (
        <nav className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] pb-safe">
          <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
            {NAV_ITEMS.map((item) => {
              const active = mobileActiveNavKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onNavigate({ name: item.key })}
                  className="flex flex-col items-center justify-center gap-1 min-h-[48px] cursor-pointer"
                >
                  <span
                    className={`w-12 h-7 rounded-full flex items-center justify-center transition-colors ${
                      active ? 'bg-[#0B4D68]/12 text-[#0B4D68]' : 'text-[#64748B]'
                    }`}
                  >
                    <Icon
                      name={item.icon}
                      filled={active}
                      className="text-[22px]"
                    />
                  </span>
                  <span
                    className={`text-[11px] leading-none ${
                      active ? 'font-bold text-[#00354a]' : 'font-medium text-[#64748B]'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {showProfile && (
        <ProfileModal
          profile={profile}
          onClose={() => setShowProfile(false)}
          onSeedSample={onSeedSample}
          onInsertRefusedSample={onInsertRefusedSample}
          onInsertExpiredSample={onInsertExpiredSample}
          hasAnyData={hasAnyData}
        />
      )}
    </div>
  );
};
