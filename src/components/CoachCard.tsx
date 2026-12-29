import { useState } from 'react';
import { ArrowRight, Bus, Clock, ShieldCheck, Star, Zap } from 'lucide-react';
import type { CoachRecord } from '../shared/types';
import { formatINR } from '../utils/formatters';

interface CoachCardProps {
  coach: CoachRecord;
  onSelect: (coach: CoachRecord) => void;
}

export function CoachCard({ coach, onSelect }: CoachCardProps) {
  const [imgErr, setImgErr] = useState(false);
  const available = coach.availableCount ?? coach.berths.filter((b) => b.status === 'available').length;
  const sold = coach.soldCount ?? 36 - available;
  const thumb = coach.coachImages[0] || '';

  return (
    <article className="group bg-white rounded-2xl border border-slate-200/90 hover:border-[#d84e55]/50 vtt-card-shadow vtt-card-shadow-hover overflow-hidden flex flex-col sm:flex-row">
      {/* Left Coach Identity Panel (shows uploaded photo if added, otherwise luxury CSS ticket-stub panel) */}
      <div className="sm:w-52 lg:w-56 h-36 sm:h-auto shrink-0 relative overflow-hidden">
        {thumb && !imgErr ? (
          <>
            <img
              src={thumb}
              alt={`${coach.operatorName} ${coach.coachCode}`}
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
            <span className="absolute bottom-2.5 left-3 text-xs font-semibold text-white">
              {coach.coachCode} · {coach.coachNumber}
            </span>
          </>
        ) : (
          <div className="w-full h-full vtt-stub-pattern flex flex-col justify-between p-4 text-white">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#f0d77b]">
                {coach.coachCode}
              </span>
              <Bus className="w-4 h-4 text-[#f0d77b]/90" />
            </div>

            <div className="space-y-0.5 my-2">
              <p className="font-mono font-bold text-sm tracking-wide text-white">
                {coach.coachNumber}
              </p>
              <p className="text-[11px] text-slate-300">2+1 AC Sleeper · 36 Berths</p>
            </div>

            <div className="pt-2 border-t border-white/10 text-[10.5px] font-medium text-slate-300">
              {coach.fromCity} → {coach.toCity}
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 p-4 sm:p-5 flex flex-col justify-between gap-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2.5">
              <h3 className="font-display font-bold text-[18.5px] text-[#071426] leading-snug group-hover:text-[#d82b39] transition-colors truncate">
                {coach.operatorName}
              </h3>
              {/* Crisp redBus green rating box */}
              <div className="inline-flex items-center rounded-md overflow-hidden border border-slate-200 shrink-0 text-[11px] font-bold tabular-nums">
                <span className="bg-[#188038] text-white px-1.5 py-0.5 inline-flex items-center gap-0.5">
                  <Star className="w-2.5 h-2.5 fill-white" />
                  {coach.rating.toFixed(1)}
                </span>
                <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5">
                  {coach.reviewCount}
                </span>
              </div>
            </div>
            <p className="text-[13px] text-slate-500">{coach.busType}</p>
          </div>

          {/* Crisp Timeline: Departure -> Duration -> Arrival */}
          <div className="flex items-center gap-4 sm:gap-6 shrink-0">
            <div>
              <p className="font-display font-extrabold text-[19px] text-[#071426] tabular-nums leading-none">
                {coach.departureTime}
              </p>
              <p className="text-xs font-medium text-slate-500 mt-1">{coach.fromCity}</p>
            </div>

            <div className="flex flex-col items-center min-w-[78px]">
              <span className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3 h-3 text-slate-400" />
                {coach.duration}
              </span>
              <div className="w-full h-[1.5px] bg-slate-200 mt-1.5 relative">
                <span className="absolute left-0 -top-[2.5px] w-1.5 h-1.5 rounded-full bg-slate-400" />
                <span className="absolute right-0 -top-[2.5px] w-1.5 h-1.5 rounded-full bg-[#d82b39]" />
              </div>
            </div>

            <div className="text-right">
              <p className="font-display font-extrabold text-[19px] text-[#071426] tabular-nums leading-none">
                {coach.arrivalTime}
              </p>
              <p className="text-xs font-medium text-slate-500 mt-1">{coach.toCity}</p>
            </div>
          </div>
        </div>

        {/* Bottom Footer Row: Availability + Amenities + Fare & CTA */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="font-bold text-[#188038] tabular-nums">
              {available} berths left
            </span>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <span className="text-slate-500 tabular-nums">{sold} sold</span>
            <span aria-hidden="true" className="text-slate-300 hidden sm:inline">|</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-400" /> Live GPS &amp; CCTV
            </span>
            <span className="hidden md:inline-flex items-center gap-1 text-slate-500">
              <Zap className="w-3.5 h-3.5 text-slate-400" /> Charging &amp; Blanket
            </span>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
            <div className="text-left sm:text-right">
              <p className="text-[11px] font-medium text-slate-500">Starts from</p>
              <p className="font-display font-extrabold text-[22px] text-[#071426] tabular-nums leading-none">
                {formatINR(coach.baseFare)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelect(coach)}
              className="group/btn px-5 py-2.5 rounded-xl vtt-search-gradient text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm"
            >
              View Berths
              <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
