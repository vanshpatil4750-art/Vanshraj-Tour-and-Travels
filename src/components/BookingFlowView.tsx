import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  Tag,
  User,
} from 'lucide-react';
import { INDIAN_STATES } from '../shared/fleetSeed';
import {
  BOOKING_COUPONS,
  FREE_CANCELLATION_PER_BERTH,
  PAYMENT_METHOD_OPTIONS,
  TRIP_ASSURANCE_PER_BERTH,
  computeFareBreakdown,
} from '../shared/bookingOffers';
import type {
  Berth,
  BookingRecord,
  CoachRecord,
  GenderType,
  PassengerProfile,
  PaymentMethod,
} from '../shared/types';
import { formatINR, formatReadableDate } from '../utils/formatters';
import { CoachInfoTabs } from './CoachInfoTabs';
import { SleeperDeckMap } from './SleeperDeckMap';

interface BookingFlowViewProps {
  coach: CoachRecord;
  journeyDate: string;
  passenger?: PassengerProfile | null;
  pastTickets?: BookingRecord[];
  onBack: () => void;
  onOpenPassengerAuth?: (mode: 'login' | 'signup') => void;
  onConfirmBooking: (payload: {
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
  }) => Promise<BookingRecord>;
  onUploadImage: (type: 'coach' | 'cabin', dataUrl: string) => Promise<void>;
  onDeleteImage: (type: 'coach' | 'cabin', index: number) => Promise<void>;
  onError: (msg: string) => void;
}

interface PaxDraft {
  fullName: string;
  age: string;
  gender: GenderType;
}

