import { useRef, useState } from 'react';
import {
  Award,
  Camera,
  ChevronRight,
  Coffee,
  ImagePlus,
  MapPin,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import type { CoachRecord } from '../shared/types';
import { readImageFileAsDataUrl } from '../utils/formatters';

interface CoachInfoTabsProps {
  coach: CoachRecord;
  journeyDateLabel?: string;
  onUploadImage: (type: 'coach' | 'cabin', dataUrl: string) => Promise<void>;
  onDeleteImage: (type: 'coach' | 'cabin', index: number) => Promise<void>;
}

const TABS = [
  'Highlights',
  'Cancellation policy',
  'Bus route',
  'Boarding point',
  'Rest stop',
  'Dropping point',
  'Features',
  'Reviews',
  'Policies',
] as const;

type InfoTab = (typeof TABS)[number];

export function CoachInfoTabs({
  coach,
  journeyDateLabel,
  onUploadImage,
  onDeleteImage,
}: CoachInfoTabsProps) {
  const [activeTab, setActiveTab] = useState<InfoTab>('Highlights');
  const [showGalleryEditor, setShowGalleryEditor] = useState(false);
  const [uploadingType, setUploadingType] = useState<'coach' | 'cabin' | null>(null);
  const coachFileRef = useRef<HTMLInputElement>(null);
  const cabinFileRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (type: 'coach' | 'cabin', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingType(type);
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      await onUploadImage(type, dataUrl);
    } finally {
      setUploadingType(null);
      if (type === 'coach' && coachFileRef.current) coachFileRef.current.value = '';
      if (type === 'cabin' && cabinFileRef.current) cabinFileRef.current.value = '';
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#e6e7eb] shadow-[0_1px_4px_rgba(0,0,0,0.04)] overflow-hidden">
      <input
        ref={coachFileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => handleUpload('coach', e)}
        className="hidden"
      />
      <input
        ref={cabinFileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => handleUpload('cabin', e)}
        className="hidden"
      />

      {/* Top redBus-style Bus Header with green rating badge */}
      <div className="px-5 sm:px-6 pt-5 pb-4 flex items-start justify-between gap-4">
        <div className="space-y-0.5 min-w-0">
          <h3 className="font-display font-bold text-[19px] text-[#1d2026] leading-snug truncate">
            {coach.operatorName}
          </h3>
          <p className="text-[13px] text-[#5c6270] tabular-nums">
            {coach.departureTime} – {coach.arrivalTime}
            {journeyDateLabel ? ` · ${journeyDateLabel}` : ''}
          </p>
          <p className="text-[13px] text-[#6d7380]">{coach.busType}</p>
        </div>

        {/* Authentic redBus Rating Box */}
        <div className="shrink-0 rounded-lg overflow-hidden border border-slate-200 w-[56px] text-center shadow-2xs">
          <div className="bg-[#188038] text-white text-[12px] font-bold py-0.5 flex items-center justify-center gap-0.5 tabular-nums">
            <Star className="w-3 h-3 fill-white text-white" />
            {coach.rating.toFixed(1)}
          </div>
          <div className="bg-[#f1f2f4] text-[#2b2f38] text-[11px] font-semibold py-0.5 tabular-nums">
            {coach.reviewCount}
          </div>
        </div>
      </div>

      {/* Two Side-by-Side Upload Image Slots (shows user-uploaded photos once added) */}
      <div className="px-5 sm:px-6 pb-4">
        <div className="grid grid-cols-2 gap-3">
          {/* Slot 1: Coach Exterior */}
          {coach.coachImages[0] ? (
            <div className="group relative rounded-xl overflow-hidden aspect-[16/10] bg-slate-100 border border-slate-200">
              <img
                src={coach.coachImages[0]}
                alt={`${coach.operatorName} coach exterior`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => onDeleteImage('coach', 0)}
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600/90 text-white shadow cursor-pointer"
                aria-label="Remove coach image"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploadingType === 'coach'}
              onClick={() => coachFileRef.current?.click()}
              className="rounded-xl aspect-[16/10] bg-[#f8f9fb] hover:bg-red-50/40 border-2 border-dashed border-slate-300 hover:border-[#d84e55] flex flex-col items-center justify-center gap-1.5 p-3 text-center transition-colors cursor-pointer"
            >
              <ImagePlus className="w-6 h-6 text-[#d84e55]" />
              <span className="text-xs font-bold text-[#1d2026]">
                {uploadingType === 'coach' ? 'Uploading...' : 'Upload Image'}
              </span>
              <span className="text-[11px] text-[#6d7380]">Coach exterior photo</span>
            </button>
          )}

          {/* Slot 2: Cabin Interior */}
          {coach.cabinImages[0] ? (
            <div className="group relative rounded-xl overflow-hidden aspect-[16/10] bg-slate-100 border border-slate-200">
              <img
                src={coach.cabinImages[0]}
                alt={`${coach.operatorName} cabin interior`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => onDeleteImage('cabin', 0)}
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600/90 text-white shadow cursor-pointer"
                aria-label="Remove cabin image"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploadingType === 'cabin'}
              onClick={() => cabinFileRef.current?.click()}
              className="rounded-xl aspect-[16/10] bg-[#f8f9fb] hover:bg-red-50/40 border-2 border-dashed border-slate-300 hover:border-[#d84e55] flex flex-col items-center justify-center gap-1.5 p-3 text-center transition-colors cursor-pointer"
            >
              <ImagePlus className="w-6 h-6 text-[#d84e55]" />
              <span className="text-xs font-bold text-[#1d2026]">
                {uploadingType === 'cabin' ? 'Uploading...' : 'Upload Image'}
              </span>
              <span className="text-[11px] text-[#6d7380]">Cabin interior photo</span>
            </button>
          )}
        </div>

        <div className="flex justify-end mt-2">
          <button
            type="button"
            onClick={() => setShowGalleryEditor((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5c6270] hover:text-[#d84e55] transition-colors cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            {showGalleryEditor ? 'Hide photo manager' : `Upload / manage gallery (${coach.coachImages.length + coach.cabinImages.length})`}
          </button>
        </div>
      </div>

      {/* Horizontal Underline Tab Bar (exact redBus active red bottom bar) */}
      <div className="border-b border-[#e6e7eb] overflow-x-auto no-scrollbar px-3 sm:px-4">
        <div className="flex items-center min-w-max gap-1">
          {TABS.map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`relative px-3.5 py-3 text-[13.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active ? 'text-[#d84e55]' : 'text-[#3f444f] hover:text-[#1d2026]'
                }`}
              >
                {tab}
                {active && (
                  <span className="absolute left-2 right-2 bottom-0 h-[2.5px] bg-[#d84e55] rounded-t-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Body */}
      <div className="p-5 sm:p-6 space-y-6">
        {activeTab === 'Highlights' && (
          <>
            {/* Exact 2x2 Highlights Cards matching screenshot */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => setActiveTab('Bus route')}
                className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white border border-[#e6e7eb] hover:border-slate-300 shadow-[0_1px_2px_rgba(0,0,0,0.03)] text-left transition-colors cursor-pointer"
              >
                <div>
                  <p className="font-display font-bold text-[15px] text-[#1d2026] tabular-nums">
                    93% on time
                  </p>
                  <p className="text-[12.5px] text-[#6d7380] mt-0.5">Based on live tracking</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#9ea3ae] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('Features')}
                className="flex items-start justify-between gap-3 p-4 rounded-xl bg-white border border-[#e6e7eb] hover:border-slate-300 shadow-[0_1px_2px_rgba(0,0,0,0.03)] text-left transition-colors cursor-pointer"
              >
                <div>
                  <p className="font-display font-bold text-[15px] text-[#1d2026]">Premium bus</p>
                  <p className="text-[12.5px] text-[#6d7380] mt-0.5">Volvo 9600 SLX</p>
                </div>
                <span className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center shrink-0">
                  <Award className="w-4 h-4 text-purple-600" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('Reviews')}
                className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white border border-[#e6e7eb] hover:border-slate-300 shadow-[0_1px_2px_rgba(0,0,0,0.03)] text-left transition-colors cursor-pointer"
              >
                <div>
                  <p className="font-display font-bold text-[15px] text-[#1d2026] tabular-nums">
                    9.4/10 on comfort
                  </p>
                  <p className="text-[12.5px] text-[#6d7380] mt-0.5">Based on reviews</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#9ea3ae] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('Policies')}
                className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white border border-[#e6e7eb] hover:border-slate-300 shadow-[0_1px_2px_rgba(0,0,0,0.03)] text-left transition-colors cursor-pointer"
              >
                <div>
                  <p className="font-display font-bold text-[15px] text-[#1d2026]">
                    Women&apos;s choice
                  </p>
                  <p className="text-[12.5px] text-[#6d7380] mt-0.5">Highly rated by women</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#9ea3ae] shrink-0" />
              </button>
            </div>

            {/* Cancellation Policy preview block below Highlights (matching screenshot!) */}
            <div className="pt-2 space-y-3">
              <h4 className="font-display font-bold text-[18px] text-[#1d2026]">
                Cancellation policy
              </h4>
              <div className="overflow-x-auto rounded-xl border border-[#e6e7eb]">
                <table className="w-full text-[13px] border-collapse">
                  <thead className="bg-[#f4f5f7] border-b border-[#e6e7eb]">
                    <tr>
                      <th className="py-3 px-4 text-left font-semibold text-[#2b2f38]">
                        Time before travel
                      </th>
                      <th className="py-3 px-4 text-center font-semibold text-[#2b2f38]">
                        Without free cancellation
                      </th>
                      <th className="py-3 px-4 text-center font-semibold text-[#2b2f38]">
                        With free cancellation
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eceef2]">
                    {coach.cancellationSlabs.map((slab, i) => (
                      <tr key={i} className="bg-white">
                        <td className="py-3 px-4 text-[#2b2f38]">{slab.window}</td>
                        <td className="py-3 px-4 text-center font-medium text-[#555b66]">
                          {slab.deduction}
                        </td>
                        <td className="py-3 px-4 text-center font-semibold text-[#188038]">
                          {slab.refund}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {activeTab === 'Cancellation policy' && (
          <div className="space-y-3">
            <h4 className="font-display font-bold text-[18px] text-[#1d2026]">
              Cancellation policy
            </h4>
            <div className="overflow-x-auto rounded-xl border border-[#e6e7eb]">
              <table className="w-full text-[13px] border-collapse">
                <thead className="bg-[#f4f5f7] border-b border-[#e6e7eb]">
                  <tr>
                    <th className="py-3 px-4 text-left font-semibold text-[#2b2f38]">
                      Time before travel
                    </th>
                    <th className="py-3 px-4 text-center font-semibold text-[#2b2f38]">
                      Without free cancellation
                    </th>
                    <th className="py-3 px-4 text-center font-semibold text-[#2b2f38]">
                      With free cancellation
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceef2]">
                  {coach.cancellationSlabs.map((slab, i) => (
                    <tr key={i} className="bg-white">
                      <td className="py-3 px-4 text-[#2b2f38]">{slab.window}</td>
                      <td className="py-3 px-4 text-center font-medium text-[#555b66]">
                        {slab.deduction}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold text-[#188038]">
                        {slab.refund}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'Bus route' && (
          <div className="space-y-4">
            <h4 className="font-display font-bold text-[16px] text-[#1d2026]">
              Bus route ({coach.fromCity} → {coach.toCity})
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              {coach.routeStops.map((stop, idx) => (
                <div key={stop} className="flex items-center gap-2">
                  <span className="px-3 py-1.5 rounded-lg bg-[#f4f5f7] text-[13px] font-medium text-[#1d2026]">
                    {stop}
                  </span>
                  {idx < coach.routeStops.length - 1 && (
                    <span className="text-slate-400 font-bold" aria-hidden="true">
                      →
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'Boarding point' && (
          <div className="space-y-3">
            <h4 className="font-display font-bold text-[16px] text-[#1d2026]">
              Boarding points in {coach.fromCity}
            </h4>
            <div className="divide-y divide-[#eceef2]">
              {coach.boardingPoints.map((bp) => (
                <div key={bp.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-[#d84e55] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#1d2026]">{bp.name}</p>
                      <p className="text-xs text-[#6d7380]">{bp.landmark}</p>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-[13px] text-[#1d2026] tabular-nums shrink-0">
                    {bp.time}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'Rest stop' && (
          <div className="flex items-start gap-4 p-4 rounded-xl bg-amber-50/70 border border-amber-200">
            <Coffee className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-display font-bold text-[15px] text-[#1d2026]">
                {coach.restStop.name}
              </h4>
              <p className="text-[13px] text-slate-700">{coach.restStop.location}</p>
              <p className="text-xs font-semibold text-amber-800 tabular-nums">
                Scheduled halt: {coach.restStop.time} · Duration: {coach.restStop.duration}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'Dropping point' && (
          <div className="space-y-3">
            <h4 className="font-display font-bold text-[16px] text-[#1d2026]">
              Dropping points in {coach.toCity}
            </h4>
            <div className="divide-y divide-[#eceef2]">
              {coach.droppingPoints.map((dp) => (
                <div key={dp.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-[#188038] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#1d2026]">{dp.name}</p>
                      <p className="text-xs text-[#6d7380]">{dp.landmark}</p>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-[13px] text-[#1d2026] tabular-nums shrink-0">
                    {dp.time}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'Features' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {coach.amenities.map((amenity) => (
              <div
                key={amenity}
                className="px-3.5 py-2.5 rounded-xl bg-[#f4f5f7] text-[13px] font-medium text-[#1d2026] flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-[#d84e55] shrink-0" />
                {amenity}
              </div>
            ))}
          </div>
        )}

        {activeTab === 'Reviews' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="px-3 py-1 rounded-lg bg-[#188038] text-white font-display font-bold text-base inline-flex items-center gap-1 tabular-nums">
                <Star className="w-4 h-4 fill-white" />
                {coach.rating.toFixed(1)}
              </div>
              <div className="text-[13px] text-[#5c6270]">
                Based on <strong className="tabular-nums">{coach.reviewCount}</strong> ratings
              </div>
            </div>
            <div className="space-y-3">
              {coach.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-xl bg-[#f8f9fb] border border-[#e6e7eb] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[13.5px] text-[#1d2026]">{rev.author}</p>
                    <span className="text-xs font-bold text-[#188038] tabular-nums">
                      ★ {rev.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#3f444f] leading-relaxed">{rev.comment}</p>
                  <p className="text-[11px] text-[#6d7380]">
                    {rev.route} · {rev.date}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'Policies' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {coach.policies.map((pol, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-3.5 rounded-xl bg-[#f8f9fb] border border-[#e6e7eb]"
              >
                <span className="text-2xl leading-none shrink-0" role="img" aria-label={pol.title}>
                  {pol.emoji}
                </span>
                <div className="space-y-0.5">
                  <h5 className="font-semibold text-[13.5px] text-[#1d2026]">{pol.title}</h5>
                  <p className="text-xs text-[#5c6270] leading-relaxed">{pol.detail}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Expandable Coach & Cabin Image Upload Manager */}
        {showGalleryEditor && (
          <div className="pt-5 border-t border-[#e6e7eb] space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h5 className="font-display font-bold text-xs uppercase tracking-wider text-[#2b2f38]">
                  Coach Exterior Images ({coach.coachImages.length})
                </h5>
                <div>
                  <button
                    type="button"
                    disabled={uploadingType === 'coach'}
                    onClick={() => coachFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:border-[#d84e55] text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    {uploadingType === 'coach' ? 'Uploading...' : 'Upload coach image'}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {coach.coachImages.map((src, idx) => (
                  <div
                    key={`${src.slice(0, 20)}-${idx}`}
                    className="relative group rounded-lg overflow-hidden aspect-[4/3] border border-slate-200"
                  >
                    <img
                      src={src}
                      alt={`${coach.coachCode} exterior ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => onDeleteImage('coach', idx)}
                      className="absolute top-1 right-1 p-1 rounded bg-red-600/90 text-white cursor-pointer"
                      aria-label="Remove coach image"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h5 className="font-display font-bold text-xs uppercase tracking-wider text-[#2b2f38]">
                  Cabin Interior Images ({coach.cabinImages.length})
                </h5>
                <div>
                  <button
                    type="button"
                    disabled={uploadingType === 'cabin'}
                    onClick={() => cabinFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:border-[#d84e55] text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    {uploadingType === 'cabin' ? 'Uploading...' : 'Upload cabin image'}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {coach.cabinImages.map((src, idx) => (
                  <div
                    key={`${src.slice(0, 20)}-${idx}`}
                    className="relative group rounded-lg overflow-hidden aspect-[4/3] border border-slate-200"
                  >
                    <img
                      src={src}
                      alt={`${coach.coachCode} cabin ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => onDeleteImage('cabin', idx)}
                      className="absolute top-1 right-1 p-1 rounded bg-red-600/90 text-white cursor-pointer"
                      aria-label="Remove cabin image"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
