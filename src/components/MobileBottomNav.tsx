import { Bus, Database, History, Home, Ticket } from 'lucide-react';
import type { ActiveView } from '../shared/types';

interface MobileBottomNavProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  showOperatorTab?: boolean;
}

export function MobileBottomNav({
  activeView,
  onNavigate,
  showOperatorTab = false,
}: MobileBottomNavProps) {
  const tabs: { id: ActiveView; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'catalog', label: 'Buses', icon: <Bus className="w-5 h-5" /> },
    { id: 'history', label: 'My Tickets', icon: <History className="w-5 h-5" /> },
    { id: 'ticket', label: 'E-Ticket', icon: <Ticket className="w-5 h-5" /> },
    ...(showOperatorTab
      ? [{ id: 'database' as ActiveView, label: 'Operator', icon: <Database className="w-5 h-5" /> }]
      : []),
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_20px_rgba(7,20,38,0.08)] pb-[env(safe-area-inset-bottom)] no-print"
    >
      <div className={`grid ${showOperatorTab ? 'grid-cols-5' : 'grid-cols-4'} h-16`}>
        {tabs.map((tab) => {
          const active =
            activeView === tab.id || (tab.id === 'catalog' && activeView === 'booking');
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                active ? 'text-[#d82b39]' : 'text-slate-500 active:text-[#071426]'
              }`}
            >
              {active && (
                <span className="absolute top-0 left-4 right-4 h-[2.5px] rounded-b-full bg-gradient-to-r from-[#d82b39] to-[#ea580c]" />
              )}
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
