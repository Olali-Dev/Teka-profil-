import React from 'react';
import { NavTab } from '../types';

interface HeaderProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenPublish: () => void;
  unreadCount: number;
  pendingConnections: number;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: NavTab.EXPLORER, label: 'Explorer' },
  { id: NavTab.OPPORTUNITIES, label: 'Opportunités' },
  { id: NavTab.MESSAGING, label: 'Messagerie' },
  { id: NavTab.ANALYTICS, label: 'Analytique' },
  { id: NavTab.PROFILE, label: 'Mon profil' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onOpenPublish,
  unreadCount,
  pendingConnections,
}) => {
  const messagingCount = unreadCount + pendingConnections;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
      {/* Liseré tricolore sobre inspiré de la RD Congo */}
      <div aria-hidden="true" className="h-[3px] w-full rdc-tricolor-bar" />

      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectTab(NavTab.EXPLORER)}
          className="font-display text-lg font-bold tracking-tight text-[#0B1526] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0052A3] cursor-pointer"
        >
          TEKA PROFIL
        </button>

        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const showCount = item.id === NavTab.MESSAGING && messagingCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0052A3] ${
                  isActive
                    ? 'text-[#0B1526]'
                    : 'text-[#64748B] hover:text-[#0052A3]'
                }`}
              >
                <span>{item.label}</span>
                {showCount && (
                  <span className="ml-1.5 font-mono text-[11px] font-semibold text-[#0052A3] tabular-nums">
                    ({messagingCount})
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#0052A3]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenPublish}
            className="rounded-lg bg-[#0052A3] px-4 py-2 text-xs sm:text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#003E7E] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0052A3]"
          >
            Publier une offre
          </button>
        </div>
      </div>
    </header>
  );
};