export function BookingFlowView({
  coach,
  journeyDate,
  passenger = null,
  pastTickets = [],
  onBack,
  onOpenPassengerAuth,
  onConfirmBooking,
  onUploadImage,
  onDeleteImage,
  onError,
}: BookingFlowViewProps) {
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0); // 0 = Select seats, 1 = Board/Drop point, 2 = Passenger Info, 3 = Review & Confirm
  const [boardingId, setBoardingId] = useState(coach.boardingPoints[0]?.id || '');
  const [droppingId, setDroppingId] = useState(coach.droppingPoints[0]?.id || '');
  const [pointSearch, setPointSearch] = useState('');

  const [countryCode, setCountryCode] = useState('+91');
  const [mobile, setMobile] = useState(passenger?.mobile || '');
  const [email, setEmail] = useState(passenger?.email || '');
  const [stateOfResidence, setStateOfResidence] = useState('Maharashtra');
  const [whatsappUpdates, setWhatsappUpdates] = useState(true);
  const [paxMap, setPaxMap] = useState<Record<string, PaxDraft>>({});
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [freeCancellation, setFreeCancellation] = useState(false);
  const [tripAssurance, setTripAssurance] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const autoFilledUidRef = useRef<string | null>(null);

  useEffect(() => {
    setBoardingId(coach.boardingPoints[0]?.id || '');
    setDroppingId(coach.droppingPoints[0]?.id || '');
  }, [coach.id, coach.boardingPoints, coach.droppingPoints]);

  useEffect(() => {
    if (!passenger) {
      autoFilledUidRef.current = null;
      return;
    }
    if (autoFilledUidRef.current === passenger.uid) return;
    autoFilledUidRef.current = passenger.uid;
    if (passenger.mobile) setMobile((prev) => prev || passenger.mobile);
    if (passenger.email) setEmail((prev) => prev || passenger.email);
  }, [passenger]);

  const savedTravellers = useMemo(() => {
    const map = new Map<string, PaxDraft>();
    for (const ticket of pastTickets) {
      for (const p of ticket.passengers) {
        const key = `${p.fullName.trim().toLowerCase()}-${p.age}`;
        if (!map.has(key)) {
          map.set(key, {
            fullName: p.fullName,
            age: String(p.age),
            gender: p.gender,
          });
        }
      }
    }
    return Array.from(map.values()).slice(0, 6);
  }, [pastTickets]);

  const selectedBerths = useMemo(() => {
    const set = new Set(selectedCodes);
    return coach.berths.filter((b) => set.has(b.code));
  }, [coach.berths, selectedCodes]);

  const baseFare = useMemo(
    () => selectedBerths.reduce((sum, b) => sum + b.fare, 0),
    [selectedBerths]
  );

  const isFirstBooking = useMemo(
    () => !pastTickets.some((t) => t.status === 'confirmed'),
    [pastTickets]
  );

  const fareBreakdown = useMemo(
    () =>
      computeFareBreakdown({
        baseFare,
        berthCount: selectedBerths.length || 1,
        operatorName: coach.operatorName,
        couponCode: appliedCouponCode,
        freeCancellation,
        tripAssurance,
        isFirstBooking,
      }),
    [baseFare, selectedBerths.length, coach.operatorName, appliedCouponCode, freeCancellation, tripAssurance, isFirstBooking]
  );

  const totalFare = fareBreakdown.totalFare;

  const filteredBoardingPoints = useMemo(() => {
    const q = pointSearch.trim().toLowerCase();
    if (!q) return coach.boardingPoints;
    return coach.boardingPoints.filter(
      (bp) => bp.name.toLowerCase().includes(q) || bp.landmark.toLowerCase().includes(q)
    );
  }, [coach.boardingPoints, pointSearch]);

  const filteredDroppingPoints = useMemo(() => {
    const q = pointSearch.trim().toLowerCase();
    if (!q) return coach.droppingPoints;
    return coach.droppingPoints.filter(
      (dp) => dp.name.toLowerCase().includes(q) || dp.landmark.toLowerCase().includes(q)
    );
  }, [coach.droppingPoints, pointSearch]);

  const shortDateLabel = useMemo(() => {
    if (!journeyDate) return '';
    const d = new Date(`${journeyDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return journeyDate;
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' });
  }, [journeyDate]);

  const selectedBoarding = coach.boardingPoints.find((bp) => bp.id === boardingId) || coach.boardingPoints[0];
  const selectedDropping = coach.droppingPoints.find((dp) => dp.id === droppingId) || coach.droppingPoints[0];

  const handleToggleBerth = (berth: Berth) => {
    if (berth.status === 'sold') return;
    setSelectedCodes((prev) => {
      const exists = prev.includes(berth.code);
      if (exists) {
        return prev.filter((c) => c !== berth.code);
      }
      if (prev.length >= 12) {
        onError('You can select up to 12 sleeper berths in one booking.');
        return prev;
      }
      setPaxMap((m) =>
        m[berth.code]
          ? m
          : { ...m, [berth.code]: { fullName: '', age: '', gender: 'Male' } }
      );
      return [...prev, berth.code];
    });
  };

  const updatePax = (code: string, patch: Partial<PaxDraft>) => {
    setPaxMap((prev) => ({
      ...prev,
      [code]: { ...(prev[code] || { fullName: '', age: '', gender: 'Male' }), ...patch },
    }));
  };

  const proceedToStep1 = () => {
    if (selectedCodes.length === 0) {
      onError('Select at least one available sleeper berth to continue.');
      return;
    }
    setStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const proceedToStep2 = () => {
    if (!selectedBoarding || !selectedDropping) {
      onError('Select both boarding and dropping locations.');
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const proceedToStep3 = () => {
    const cleanPhone = mobile.replace(/[^\d]/g, '');
    if (cleanPhone.length < 10) {
      onError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      onError('Enter a valid Email ID for your E-Ticket.');
      return;
    }
    for (const code of selectedCodes) {
      const p = paxMap[code];
      if (!p?.fullName.trim()) {
        onError(`Enter full name for Berth ${code}.`);
        return;
      }
      const ageNum = Number(p.age);
      if (!Number.isFinite(ageNum) || ageNum < 1 || ageNum > 110) {
        onError(`Enter valid age (1–110) for Berth ${code}.`);
        return;
      }
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyCoupon = (codeRaw?: string) => {
    const code = (codeRaw ?? couponInput).trim().toUpperCase();
    if (!code) {
      setAppliedCouponCode('');
      return;
    }
    const test = computeFareBreakdown({
      baseFare,
      berthCount: selectedBerths.length || 1,
      operatorName: coach.operatorName,
      couponCode: code,
      freeCancellation,
      tripAssurance,
      isFirstBooking,
    });
    if (test.couponError) {
      onError(test.couponError);
      return;
    }
    setCouponInput(code);
    setAppliedCouponCode(code);
  };

  const handleConfirm = async () => {
    if (!selectedBoarding || !selectedDropping) {
      const msg = 'Select both boarding and dropping points before confirming.';
      setSubmitError(msg);
      onError(msg);
      return;
    }
    setSubmitError('');
    setSubmitting(true);
    try {
      await onConfirmBooking({
        coachId: coach.id,
        journeyDate,
        boardingPoint: selectedBoarding.name,
        boardingTime: selectedBoarding.time,
        droppingPoint: selectedDropping.name,
        droppingTime: selectedDropping.time,
        countryCode,
        mobile: mobile.replace(/[^\d]/g, ''),
        email: email.trim(),
        stateOfResidence,
        whatsappUpdates,
        couponCode: fareBreakdown.appliedCoupon,
        freeCancellation,
        tripAssurance,
        paymentMethod,
        passengers: selectedCodes.map((code) => ({
          berthCode: code,
          fullName: paxMap[code].fullName.trim(),
          age: Number(paxMap[code].age),
          gender: paxMap[code].gender,
        })),
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Could not confirm your booking right now. Please try again.';
      setSubmitError(message);
      if (fareBreakdown.appliedCoupon && /coupon|first|jogeshwari|minimum|berth/i.test(message)) {
        setAppliedCouponCode('');
      }
      onError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const stepTabs: { idx: 0 | 1 | 2; label: string }[] = [
    { idx: 0, label: 'Select seats' },
    { idx: 1, label: 'Board/Drop point' },
    { idx: 2, label: 'Passenger Info' },
  ];

  return (
    <section className="min-h-[calc(100vh-4rem)] bg-[#f4f5f7] pb-36 md:pb-24 animate-vtt-in">
      {/* Top redBus-style Centered Step Bar (white surface + active red underline) */}
      <div className="sticky top-16 z-30 bg-white border-b border-[#e6e7eb] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => (step === 0 ? onBack() : setStep((s) => (s - 1) as 0 | 1 | 2 | 3))}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#555b66] hover:text-[#d84e55] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{step === 0 ? 'All Buses' : 'Back'}</span>
          </button>

          <nav className="flex items-center gap-5 sm:gap-9 h-full overflow-x-auto no-scrollbar">
            {stepTabs.map((t) => {
              const active = step === t.idx || (t.idx === 2 && step === 3);
              const unlocked = t.idx <= step || (t.idx === 1 && selectedCodes.length > 0);
              return (
                <button
                  key={t.idx}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    if (unlocked) setStep(t.idx);
                  }}
                  className={`relative h-full px-1 text-[13.5px] font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'text-[#d84e55]'
                      : unlocked
                        ? 'text-[#2b2f38] hover:text-[#d84e55] cursor-pointer'
                        : 'text-[#9ea3ae] cursor-default'
                  }`}
                >
                  {t.label}
                  {active && (
                    <span className="absolute left-0 right-0 bottom-0 h-[3px] bg-[#d84e55] rounded-t-full" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden md:block text-right text-xs text-[#6d7380] whitespace-nowrap shrink-0">
            <span className="font-semibold text-[#1d2026]">{coach.coachCode}</span> · {coach.fromCity} → {coach.toCity}
          </div>
        </div>
      </div>

      {/* Main Content Body */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-5">
        {/* STEP 0: Exact redBus Two-Column Split (Left: Lower+Upper Decks | Right: Bus Card + Photos + Tabs + Highlights + Cancellation) */}
        {step === 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Side: Lower deck + Upper deck side-by-side */}
            <div className="lg:col-span-5 xl:col-span-5">
              <SleeperDeckMap
                berths={coach.berths}
                selectedCodes={selectedCodes}
                onToggleBerth={handleToggleBerth}
                compact
              />
            </div>

            {/* Right Side: Scrollable Coach Details Panel matching screenshot */}
            <div className="lg:col-span-7 xl:col-span-7">
              <CoachInfoTabs
                coach={coach}
                journeyDateLabel={shortDateLabel}
                onUploadImage={onUploadImage}
                onDeleteImage={onDeleteImage}
              />
            </div>
          </div>
        )}

        {/* STEP 1: Boarding & Dropping */}
        {step === 1 && (
          <div className="max-w-4xl mx-auto bg-white rounded-2xl border border-[#e6e7eb] shadow-xs p-5 sm:p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg text-[#1d2026]">
                  Select boarding &amp; dropping points
                </h3>
                <p className="text-sm text-[#6d7380] mt-0.5">
                  {coach.fromCity} → {coach.toCity} · {formatReadableDate(journeyDate)}
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pointSearch}
                  onChange={(e) => setPointSearch(e.target.value)}
                  placeholder="Search stop or landmark..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 text-sm outline-none focus:border-[#d84e55]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#d84e55] inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> Boarding points ({filteredBoardingPoints.length})
                </h4>
                {filteredBoardingPoints.map((bp) => {
                  const active = boardingId === bp.id;
                  return (
                    <label
                      key={bp.id}
                      className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                        active
                          ? 'border-[#d84e55] bg-red-50/40'
                          : 'border-[#e6e7eb] hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="boarding"
                          checked={active}
                          onChange={() => setBoardingId(bp.id)}
                          className="mt-1 accent-[#d84e55]"
                        />
                        <div>
                          <p className="text-sm font-semibold text-[#1d2026]">{bp.name}</p>
                          <p className="text-xs text-[#6d7380]">{bp.landmark}</p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#1d2026] tabular-nums shrink-0">
                        {bp.time}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#188038] inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> Dropping points ({filteredDroppingPoints.length})
                </h4>
                {filteredDroppingPoints.map((dp) => {
                  const active = droppingId === dp.id;
                  return (
                    <label
                      key={dp.id}
                      className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                        active
                          ? 'border-[#188038] bg-emerald-50/40'
                          : 'border-[#e6e7eb] hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="dropping"
                          checked={active}
                          onChange={() => setDroppingId(dp.id)}
                          className="mt-1 accent-[#188038]"
                        />
                        <div>
                          <p className="text-sm font-semibold text-[#1d2026]">{dp.name}</p>
                          <p className="text-xs text-[#6d7380]">{dp.landmark}</p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#1d2026] tabular-nums shrink-0">
                        {dp.time}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#eceef2]">
              <button
                type="button"
                onClick={() => setStep(0)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Change berths
              </button>
              <button
                type="button"
                onClick={proceedToStep2}
                className="px-6 py-2.5 rounded-xl bg-[#d84e55] hover:bg-[#c13c43] text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                Continue to Passenger Info
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Passenger Info */}
        {step === 2 && (
          <div className="max-w-4xl mx-auto bg-white rounded-2xl border border-[#e6e7eb] shadow-xs p-5 sm:p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg text-[#1d2026]">
                  Passenger &amp; contact details
                </h3>
                <p className="text-sm text-[#6d7380] mt-0.5">
                  Your E-Ticket receipt and live tracking updates will be sent here.
                </p>
              </div>
              {!passenger && onOpenPassengerAuth && (
                <button
                  type="button"
                  onClick={() => onOpenPassengerAuth('login')}
                  className="px-4 py-2 rounded-xl border border-[#d82b39]/40 bg-red-50 hover:bg-red-100 text-[#d82b39] text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  Log In to Save in Ticket History
                </button>
              )}
            </div>

            {savedTravellers.length > 0 && (
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  Quick Fill from Previous Bookings
                </p>
                <div className="flex flex-wrap gap-2">
                  {savedTravellers.map((tr) => (
                    <button
                      key={`${tr.fullName}-${tr.age}`}
                      type="button"
                      onClick={() => {
                        const emptyCode =
                          selectedCodes.find((c) => !paxMap[c]?.fullName?.trim()) || selectedCodes[0];
                        if (emptyCode) updatePax(emptyCode, tr);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 hover:border-emerald-500 text-xs font-semibold text-emerald-950 cursor-pointer"
                    >
                      {tr.fullName} ({tr.age}/{tr.gender[0]})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="p-4 rounded-xl bg-[#f4f5f7] border border-[#e6e7eb] space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#555b66]">
                Contact details
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-[#555b66] mb-1">
                    Country code
                  </label>
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm font-medium outline-none focus:border-[#d84e55]"
                  >
                    <option value="+91">India (+91)</option>
                    <option value="+971">UAE (+971)</option>
                    <option value="+1">USA (+1)</option>
                    <option value="+44">UK (+44)</option>
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-[#555b66] mb-1">
                    Mobile number *
                  </label>
                  <input
                    type="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="10-digit mobile"
                    maxLength={12}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm font-medium outline-none focus:border-[#d84e55] tabular-nums"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block text-xs font-semibold text-[#555b66] mb-1">
                    Email ID *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm font-medium outline-none focus:border-[#d84e55]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-semibold text-[#555b66] mb-1">
                    State of residence
                  </label>
                  <select
                    value={stateOfResidence}
                    onChange={(e) => setStateOfResidence(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm font-medium outline-none focus:border-[#d84e55]"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2.5 pt-4 sm:pt-5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={whatsappUpdates}
                    onChange={(e) => setWhatsappUpdates(e.target.checked)}
                    className="w-4 h-4 accent-[#188038]"
                  />
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2b2f38]">
                    <MessageCircle className="w-4 h-4 text-[#188038]" />
                    Send booking updates on WhatsApp
                  </span>
                </label>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#555b66]">
                Passengers ({selectedBerths.length})
              </p>
              {selectedBerths.map((berth, idx) => {
                const p = paxMap[berth.code] || { fullName: '', age: '', gender: 'Male' };
                return (
                  <div
                    key={berth.code}
                    className="p-4 rounded-xl border border-[#e6e7eb] bg-white space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-sm font-bold text-[#1d2026]">
                        <User className="w-4 h-4 text-[#d84e55]" />
                        Passenger {idx + 1} · Berth {berth.code} ({berth.deck.toUpperCase()})
                      </span>
                      <span className="font-mono text-sm font-bold text-[#188038] tabular-nums">
                        {formatINR(berth.fare)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-6">
                        <label className="block text-xs font-semibold text-[#555b66] mb-1">
                          Full name *
                        </label>
                        <input
                          type="text"
                          value={p.fullName}
                          onChange={(e) => updatePax(berth.code, { fullName: e.target.value })}
                          placeholder="As per Photo ID"
                          className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm outline-none focus:border-[#d84e55]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-[#555b66] mb-1">
                          Age *
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={110}
                          value={p.age}
                          onChange={(e) => updatePax(berth.code, { age: e.target.value })}
                          placeholder="Age"
                          className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm outline-none focus:border-[#d84e55] tabular-nums"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <label className="block text-xs font-semibold text-[#555b66] mb-1">
                          Gender *
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(['Male', 'Female', 'Other'] as GenderType[]).map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => updatePax(berth.code, { gender: g })}
                              className={`h-10 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                p.gender === g
                                  ? 'bg-[#0B192C] text-white border-[#0B192C]'
                                  : 'bg-[#f4f5f7] text-slate-700 border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#eceef2]">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Back to points
              </button>
              <button
                type="button"
                onClick={proceedToStep3}
                className="px-6 py-2.5 rounded-xl bg-[#d84e55] hover:bg-[#c13c43] text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                Review &amp; confirm
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Review & Confirm */}
        {step === 3 && (
          <div className="max-w-4xl mx-auto bg-white rounded-2xl border border-[#e6e7eb] shadow-xs p-5 sm:p-6 space-y-6">
            <div>
              <h3 className="font-display font-bold text-lg text-[#1d2026]">
                Review &amp; confirm sleeper ticket
              </h3>
              <p className="text-sm text-[#6d7380] mt-0.5">
                Verify all details before generating your confirmed PNR receipt.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#f4f5f7] border border-[#e6e7eb] text-sm">
              <div>
                <p className="text-xs text-[#6d7380]">Coach</p>
                <p className="font-bold text-[#1d2026]">
                  {coach.coachCode} · {coach.operatorName}
                </p>
                <p className="text-xs text-[#555b66]">{coach.coachNumber}</p>
              </div>
              <div>
                <p className="text-xs text-[#6d7380]">Route &amp; Date</p>
                <p className="font-bold text-[#1d2026]">
                  {coach.fromCity} → {coach.toCity}
                </p>
                <p className="text-xs text-[#555b66]">{formatReadableDate(journeyDate)}</p>
              </div>
              <div>
                <p className="text-xs text-[#6d7380]">Boarding point</p>
                <p className="font-semibold text-[#1d2026]">{selectedBoarding?.name}</p>
                <p className="text-xs font-mono text-[#d84e55]">{selectedBoarding?.time}</p>
              </div>
              <div>
                <p className="text-xs text-[#6d7380]">Dropping point</p>
                <p className="font-semibold text-[#1d2026]">{selectedDropping?.name}</p>
                <p className="text-xs font-mono text-[#188038]">{selectedDropping?.time}</p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#e6e7eb]">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-[#f4f5f7] border-b border-[#e6e7eb] text-xs uppercase tracking-wider text-[#555b66]">
                  <tr>
                    <th className="py-2.5 px-4 text-left">Berth</th>
                    <th className="py-2.5 px-4 text-left">Passenger name</th>
                    <th className="py-2.5 px-4 text-left">Age / Gender</th>
                    <th className="py-2.5 px-4 text-right">Fare</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceef2]">
                  {selectedBerths.map((b) => {
                    const p = paxMap[b.code];
                    return (
                      <tr key={b.code}>
                        <td className="py-3 px-4 font-mono font-bold text-[#1d2026]">{b.code}</td>
                        <td className="py-3 px-4 font-medium text-[#1d2026]">{p?.fullName}</td>
                        <td className="py-3 px-4 text-[#555b66]">
                          {p?.age} yrs · {p?.gender}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#1d2026]">
                          {formatINR(b.fare)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* redBus-style Optional Add-ons & Protection */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <label
                className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  freeCancellation ? 'border-[#188038] bg-emerald-50/50' : 'border-[#e6e7eb] bg-white hover:border-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={freeCancellation}
                  onChange={(e) => setFreeCancellation(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#188038]"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#1d2026]">Free Cancellation Shield</span>
                    <span className="text-xs font-mono font-bold text-[#188038]">
                      +₹{FREE_CANCELLATION_PER_BERTH}/berth
                    </span>
                  </div>
                  <p className="text-xs text-[#6d7380] mt-0.5">
                    Cancel up to 6 hrs before departure with zero deduction.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  tripAssurance ? 'border-[#0B192C] bg-slate-50' : 'border-[#e6e7eb] bg-white hover:border-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={tripAssurance}
                  onChange={(e) => setTripAssurance(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#0B192C]"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#1d2026]">Trip Assurance Cover</span>
                    <span className="text-xs font-mono font-bold text-[#0B192C]">
                      +₹{TRIP_ASSURANCE_PER_BERTH}/berth
                    </span>
                  </div>
                  <p className="text-xs text-[#6d7380] mt-0.5">
                    Covers accidental medical &amp; baggage delay support during transit.
                  </p>
                </div>
              </label>
            </div>

            {/* Coupon / Offer Code Box (redBus style) */}
            <div className="p-4 rounded-xl bg-slate-50 border border-[#e6e7eb] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#1d2026]">
                  <Tag className="w-4 h-4 text-[#d84e55]" />
                  Apply Coupon / Offer Code
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="e.g. FIRST, VANSH100"
                    className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono text-xs font-bold uppercase w-44 outline-none focus:border-[#d84e55]"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyCoupon()}
                    className="h-9 px-4 rounded-lg bg-[#0B192C] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    Apply
                  </button>
                  {fareBreakdown.appliedCoupon && (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCouponCode('');
                        setCouponInput('');
                      }}
                      className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {BOOKING_COUPONS.map((offer) => {
                  const isApplied = fareBreakdown.appliedCoupon === offer.code;
                  return (
                    <button
                      key={offer.code}
                      type="button"
                      onClick={() => handleApplyCoupon(offer.code)}
                      className={`px-3 py-1.5 rounded-lg border text-left text-[11px] transition-colors cursor-pointer ${
                        isApplied
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                          : 'bg-white border-slate-200 hover:border-[#d84e55] text-slate-700'
                      }`}
                    >
                      <span className="font-mono font-extrabold">{offer.code}</span> · {offer.title}
                    </button>
                  );
                })}
              </div>
              {fareBreakdown.appliedCoupon && (
                <p className="text-xs font-bold text-emerald-700">
                  Coupon {fareBreakdown.appliedCoupon} applied — you save {formatINR(fareBreakdown.discountAmount)}!
                </p>
              )}
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#555b66] inline-flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-[#0B192C]" /> Select Payment Option
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PAYMENT_METHOD_OPTIONS.map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                      paymentMethod === opt.id
                        ? 'border-[#d84e55] bg-red-50/40'
                        : 'border-[#e6e7eb] bg-white hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === opt.id}
                      onChange={() => setPaymentMethod(opt.id)}
                      className="accent-[#d84e55]"
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#1d2026]">{opt.label}</p>
                      <p className="text-[11px] text-[#6d7380]">{opt.subtitle}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Itemized Fare Breakup */}
            <div className="rounded-xl border border-[#e6e7eb] bg-[#f8f9fb] p-4 space-y-2 text-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-[#555b66]">
                Fare Breakup
              </p>
              <div className="flex justify-between text-slate-700">
                <span>Base Sleeper Fare ({selectedBerths.length} berth{selectedBerths.length === 1 ? '' : 's'})</span>
                <span className="font-mono font-semibold tabular-nums">{formatINR(fareBreakdown.baseFare)}</span>
              </div>
              {fareBreakdown.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Coupon Discount ({fareBreakdown.appliedCoupon})</span>
                  <span className="font-mono tabular-nums">− {formatINR(fareBreakdown.discountAmount)}</span>
                </div>
              )}
              {fareBreakdown.freeCancellationFee > 0 && (
                <div className="flex justify-between text-slate-700">
                  <span>Free Cancellation Shield</span>
                  <span className="font-mono tabular-nums">+ {formatINR(fareBreakdown.freeCancellationFee)}</span>
                </div>
              )}
              {fareBreakdown.tripAssuranceFee > 0 && (
                <div className="flex justify-between text-slate-700">
                  <span>Trip Assurance Cover</span>
                  <span className="font-mono tabular-nums">+ {formatINR(fareBreakdown.tripAssuranceFee)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-200 font-display font-extrabold text-base text-[#1d2026]">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(fareBreakdown.totalFare)}</span>
              </div>
            </div>

            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
              >
                {submitError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[#e6e7eb]">
              <div className="text-xs text-[#555b66] space-y-0.5">
                <p>
                  Contact: <strong>{countryCode} {mobile}</strong> · {email}
                </p>
                <p className="inline-flex items-center gap-1 text-[#188038] font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Server-verified berth lock prevents double booking
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSubmitError('');
                    setStep(2);
                  }}
                  className="px-4 py-3 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Edit details
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirm}
                  className="px-6 py-3 rounded-xl vtt-search-gradient text-white text-sm font-bold inline-flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Confirming PNR...' : `Confirm & Book · ${formatINR(totalFare)}`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Sticky Bottom Booking Bar (redBus style) on Step 0 — lifted above MobileBottomNav on phones */}
      {step === 0 && (
        <div className="fixed bottom-16 md:bottom-0 inset-x-0 z-30 bg-white border-t border-[#e6e7eb] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] no-print">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-[#6d7380] truncate">
                {selectedCodes.length > 0 ? (
                  <>
                    {selectedCodes.length} {selectedCodes.length === 1 ? 'berth' : 'berths'} selected:{' '}
                    <strong className="font-mono text-[#1d2026]">{selectedCodes.join(', ')}</strong>
                  </>
                ) : (
                  'Tap any green berth to select your sleeper seat'
                )}
              </p>
              <p className="font-display font-extrabold text-xl text-[#1d2026] tabular-nums leading-tight">
                {formatINR(totalFare)}
              </p>
            </div>

            <button
              type="button"
              disabled={selectedCodes.length === 0}
              onClick={proceedToStep1}
              className="px-6 sm:px-8 h-11 rounded-xl bg-[#d84e55] hover:bg-[#c13c43] disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Select boarding &amp; dropping
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
