import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Building2,
  Bus,
  Check,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  ListChecks,
  Lock,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AttendanceStatus,
  BookingRecord,
  CoachRecord,
  LoyaltyRecord,
  ManifestPassenger,
} from '../shared/types';
import {
  buildCallUrl,
  buildLoyaltyWhatsAppUrl,
  buildManifestWhatsAppUrl,
  buildPassengerWhatsAppUrl,
  formatINR,
  formatReadableDate,
  getTodayIso,
} from '../utils/formatters';
import { downloadManifestCsv, downloadManifestPdf } from '../utils/pdfExport';
import { PartnerApplicationsTab } from './PartnerApplicationsTab';
import { SleeperDeckMap } from './SleeperDeckMap';
import { WhatsAppIcon } from './WhatsAppIcon';

interface OperatorDatabaseProps {
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
  onFleetUpdated: () => Promise<void>;
  onLockOperator: () => void;
  onViewTicket: (booking: BookingRecord) => void;
}

type DbTab = 'berths' | 'bookings' | 'fleet' | 'loyalty' | 'presenty' | 'partners';

export function OperatorDatabase({
  onNotify,
  onFleetUpdated,
  onLockOperator,
  onViewTicket,
}: OperatorDatabaseProps) {
  const [activeTab, setActiveTab] = useState<DbTab>('presenty');
  const [loading, setLoading] = useState(true);
  const [coaches, setCoaches] = useState<CoachRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltyRecord[]>([]);
  const [manifestCounts, setManifestCounts] = useState<Record<number, number>>({});
  const [pendingPartnerCount, setPendingPartnerCount] = useState(0);

  // Tab 1: Berth & Fare Editor state
  const [editorCoachId, setEditorCoachId] = useState<number>(1);
  const [selectedEditorBerths, setSelectedEditorBerths] = useState<string[]>([]);
  const [batchFare, setBatchFare] = useState('1100');
  const [savingBerths, setSavingBerths] = useState(false);

  // Tab 2: Bookings & PNRs search & bus filter
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingCoachFilter, setBookingCoachFilter] = useState<string>('all');

  // Tab 3: All 70 Buses editor/add
  const [fleetSearch, setFleetSearch] = useState('');
  const [showAddCoach, setShowAddCoach] = useState(false);
  const [editingCoach, setEditingCoach] = useState<CoachRecord | null>(null);
  const [coachForm, setCoachForm] = useState({
    operatorName: '',
    coachNumber: '',
    busType: 'Volvo 9600 SLX Multi-Axle AC Sleeper (2+1)',
    fromCity: 'Pune',
    toCity: 'Jalgaon',
    departureTime: '09:00 PM',
    arrivalTime: '05:30 AM',
    duration: '8h 30m',
    baseFare: '1050',
  });

  // Tab bar horizontal scroll state
  const tabScrollRef = useRef<HTMLDivElement | null>(null);
  const tabButtonRefs = useRef<Partial<Record<DbTab, HTMLButtonElement | null>>>({});
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // Tab 4: Loyalty tracker form
  const [loyaltyForm, setLoyaltyForm] = useState({
    mobile: '',
    entryKey: '',
    berthCode: '',
    passengerName: '',
    paidTrips: '1',
    notes: '',
  });
  const [loyaltySearch, setLoyaltySearch] = useState('');
  const [updatingLoyaltyKey, setUpdatingLoyaltyKey] = useState<string | null>(null);

  // Tab 5: Private Passenger Manifest (Presenty)
  const [manifestCoachId, setManifestCoachId] = useState<number>(1);
  const [manifestCoach, setManifestCoach] = useState<CoachRecord | null>(null);
  const [manifestRows, setManifestRows] = useState<ManifestPassenger[]>([]);
  const [manifestLoading, setManifestLoading] = useState(false);
  const [manifestSearch, setManifestSearch] = useState('');
  const [manifestDate, setManifestDate] = useState(getTodayIso());
  const [showAddPax, setShowAddPax] = useState(false);
  const [paxForm, setPaxForm] = useState({
    berthCode: 'L8',
    passengerName: '',
    age: '',
    gender: 'Male',
    mobile: '',
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getOperatorOverview();
      setCoaches(data.coaches);
      setBookings(data.bookings);
      setLoyalty(data.loyalty);
      setManifestCounts(data.manifestCounts);
      setPendingPartnerCount(data.pendingPartnerCount ?? 0);
    } catch (err) {
      onNotify('error', 'Failed to load database', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  const loadManifest = useCallback(
    async (coachId: number) => {
      setManifestLoading(true);
      try {
        const res = await api.getManifest(coachId);
        setManifestCoach(res.coach);
        setManifestRows(res.passengers);
      } catch (err) {
        onNotify('error', 'Failed to load manifest', err instanceof Error ? err.message : undefined);
      } finally {
        setManifestLoading(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadManifest(manifestCoachId);
  }, [manifestCoachId, loadManifest]);

  const editorCoach = useMemo(
    () => coaches.find((c) => c.id === editorCoachId) || coaches[0],
    [coaches, editorCoachId]
  );

  const bookingCoachOptions = useMemo(() => {
    const counts = new Map<number, { coachCode: string; operatorName: string; count: number }>();
    for (const b of bookings) {
      const existing = counts.get(b.coachId);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(b.coachId, {
          coachCode: b.coachCode,
          operatorName: b.operatorName,
          count: 1,
        });
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([coachId, info]) => ({ coachId, ...info }));
  }, [bookings]);

  const bookingCounts = useMemo(() => {
    let manifest = 0;
    let website = 0;
    for (const b of bookings) {
      if (b.recordSource === 'manifest') manifest += 1;
      else website += 1;
    }
    return { manifest, website };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (bookingCoachFilter === 'website' && b.recordSource === 'manifest') return false;
      if (bookingCoachFilter === 'manifest' && b.recordSource !== 'manifest') return false;
      if (
        bookingCoachFilter !== 'all' &&
        bookingCoachFilter !== 'website' &&
        bookingCoachFilter !== 'manifest' &&
        b.coachId !== Number(bookingCoachFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        b.pnr.toLowerCase().includes(q) ||
        b.coachCode.toLowerCase().includes(q) ||
        b.operatorName.toLowerCase().includes(q) ||
        b.mobile.includes(q) ||
        b.passengers.some(
          (p) =>
            p.fullName.toLowerCase().includes(q) ||
            p.berthCode.toLowerCase().includes(q)
        )
      );
    });
  }, [bookings, bookingSearch, bookingCoachFilter]);

  const filteredFleet = useMemo(() => {
    const q = fleetSearch.trim().toLowerCase();
    if (!q) return coaches;
    return coaches.filter(
      (c) =>
        c.coachCode.toLowerCase().includes(q) ||
        c.operatorName.toLowerCase().includes(q) ||
        c.coachNumber.toLowerCase().includes(q) ||
        `${c.fromCity} ${c.toCity}`.toLowerCase().includes(q)
    );
  }, [coaches, fleetSearch]);

  const updateTabScrollState = useCallback(() => {
    const el = tabScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateTabScrollState();
    const el = tabScrollRef.current;
    if (!el) return;
    const onScroll = () => updateTabScrollState();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateTabScrollState);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateTabScrollState) : null;
    resizeObserver?.observe(el);
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateTabScrollState);
      resizeObserver?.disconnect();
    };
  }, [updateTabScrollState, coaches.length, loyalty.length, pendingPartnerCount]);

  useEffect(() => {
    tabButtonRefs.current[activeTab]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeTab]);

  const scrollTabBar = (direction: 'left' | 'right') => {
    const el = tabScrollRef.current;
    if (!el) return;
    const delta = Math.max(220, Math.round(el.clientWidth * 0.55));
    el.scrollBy({ left: direction === 'left' ? -delta : delta, behavior: 'smooth' });
  };

  const filteredLoyalty = useMemo(() => {
    const q = loyaltySearch.trim().toLowerCase();
    if (!q) return loyalty;
    return loyalty.filter(
      (l) =>
        (l.mobile || '').includes(q) ||
        l.passengerName.toLowerCase().includes(q) ||
        (l.berthCode || '').toLowerCase().includes(q) ||
        (l.pnr || '').toLowerCase().includes(q) ||
        (l.offerStatus || '').toLowerCase().includes(q)
    );
  }, [loyalty, loyaltySearch]);

  const loyaltyStats = useMemo(() => {
    const totalPaidTrips = loyalty.reduce((sum, item) => sum + (item.paidTrips || 0), 0);
    const freeBerthsReady = loyalty.reduce((sum, item) => sum + (item.freeTripsEarned || 0), 0);
    const rewardReadyPassengers = loyalty.filter((item) => item.freeTripsEarned > 0).length;
    return {
      enrolled: loyalty.length,
      totalPaidTrips,
      freeBerthsReady,
      rewardReadyPassengers,
    };
  }, [loyalty]);

  // Manifest derived metrics
  const visibleManifest = useMemo(() => {
    const q = manifestSearch.trim().toLowerCase();
    if (!q) return manifestRows;
    return manifestRows.filter(
      (p) =>
        p.passengerName.toLowerCase().includes(q) ||
        p.berthCode.toLowerCase().includes(q) ||
        (p.pnr || '').toLowerCase().includes(q)
    );
  }, [manifestRows, manifestSearch]);

  const lowerManifest = useMemo(
    () => visibleManifest.filter((p) => p.deck === 'lower'),
    [visibleManifest]
  );
  const upperManifest = useMemo(
    () => visibleManifest.filter((p) => p.deck === 'upper'),
    [visibleManifest]
  );
  const presentCount = useMemo(
    () => manifestRows.filter((p) => p.attendance === 'present').length,
    [manifestRows]
  );
  const absentCount = useMemo(
    () => manifestRows.filter((p) => p.attendance === 'absent').length,
    [manifestRows]
  );

  // Handlers: Berth & Fare Editor
  const applyBerthMutation = async (action: 'fare' | 'sold' | 'available') => {
    if (!editorCoach || selectedEditorBerths.length === 0) {
      onNotify('info', 'Select one or more berths first');
      return;
    }
    setSavingBerths(true);
    try {
      const updates = selectedEditorBerths.map((code) => {
        if (action === 'fare') return { code, fare: Number(batchFare) };
        return { code, status: action };
      });
      const res = await api.updateCoachBerths(editorCoach.id, updates);
      setCoaches((prev) => prev.map((c) => (c.id === res.coach.id ? res.coach : c)));
      setSelectedEditorBerths([]);
      await onFleetUpdated();
      onNotify('success', 'Berths updated', `Saved ${updates.length} berth changes for ${editorCoach.coachCode}.`);
    } catch (err) {
      onNotify('error', 'Update failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingBerths(false);
    }
  };

  // Handlers: Coach Add / Edit
  const openEditCoach = (coach: CoachRecord) => {
    setEditingCoach(coach);
    setCoachForm({
      operatorName: coach.operatorName,
      coachNumber: coach.coachNumber,
      busType: coach.busType,
      fromCity: coach.fromCity,
      toCity: coach.toCity,
      departureTime: coach.departureTime,
      arrivalTime: coach.arrivalTime,
      duration: coach.duration,
      baseFare: String(coach.baseFare),
    });
    setShowAddCoach(true);
  };

  const handleSaveCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCoach) {
        const res = await api.updateCoach(editingCoach.id, {
          ...coachForm,
          baseFare: Number(coachForm.baseFare),
        });
        setCoaches((prev) => prev.map((c) => (c.id === res.coach.id ? res.coach : c)));
        onNotify('success', 'Coach updated', `${res.coach.coachCode} saved.`);
      } else {
        const res = await api.createCoach({
          ...coachForm,
          baseFare: Number(coachForm.baseFare),
        });
        setCoaches((prev) => [...prev, res.coach]);
        onNotify('success', 'Coach added', `${res.coach.coachCode} created with 36 berths.`);
      }
      setShowAddCoach(false);
      setEditingCoach(null);
      await onFleetUpdated();
    } catch (err) {
      onNotify('error', 'Save failed', err instanceof Error ? err.message : undefined);
    }
  };

  // Handlers: Manifest Presenty
  const handleAttendance = async (entry: ManifestPassenger, status: AttendanceStatus) => {
    try {
      const res = await api.updateAttendance(manifestCoachId, entry.id, status);
      setManifestRows((prev) => prev.map((m) => (m.id === entry.id ? res.passenger : m)));
    } catch (err) {
      onNotify('error', 'Attendance failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleSaveManifestPax = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.saveManifestPassenger(manifestCoachId, {
        berthCode: paxForm.berthCode,
        passengerName: paxForm.passengerName,
        age: Number(paxForm.age),
        gender: paxForm.gender,
        mobile: paxForm.mobile,
        journeyDate: manifestDate,
      });
      setShowAddPax(false);
      setPaxForm({ berthCode: 'L8', passengerName: '', age: '', gender: 'Male', mobile: '' });
      await Promise.all([loadManifest(manifestCoachId), loadOverview(), onFleetUpdated()]);
      onNotify('success', 'Manifest updated', `Saved passenger on ${manifestCoach?.coachCode}.`);
    } catch (err) {
      onNotify('error', 'Could not save passenger', err instanceof Error ? err.message : undefined);
    }
  };

  const handleRemoveManifestPax = async (entry: ManifestPassenger) => {
    try {
      await api.removeManifestPassenger(manifestCoachId, entry.id);
      await Promise.all([loadManifest(manifestCoachId), loadOverview(), onFleetUpdated()]);
      onNotify('success', 'Passenger removed', `Berth ${entry.berthCode} is now available.`);
    } catch (err) {
      onNotify('error', 'Remove failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleSaveLoyalty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loyaltyForm.mobile.trim() && !loyaltyForm.entryKey.startsWith('MANIFEST-C')) {
      onNotify('error', 'Mobile number required', 'Enter a mobile number or select a manifest row to edit.');
      return;
    }
    try {
      const res = await api.saveLoyalty({
        mobile: loyaltyForm.mobile || undefined,
        entryKey: loyaltyForm.entryKey || undefined,
        berthCode: loyaltyForm.berthCode || undefined,
        passengerName: loyaltyForm.passengerName,
        paidTrips: Number(loyaltyForm.paidTrips),
        notes: loyaltyForm.notes,
      });
      setLoyalty(res.loyalty);
      setLoyaltyForm({
        mobile: '',
        entryKey: '',
        berthCode: '',
        passengerName: '',
        paidTrips: '1',
        notes: '',
      });
      onNotify('success', '3+1 Loyalty updated');
    } catch (err) {
      onNotify('error', 'Could not update loyalty', err instanceof Error ? err.message : undefined);
    }
  };

  const handleIncrementLoyaltyTrip = async (entry: LoyaltyRecord) => {
    const key = entry.entryKey || entry.mobile;
    setUpdatingLoyaltyKey(key);
    try {
      const nextTrips = (entry.paidTrips || 0) + 1;
      const res = await api.saveLoyalty({
        mobile: entry.mobile || undefined,
        entryKey: entry.entryKey,
        berthCode: entry.berthCode,
        passengerName: entry.passengerName,
        paidTrips: nextTrips,
        notes: entry.notes,
      });
      setLoyalty(res.loyalty);
      const earned = Math.floor(nextTrips / 3);
      onNotify(
        'success',
        `${entry.passengerName}: ${nextTrips} paid trip${nextTrips === 1 ? '' : 's'}`,
        earned > 0 && nextTrips % 3 === 0
          ? '3+1 Offer Unlocked: 1 Free Sleeper Berth Ready!'
          : `${3 - (nextTrips % 3)} more trip(s) to unlock a free berth.`
      );
    } catch (err) {
      onNotify('error', 'Could not update trips', err instanceof Error ? err.message : undefined);
    } finally {
      setUpdatingLoyaltyKey(null);
    }
  };

  const loadLoyaltyIntoForm = (entry: LoyaltyRecord) => {
    setLoyaltyForm({
      mobile: entry.mobile || '',
      entryKey: entry.entryKey || '',
      berthCode: entry.berthCode || '',
      passengerName: entry.passengerName,
      paidTrips: String(entry.paidTrips),
      notes: entry.notes || '',
    });
  };

  const handleCancelBooking = async (pnr: string) => {
    try {
      await api.cancelBooking(pnr);
      await Promise.all([loadOverview(), loadManifest(manifestCoachId), onFleetUpdated()]);
      onNotify('success', `Booking ${pnr} cancelled`, 'Associated berths were released.');
    } catch (err) {
      onNotify('error', 'Cancel failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleDeleteBooking = async (pnr: string) => {
    try {
      await api.deleteBooking(pnr);
      await Promise.all([loadOverview(), loadManifest(manifestCoachId), onFleetUpdated()]);
      onNotify('success', `Ticket ${pnr} removed`, 'Removed from Bookings & PNRs list.');
    } catch (err) {
      onNotify('error', 'Remove failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleBackup = async () => {
    try {
      await api.downloadBackup();
      onNotify('success', 'Database backup downloaded');
    } catch (err) {
      onNotify('error', 'Backup failed', err instanceof Error ? err.message : undefined);
    }
  };

  const renderDeckTable = (title: string, rows: ManifestPassenger[]) => (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <h4 className="font-display font-bold text-sm text-[#0B192C]">{title}</h4>
        <span className="text-xs font-semibold text-slate-500 tabular-nums">
          {rows.length} passengers
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 bg-white">
            <tr>
              <th className="py-2.5 px-3 text-left">Berth</th>
              <th className="py-2.5 px-3 text-left">Passenger Name</th>
              <th className="py-2.5 px-3 text-left">Age</th>
              <th className="py-2.5 px-3 text-left">Source / PNR</th>
              <th className="py-2.5 px-3 text-left">Attendance</th>
              <th className="py-2.5 px-3 text-right no-print">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-xs text-slate-400">
                  No passengers recorded on this deck.
                </td>
              </tr>
            ) : (
              rows.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/80">
                  <td className="py-2.5 px-3 font-mono font-bold text-[#0B192C]">{p.berthCode}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">{p.passengerName}</td>
                  <td className="py-2.5 px-3 text-slate-600 tabular-nums">{p.age}</td>
                  <td className="py-2.5 px-3 text-xs text-slate-500">
                    {p.pnr ? <span className="font-mono font-semibold text-emerald-700">{p.pnr}</span> : p.source}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleAttendance(p, 'present')}
                        className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                          p.attendance === 'present'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                        }`}
                      >
                        Present
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAttendance(p, 'absent')}
                        className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                          p.attendance === 'absent'
                            ? 'bg-red-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-red-50 hover:text-red-700'
                        }`}
                      >
                        Absent
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right no-print whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {buildCallUrl(p.mobile) && (
                        <a
                          href={buildCallUrl(p.mobile)}
                          className="p-1.5 rounded hover:bg-sky-100 text-sky-700"
                          title={`Call ${p.passengerName} (${p.mobile})`}
                          aria-label={`Call ${p.passengerName}`}
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <a
                        href={buildManifestWhatsAppUrl({
                          passengerName: p.passengerName,
                          berthCode: p.berthCode,
                          mobile: p.mobile,
                          journeyDate: p.journeyDate,
                          coachCode: manifestCoach?.coachCode,
                          operatorName: manifestCoach?.operatorName,
                          coachNumber: manifestCoach?.coachNumber,
                          fromCity: manifestCoach?.fromCity,
                          toCity: manifestCoach?.toCity,
                          departureTime: manifestCoach?.departureTime,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded hover:bg-emerald-100 text-emerald-700"
                        title={
                          p.mobile
                            ? `WhatsApp ${p.passengerName} (${p.mobile})`
                            : `Share boarding reminder for ${p.passengerName} on WhatsApp`
                        }
                        aria-label={`WhatsApp ${p.passengerName}`}
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setPaxForm({
                            berthCode: p.berthCode,
                            passengerName: p.passengerName,
                            age: String(p.age),
                            gender: p.gender || 'Male',
                            mobile: p.mobile || '',
                          });
                          setShowAddPax(true);
                        }}
                        className="p-1.5 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"
                        title="Edit passenger"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveManifestPax(p)}
                        className="p-1.5 rounded hover:bg-red-100 text-red-600 cursor-pointer"
                        title="Remove passenger"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const tabs: { id: DbTab; label: string; icon: React.ReactNode }[] = [
    { id: 'berths', label: 'Berth & Fare Editor', icon: <Edit3 className="w-4 h-4" /> },
    { id: 'bookings', label: 'Bookings & PNRs', icon: <FileText className="w-4 h-4" /> },
    { id: 'fleet', label: `All Travels Bus Database (${coaches.length || 70})`, icon: <Bus className="w-4 h-4" /> },
    {
      id: 'loyalty',
      label: `3+1 Loyalty (Jogeshwari${loyalty.length > 0 ? ` · ${loyalty.length}` : ''})`,
      icon: <Award className="w-4 h-4" />,
    },
    { id: 'presenty', label: 'Bus Start – Passenger List (Presenty)', icon: <ListChecks className="w-4 h-4" /> },
    {
      id: 'partners',
      label: `Partner Requests${pendingPartnerCount > 0 ? ` (${pendingPartnerCount})` : ''}`,
      icon: <Building2 className="w-4 h-4" />,
    },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-vtt-in">
      {/* Header Banner */}
      <div className="vtt-navy-gold-bg text-white rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b-2 border-[#D4AF37] no-print">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#E8C864]">
            <Database className="w-4 h-4" />
            <span>Private Operator Console</span>
            <span aria-hidden="true">·</span>
            <span>Server Store Active</span>
          </div>
          <h2 className="font-display font-extrabold text-2xl">
            Operator Database &amp; Berth Controls
          </h2>
          <p className="text-xs text-slate-300">
            Authorized access only. Private passenger manifests for Coach #1–#10 are kept strictly separated by bus ID.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadOverview}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={handleBackup}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Backup JSON
          </button>
          <button
            type="button"
            onClick={onLockOperator}
            className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" /> Lock Database
          </button>
        </div>
      </div>

      {/* Scrollable Tabs Bar with Left & Right Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-1.5 shadow-xs no-print flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => scrollTabBar('left')}
          disabled={!canScrollLeft}
          aria-label="Scroll tabs left"
          title="Scroll left"
          className={`shrink-0 w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
            canScrollLeft
              ? 'border-slate-200 bg-slate-50 text-[#0B192C] hover:bg-slate-200 cursor-pointer'
              : 'border-slate-100 bg-slate-50/50 text-slate-300 cursor-not-allowed'
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div
          ref={tabScrollRef}
          className="flex-1 overflow-x-auto no-scrollbar scroll-smooth"
        >
          <div className="flex items-center gap-1 min-w-max">
            {tabs.map((t) => (
              <button
                key={t.id}
                ref={(el) => {
                  tabButtonRefs.current[t.id] = el;
                }}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-[#0B192C] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B192C]'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => scrollTabBar('right')}
          disabled={!canScrollRight}
          aria-label="Scroll tabs right"
          title="Scroll right"
          className={`shrink-0 w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${
            canScrollRight
              ? 'border-slate-200 bg-slate-50 text-[#0B192C] hover:bg-slate-200 cursor-pointer'
              : 'border-slate-100 bg-slate-50/50 text-slate-300 cursor-not-allowed'
          }`}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          Loading operator records...
        </div>
      ) : (
        <>
          {/* TAB 1: BERTH & FARE EDITOR */}
          {activeTab === 'berths' && editorCoach && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 shadow-xs">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-slate-200">
                <div className="w-full md:w-96">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Select Coach to Edit Berths &amp; Fares
                  </label>
                  <select
                    value={editorCoachId}
                    onChange={(e) => {
                      setEditorCoachId(Number(e.target.value));
                      setSelectedEditorBerths([]);
                    }}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-semibold bg-slate-50"
                  >
                    {coaches.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.coachCode} — {c.operatorName} ({c.fromCity} → {c.toCity})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-end gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      New Berth Fare (₹)
                    </label>
                    <input
                      type="number"
                      min={100}
                      max={25000}
                      value={batchFare}
                      onChange={(e) => setBatchFare(e.target.value)}
                      className="w-32 h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm font-bold tabular-nums"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={savingBerths || selectedEditorBerths.length === 0}
                    onClick={() => applyBerthMutation('fare')}
                    className="h-10 px-4 rounded-lg bg-[#0B192C] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Apply Fare ({selectedEditorBerths.length})
                  </button>
                  <button
                    type="button"
                    disabled={savingBerths || selectedEditorBerths.length === 0}
                    onClick={() => applyBerthMutation('sold')}
                    className="h-10 px-4 rounded-lg bg-slate-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Mark Sold
                  </button>
                  <button
                    type="button"
                    disabled={savingBerths || selectedEditorBerths.length === 0}
                    onClick={() => applyBerthMutation('available')}
                    className="h-10 px-4 rounded-lg bg-emerald-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Renew / Open
                  </button>
                </div>
              </div>

              <SleeperDeckMap
                berths={editorCoach.berths}
                selectedCodes={selectedEditorBerths}
                allowSoldSelection
                title={`Berth & Fare Editor — ${editorCoach.coachCode} (${editorCoach.operatorName})`}
                onToggleBerth={(berth) => {
                  setSelectedEditorBerths((prev) =>
                    prev.includes(berth.code)
                      ? prev.filter((c) => c !== berth.code)
                      : [...prev, berth.code]
                  );
                }}
              />
            </div>
          )}

          {/* TAB 2: BOOKINGS & PNRS */}
          {activeTab === 'bookings' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-lg text-[#0B192C]">
                    Confirmed Bookings &amp; PNRs ({filteredBookings.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {bookingCounts.website} website booking{bookingCounts.website === 1 ? '' : 's'} ·{' '}
                    {bookingCounts.manifest} manifest passenger{bookingCounts.manifest === 1 ? '' : 's'} (Coach #1–#10)
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <select
                    value={bookingCoachFilter}
                    onChange={(e) => setBookingCoachFilter(e.target.value)}
                    aria-label="Filter bookings by bus"
                    className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0B192C] sm:w-60"
                  >
                    <option value="all">All Buses ({bookings.length})</option>
                    <option value="website">Website Bookings ({bookingCounts.website})</option>
                    <option value="manifest">Manifest Passengers ({bookingCounts.manifest})</option>
                    {bookingCoachOptions.map((opt) => (
                      <option key={opt.coachId} value={String(opt.coachId)}>
                        #{opt.coachId} {opt.operatorName} ({opt.count})
                      </option>
                    ))}
                  </select>
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={bookingSearch}
                      onChange={(e) => setBookingSearch(e.target.value)}
                      placeholder="Search PNR, name, berth, mobile..."
                      className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>
              </div>

              {filteredBookings.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  No matching bookings or manifest passengers found.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-sm border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="py-3 px-4 text-left">PNR</th>
                        <th className="py-3 px-4 text-left">Coach / Route</th>
                        <th className="py-3 px-4 text-left">Passengers / Berths</th>
                        <th className="py-3 px-4 text-left">Mobile</th>
                        <th className="py-3 px-4 text-right">Fare</th>
                        <th className="py-3 px-4 text-left">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredBookings.map((b) => (
                        <tr key={b.pnr} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono font-bold text-[#0B192C] whitespace-nowrap">
                            {b.pnr}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">{b.coachCode} · {b.operatorName}</p>
                            <p className="text-xs text-slate-500">
                              {b.fromCity} → {b.toCity} · {formatReadableDate(b.journeyDate)}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700">
                            {b.passengers
                              .map((p) =>
                                `${p.fullName}${p.age ? ` (${p.age})` : ''} · ${p.berthCode}`
                              )
                              .join(', ')}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                            {b.mobile ? (
                              `${b.countryCode} ${b.mobile}`
                            ) : (
                              <span className="font-sans text-slate-400">Manifest list</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                            {formatINR(b.totalFare)}
                          </td>
                          <td className="py-3 px-4 text-xs font-bold whitespace-nowrap">
                            <span
                              className={
                                b.status === 'cancelled'
                                  ? 'text-red-700'
                                  : b.recordSource === 'manifest'
                                    ? 'text-[#0B192C]'
                                    : 'text-emerald-700'
                              }
                            >
                              {b.status === 'cancelled'
                                ? 'CANCELLED'
                                : b.recordSource === 'manifest'
                                  ? 'MANIFEST'
                                  : 'CONFIRMED'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {buildCallUrl(b.mobile, b.countryCode) && (
                                <a
                                  href={buildCallUrl(b.mobile, b.countryCode)}
                                  className="p-1.5 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200"
                                  title={`Call passenger (${b.countryCode} ${b.mobile})`}
                                  aria-label={`Call ${b.passengers[0]?.fullName || b.pnr}`}
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                </a>
                              )}
                              <a
                                href={
                                  b.mobile
                                    ? buildPassengerWhatsAppUrl(b)
                                    : buildManifestWhatsAppUrl({
                                        passengerName: b.passengers[0]?.fullName || 'Passenger',
                                        berthCode: b.passengers.map((p) => p.berthCode).join(', '),
                                        journeyDate: b.journeyDate,
                                        coachCode: b.coachCode,
                                        operatorName: b.operatorName,
                                        coachNumber: b.coachNumber,
                                        fromCity: b.fromCity,
                                        toCity: b.toCity,
                                        departureTime: b.departureTime,
                                      })
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200"
                                title={
                                  b.mobile
                                    ? `Send ticket on WhatsApp (${b.countryCode} ${b.mobile})`
                                    : 'Share passenger trip details on WhatsApp'
                                }
                                aria-label={`WhatsApp ${b.passengers[0]?.fullName || b.pnr}`}
                              >
                                <WhatsAppIcon className="w-3.5 h-3.5" />
                              </a>
                              <button
                                type="button"
                                onClick={() => onViewTicket(b)}
                                className="text-xs font-semibold text-[#0B192C] underline cursor-pointer ml-1"
                              >
                                Receipt
                              </button>
                              {b.status === 'confirmed' && (
                                <button
                                  type="button"
                                  onClick={() => handleCancelBooking(b.pnr)}
                                  className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                                >
                                  Cancel
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteBooking(b.pnr)}
                                className="p-1.5 rounded-md hover:bg-red-50 text-red-600 cursor-pointer"
                                title={`Remove ${b.pnr}`}
                                aria-label={`Remove ticket ${b.pnr}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ALL TRAVELS BUS DATABASE (70) */}
          {activeTab === 'fleet' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="font-display font-bold text-lg text-[#0B192C]">
                  All Travels Bus Database ({coaches.length})
                </h3>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    value={fleetSearch}
                    onChange={(e) => setFleetSearch(e.target.value)}
                    placeholder="Filter coach or operator..."
                    className="h-10 px-3 rounded-lg border border-slate-300 text-sm w-56"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCoach(null);
                      setCoachForm({
                        operatorName: '',
                        coachNumber: '',
                        busType: 'Volvo 9600 SLX Multi-Axle AC Sleeper (2+1)',
                        fromCity: 'Pune',
                        toCity: 'Jalgaon',
                        departureTime: '09:00 PM',
                        arrivalTime: '05:30 AM',
                        duration: '8h 30m',
                        baseFare: '1050',
                      });
                      setShowAddCoach(true);
                    }}
                    className="h-10 px-4 rounded-lg vtt-search-gradient text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Coach
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-[540px] overflow-y-auto">
                <table className="w-full text-sm border-collapse">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3 text-left">Coach</th>
                      <th className="py-2.5 px-3 text-left">Operator / Travels</th>
                      <th className="py-2.5 px-3 text-left">Bus Number</th>
                      <th className="py-2.5 px-3 text-left">Route</th>
                      <th className="py-2.5 px-3 text-left">Schedule</th>
                      <th className="py-2.5 px-3 text-right">Base Fare</th>
                      <th className="py-2.5 px-3 text-center">Manifest</th>
                      <th className="py-2.5 px-3 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredFleet.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 font-mono font-bold text-[#0B192C] whitespace-nowrap">
                          {c.coachCode}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{c.operatorName}</td>
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-600">{c.coachNumber}</td>
                        <td className="py-2.5 px-3 text-xs text-slate-700 whitespace-nowrap">
                          {c.fromCity} → {c.toCity}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {c.departureTime} – {c.arrivalTime}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                          {formatINR(c.baseFare)}
                        </td>
                        <td className="py-2.5 px-3 text-center text-xs font-semibold tabular-nums text-emerald-700">
                          {manifestCounts[c.id] || 0}/36
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => openEditCoach(c)}
                            className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: 3+1 LOYALTY TRACKER */}
          {activeTab === 'loyalty' && (
            <div className="space-y-5">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Manifest &amp; Booked Pax
                  </p>
                  <p className="mt-1 font-display font-extrabold text-2xl text-[#0B192C] tabular-nums">
                    {loyaltyStats.enrolled}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Coach #9 · Jogeshwari Travels</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Total Paid Trips
                  </p>
                  <p className="mt-1 font-display font-extrabold text-2xl text-[#0B192C] tabular-nums">
                    {loyaltyStats.totalPaidTrips}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Synced from manifest &amp; bookings</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Free Berths Ready
                  </p>
                  <p className="mt-1 font-display font-extrabold text-2xl text-emerald-700 tabular-nums">
                    {loyaltyStats.freeBerthsReady}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {loyaltyStats.rewardReadyPassengers} passenger{loyaltyStats.rewardReadyPassengers === 1 ? '' : 's'} unlocked
                  </p>
                </div>
                <div className="rounded-2xl border border-[#D4AF37]/60 bg-amber-50/40 p-4 shadow-xs">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                    3+1 Offer Rule
                  </p>
                  <p className="mt-1 font-display font-extrabold text-lg text-[#0B192C]">
                    3 Paid → 1 Free
                  </p>
                  <p className="text-xs text-amber-900/80 mt-0.5">Exclusive to Jogeshwari Travels</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleSaveLoyalty}
                  className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs h-fit"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#d82b39]">
                        Jogeshwari Travels Only (Coach #9)
                      </p>
                      <h3 className="font-display font-bold text-base text-[#0B192C]">
                        {loyaltyForm.entryKey ? 'Edit Selected Offer Record' : 'Record / Update 3+1 Loyalty'}
                      </h3>
                    </div>
                    {loyaltyForm.entryKey && (
                      <button
                        type="button"
                        onClick={() =>
                          setLoyaltyForm({
                            mobile: '',
                            entryKey: '',
                            berthCode: '',
                            passengerName: '',
                            paidTrips: '1',
                            notes: '',
                          })
                        }
                        className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Every passenger booked in the <strong>Coach #9 (Jogeshwari Travels)</strong>{' '}
                    manifest automatically appears here with their 3+1 offer progress. Add a mobile
                    number to link future repeat trips.
                  </p>
                  {loyaltyForm.berthCode && (
                    <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
                      Manifest Berth: <strong className="font-mono">{loyaltyForm.berthCode}</strong>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Mobile Number {loyaltyForm.entryKey.startsWith('MANIFEST-C') ? '(optional for manifest row)' : '*'}
                    </label>
                    <input
                      type="tel"
                      required={!loyaltyForm.entryKey.startsWith('MANIFEST-C')}
                      value={loyaltyForm.mobile}
                      onChange={(e) => setLoyaltyForm({ ...loyaltyForm, mobile: e.target.value })}
                      placeholder="10-digit mobile"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Passenger Name</label>
                    <input
                      type="text"
                      value={loyaltyForm.passengerName}
                      onChange={(e) => setLoyaltyForm({ ...loyaltyForm, passengerName: e.target.value })}
                      placeholder="Full name"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Paid Trips Completed</label>
                    <input
                      type="number"
                      min={0}
                      value={loyaltyForm.paidTrips}
                      onChange={(e) => setLoyaltyForm({ ...loyaltyForm, paidTrips: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Offer Notes</label>
                    <input
                      type="text"
                      value={loyaltyForm.notes}
                      onChange={(e) => setLoyaltyForm({ ...loyaltyForm, notes: e.target.value })}
                      placeholder="Optional reward note"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full h-10 rounded-xl bg-[#0B192C] text-white text-sm font-bold cursor-pointer hover:bg-[#132846]"
                  >
                    Save 3+1 Offer Record
                  </button>
                </form>

                <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-[#0B192C]">
                        Jogeshwari Travels 3+1 Loyalty Ledger ({filteredLoyalty.length})
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Includes all booked manifest passengers on Coach #9 · Jogeshwari Travels
                      </p>
                    </div>
                    <input
                      type="text"
                      value={loyaltySearch}
                      onChange={(e) => setLoyaltySearch(e.target.value)}
                      placeholder="Search name, berth, PNR, mobile..."
                      className="h-9 px-3 rounded-lg border border-slate-300 text-sm w-full sm:w-64"
                    />
                  </div>
                  {filteredLoyalty.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                      No matching Jogeshwari Travels loyalty records found.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-sm border-collapse">
                        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="py-2.5 px-3 text-left">Berth / PNR</th>
                            <th className="py-2.5 px-3 text-left">Passenger</th>
                            <th className="py-2.5 px-3 text-left">Mobile</th>
                            <th className="py-2.5 px-3 text-center">Trips</th>
                            <th className="py-2.5 px-3 text-center">Free</th>
                            <th className="py-2.5 px-3 text-left">3+1 Offer Details</th>
                            <th className="py-2.5 px-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredLoyalty.map((l) => {
                            const rowKey = l.entryKey || l.mobile || `${l.berthCode}-${l.passengerName}`;
                            const isBusy = updatingLoyaltyKey === (l.entryKey || l.mobile);
                            const remaining =
                              l.paidTrips > 0 && l.paidTrips % 3 === 0 ? 0 : 3 - (l.paidTrips % 3);
                            const sourceLabel =
                              l.source === 'booking'
                                ? 'Booking'
                                : l.source === 'preloaded'
                                  ? 'Manifest'
                                  : 'Manual';
                            return (
                              <tr key={rowKey} className="hover:bg-slate-50/70">
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <div className="font-mono text-xs font-bold text-[#0B192C]">
                                    {l.berthCode || '—'}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {l.pnr ? (
                                      <span className="font-mono text-emerald-700 font-semibold">{l.pnr}</span>
                                    ) : (
                                      sourceLabel
                                    )}
                                  </div>
                                </td>
                                <td className="py-3 px-3">
                                  <div className="font-semibold text-slate-900">{l.passengerName}</div>
                                  <div className="text-[11px] text-slate-500">
                                    {l.age ? `${l.age} yrs` : ''}
                                    {l.age && l.gender ? ' · ' : ''}
                                    {l.gender || ''}
                                    {!l.age && !l.gender ? l.operatorName || 'Jogeshwari Travels' : ''}
                                  </div>
                                </td>
                                <td className="py-3 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                                  {l.mobile ? l.mobile : <span className="font-sans text-slate-400">Not provided</span>}
                                </td>
                                <td className="py-3 px-3 text-center font-mono font-bold tabular-nums text-[#0B192C]">
                                  {l.paidTrips}
                                </td>
                                <td className="py-3 px-3 text-center font-mono font-bold text-emerald-700 tabular-nums">
                                  {l.freeTripsEarned}
                                </td>
                                <td className="py-3 px-3 text-xs">
                                  {l.freeTripsEarned > 0 ? (
                                    <div className="font-bold text-emerald-700">
                                      {l.freeTripsEarned} Free Berth{l.freeTripsEarned > 1 ? 's' : ''} Ready
                                    </div>
                                  ) : (
                                    <div className="font-medium text-slate-700">
                                      {remaining} more trip{remaining === 1 ? '' : 's'} to 1 Free Berth
                                    </div>
                                  )}
                                  {l.notes && (
                                    <div className="text-[11px] text-slate-500 truncate max-w-[200px]" title={l.notes}>
                                      {l.notes}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-3 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    {buildCallUrl(l.mobile) && (
                                      <a
                                        href={buildCallUrl(l.mobile)}
                                        className="p-1.5 rounded-md border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700"
                                        title={`Call ${l.passengerName} (${l.mobile})`}
                                        aria-label={`Call ${l.passengerName}`}
                                      >
                                        <Phone className="w-3.5 h-3.5" />
                                      </a>
                                    )}
                                    <a
                                      href={buildLoyaltyWhatsAppUrl({
                                        passengerName: l.passengerName,
                                        mobile: l.mobile,
                                        paidTrips: l.paidTrips,
                                        freeTripsEarned: l.freeTripsEarned,
                                        berthCode: l.berthCode,
                                      })}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1.5 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                                      title={
                                        l.mobile
                                          ? `WhatsApp 3+1 update to ${l.passengerName}`
                                          : `Share 3+1 offer status for ${l.passengerName} on WhatsApp`
                                      }
                                      aria-label={`WhatsApp ${l.passengerName}`}
                                    >
                                      <WhatsAppIcon className="w-3.5 h-3.5" />
                                    </a>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleIncrementLoyaltyTrip(l)}
                                      className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                      title="Record +1 completed paid trip"
                                    >
                                      {isBusy ? '...' : '+1 Trip'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => loadLoyaltyIntoForm(l)}
                                      className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                                      title="Edit offer record"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: BUS START – PASSENGER LIST (PRESENTY / MANIFESTS) */}
          {activeTab === 'presenty' && (
            <div className="space-y-5">
              {/* Bus Selector & Export Controls */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 no-print">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-5">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Select Bus Manifest (#1–#10 Preloaded Separately)
                    </label>
                    <select
                      value={manifestCoachId}
                      onChange={(e) => setManifestCoachId(Number(e.target.value))}
                      className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-semibold bg-slate-50"
                    >
                      {coaches.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.id} {c.operatorName} ({manifestCounts[c.id] || 0} pax)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Journey Date
                    </label>
                    <input
                      type="date"
                      value={manifestDate}
                      onChange={(e) => setManifestDate(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Search Passenger / Berth
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={manifestSearch}
                        onChange={(e) => setManifestSearch(e.target.value)}
                        placeholder="Search name, L1, U12..."
                        className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-semibold">
                    <span className="text-[#0B192C] tabular-nums">
                      Booked: <strong>{manifestRows.length}</strong> / 36
                    </span>
                    <span className="text-emerald-700 tabular-nums">
                      Available: <strong>{Math.max(0, 36 - manifestRows.length)}</strong>
                    </span>
                    <span className="text-emerald-800 tabular-nums">
                      Present: <strong>{presentCount}</strong>
                    </span>
                    <span className="text-red-700 tabular-nums">
                      Absent: <strong>{absentCount}</strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPaxForm({ berthCode: 'L8', passengerName: '', age: '', gender: 'Male', mobile: '' });
                        setShowAddPax(true);
                      }}
                      className="px-3.5 py-2 rounded-lg vtt-search-gradient text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Passenger
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print Manifest
                    </button>
                    <button
                      type="button"
                      onClick={() => manifestCoach && downloadManifestPdf(manifestCoach, manifestRows, manifestDate)}
                      className="px-3.5 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => manifestCoach && downloadManifestCsv(manifestCoach, manifestRows, manifestDate)}
                      className="px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> CSV / Excel
                    </button>
                  </div>
                </div>
              </div>

              {/* Printable Manifest Header */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5 print-clean">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                  <div>
                    <h3 className="font-display font-extrabold text-xl text-[#0B192C]">
                      #{manifestCoachId} {manifestCoach?.operatorName}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Coach {manifestCoach?.coachNumber} · Route: {manifestCoach?.fromCity} → {manifestCoach?.toCity} · Journey Date: {formatReadableDate(manifestDate)}
                    </p>
                  </div>
                  <p className="text-xs font-semibold text-slate-500">
                    Lower: {lowerManifest.length} · Upper: {upperManifest.length} · Total: {manifestRows.length}
                  </p>
                </div>

                {manifestLoading ? (
                  <p className="py-8 text-center text-sm text-slate-500">Loading private manifest...</p>
                ) : (
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                    {renderDeckTable('Lower Deck (L1 – L18)', lowerManifest)}
                    {renderDeckTable('Upper Deck (U1 – U18)', upperManifest)}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: PARTNER OPERATOR REQUESTS */}
          {activeTab === 'partners' && (
            <PartnerApplicationsTab
              onNotify={onNotify}
              onFleetUpdated={async () => {
                await onFleetUpdated();
                await loadOverview();
              }}
              onCountChanged={setPendingPartnerCount}
            />
          )}
        </>
      )}

      {/* Modal: Add / Edit Coach */}
      {showAddCoach && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B192C]/70 backdrop-blur-xs">
          <form
            onSubmit={handleSaveCoach}
            className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden animate-vtt-in"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h4 className="font-display font-bold text-lg text-[#0B192C]">
                {editingCoach ? `Edit ${editingCoach.coachCode}` : 'Add New Sleeper Coach'}
              </h4>
              <button
                type="button"
                onClick={() => setShowAddCoach(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Operator / Travels Name *</label>
                <input
                  required
                  value={coachForm.operatorName}
                  onChange={(e) => setCoachForm({ ...coachForm, operatorName: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Coach Number *</label>
                <input
                  required
                  value={coachForm.coachNumber}
                  onChange={(e) => setCoachForm({ ...coachForm, coachNumber: e.target.value })}
                  placeholder="MH-12-VT-9671"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Base Fare (₹) *</label>
                <input
                  type="number"
                  required
                  value={coachForm.baseFare}
                  onChange={(e) => setCoachForm({ ...coachForm, baseFare: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">From City *</label>
                <input
                  required
                  value={coachForm.fromCity}
                  onChange={(e) => setCoachForm({ ...coachForm, fromCity: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">To City *</label>
                <input
                  required
                  value={coachForm.toCity}
                  onChange={(e) => setCoachForm({ ...coachForm, toCity: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Departure Time</label>
                <input
                  value={coachForm.departureTime}
                  onChange={(e) => setCoachForm({ ...coachForm, departureTime: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Arrival Time</label>
                <input
                  value={coachForm.arrivalTime}
                  onChange={(e) => setCoachForm({ ...coachForm, arrivalTime: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300"
                />
              </div>
              <div className="sm:col-span-2 pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddCoach(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg vtt-search-gradient text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" /> Save Coach
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add / Edit Manifest Passenger */}
      {showAddPax && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B192C]/70 backdrop-blur-xs">
          <form
            onSubmit={handleSaveManifestPax}
            className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden animate-vtt-in"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h4 className="font-display font-bold text-lg text-[#0B192C]">
                Add / Edit Manifest Passenger
              </h4>
              <button
                type="button"
                onClick={() => setShowAddPax(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Berth Code (L1–L18 / U1–U18) *</label>
                <input
                  required
                  value={paxForm.berthCode}
                  onChange={(e) => setPaxForm({ ...paxForm, berthCode: e.target.value.toUpperCase() })}
                  placeholder="L8"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Passenger Full Name *</label>
                <input
                  required
                  value={paxForm.passengerName}
                  onChange={(e) => setPaxForm({ ...paxForm, passengerName: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Age *</label>
                  <input
                    type="number"
                    min={1}
                    max={110}
                    required
                    value={paxForm.age}
                    onChange={(e) => setPaxForm({ ...paxForm, age: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Gender</label>
                  <select
                    value={paxForm.gender}
                    onChange={(e) => setPaxForm({ ...paxForm, gender: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                    <option value="Not specified">Not specified</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile (optional)</label>
                <input
                  type="tel"
                  value={paxForm.mobile}
                  onChange={(e) => setPaxForm({ ...paxForm, mobile: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddPax(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg vtt-search-gradient text-white text-sm font-bold cursor-pointer"
                >
                  Save Passenger
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
