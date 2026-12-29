import { CheckCircle2, Home, Ticket } from 'lucide-react';
import type { BookingRecord, WhatsAppNotificationResult } from '../shared/types';
import { formatINR, formatReadableDate } from '../utils/formatters';

interface TicketConfirmedModalProps {
  booking: BookingRecord;
  appLogo?: string;
  whatsappNotification?: WhatsAppNotificationResult | null;
  isSignedIn?: boolean;
  onHome: () => void;
  onViewTicket: () => void;
  onViewHistory?: () => void;
  onOpenSignup?: () => void;
}

export function TicketConfirmedModal({
  booking,
  isSignedIn = false,
  onHome,
  onViewTicket,
  onViewHistory,
  onOpenSignup,
}: TicketConfirmedModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B192C]/70 backdrop-blur-xs no-print">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden animate-vtt-in max-h-[92vh] overflow-y-auto">
        <div className="vtt-navy-gold-bg px-6 py-6 text-center text-white space-y-2">
          <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-400/50 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
          </div>
          <h3 className="font-display font-extrabold text-2xl">Ticket Confirmed</h3>
          <p className="text-xs text-[#E8C864] uppercase tracking-wider font-semibold">
            Vanshraj Tours &amp; Travels
          </p>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Unique PNR Number
            </p>
            <p className="font-mono font-extrabold text-2xl text-[#0B192C] tracking-wider mt-0.5">
              {booking.pnr}
            </p>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Coach</span>
              <span className="font-semibold text-slate-900 text-right">
                {booking.coachCode} · {booking.operatorName}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Route</span>
              <span className="font-semibold text-slate-900">
                {booking.fromCity} → {booking.toCity}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Journey Date</span>
              <span className="font-semibold text-slate-900">
                {formatReadableDate(booking.journeyDate)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Sleeper Berths</span>
              <span className="font-mono font-bold text-emerald-700">
                {booking.passengers.map((p) => p.berthCode).join(', ')}
              </span>
            </div>
            {(booking.discountAmount ?? 0) > 0 && (
              <div className="flex justify-between gap-2 text-emerald-700 font-semibold text-xs">
                <span>Coupon Saved ({booking.couponCode})</span>
                <span className="font-mono">− {formatINR(booking.discountAmount || 0)}</span>
              </div>
            )}
            {(booking.addonTotal ?? 0) > 0 && (
              <div className="flex justify-between gap-2 text-slate-600 text-xs">
                <span>Protection Add-ons</span>
                <span className="font-mono">+ {formatINR(booking.addonTotal || 0)}</span>
              </div>
            )}
            <div className="flex justify-between gap-2 pt-2 border-t border-slate-100">
              <span className="font-semibold text-slate-700">Total Fare</span>
              <span className="font-display font-extrabold text-lg text-[#0B192C] tabular-nums">
                {formatINR(booking.totalFare)}
              </span>
            </div>
          </div>

          {!isSignedIn && onOpenSignup && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-center justify-between gap-3 text-xs">
              <span className="text-amber-950 font-medium">
                Save this ticket in your account to see it next time.
              </span>
              <button
                type="button"
                onClick={onOpenSignup}
                className="px-3 py-1.5 rounded-lg bg-[#071426] text-white font-bold whitespace-nowrap cursor-pointer shrink-0"
              >
                Sign Up
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={isSignedIn && onViewHistory ? onViewHistory : onHome}
              className="h-11 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              {isSignedIn && onViewHistory ? 'My Tickets' : 'Home'}
            </button>
            <button
              type="button"
              onClick={onViewTicket}
              className="h-11 rounded-xl vtt-search-gradient text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Ticket className="w-4 h-4" />
              View E-Ticket
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
