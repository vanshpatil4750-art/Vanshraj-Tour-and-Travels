import { useState } from 'react';
import {
  Bus,
  CheckCircle2,
  Copy,
  Download,
  History,
  MapPin,
  Phone,
  Printer,
  Search,
  Ticket,
} from 'lucide-react';
import type { BookingRecord } from '../shared/types';
import {
  VANSHRAJ_WHATSAPP_DISPLAY,
  buildLiveTrackingUrl,
  buildSupportCallUrl,
  buildTicketSummaryText,
  buildTrackingWhatsAppUrl,
  buildWhatsAppUrl,
  formatINR,
  formatReadableDate,
} from '../utils/formatters';
import { downloadETicketPdf } from '../utils/pdfExport';
import { WhatsAppIcon } from './WhatsAppIcon';

interface ETicketViewProps {
  booking: BookingRecord | null;
  appLogo?: string;
  isSignedIn?: boolean;
  onLookupPnr: (pnr: string) => Promise<void>;
  onNotify: (type: 'success' | 'error', title: string, description?: string) => void;
  onBrowseBuses: () => void;
  onViewHistory?: () => void;
}

export function ETicketView({
  booking,
  appLogo,
  isSignedIn = false,
  onLookupPnr,
  onNotify,
  onBrowseBuses,
  onViewHistory,
}: ETicketViewProps) {
  const [pnrInput, setPnrInput] = useState(booking?.pnr || '');
  const [searching, setSearching] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pnrInput.trim().toUpperCase();
    if (!cleaned) {
      onNotify('error', 'Enter a PNR number', 'Example: VTT-XXXXXX');
      return;
    }
    setSearching(true);
    try {
      await onLookupPnr(cleaned);
    } finally {
      setSearching(false);
    }
  };

  const handleCopy = async () => {
    if (!booking) return;
    try {
      await navigator.clipboard.writeText(buildTicketSummaryText(booking));
      onNotify('success', 'E-Ticket details copied', `PNR ${booking.pnr} is ready to paste.`);
    } catch {
      onNotify('error', 'Clipboard unavailable', 'Use Download PDF or Print Ticket instead.');
    }
  };

  const handlePdf = () => {
    if (!booking) return;
    downloadETicketPdf(booking);
    onNotify('success', 'PDF downloaded', `Saved Vanshraj-ETicket-${booking.pnr}.pdf`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-vtt-in">
      {/* PNR Lookup Bar */}
      <form
        onSubmit={handleSearch}
        className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center no-print"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={pnrInput}
            onChange={(e) => setPnrInput(e.target.value.toUpperCase())}
            placeholder="Enter your PNR (e.g. VTT-8K4M2P)"
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 font-mono text-sm font-semibold focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none uppercase"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="h-11 px-6 rounded-xl bg-[#0B192C] hover:bg-slate-800 text-white text-sm font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
        >
          {searching ? 'Searching...' : 'Retrieve E-Ticket'}
        </button>
      </form>

      {!booking ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
          <Ticket className="w-12 h-12 text-slate-300 mx-auto" />
          <div>
            <h3 className="font-display font-bold text-xl text-[#0B192C]">
              No E-Ticket Loaded Yet
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Book a sleeper berth or enter a confirmed PNR above to view, print, download PDF, or share your ticket on WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseBuses}
            className="px-6 py-2.5 rounded-xl vtt-search-gradient text-white text-sm font-bold cursor-pointer"
          >
            Browse All 70 Buses
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Action Buttons Toolbar */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 no-print">
            {isSignedIn && onViewHistory && (
              <button
                type="button"
                onClick={onViewHistory}
                className="px-4 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <History className="w-4 h-4" />
                My Ticket History
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Ticket
            </button>
            <button
              type="button"
              onClick={handlePdf}
              className="px-4 py-2 rounded-xl bg-[#0B192C] hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Copy className="w-4 h-4" />
              Copy E-Ticket Details
            </button>
            <a
              href={buildTrackingWhatsAppUrl(booking)}
              target="_blank"
              rel="noopener noreferrer"
              title={`Send bus tracking details via WhatsApp (${VANSHRAJ_WHATSAPP_DISPLAY})`}
              className="px-4 py-2 rounded-xl border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <MapPin className="w-4 h-4" />
              Tracking Details
            </a>
            <a
              href={buildSupportCallUrl()}
              title={`Customer Care Number (${VANSHRAJ_WHATSAPP_DISPLAY})`}
              className="px-4 py-2 rounded-xl border border-[#0B192C]/25 bg-white hover:bg-slate-50 text-[#0B192C] text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <Phone className="w-4 h-4" />
              Customer Care: {VANSHRAJ_WHATSAPP_DISPLAY}
            </a>
            <a
              href={buildWhatsAppUrl(booking)}
              target="_blank"
              rel="noopener noreferrer"
              title={`WhatsApp Message (${VANSHRAJ_WHATSAPP_DISPLAY})`}
              className="px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <WhatsAppIcon className="w-4 h-4" />
              WhatsApp Message
            </a>
          </div>

          {/* Printable Premium E-Ticket Receipt Card */}
          <article className="bg-white rounded-2xl border border-slate-200 shadow-[0_18px_45px_-20px_rgba(7,20,38,0.25)] overflow-hidden print-clean">
            {/* Dark Navy + Gold Header */}
            <div className="relative vtt-navy-gold-bg px-6 py-6 text-white border-b-4 border-[#d4af37] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              {/* Classic boarding-pass tear notches */}
              <span
                aria-hidden="true"
                className="hidden sm:block absolute -left-3 -bottom-3 w-6 h-6 rounded-full bg-[#f4f6f9] border border-slate-200 no-print"
              />
              <span
                aria-hidden="true"
                className="hidden sm:block absolute -right-3 -bottom-3 w-6 h-6 rounded-full bg-[#f4f6f9] border border-slate-200 no-print"
              />
              <div className="flex items-center gap-3">
                <span
                  className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 overflow-hidden ${
                    appLogo ? 'bg-black border border-[#d4af37]/60' : 'vtt-search-gradient'
                  }`}
                >
                  {appLogo ? (
                    <img src={appLogo} alt="Vanshraj logo" className="w-full h-full object-cover" />
                  ) : (
                    <Bus className="w-6 h-6 text-white" />
                  )}
                </span>
                <div>
                  <h2 className="font-display font-extrabold text-xl tracking-tight">
                    Vanshraj Tours &amp; Travels
                  </h2>
                  <p className="text-xs text-[#E8C864]">Travel Beyond Expectations · Confirmed E-Ticket</p>
                </div>
              </div>
              <div className="sm:text-right">
                <p className="text-[11px] uppercase tracking-wider text-slate-300">PNR Number</p>
                <p className="font-mono font-extrabold text-xl text-[#F4DE8D] tracking-wider">
                  {booking.pnr}
                </p>
                <p
                  className={`inline-flex items-center gap-1 text-xs font-bold mt-0.5 ${
                    booking.status === 'confirmed' ? 'text-emerald-300' : 'text-red-300'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {booking.status === 'confirmed' ? 'Confirmed E-Ticket' : 'Cancelled'}
                </p>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Journey Overview */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pb-5 border-b border-slate-200">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Route
                  </p>
                  <p className="font-display font-bold text-lg text-[#0B192C] mt-0.5">
                    {booking.fromCity} → {booking.toCity}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{booking.duration} Journey</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Journey Date
                  </p>
                  <p className="font-semibold text-base text-[#0B192C] mt-0.5">
                    {formatReadableDate(booking.journeyDate)}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {booking.departureTime} – {booking.arrivalTime}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Total Fare Paid
                  </p>
                  <p className="font-display font-extrabold text-2xl text-emerald-700 mt-0.5 tabular-nums">
                    {formatINR(booking.totalFare)}
                  </p>
                  {(booking.discountAmount ?? 0) > 0 && (
                    <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                      Saved {formatINR(booking.discountAmount || 0)} ({booking.couponCode})
                    </p>
                  )}
                  {(booking.addonTotal ?? 0) > 0 && (
                    <p className="text-[11px] text-slate-500">
                      Incl. protection add-ons {formatINR(booking.addonTotal || 0)}
                    </p>
                  )}
                  {booking.paymentMethod && (
                    <p className="text-[11px] text-slate-500 uppercase tracking-wide mt-0.5">
                      Mode: {booking.paymentMethod}
                    </p>
                  )}
                </div>
              </div>

              {/* Coach & Points */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Bus &amp; Coach Type
                  </p>
                  <p className="font-bold text-[#0B192C] mt-1">
                    {booking.coachCode} · {booking.operatorName}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">{booking.coachNumber}</p>
                  <p className="text-xs text-slate-500 mt-1">{booking.busType}</p>
                </div>
                <div className="p-4 rounded-xl bg-red-50/50 border border-red-200">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-red-700">
                    Boarding Point
                  </p>
                  <p className="font-bold text-[#0B192C] mt-1">{booking.boardingPoint}</p>
                  <p className="font-mono font-bold text-sm text-red-700 mt-1 tabular-nums">
                    {booking.boardingTime}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                    Dropping Point
                  </p>
                  <p className="font-bold text-[#0B192C] mt-1">{booking.droppingPoint}</p>
                  <p className="font-mono font-bold text-sm text-emerald-700 mt-1 tabular-nums">
                    {booking.droppingTime}
                  </p>
                </div>
              </div>

              {/* Passengers Table */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  Passenger &amp; Berth Details
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-sm border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="py-2.5 px-4 text-left">#</th>
                        <th className="py-2.5 px-4 text-left">Passenger Name</th>
                        <th className="py-2.5 px-4 text-left">Age / Gender</th>
                        <th className="py-2.5 px-4 text-left">Berth</th>
                        <th className="py-2.5 px-4 text-right">Fare</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {booking.passengers.map((p, idx) => (
                        <tr key={p.berthCode}>
                          <td className="py-3 px-4 text-slate-500 tabular-nums">{idx + 1}</td>
                          <td className="py-3 px-4 font-semibold text-[#0B192C]">{p.fullName}</td>
                          <td className="py-3 px-4 text-slate-600">
                            {p.age} yrs · {p.gender}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-emerald-700">
                            {p.berthCode}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#0B192C]">
                            {formatINR(p.fare)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Contact & Terms Footer */}
              <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
                <div>
                  <p>
                    {booking.mobile ? (
                      <>
                        Mobile: <strong className="text-slate-900">{booking.countryCode} {booking.mobile}</strong>
                        {booking.email ? (
                          <>
                            {' '}· Email: <strong className="text-slate-900">{booking.email}</strong>
                          </>
                        ) : null}
                      </>
                    ) : (
                      <span>
                        Source: <strong className="text-slate-900">Operator Manifest Record</strong>
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5">
                    State of Residence: {booking.stateOfResidence} · Call / WhatsApp:{' '}
                    <a
                      href={buildSupportCallUrl()}
                      className="font-bold text-[#0B192C] hover:underline"
                    >
                      {VANSHRAJ_WHATSAPP_DISPLAY}
                    </a>
                  </p>
                  <p className="mt-0.5 no-print">
                    Live Tracking:{' '}
                    <a
                      href={buildLiveTrackingUrl(booking)}
                      className="font-mono text-red-700 hover:underline break-all"
                    >
                      {buildLiveTrackingUrl(booking)}
                    </a>
                  </p>
                </div>
                <p className="text-slate-500">
                  Report 20 minutes early with a valid government Photo ID.
                </p>
              </div>
            </div>
          </article>
        </div>
      )}
    </section>
  );
}
