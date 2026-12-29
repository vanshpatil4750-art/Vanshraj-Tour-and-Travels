import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bus,
  CalendarDays,
  CheckCircle2,
  Download,
  LogOut,
  MapPin,
  Phone,
  RefreshCw,
  RotateCcw,
  Ticket,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { BookingRecord, PassengerProfile } from '../shared/types';
import {
  filterTicketsByBucket,
  isValidPassengerMobile,
  normalizePassengerMobile,
  type TicketBucket,
} from '../shared/passengerAuth';
import {
  buildTrackingWhatsAppUrl,
  formatINR,
  formatReadableDate,
  getTodayIso,
} from '../utils/formatters';
import { downloadETicketPdf } from '../utils/pdfExport';

interface TicketHistoryViewProps {
  passenger: PassengerProfile | null;
  tickets: BookingRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onLogout: () => Promise<void>;
  onUpdateMobile: (mobile: string) => Promise<void>;
  onViewTicket: (booking: BookingRecord) => void;
  onCancelTicket: (pnr: string) => Promise<void>;
  onRebookRoute: (fromCity: string, toCity: string) => Promise<void>;
  onGoToPnrLookup: () => void;
  onBrowseBuses: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function TicketHistoryView({
  passenger,
  tickets,
  loading,
  onRefresh,
  onOpenAuth,
  onLogout,
  onUpdateMobile,
  onViewTicket,
  onCancelTicket,
  onRebookRoute,
  onGoToPnrLookup,
  onBrowseBuses,
  onNotify,
}: TicketHistoryViewProps) {
  const [bucket, setBucket] = useState<TicketBucket>('upcoming');
  const [mobileDraft, setMobileDraft] = useState(passenger?.mobile || '');
  const [savingMobile, setSavingMobile] = useState(false);
  const [confirmCancelPnr, setConfirmCancelPnr] = useState<string | null>(null);
  const [cancellingPnr, setCancellingPnr] = useState<string | null>(null);

  const todayIso = getTodayIso();

  const bucketCounts = useMemo(
    () => ({
      upcoming: filterTicketsByBucket(tickets, 'upcoming', todayIso).length,
      completed: filterTicketsByBucket(tickets, 'completed', todayIso).length,
      cancelled: filterTicketsByBucket(tickets, 'cancelled', todayIso).length,
    }),
    [tickets, todayIso]
  );

  const visibleTickets = useMemo(
    () => filterTicketsByBucket(tickets, bucket, todayIso),
    [tickets, bucket, todayIso]
  );

  const handleSaveMobile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizePassengerMobile(mobileDraft);
    if (!isValidPassengerMobile(cleaned)) {
      onNotify('error', 'Invalid mobile number', 'Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setSavingMobile(true);
    try {
      await onUpdateMobile(cleaned);
    } finally {
      setSavingMobile(false);
    }
  };

  const handleConfirmCancel = async (pnr: string) => {
    setCancellingPnr(pnr);
    try {
      await onCancelTicket(pnr);
      setConfirmCancelPnr(null);
    } finally {
      setCancellingPnr(null);
    }
  };

  if (!passenger) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12 animate-vtt-in">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="vtt-navy-gold-bg px-6 py-8 text-white text-center border-b-2 border-[#d4af37] space-y-2">
            <Ticket className="w-11 h-11 text-[#f0d77b] mx-auto" />
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl">
              My Bookings &amp; Ticket History
            </h2>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              Log in or sign up with your mobile number and PIN to see all your past and
              upcoming sleeper tickets automatically.
            </p>
          </div>
          <div className="p-6 sm:p-8 flex flex-col items-center gap-4">
            <div className="flex flex-wrap items-center justify-center gap-3 w-full">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-6 py-3 rounded-xl vtt-search-gradient text-white text-sm font-bold shadow-md cursor-pointer"
              >
                Log In to View Tickets
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="px-6 py-3 rounded-xl bg-[#071426] hover:bg-[#102747] text-white text-sm font-bold cursor-pointer"
              >
                Create Passenger Account
              </button>
            </div>
            <button
              type="button"
              onClick={onGoToPnrLookup}
              className="text-xs font-semibold text-slate-600 hover:text-[#d82b39] underline cursor-pointer"
            >
              Have a PNR number? Look up an E-Ticket directly
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-vtt-in">
      {/* Account Profile Header */}
      <div className="vtt-navy-gold-bg text-white rounded-2xl p-5 sm:p-6 border-b-2 border-[#d4af37] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f0d77b]">
            <UserCheck className="w-4 h-4" />
            <span>Signed in with Mobile Number</span>
          </div>
          <h2 className="font-display font-extrabold text-2xl">{passenger.fullName}</h2>
          <p className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
            {passenger.mobile && <span className="font-mono">+91 {passenger.mobile}</span>}
            {passenger.email && <span>{passenger.email}</span>}
            <span>· {tickets.length} ticket{tickets.length === 1 ? '' : 's'} saved</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-2 rounded-xl bg-red-600/90 hover:bg-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* Prompt Google users without saved mobile to link mobile number so past mobile bookings match */}
      {!passenger.mobile && (
        <form
          onSubmit={handleSaveMobile}
          className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-amber-950">Link your mobile number</p>
            <p className="text-xs text-amber-900/80">
              Add your 10-digit mobile number so tickets booked using your phone number also appear here.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative">
              <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={mobileDraft}
                onChange={(e) => setMobileDraft(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit mobile"
                className="h-9 pl-8 pr-3 rounded-lg border border-amber-300 bg-white text-sm font-mono w-40 outline-none focus:border-[#d82b39]"
              />
            </div>
            <button
              type="submit"
              disabled={savingMobile}
              className="h-9 px-4 rounded-lg bg-[#071426] text-white text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {savingMobile ? 'Saving...' : 'Save Mobile'}
            </button>
          </div>
        </form>
      )}

      {/* Bucket Tabs (Upcoming / Completed / Cancelled) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-1.5 flex items-center gap-1 shadow-xs overflow-x-auto no-scrollbar">
        {([
          { id: 'upcoming' as TicketBucket, label: `Upcoming (${bucketCounts.upcoming})` },
          { id: 'completed' as TicketBucket, label: `Completed (${bucketCounts.completed})` },
          { id: 'cancelled' as TicketBucket, label: `Cancelled (${bucketCounts.cancelled})` },
        ]).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setBucket(tab.id)}
            className={`flex-1 min-w-[120px] py-2.5 px-4 rounded-xl text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
              bucket === tab.id
                ? 'bg-[#071426] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#071426]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Ticket List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading your ticket history...
        </div>
      ) : visibleTickets.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
          <Bus className="w-11 h-11 text-slate-300 mx-auto" />
          <div>
            <h3 className="font-display font-bold text-lg text-[#071426]">
              No {bucket} trips yet
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              {bucket === 'upcoming'
                ? 'Once you book a sleeper berth, your ticket details will stay saved right here.'
                : `You have no ${bucket} tickets in your account history.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseBuses}
            className="px-6 py-2.5 rounded-xl vtt-search-gradient text-white text-sm font-bold cursor-pointer inline-flex items-center gap-2"
          >
            Book a Sleeper Bus
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleTickets.map((t) => {
            const seatList = t.passengers.map((p) => p.berthCode).join(', ');
            const isConfirmingCancel = confirmCancelPnr === t.pnr;
            return (
              <article
                key={t.pnr}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-xs font-extrabold text-[#071426] bg-white border border-slate-300 px-2.5 py-1 rounded-md">
                      {t.pnr}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold ${
                        t.status === 'confirmed' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {t.status === 'confirmed' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      {t.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                    </span>
                    {t.couponCode && (
                      <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        Saved ₹{t.discountAmount || 0} ({t.couponCode})
                      </span>
                    )}
                  </div>
                  <p className="font-display font-extrabold text-lg text-[#071426] tabular-nums">
                    {formatINR(t.totalFare)}
                  </p>
                </div>

                <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-5 space-y-1">
                    <p className="font-display font-bold text-lg text-[#071426]">
                      {t.fromCity} → {t.toCity}
                    </p>
                    <p className="text-xs font-semibold text-slate-600">
                      {t.coachCode} · {t.operatorName} ({t.coachNumber})
                    </p>
                    <p className="text-xs text-slate-500">{t.busType}</p>
                  </div>

                  <div className="md:col-span-4 space-y-1 text-xs text-slate-600">
                    <p className="inline-flex items-center gap-1.5 font-semibold text-[#071426]">
                      <CalendarDays className="w-3.5 h-3.5 text-[#d82b39]" />
                      {formatReadableDate(t.journeyDate)}
                    </p>
                    <p className="tabular-nums">
                      {t.departureTime} – {t.arrivalTime} ({t.duration})
                    </p>
                    <p>
                      Berths: <strong className="font-mono text-[#071426]">{seatList}</strong> ·{' '}
                      {t.passengers.map((p) => p.fullName).join(', ')}
                    </p>
                  </div>

                  <div className="md:col-span-3 flex flex-wrap md:flex-col items-stretch gap-2">
                    <button
                      type="button"
                      onClick={() => onViewTicket(t)}
                      className="px-3.5 py-2 rounded-xl bg-[#071426] hover:bg-[#102747] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Ticket className="w-3.5 h-3.5" /> View E-Ticket
                    </button>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          downloadETicketPdf(t);
                          onNotify('success', 'PDF downloaded', `Saved ${t.pnr}.pdf`);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" /> PDF
                      </button>
                      <a
                        href={buildTrackingWhatsAppUrl(t)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                      >
                        <MapPin className="w-3 h-3" /> Track
                      </a>
                    </div>
                  </div>
                </div>

                {/* Footer Actions Row */}
                <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">
                    Boarding: <strong className="text-slate-700">{t.boardingPoint}</strong> ({t.boardingTime})
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRebookRoute(t.fromCity, t.toCity)}
                      className="px-3 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Book Again
                    </button>
                    {t.status === 'confirmed' && bucket === 'upcoming' && !isConfirmingCancel && (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelPnr(t.pnr)}
                        className="px-3 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-semibold cursor-pointer"
                      >
                        Cancel Ticket
                      </button>
                    )}
                    {isConfirmingCancel && (
                      <div className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1">
                        <span className="font-semibold text-red-800">Cancel {t.pnr}?</span>
                        <button
                          type="button"
                          disabled={cancellingPnr === t.pnr}
                          onClick={() => handleConfirmCancel(t.pnr)}
                          className="px-2 py-0.5 rounded bg-red-600 text-white font-bold cursor-pointer disabled:opacity-60"
                        >
                          {cancellingPnr === t.pnr ? '...' : 'Yes'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelPnr(null)}
                          className="px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
