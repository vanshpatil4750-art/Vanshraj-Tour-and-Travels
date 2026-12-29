import { useState } from 'react';
import {
  Building2,
  Bus,
  ChevronRight,
  Database,
  History,
  Lock,
  LogOut,
  Menu,
  RotateCcw,
  Shield,
  Ticket,
  Unlock,
  Upload,
  User,
  X,
} from 'lucide-react';
import type { ActiveView, AuthStatus, PassengerProfile } from '../shared/types';
import { isOperatorControlsVisible } from '../shared/authSecurity';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeView: ActiveView;
  appLogo?: string;
  onNavigate: (view: ActiveView) => void;
  authStatus: AuthStatus | null;
  passenger?: PassengerProfile | null;
  totalCoaches?: number;
  onOpenPassengerAuth: (mode: 'login' | 'signup') => void;
  onLogoutPassenger: () => void;
  onOpenOperatorLock: () => void;
  onOpenSiteLock: () => void;
  onResetDemo: () => void;
  onLogoutOperator: () => void;
  onUploadLogo: (dataUrl: string) => Promise<void>;
  onClearLogo: () => Promise<void>;
  onError: (msg: string) => void;
}

export function Header({
  activeView,
  appLogo,
  onNavigate,
  authStatus,
  passenger = null,
  totalCoaches = 70,
  onOpenPassengerAuth,
  onLogoutPassenger,
  onOpenOperatorLock,
  onOpenSiteLock,
  onResetDemo,
  onLogoutOperator,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const operatorVisible = isOperatorControlsVisible(authStatus);

  const navItems: { id: ActiveView; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'catalog', label: 'All 70 Buses' },
    { id: 'history', label: 'My Tickets' },
    { id: 'ticket', label: 'E-Ticket' },
  ];

  const handleMenuAction = (fn: () => void) => {
    setMenuOpen(false);
    fn();
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-[0_1px_12px_rgba(7,20,38,0.05)] no-print">
        {/* Subtle gold brand hairline across very top */}
        <div className="h-[2px] w-full bg-gradient-to-r from-[#071426] via-[#d4af37] to-[#d82b39]" />

        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Brand Wordmark + Custom Logo */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 sm:gap-3 text-left whitespace-nowrap min-w-0 shrink cursor-pointer group"
          >
            {appLogo ? (
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden border border-[#d4af37]/50 bg-black shadow-sm shrink-0">
                <img src={appLogo} alt="Vanshraj Tours & Travels logo" className="w-full h-full object-cover" />
              </span>
            ) : (
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex items-center justify-center shrink-0">
                <Upload className="w-4 h-4 text-slate-400" />
              </span>
            )}
            <span className="font-display font-extrabold text-[14.5px] sm:text-[17.5px] tracking-tight text-[#071426] group-hover:text-[#d82b39] transition-colors truncate">
              Vanshraj Tours &amp; Travels
            </span>
          </button>

          {/* Zone 2: Primary single-line nav links */}
          <nav className="hidden md:flex items-center gap-8 text-[14px] font-medium text-slate-600">
            {navItems.map((item) => {
              const active =
                activeView === item.id || (item.id === 'catalog' && activeView === 'booking');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-[#d82b39] font-semibold' : 'hover:text-[#071426]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[20px] h-[3px] bg-gradient-to-r from-[#d82b39] to-[#ea580c] rounded-t-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Passenger Account + Install App + Corner 3-Line Menu */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {passenger ? (
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <User className="w-3.5 h-3.5" />
                <span className="max-w-[110px] truncate">{passenger.fullName.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenPassengerAuth('login')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#d82b39]/40 bg-red-50 hover:bg-red-100 text-[#d82b39] text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <User className="w-3.5 h-3.5" />
                Login / Sign Up
              </button>
            )}
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#071426]/30 bg-slate-50 hover:bg-white text-[#071426] text-sm font-semibold transition-all shadow-2xs hover:shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5 text-[#071426]" />
              <span className="hidden sm:inline">Menu</span>
            </button>
          </div>
        </div>
      </header>

      {/* Slide-out Corner 3-Line Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 no-print">
          <div
            className="absolute inset-0 bg-[#071426]/65 backdrop-blur-[2px]"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="absolute right-0 top-0 bottom-0 w-full max-w-xs bg-white shadow-2xl flex flex-col animate-vtt-in">
            <div className="vtt-navy-gold-bg px-5 py-5 text-white border-b-2 border-[#d4af37] flex items-center justify-between">
              <div>
                <p className="font-display font-bold text-base tracking-tight">
                  Vanshraj Control Menu
                </p>
                <p className="text-xs text-[#f0d77b] mt-0.5">Travel Beyond Expectations.</p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="p-2 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* App Logo Preview */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  App Icon &amp; Logo
                </p>
                <div className="flex items-center gap-3">
                  <div
                    className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 overflow-hidden ${
                      appLogo
                        ? 'border border-[#d4af37]/50 bg-black'
                        : 'border-2 border-dashed border-slate-300 bg-white'
                    }`}
                  >
                    {appLogo ? (
                      <img src={appLogo} alt="App logo preview" className="w-full h-full object-cover" />
                    ) : (
                      <Upload className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#071426] leading-tight">
                      Vanshraj Tours &amp; Travels
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Official App Logo</p>
                  </div>
                </div>
              </div>

              <PWAInstallButton variant="menu" />
              {/* Passenger Account Box */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Passenger Account
                </p>
                {passenger ? (
                  <div className="space-y-2">
                    <div className="text-xs">
                      <p className="font-bold text-[#071426] truncate">{passenger.fullName}</p>
                      <p className="text-slate-500 truncate">
                        {passenger.mobile ? `+91 ${passenger.mobile}` : passenger.email}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleMenuAction(() => onNavigate('history'))}
                        className="px-2.5 py-1.5 rounded-lg bg-[#071426] text-white text-xs font-bold cursor-pointer"
                      >
                        My Tickets
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMenuAction(onLogoutPassenger)}
                        className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-white text-red-700 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <LogOut className="w-3 h-3" /> Sign Out
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleMenuAction(() => onOpenPassengerAuth('login'))}
                      className="px-3 py-2 rounded-lg vtt-search-gradient text-white text-xs font-bold cursor-pointer"
                    >
                      Log In
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMenuAction(() => onOpenPassengerAuth('signup'))}
                      className="px-3 py-2 rounded-lg bg-[#071426] text-white text-xs font-bold cursor-pointer"
                    >
                      Sign Up
                    </button>
                  </div>
                )}
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2.5 mb-2">
                  Booking Pages
                </p>
                <div className="space-y-1">
                  {([
                    { id: 'home', label: 'Home', icon: <Bus className="w-4 h-4" /> },
                    { id: 'catalog', label: 'All 70 Buses', icon: <Bus className="w-4 h-4" /> },
                    { id: 'history', label: 'My Tickets & History', icon: <History className="w-4 h-4" /> },
                    { id: 'ticket', label: 'E-Ticket Receipt', icon: <Ticket className="w-4 h-4" /> },
                  ] as const).map((entry) => {
                    const active =
                      activeView === entry.id ||
                      (entry.id === 'catalog' && activeView === 'booking');
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => handleMenuAction(() => onNavigate(entry.id))}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-red-50 text-[#d82b39]'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          {entry.icon}
                          {entry.label}
                        </span>
                        <ChevronRight className="w-4 h-4 opacity-40" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2.5 mb-2">
                  Partner Portal
                </p>
                <button
                  type="button"
                  onClick={() => handleMenuAction(() => onNavigate('partner'))}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    activeView === 'partner'
                      ? 'vtt-search-gradient text-white shadow-md'
                      : 'bg-red-50 text-[#d82b39] border border-red-200 hover:bg-red-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4" />
                    Join Operator
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-70" />
                </button>
              </div>

              {operatorVisible && (
                <div className="pt-4 border-t border-slate-100">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2.5 mb-2">
                    Operator Database &amp; Locks
                  </p>
                  {authStatus?.operatorEmail && (
                    <p className="text-[11px] text-slate-500 px-2.5 mb-2 truncate">
                      Signed in as <strong className="text-[#071426]">{authStatus.operatorEmail}</strong>
                    </p>
                  )}
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => handleMenuAction(() => onNavigate('database'))}
                      className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                        activeView === 'database'
                          ? 'vtt-navy-gold-bg text-white shadow-md'
                          : 'bg-[#071426] text-white hover:bg-[#0e2442]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Database className="w-4 h-4 text-[#f0d77b]" />
                        Operator Database
                      </span>
                      <span className="text-xs font-mono text-[#f0d77b]">{totalCoaches}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMenuAction(onLogoutOperator)}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Unlock className="w-4 h-4 text-emerald-600" />
                        Database Lock
                      </span>
                      <span className="text-xs font-bold text-emerald-700">Unlocked</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMenuAction(onOpenSiteLock)}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Shield className="w-4 h-4 text-slate-600" />
                        Site Lock
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          authStatus?.siteLocked ? 'text-red-700' : 'text-slate-500'
                        }`}
                      >
                        {authStatus?.siteLocked ? 'On' : 'Off'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMenuAction(onResetDemo)}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Reset Demo Data
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 text-xs text-slate-500 space-y-2">
              <div className="space-y-0.5">
                <p className="font-bold text-[#071426]">Volvo 9600 SLX Multi-Axle AC Sleeper</p>
                <p>Bus-only reservation platform · 2+1 Berths</p>
              </div>
              {!operatorVisible && (
                <button
                  type="button"
                  onClick={() => handleMenuAction(onOpenOperatorLock)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-[#071426] transition-colors cursor-pointer"
                  aria-label="Sign in operator"
                >
                  <Lock className="w-3 h-3" />
                  Sign In Operator
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
