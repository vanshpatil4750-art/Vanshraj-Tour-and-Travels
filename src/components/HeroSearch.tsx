import { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Bus,
  CalendarDays,
  ImagePlus,
  MapPin,
  Search,
  Trash2,
} from 'lucide-react';
import { CITIES, QUICK_ROUTES } from '../shared/fleetSeed';
import { readImageFileAsDataUrl } from '../utils/formatters';

interface HeroSearchProps {
  fromCity: string;
  toCity: string;
  journeyDate: string;
  heroBanner: string;
  defaultHeroBanner: string;
  onChangeFrom: (val: string) => void;
  onChangeTo: (val: string) => void;
  onChangeDate: (val: string) => void;
  onSwap: () => void;
  onSearch: () => void;
  onQuickRoute: (from: string, to: string) => void;
  onUploadBanner: (dataUrl: string) => Promise<void>;
  onClearBanner: () => Promise<void>;
  onBrowseAll: () => void;
}

export function HeroSearch({
  fromCity,
  toCity,
  journeyDate,
  heroBanner,
  onChangeFrom,
  onChangeTo,
  onChangeDate,
  onSwap,
  onSearch,
  onQuickRoute,
  onUploadBanner,
  onClearBanner,
  onBrowseAll,
}: HeroSearchProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [bannerError, setBannerError] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      await onUploadBanner(dataUrl);
      setBannerError(false);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <section className="relative vtt-navy-gold-bg text-white overflow-hidden">
      {/* Pure CSS subtle grid overlay */}
      <div className="absolute inset-0 vtt-hero-grid pointer-events-none" aria-hidden="true" />
      {/* Gold bottom divider */}
      <div className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-[#d4af37]/20 via-[#f0d77b] to-[#d4af37]/20" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-12 lg:pt-14 lg:pb-16 space-y-9">
        {/* Top Row: Headline + Premium Upload Image Banner Slot */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide text-[#f0d77b]">
              <span>Volvo 9600 SLX Multi-Axle AC Sleeper (2+1)</span>
              <span aria-hidden="true" className="opacity-60">·</span>
              <span>70 Coaches</span>
            </div>

            <h1 className="font-display font-extrabold text-[clamp(2.25rem,3.9vw,3.45rem)] leading-[1.06] tracking-tight [text-wrap:balance]">
              Book Sleeper Berths Across{' '}
              <span className="text-[#f0d77b]">70 Buses.</span>
            </h1>

            <p className="text-slate-300 text-[15.5px] leading-relaxed max-w-xl">
              Travel Beyond Expectations. Reserve verified 2+1 luxury sleeper berths across
              Maharashtra with live seat availability, instant PNR receipts, and WhatsApp ticket
              updates.
            </p>

            {/* Clean inline highlights (zero pill clutter) */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-300 pt-1">
              <span>
                <strong className="text-white tabular-nums">36</strong> berths per coach
              </span>
              <span aria-hidden="true" className="text-white/25">|</span>
              <span>
                <strong className="text-white">L1–L18</strong> Lower &amp;{' '}
                <strong className="text-white">U1–U18</strong> Upper
              </span>
              <span aria-hidden="true" className="text-white/25">|</span>
              <span>Bus-only fleet</span>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onBrowseAll}
                className="group inline-flex items-center gap-2.5 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/18 border border-[#d4af37]/55 text-[#f4de8d] text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
              >
                <Bus className="w-4 h-4" />
                Browse All 70 Buses
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>
              <span className="text-xs text-slate-300">
                Selected: <strong className="text-white">{fromCity} → {toCity}</strong>
              </span>
            </div>
          </div>

          {/* Premium Dark Gold Banner Frame (Empty Upload Image Slot until user uploads) */}
          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#d4af37]/45 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)] min-h-[250px] lg:min-h-[290px] bg-[#06101f]">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFile}
              className="hidden"
            />
            {heroBanner && !bannerError ? (
              <>
                <img
                  src={heroBanner}
                  alt="Vanshraj Tours & Travels coach banner"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerError(true)}
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#06101f]/85 via-[#06101f]/15 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
                  <div>
                    <p className="font-display font-bold text-base text-white">
                      Vanshraj Gold Line Fleet
                    </p>
                    <p className="text-xs text-[#f0d77b]">36 Luxury 2+1 Berths Per Coach</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#071426]/85 hover:bg-[#071426] border border-[#d4af37]/50 text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#f0d77b]" />
                      {uploading ? 'Uploading...' : 'Change Image'}
                    </button>
                    <button
                      type="button"
                      onClick={onClearBanner}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-950/90 hover:bg-red-900 border border-red-400/40 text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="group w-full h-full min-h-[250px] lg:min-h-[290px] flex flex-col items-center justify-center gap-3.5 vtt-stub-pattern border-2 border-dashed border-[#d4af37]/45 hover:border-[#f0d77b] rounded-2xl p-8 text-center transition-all cursor-pointer"
              >
                <span className="w-14 h-14 rounded-2xl bg-[#d4af37]/15 border border-[#d4af37]/45 flex items-center justify-center group-hover:scale-105 transition-transform shadow-inner">
                  <ImagePlus className="w-7 h-7 text-[#f0d77b]" />
                </span>
                <div className="space-y-1">
                  <p className="font-display font-bold text-lg text-white">
                    {uploading ? 'Uploading Image...' : 'Upload Image'}
                  </p>
                  <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                    Add your Vanshraj coach banner image (JPG, PNG, or WEBP)
                  </p>
                </div>
              </button>
            )}
          </div>
        </div>

        {/* Elevated redBus-Style Search Console Card */}
        <div className="bg-white text-slate-900 rounded-2xl shadow-[0_24px_50px_-18px_rgba(0,0,0,0.45)] border border-white/80 p-4 sm:p-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            {/* From City */}
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                From City
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#d82b39] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={fromCity}
                  onChange={(e) => onChangeFrom(e.target.value)}
                  className="w-full h-[52px] pl-10 pr-3 rounded-xl border border-slate-200 hover:border-slate-300 focus:border-[#d82b39] focus:ring-4 focus:ring-red-100 outline-none text-[14.5px] font-semibold text-[#071426] bg-slate-50/80 hover:bg-white transition-all"
                >
                  {CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Swap Button */}
            <div className="lg:col-span-1 flex items-center justify-center lg:pb-1">
              <button
                type="button"
                onClick={onSwap}
                className="w-11 h-11 rounded-full border border-slate-200 bg-white hover:bg-red-50 hover:border-[#d82b39] text-slate-700 hover:text-[#d82b39] flex items-center justify-center transition-all shadow-xs hover:rotate-180 duration-300 cursor-pointer"
                aria-label="Swap departure and destination cities"
                title="Swap Cities"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
            </div>

            {/* To City */}
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                To City
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={toCity}
                  onChange={(e) => onChangeTo(e.target.value)}
                  className="w-full h-[52px] pl-10 pr-3 rounded-xl border border-slate-200 hover:border-slate-300 focus:border-[#d82b39] focus:ring-4 focus:ring-red-100 outline-none text-[14.5px] font-semibold text-[#071426] bg-slate-50/80 hover:bg-white transition-all"
                >
                  {CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Journey Date */}
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Journey Date
              </label>
              <div className="relative">
                <CalendarDays className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={journeyDate}
                  onChange={(e) => onChangeDate(e.target.value)}
                  className="w-full h-[52px] pl-10 pr-3 rounded-xl border border-slate-200 hover:border-slate-300 focus:border-[#d82b39] focus:ring-4 focus:ring-red-100 outline-none text-[14.5px] font-semibold text-[#071426] bg-slate-50/80 hover:bg-white transition-all tabular-nums"
                />
              </div>
            </div>

            {/* Search Buses CTA */}
            <div className="lg:col-span-2">
              <button
                type="button"
                onClick={onSearch}
                className="w-full h-[52px] rounded-xl vtt-search-gradient text-white font-bold text-[14.5px] inline-flex items-center justify-center gap-2 shadow-md cursor-pointer whitespace-nowrap"
              >
                <Search className="w-4 h-4" />
                Search Buses
              </button>
            </div>
          </div>

          {/* Quick Routes Strip */}
          <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500 mr-1">Quick Routes:</span>
            {QUICK_ROUTES.map((qr) => {
              const active = fromCity === qr.from && toCity === qr.to;
              return (
                <button
                  key={qr.label}
                  type="button"
                  onClick={() => onQuickRoute(qr.from, qr.to)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap border ${
                    active
                      ? 'bg-[#071426] text-white border-[#071426] shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#d82b39]/60 hover:bg-red-50/70 hover:text-[#d82b39]'
                  }`}
                >
                  {qr.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
