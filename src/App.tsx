import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bus,
  Copy,
  History,
  Lock,
  Phone,
  ShieldCheck,
  Tag,
  Ticket,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  api,
  setOperatorToken,
  setPartnerReviewerToken,
  setPassengerToken,
  setSiteToken,
} from './api/client';
import { BookingFlowView } from './components/BookingFlowView';
import { CoachCard } from './components/CoachCard';
import { CoachCatalog } from './components/CoachCatalog';
import { ETicketView } from './components/ETicketView';
import { Header } from './components/Header';
import { HeroSearch } from './components/HeroSearch';
import { LockModal } from './components/LockModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OperatorDatabase } from './components/OperatorDatabase';
import { PartnerOnboardingView } from './components/PartnerOnboardingView';
import { PassengerAuthModal } from './components/PassengerAuthModal';
import { TicketConfirmedModal } from './components/TicketConfirmedModal';
import { TicketHistoryView } from './components/TicketHistoryView';
import { ToastHost } from './components/ToastHost';
import { WhatsAppIcon } from './components/WhatsAppIcon';
import { BOOKING_COUPONS } from './shared/bookingOffers';
import { DEFAULT_HERO_BANNER } from './shared/fleetSeed';
import type {
  ActiveView,
  AuthStatus,
  BookingRecord,
  CoachRecord,
  GenderType,
  PassengerProfile,
  PaymentMethod,
  ToastMessage,
  WhatsAppNotificationResult,
} from './shared/types';
import {
  VANSHRAJ_WHATSAPP_DISPLAY,
  buildSupportCallUrl,
  buildSupportWhatsAppUrl,
} from './utils/formatters';
import { getTodayIso } from './utils/formatters';
import { isOperatorControlsVisible, isOperatorShortcutEvent } from './shared/authSecurity';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [coaches, setCoaches] = useState<CoachRecord[]>([]);
  const [loadingFleet, setLoadingFleet] = useState(true);
  const [heroBanner, setHeroBanner] = useState(DEFAULT_HERO_BANNER);
  const [defaultHeroBanner, setDefaultHeroBanner] = useState(DEFAULT_HERO_BANNER);
  const DEFAULT_APP_LOGO = `${import.meta.env.BASE_URL || '/'}images/app-logo.webp`;
  const [appLogo, setAppLogo] = useState(DEFAULT_APP_LOGO);

  // Search state (default route: Pune -> Jalgaon)
  const [fromCity, setFromCity] = useState('Pune');
  const [toCity, setToCity] = useState('Jalgaon');
  const [journeyDate, setJourneyDate] = useState(getTodayIso());
  const [routeFilterActive, setRouteFilterActive] = useState(false);

  // Booking / Ticket state
  const [selectedCoach, setSelectedCoach] = useState<CoachRecord | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);
  const [confirmedWhatsApp, setConfirmedWhatsApp] = useState<WhatsAppNotificationResult | null>(null);
  const [activeTicket, setActiveTicket] = useState<BookingRecord | null>(null);

  // Auth / Locks state
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [showOperatorModal, setShowOperatorModal] = useState(false);
  const [showSiteModal, setShowSiteModal] = useState(false);
  const [pendingViewAfterAuth, setPendingViewAfterAuth] = useState<ActiveView | null>(null);

  // Passenger Account & Ticket History state
  const [passenger, setPassenger] = useState<PassengerProfile | null>(null);
  const [passengerTickets, setPassengerTickets] = useState<BookingRecord[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [showPassengerAuthModal, setShowPassengerAuthModal] = useState(false);
  const [passengerAuthMode, setPassengerAuthMode] = useState<'login' | 'signup'>('login');
  const passengerRef = useRef<PassengerProfile | null>(null);

  useEffect(() => {
    passengerRef.current = passenger;
  }, [passenger]);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastMessage['type'], title: string, description?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      setAuthStatus(status);
      return status;
    } catch {
      return null;
    }
  }, []);

  const loadFleet = useCallback(
    async (opts?: { from?: string; to?: string }) => {
      setLoadingFleet(true);
      try {
        const res = await api.getCoaches(opts);
        setCoaches(res.coaches);
      } catch (err) {
        notify('error', 'Could not load coaches', err instanceof Error ? err.message : undefined);
      } finally {
        setLoadingFleet(false);
      }
    },
    [notify]
  );

  const loadPassengerTickets = useCallback(async () => {
    setLoadingTickets(true);
    try {
      const res = await api.getPassengerTickets();
      setPassengerTickets(res.tickets);
      return res.tickets;
    } catch {
      return [];
    } finally {
      setLoadingTickets(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
    loadFleet();
    api
      .getMedia()
      .then((m) => {
        setHeroBanner(m.heroBanner);
        setDefaultHeroBanner(m.defaultHeroBanner);
        setAppLogo(m.appLogo ?? DEFAULT_APP_LOGO);
      })
      .catch(() => {});

    const params = new URLSearchParams(window.location.search);
    const pnrParam = params.get('pnr')?.trim().toUpperCase();
    if (pnrParam) {
      api
        .getBookingByPnr(pnrParam)
        .then((res) => {
          setActiveTicket(res.booking);
          setActiveView('ticket');
          notify(
            'info',
            `Live Tracking · ${res.booking.pnr}`,
            `${res.booking.coachCode} (${res.booking.fromCity} → ${res.booking.toCity})`
          );
        })
        .catch(() => {
          setActiveView('ticket');
        });
    }
    if (params.get('operator') === '1') {
      setShowOperatorModal(true);
      params.delete('operator');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [refreshAuth, loadFleet, notify]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isOperatorShortcutEvent(event)) {
        event.preventDefault();
        if (!authStatus?.operatorAuthenticated) {
          setShowOperatorModal(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authStatus?.operatorAuthenticated]);

  const handleNavigate = (view: ActiveView) => {
    if (view === 'database' && !authStatus?.operatorAuthenticated) {
      setPendingViewAfterAuth('database');
      setShowOperatorModal(true);
      return;
    }
    setActiveView(view);
    if (view === 'catalog' && !routeFilterActive) {
      loadFleet();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchBuses = async () => {
    setRouteFilterActive(true);
    await loadFleet({ from: fromCity, to: toCity });
    setActiveView('catalog');
    notify('info', `Showing coaches for ${fromCity} → ${toCity}`, 'Select any coach to view its 36 sleeper berths.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickRoute = async (from: string, to: string) => {
    setFromCity(from);
    setToCity(to);
    setRouteFilterActive(true);
    await loadFleet({ from, to });
    setActiveView('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCoach = async (coach: CoachRecord) => {
    try {
      const res = await api.getCoach(coach.id);
      setSelectedCoach(res.coach);
    } catch {
      setSelectedCoach(coach);
    }
    setActiveView('booking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmBooking = async (payload: {
    coachId: number;
    journeyDate: string;
    boardingPoint: string;
    boardingTime: string;
    droppingPoint: string;
    droppingTime: string;
    countryCode: string;
    mobile: string;
    email: string;
    stateOfResidence: string;
    whatsappUpdates: boolean;
    couponCode?: string;
    freeCancellation?: boolean;
    tripAssurance?: boolean;
    paymentMethod?: PaymentMethod;
    passengers: { berthCode: string; fullName: string; age: number; gender: GenderType }[];
  }) => {
    const res = await api.createBooking(payload);
    setSelectedCoach(res.coach);
    setCoaches((prev) => prev.map((c) => (c.id === res.coach.id ? res.coach : c)));
    setConfirmedBooking(res.booking);
    setConfirmedWhatsApp(res.whatsappNotification ?? null);
    setActiveTicket(res.booking);
    if (passengerRef.current) {
      loadPassengerTickets().catch(() => {});
    }
    if (res.whatsappNotification?.sent && res.emailNotification?.sent) {
      notify(
        'success',
        'Ticket confirmed · WhatsApp & Gmail sent',
        `Sent to ${res.booking.countryCode} ${res.booking.mobile} and ${res.booking.email}.`
      );
    } else if (res.emailNotification?.sent) {
      notify(
        'success',
        'Ticket confirmed & emailed via Gmail',
        `PNR ${res.booking.pnr} sent to ${res.booking.email}.`
      );
    } else if (res.whatsappNotification?.sent) {
      notify(
        'success',
        'Ticket confirmed & sent on WhatsApp',
        `Sent to ${res.booking.countryCode} ${res.booking.mobile} from ${res.whatsappNotification.senderNumber}.`
      );
    } else {
      notify('success', 'Sleeper ticket confirmed', `PNR ${res.booking.pnr} saved securely.`);
    }
    return res.booking;
  };

  const openPassengerAuth = (mode: 'login' | 'signup') => {
    setPassengerAuthMode(mode);
    setShowPassengerAuthModal(true);
  };

  const handlePassengerLoginMobile = async (payload: { mobile: string; pin: string }) => {
    const res = await api.loginPassenger(payload);
    setPassengerToken(res.token);
    setPassenger(res.passenger);
    setShowPassengerAuthModal(false);
    const tickets = await loadPassengerTickets();
    notify(
      'success',
      `Welcome back, ${res.passenger.fullName}`,
      `${tickets.length} saved ticket${tickets.length === 1 ? '' : 's'} loaded.`
    );
  };

  const handlePassengerSignupMobile = async (payload: {
    fullName: string;
    mobile: string;
    email?: string;
    pin: string;
  }) => {
    const res = await api.signupPassenger(payload);
    setPassengerToken(res.token);
    setPassenger(res.passenger);
    setShowPassengerAuthModal(false);
    await loadPassengerTickets();
    notify(
      'success',
      'Passenger account created',
      'Your future and matching bookings will appear in My Tickets.'
    );
  };

  const handlePassengerLogout = async () => {
    await api.logoutPassenger().catch(() => {});
    setPassengerToken(null);
    setPassenger(null);
    setPassengerTickets([]);
    if (activeView === 'history') {
      setActiveView('home');
    }
    notify('info', 'Signed out of passenger account');
  };

  const handlePassengerUpdateMobile = async (mobile: string) => {
    const res = await api.updatePassengerProfile({ mobile });
    setPassenger(res.passenger);
    await loadPassengerTickets();
    notify('success', 'Mobile number linked', `Showing tickets linked to +91 ${mobile}.`);
  };

  const handlePassengerCancelTicket = async (pnr: string) => {
    await api.cancelPassengerTicket(pnr);
    await Promise.all([loadPassengerTickets(), loadFleet()]);
    notify('success', `Ticket ${pnr} cancelled`, 'Your sleeper berths have been released.');
  };

  const handleCopyCouponCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      notify('success', `Coupon ${code} copied`, 'Paste it on the Review & Confirm step during booking.');
    } catch {
      notify('info', `Use code ${code}`, 'Enter this coupon code on the Review & Confirm step.');
    }
  };

  const handleUploadBanner = async (dataUrl: string) => {
    const res = await api.updateBanner(dataUrl);
    setHeroBanner(res.heroBanner);
    notify('success', 'Coach banner updated', 'Your custom banner is saved.');
  };

  const handleClearBanner = async () => {
    const res = await api.updateBanner(null);
    setHeroBanner(res.heroBanner);
    notify('info', 'Default banner restored');
  };

  const handleUploadLogo = async (dataUrl: string) => {
    const res = await api.updateLogo(dataUrl);
    setAppLogo(res.appLogo);
    notify('success', 'App logo saved', 'Your uploaded logo is now used across the app.');
  };

  const handleClearLogo = async () => {
    await api.updateLogo(null);
    setAppLogo('');
    notify('info', 'App logo removed');
  };

  useEffect(() => {
    if (!appLogo) return;
    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink) {
      iconLink.type = 'image/png';
      iconLink.href = appLogo;
    }
    const appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (appleLink) {
      appleLink.href = appLogo;
    }
  }, [appLogo]);

  const handleUploadCoachImage = async (type: 'coach' | 'cabin', dataUrl: string) => {
    if (!selectedCoach) return;
    try {
      const res = await api.uploadCoachImage(selectedCoach.id, type, dataUrl);
      setSelectedCoach(res.coach);
      setCoaches((prev) => prev.map((c) => (c.id === res.coach.id ? res.coach : c)));
      notify('success', `${type === 'cabin' ? 'Cabin' : 'Coach'} image saved`);
    } catch (err) {
      notify('error', 'Upload failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleDeleteCoachImage = async (type: 'coach' | 'cabin', index: number) => {
    if (!selectedCoach) return;
    try {
      const res = await api.deleteCoachImage(selectedCoach.id, type, index);
      setSelectedCoach(res.coach);
      setCoaches((prev) => prev.map((c) => (c.id === res.coach.id ? res.coach : c)));
      notify('info', 'Image removed');
    } catch (err) {
      notify('error', 'Could not remove image', err instanceof Error ? err.message : undefined);
    }
  };

  const handleLookupPnr = async (pnr: string) => {
    try {
      const res = await api.getBookingByPnr(pnr);
      setActiveTicket(res.booking);
      notify('success', 'E-Ticket loaded', `Showing receipt for ${res.booking.pnr}`);
    } catch (err) {
      notify('error', 'PNR not found', err instanceof Error ? err.message : undefined);
    }
  };

  const handleOperatorAuthSubmit = async (password: string) => {
    const isSetup = !authStatus?.operatorConfigured;
    if (isSetup) {
      const res = await api.setupOperator(password);
      setOperatorToken(res.token);
      await refreshAuth();
      notify('success', 'Database Lock configured', 'Operator Console is now unlocked.');
    } else {
      const res = await api.loginOperator(password);
      setOperatorToken(res.token);
      await refreshAuth();
      notify('success', 'Operator Database unlocked');
    }
    setShowOperatorModal(false);
    if (pendingViewAfterAuth) {
      setActiveView(pendingViewAfterAuth);
      setPendingViewAfterAuth(null);
    }
  };

  const handleSiteAuthSubmit = async (password: string) => {
    const isSetup = !authStatus?.siteConfigured;
    if (isSetup) {
      const res = await api.setupSite(password);
      setSiteToken(res.token);
      await refreshAuth();
      notify('success', 'Site Lock configured & enabled');
    } else {
      const res = await api.unlockSite(password);
      setSiteToken(res.token);
      await refreshAuth();
      notify('success', 'Site unlocked');
    }
    setShowSiteModal(false);
  };

  const handleToggleSiteLock = async (enabled: boolean) => {
    await api.toggleSiteLock(enabled);
    await refreshAuth();
    notify('info', enabled ? 'Site Lock enabled' : 'Site Lock disabled');
    setShowSiteModal(false);
  };

  const handleOperatorPinSubmit = async (pin: string) => {
    const isSetup = !authStatus?.operatorPinConfigured;
    const res = isSetup
      ? await api.setupOperatorPin(pin)
      : await api.loginOperatorWithPin(pin);
    setOperatorToken(res.token);
    await refreshAuth();
    setShowOperatorModal(false);
    notify(
      'success',
      isSetup ? 'Operator PIN saved & signed in' : 'Signed in with Operator PIN'
    );
    if (pendingViewAfterAuth) {
      setActiveView(pendingViewAfterAuth);
      setPendingViewAfterAuth(null);
    }
  };

  const handleLockOperator = async () => {
    try {
      await api.logoutOperator();
    } catch {
      // Clear local session even if server already expired the token
    }
    setOperatorToken(null);
    setPartnerReviewerToken(null);
    await refreshAuth();
    if (activeView === 'database') setActiveView('home');
    notify('info', 'Operator controls locked');
  };

  const handleResetDemo = async () => {
    if (!authStatus?.operatorAuthenticated) {
      notify('info', 'Unlock Database Lock first', 'Resetting demo data requires operator authorization.');
      setShowOperatorModal(true);
      return;
    }
    try {
      await api.resetDemo();
      await loadFleet();
      setConfirmedBooking(null);
      setActiveTicket(null);
      notify('success', 'Demo data reset', 'Restored all 70 coaches and exact manifests for Coach #1–#10.');
    } catch (err) {
      notify('error', 'Reset failed', err instanceof Error ? err.message : undefined);
    }
  };

  // Block whole site when Site Lock is enabled and user hasn't unlocked
  const mustShowSiteGate = Boolean(authStatus?.siteLocked && !authStatus?.siteAuthenticated);
  const operatorVisible = isOperatorControlsVisible(authStatus);

  const featuredCoaches = coaches.slice(0, 6);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {mustShowSiteGate && (
        <LockModal
          mode="site"
          isFirstRunSetup={!authStatus?.siteConfigured}
          allowDismiss={false}
          onSubmit={handleSiteAuthSubmit}
        />
      )}

      <Header
        activeView={activeView}
        appLogo={appLogo}
        onNavigate={handleNavigate}
        authStatus={authStatus}
        passenger={passenger}
        totalCoaches={coaches.length}
        onOpenPassengerAuth={openPassengerAuth}
        onLogoutPassenger={handlePassengerLogout}
        onOpenOperatorLock={() => setShowOperatorModal(true)}
        onOpenSiteLock={() => {
          if (!operatorVisible) {
            setShowOperatorModal(true);
            return;
          }
          setShowSiteModal(true);
        }}
        onResetDemo={handleResetDemo}
        onLogoutOperator={handleLockOperator}
        onUploadLogo={handleUploadLogo}
        onClearLogo={handleClearLogo}
        onError={(msg) => notify('error', 'Logo upload failed', msg)}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <>
            <HeroSearch
              fromCity={fromCity}
              toCity={toCity}
              journeyDate={journeyDate}
              heroBanner={heroBanner}
              defaultHeroBanner={defaultHeroBanner}
              onChangeFrom={setFromCity}
              onChangeTo={setToCity}
              onChangeDate={setJourneyDate}
              onSwap={() => {
                setFromCity(toCity);
                setToCity(fromCity);
              }}
              onSearch={handleSearchBuses}
              onQuickRoute={handleQuickRoute}
              onUploadBanner={handleUploadBanner}
              onClearBanner={handleClearBanner}
              onBrowseAll={() => {
                setRouteFilterActive(false);
                loadFleet();
                setActiveView('catalog');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />

            {/* Passenger Login / Sign Up & Ticket History Banner */}
            <section className="bg-white border-b border-slate-200/90">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-2">
                {passenger ? (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <span className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <UserCheck className="w-5 h-5" />
                      </span>
                      <div>
                        <p className="font-display font-bold text-base text-[#071426]">
                          Welcome back, {passenger.fullName}
                        </p>
                        <p className="text-xs text-emerald-900/80 mt-0.5">
                          {passenger.mobile ? `+91 ${passenger.mobile}` : passenger.email} ·{' '}
                          {passengerTickets.length} saved ticket
                          {passengerTickets.length === 1 ? '' : 's'} in your history
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNavigate('history')}
                      className="px-5 py-2.5 rounded-xl bg-[#071426] hover:bg-[#102747] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <History className="w-4 h-4" />
                      My Ticket History
                    </button>
                  </div>
                ) : (
                  <div className="rounded-2xl vtt-navy-gold-bg text-white border border-[#d4af37]/40 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <span className="w-11 h-11 rounded-xl bg-white/10 border border-[#d4af37]/50 text-[#f0d77b] flex items-center justify-center shrink-0">
                        <Ticket className="w-5 h-5" />
                      </span>
                      <div>
                        <p className="font-display font-bold text-base sm:text-lg leading-snug">
                          Passenger Login / Sign Up
                        </p>
                        <p className="text-xs sm:text-[13px] text-slate-300 mt-0.5">
                          Sign up with your Mobile Number and PIN to save your first ticket &amp; view ticket history next time.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openPassengerAuth('login')}
                        className="px-5 py-2.5 rounded-xl bg-white text-[#071426] hover:bg-slate-100 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap"
                      >
                        Log In
                      </button>
                      <button
                        type="button"
                        onClick={() => openPassengerAuth('signup')}
                        className="px-5 py-2.5 rounded-xl vtt-search-gradient text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-md cursor-pointer whitespace-nowrap"
                      >
                        <UserPlus className="w-4 h-4" />
                        Sign Up
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* redBus-style Offers & Quick Services Strip */}
              <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-2 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#d82b39]" />
                    <h2 className="font-display font-bold text-sm sm:text-base text-[#071426]">
                      Trending Bus Booking Offers
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNavigate('history')}
                    className="text-xs font-bold text-[#d82b39] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                    My Tickets &amp; Cancellations
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {BOOKING_COUPONS.map((offer) => (
                    <div
                      key={offer.code}
                      className="rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-white p-3.5 flex flex-col justify-between gap-2.5 transition-colors"
                    >
                      <div>
                        <p className="font-display font-bold text-sm text-[#071426]">
                          {offer.title}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                          {offer.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/80">
                        <span className="font-mono text-xs font-extrabold tracking-wider text-[#d82b39] bg-red-50 border border-dashed border-[#d82b39]/50 px-2 py-0.5 rounded">
                          {offer.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCouponCode(offer.code)}
                          className="text-[11px] font-bold text-[#071426] hover:text-[#d82b39] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          Copy
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { from: 'Pune', to: 'Jalgaon' },
                  { from: 'Pimpri Chinchwad', to: 'Shirdi' },
                  { from: 'Pune', to: 'Nagpur' },
                  { from: 'Mumbai', to: 'Nashik' },
                ].map((r) => {
                  const matching = coaches.filter(
                    (c) => c.fromCity === r.from && c.toCity === r.to
                  );
                  const minFare =
                    matching.length > 0
                      ? Math.min(...matching.map((c) => c.baseFare))
                      : 0;
                  return (
                    <button
                      key={`${r.from}-${r.to}`}
                      type="button"
                      onClick={() => handleQuickRoute(r.from, r.to)}
                      className="group text-left rounded-xl border border-slate-200 hover:border-[#d82b39]/50 bg-slate-50/70 hover:bg-white p-4 transition-all vtt-card-shadow-hover cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-display font-bold text-[14.5px] text-[#071426] group-hover:text-[#d82b39] transition-colors truncate">
                          {r.from} → {r.to}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {matching.length} coaches
                          {minFare > 0 ? ` · from ₹${minFare}` : ''}
                        </p>
                      </div>
                      <span className="w-8 h-8 rounded-lg bg-white border border-slate-200 group-hover:bg-[#d82b39] group-hover:border-[#d82b39] group-hover:text-white text-slate-500 flex items-center justify-center shrink-0 transition-colors">
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Featured Sleeper Coaches Section */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#d82b39]">
                    Direct Luxury Sleeper Fleet
                  </p>
                  <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#071426] mt-1 tracking-tight">
                    Featured Sleeper Coaches
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Handpicked Volvo 9600 SLX Multi-Axle AC Sleepers running Pune ↔ Jalgaon with 36 individual berths.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRouteFilterActive(false);
                    loadFleet();
                    setActiveView('catalog');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#071426] hover:bg-[#102747] text-white text-sm font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  Browse All 70 Buses
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>

              {loadingFleet ? (
                <div className="grid gap-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-36 rounded-2xl bg-slate-200/70 animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  {featuredCoaches.map((coach) => (
                    <CoachCard key={coach.id} coach={coach} onSelect={handleSelectCoach} />
                  ))}
                </div>
              )}

              {/* Bottom Browse CTA */}
              <div className="pt-6 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setRouteFilterActive(false);
                    loadFleet();
                    setActiveView('catalog');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-8 py-3.5 rounded-xl vtt-search-gradient text-white font-bold text-sm inline-flex items-center gap-2 shadow-md cursor-pointer"
                >
                  <Bus className="w-4 h-4" />
                  View All 70 Individual Coaches
                </button>
              </div>
            </section>

            {/* Refined Trust Strip (Strictly Bus-Only) */}
            <section className="bg-white border-t border-slate-200/90 py-12">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="flex items-start gap-4">
                  <span className="w-11 h-11 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
                    <Bus className="w-5 h-5 text-[#d82b39]" />
                  </span>
                  <div className="space-y-1">
                    <p className="font-display font-bold text-base text-[#071426]">
                      70 Verified Coaches
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Every coach runs 36 sanitized 2+1 sleeper berths (L1–L18 Lower Deck, U1–U18 Upper Deck) with live seat locks.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <span className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5 text-[#188038]" />
                  </span>
                  <div className="space-y-1">
                    <p className="font-display font-bold text-base text-[#071426]">
                      Anti-Double-Booking PNR
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Berths are locked atomically on the server at confirmation with printable PDF receipts and WhatsApp ticket sharing.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <span className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5 text-[#071426]" />
                  </span>
                  <div className="space-y-1">
                    <p className="font-display font-bold text-base text-[#071426]">
                      Protected Operator Controls
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Passenger manifests, fare controls, loyalty tracking, and backups stay secured behind server-verified Database Lock.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Partner Operator Onboarding CTA */}
            <section className="bg-slate-50 border-t border-slate-200/90 py-12">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="max-w-2xl space-y-1.5">
                  <p className="text-xs font-semibold text-[#d82b39]">Bus Operator Partnerships</p>
                  <h2 className="font-display font-extrabold text-2xl text-[#071426] tracking-tight">
                    Own a sleeper bus? Attach it to Vanshraj Tours &amp; Travels.
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Apply with your RTO permit, 2+1 berth layout, boarding points, and GST/bank details—or sync inventory through our GDS/API endpoints.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleNavigate('partner')}
                  className="px-6 py-3 rounded-xl bg-[#071426] hover:bg-[#102747] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  Join as Operator
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          </>
        )}

        {activeView === 'catalog' && (
          <CoachCatalog
            coaches={coaches}
            fromCity={routeFilterActive ? fromCity : ''}
            toCity={routeFilterActive ? toCity : ''}
            journeyDate={journeyDate}
            onSelectCoach={handleSelectCoach}
            onClearRouteFilter={() => {
              setRouteFilterActive(false);
              loadFleet();
            }}
          />
        )}

        {activeView === 'booking' && selectedCoach && (
          <BookingFlowView
            coach={selectedCoach}
            journeyDate={journeyDate}
            passenger={passenger}
            pastTickets={passengerTickets}
            onBack={() => setActiveView('catalog')}
            onOpenPassengerAuth={openPassengerAuth}
            onConfirmBooking={handleConfirmBooking}
            onUploadImage={handleUploadCoachImage}
            onDeleteImage={handleDeleteCoachImage}
            onError={(msg) => notify('error', 'Please check your input', msg)}
          />
        )}

        {activeView === 'history' && (
          <TicketHistoryView
            passenger={passenger}
            tickets={passengerTickets}
            loading={loadingTickets}
            onRefresh={async () => {
              await loadPassengerTickets();
            }}
            onOpenAuth={openPassengerAuth}
            onLogout={handlePassengerLogout}
            onUpdateMobile={handlePassengerUpdateMobile}
            onViewTicket={(booking) => {
              setActiveTicket(booking);
              setActiveView('ticket');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onCancelTicket={handlePassengerCancelTicket}
            onRebookRoute={handleQuickRoute}
            onGoToPnrLookup={() => {
              setActiveView('ticket');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBrowseBuses={() => {
              setRouteFilterActive(false);
              loadFleet();
              setActiveView('catalog');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNotify={notify}
          />
        )}

        {activeView === 'ticket' && (
          <ETicketView
            booking={activeTicket}
            appLogo={appLogo}
            isSignedIn={Boolean(passenger)}
            onLookupPnr={handleLookupPnr}
            onNotify={notify}
            onViewHistory={() => handleNavigate('history')}
            onBrowseBuses={() => {
              setActiveView('catalog');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'partner' && (
          <PartnerOnboardingView
            onNotify={notify}
            onBrowseBuses={() => {
              setRouteFilterActive(false);
              loadFleet();
              setActiveView('catalog');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'database' && authStatus?.operatorAuthenticated && (
          <OperatorDatabase
            onNotify={notify}
            onFleetUpdated={() => loadFleet()}
            onLockOperator={handleLockOperator}
            onViewTicket={(booking) => {
              setActiveTicket(booking);
              setActiveView('ticket');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </main>

      {/* Quiet Footer (Strictly Bus-Only) */}
      <footer className="vtt-navy-gold-bg text-slate-300 border-t-2 border-[#d4af37]/50 pb-20 md:pb-0 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>
            <p className="font-display font-bold text-white text-sm">
              Vanshraj Tours &amp; Travels
            </p>
            <p className="text-slate-400 mt-0.5">
              Travel Beyond Expectations · Volvo 9600 SLX Multi-Axle AC Sleeper Fleet (Bus-Only Service)
            </p>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('catalog')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              All 70 Buses
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('history')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              My Tickets
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('ticket')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              E-Ticket
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('partner')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Join Operator
            </button>
            <a
              href={buildSupportCallUrl()}
              className="inline-flex items-center gap-1.5 text-sky-300 hover:text-white transition-colors font-semibold whitespace-nowrap"
              title={`Customer Care Number (${VANSHRAJ_WHATSAPP_DISPLAY})`}
            >
              <Phone className="w-3.5 h-3.5 shrink-0" />
              Customer Care: {VANSHRAJ_WHATSAPP_DISPLAY}
            </a>
            <a
              href={buildSupportWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#25D366] hover:text-white transition-colors font-semibold whitespace-nowrap"
              title={`WhatsApp Message (${VANSHRAJ_WHATSAPP_DISPLAY})`}
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              WhatsApp Message
            </a>
            {operatorVisible && (
              <button
                type="button"
                onClick={() => handleNavigate('database')}
                className="text-[#E8C864] hover:text-white transition-colors cursor-pointer font-semibold"
              >
                Operator DB
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Floating Customer Support: Customer Care Number & WhatsApp Message (hidden on print, checkout & operator console) */}
      {activeView !== 'booking' && activeView !== 'database' && (
        <div
          className="fixed right-3 sm:right-5 bottom-20 md:bottom-6 z-40 flex flex-col items-end gap-2.5 no-print"
          aria-label="Customer Care and WhatsApp quick contact"
        >
          <a
            href={buildSupportCallUrl()}
            title={`Customer Care Number: ${VANSHRAJ_WHATSAPP_DISPLAY}`}
            aria-label={`Customer Care Number ${VANSHRAJ_WHATSAPP_DISPLAY}`}
            className="inline-flex items-center gap-2.5 pl-3 pr-4 py-2 rounded-2xl bg-[#0B192C] hover:bg-[#132a47] text-white shadow-xl border border-[#D4AF37]/80 transition-transform hover:-translate-y-0.5"
          >
            <span className="w-8 h-8 rounded-full bg-white/10 text-[#f0d77b] flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </span>
            <span className="text-left leading-tight">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#f0d77b]">
                Customer Care Number
              </span>
              <span className="block text-xs font-bold font-mono tabular-nums whitespace-nowrap">
                {VANSHRAJ_WHATSAPP_DISPLAY}
              </span>
            </span>
          </a>
          <a
            href={buildSupportWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            title={`WhatsApp Message (${VANSHRAJ_WHATSAPP_DISPLAY})`}
            aria-label={`WhatsApp Message ${VANSHRAJ_WHATSAPP_DISPLAY}`}
            className="inline-flex items-center gap-2.5 pl-3 pr-4 py-2 rounded-2xl bg-[#25D366] hover:bg-[#1ebe5d] text-white shadow-xl border border-white/25 transition-transform hover:-translate-y-0.5"
          >
            <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center shrink-0">
              <WhatsAppIcon className="w-5 h-5" />
            </span>
            <span className="text-left leading-tight">
              <span className="block text-xs font-bold whitespace-nowrap">
                WhatsApp Message
              </span>
              <span className="block text-[10px] font-medium text-white/90 whitespace-nowrap">
                Chat on WhatsApp
              </span>
            </span>
          </a>
        </div>
      )}

      {/* Modals & Toasts */}
      {confirmedBooking && (
        <TicketConfirmedModal
          booking={confirmedBooking}
          appLogo={appLogo}
          whatsappNotification={confirmedWhatsApp}
          isSignedIn={Boolean(passenger)}
          onHome={() => {
            setConfirmedBooking(null);
            setConfirmedWhatsApp(null);
            setActiveView('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onViewTicket={() => {
            setActiveTicket(confirmedBooking);
            setConfirmedBooking(null);
            setConfirmedWhatsApp(null);
            setActiveView('ticket');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onViewHistory={() => {
            setConfirmedBooking(null);
            setConfirmedWhatsApp(null);
            setActiveView('history');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenSignup={() => {
            setConfirmedBooking(null);
            setConfirmedWhatsApp(null);
            openPassengerAuth('signup');
          }}
        />
      )}

      {showPassengerAuthModal && (
        <PassengerAuthModal
          initialMode={passengerAuthMode}
          onClose={() => setShowPassengerAuthModal(false)}
          onLoginMobile={handlePassengerLoginMobile}
          onSignupMobile={handlePassengerSignupMobile}
        />
      )}

      {showOperatorModal && (
        <LockModal
          mode="operator"
          isFirstRunSetup={!authStatus?.operatorConfigured}
          operatorPinConfigured={Boolean(authStatus?.operatorPinConfigured)}
          onClose={() => {
            setShowOperatorModal(false);
            setPendingViewAfterAuth(null);
          }}
          onPinSubmit={handleOperatorPinSubmit}
          onSubmit={handleOperatorAuthSubmit}
        />
      )}

      {showSiteModal && (
        <LockModal
          mode="site"
          isFirstRunSetup={!authStatus?.siteConfigured}
          siteCurrentlyLocked={authStatus?.siteLocked}
          operatorAuthenticated={authStatus?.operatorAuthenticated}
          onClose={() => setShowSiteModal(false)}
          onSubmit={handleSiteAuthSubmit}
          onToggleSiteLock={handleToggleSiteLock}
        />
      )}

      <MobileBottomNav
        activeView={activeView}
        onNavigate={handleNavigate}
        showOperatorTab={operatorVisible}
      />
      <OfflineIndicator />

      <ToastHost
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
