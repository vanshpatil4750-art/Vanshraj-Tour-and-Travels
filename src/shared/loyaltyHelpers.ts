import type {
  BookingRecord,
  CoachRecord,
  LoyaltyRecord,
  ManifestPassenger,
} from './types.ts';

export function isJogeshwariCoach(operatorName?: string): boolean {
  return (operatorName || '').toLowerCase().includes('jogeshwari');
}

export function normalizeLoyaltyMobile(value?: string): string {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits;
}

export function formatJogeshwariOfferStatus(paidTrips: number): {
  freeTripsEarned: number;
  tripsToFreeBerth: number;
  offerStatus: string;
} {
  const safeTrips = Math.max(0, Math.floor(Number(paidTrips) || 0));
  const freeTripsEarned = Math.floor(safeTrips / 3);
  const remainder = safeTrips % 3;
  const tripsToFreeBerth = safeTrips > 0 && remainder === 0 ? 0 : 3 - remainder;

  if (freeTripsEarned > 0) {
    const label = `${freeTripsEarned} Free Berth${freeTripsEarned > 1 ? 's' : ''} Ready`;
    return {
      freeTripsEarned,
      tripsToFreeBerth,
      offerStatus:
        remainder === 0
          ? `3+1 Offer: ${label}`
          : `3+1 Offer: ${label} · ${3 - remainder} to next`,
    };
  }

  return {
    freeTripsEarned: 0,
    tripsToFreeBerth,
    offerStatus: `3+1 Offer: ${tripsToFreeBerth} more trip${tripsToFreeBerth === 1 ? '' : 's'} to 1 Free Berth`,
  };
}

export function getManifestLoyaltyKey(coachId: number, berthCode: string): string {
  return `MANIFEST-C${coachId}-${berthCode.toUpperCase()}`;
}

export interface BuildJogeshwariLoyaltyInput {
  coaches: CoachRecord[];
  manifests: Record<number, ManifestPassenger[]>;
  bookings: BookingRecord[];
  manualLoyalty: LoyaltyRecord[];
}

function berthSortValue(berthCode?: string): number {
  if (!berthCode) return 9999;
  const deckWeight = berthCode.toUpperCase().startsWith('L') ? 0 : 100;
  const num = parseInt(berthCode.slice(1), 10);
  return deckWeight + (Number.isFinite(num) ? num : 99);
}

/**
 * Combines persisted Jogeshwari loyalty entries with every passenger on
 * Jogeshwari Travels coach manifests (Coach #9) and confirmed bookings so
 * all booked manifest ticket holders have visible 3+1 offer details.
 */
export function buildJogeshwariLoyaltyEntries({
  coaches,
  manifests,
  bookings,
  manualLoyalty,
}: BuildJogeshwariLoyaltyInput): LoyaltyRecord[] {
  const jogeshwariCoaches = coaches.filter((c) => isJogeshwariCoach(c.operatorName));
  const jogeshwariIds = new Set(jogeshwariCoaches.map((c) => c.id));
  const defaultCoach = jogeshwariCoaches[0];
  const defaultCoachId = defaultCoach?.id ?? 9;
  const defaultOperatorName = defaultCoach?.operatorName ?? 'Jogeshwari Travels';

  const resultMap = new Map<string, LoyaltyRecord>();
  const mobileToKey = new Map<string, string>();
  const nameToKey = new Map<string, string>();

  // 1. Seed persisted manual / booking loyalty records
  for (const record of manualLoyalty || []) {
    if (record.operatorName && !isJogeshwariCoach(record.operatorName)) continue;
    const normMobile = normalizeLoyaltyMobile(record.mobile);
    const key = record.entryKey || (normMobile.length >= 7 ? `MOB-${normMobile}` : `MANUAL-${record.passengerName.toLowerCase()}`);
    const offer = formatJogeshwariOfferStatus(record.paidTrips);
    const enriched: LoyaltyRecord = {
      ...record,
      entryKey: key,
      mobile: normMobile.length >= 7 ? normMobile : record.mobile || '',
      coachId: record.coachId ?? defaultCoachId,
      operatorName: record.operatorName || defaultOperatorName,
      paidTrips: Math.max(0, Math.floor(record.paidTrips || 0)),
      freeTripsEarned: offer.freeTripsEarned,
      offerStatus: offer.offerStatus,
      source: record.source || 'manual',
    };
    resultMap.set(key, enriched);
    if (normMobile.length >= 7) {
      mobileToKey.set(normMobile, key);
    }
    if (enriched.passengerName) {
      nameToKey.set(enriched.passengerName.trim().toLowerCase(), key);
    }
  }

  // 2. Enrich from confirmed Jogeshwari bookings (by mobile or PNR)
  for (const booking of bookings || []) {
    if (booking.status !== 'confirmed') continue;
    if (!jogeshwariIds.has(booking.coachId) && !isJogeshwariCoach(booking.operatorName)) continue;

    const normMobile = normalizeLoyaltyMobile(booking.mobile);
    const firstPax = booking.passengers[0];
    const existingKey = normMobile.length >= 7 ? mobileToKey.get(normMobile) : undefined;
    const key = existingKey || (normMobile.length >= 7 ? `MOB-${normMobile}` : `BKG-${booking.pnr}`);

    const berthSummary = booking.passengers.map((p) => p.berthCode).join(', ');
    if (resultMap.has(key)) {
      const existing = resultMap.get(key)!;
      existing.pnr = existing.pnr || booking.pnr;
      existing.berthCode = existing.berthCode || berthSummary;
      existing.age = existing.age ?? firstPax?.age;
      existing.gender = existing.gender || firstPax?.gender;
      existing.source = existing.source === 'manual' ? 'manual' : 'booking';
      if (!existing.lastTripDate || booking.journeyDate > existing.lastTripDate) {
        existing.lastTripDate = booking.journeyDate;
      }
      existing.notes = existing.notes || `Booked PNR ${booking.pnr} (${berthSummary})`;
    } else {
      const offer = formatJogeshwariOfferStatus(1);
      const entry: LoyaltyRecord = {
        entryKey: key,
        mobile: normMobile,
        passengerName: firstPax?.fullName || 'Guest Passenger',
        coachId: booking.coachId,
        operatorName: booking.operatorName || defaultOperatorName,
        berthCode: berthSummary,
        pnr: booking.pnr,
        age: firstPax?.age,
        gender: firstPax?.gender,
        source: 'booking',
        paidTrips: 1,
        freeTripsEarned: offer.freeTripsEarned,
        offerStatus: offer.offerStatus,
        lastTripDate: booking.journeyDate,
        notes: `Online Booking PNR ${booking.pnr} (${berthSummary})`,
      };
      resultMap.set(key, entry);
      if (normMobile.length >= 7) {
        mobileToKey.set(normMobile, key);
      }
    }
  }

  // 3. Include every passenger from Jogeshwari Travels manifests (preloaded, booking, manual)
  for (const coach of jogeshwariCoaches) {
    const manifestList = manifests[coach.id] || [];
    for (const pax of manifestList) {
      const normMobile = normalizeLoyaltyMobile(pax.mobile);
      const manifestKey = getManifestLoyaltyKey(coach.id, pax.berthCode);

      let matchedKey: string | undefined;
      if (resultMap.has(manifestKey)) {
        matchedKey = manifestKey;
      } else if (normMobile.length >= 7 && mobileToKey.has(normMobile)) {
        matchedKey = mobileToKey.get(normMobile);
      } else if (pax.pnr) {
        for (const [k, existing] of resultMap.entries()) {
          if (existing.pnr === pax.pnr) {
            matchedKey = k;
            break;
          }
        }
      } else {
        const nameKey = pax.passengerName.trim().toLowerCase();
        if (nameToKey.has(nameKey) && resultMap.get(nameToKey.get(nameKey)!)?.source === 'manual') {
          matchedKey = nameToKey.get(nameKey);
        }
      }

      if (matchedKey && resultMap.has(matchedKey)) {
        const existing = resultMap.get(matchedKey)!;
        existing.berthCode = existing.berthCode || pax.berthCode;
        existing.pnr = existing.pnr || pax.pnr;
        existing.age = existing.age ?? pax.age;
        existing.gender = existing.gender || pax.gender;
        existing.attendance = pax.attendance;
        existing.coachId = existing.coachId ?? coach.id;
        existing.operatorName = existing.operatorName || coach.operatorName;
        if (!existing.lastTripDate && pax.journeyDate) {
          existing.lastTripDate = pax.journeyDate;
        }
      } else {
        const offer = formatJogeshwariOfferStatus(1);
        resultMap.set(manifestKey, {
          entryKey: manifestKey,
          mobile: normMobile.length >= 7 ? normMobile : '',
          passengerName: pax.passengerName,
          coachId: coach.id,
          operatorName: coach.operatorName,
          berthCode: pax.berthCode,
          pnr: pax.pnr,
          age: pax.age,
          gender: pax.gender,
          attendance: pax.attendance,
          source: pax.source,
          paidTrips: 1,
          freeTripsEarned: offer.freeTripsEarned,
          offerStatus: offer.offerStatus,
          lastTripDate: pax.journeyDate,
          notes:
            pax.source === 'preloaded'
              ? `Manifest passenger · ${coach.coachCode} berth ${pax.berthCode} · 3+1 enrolled`
              : pax.pnr
                ? `Booked via PNR ${pax.pnr} · ${coach.coachCode} berth ${pax.berthCode}`
                : `Added to manifest · ${coach.coachCode} berth ${pax.berthCode}`,
        });
      }
    }
  }

  return Array.from(resultMap.values()).sort((a, b) => {
    if (b.freeTripsEarned !== a.freeTripsEarned) {
      return b.freeTripsEarned - a.freeTripsEarned;
    }
    if (b.paidTrips !== a.paidTrips) {
      return b.paidTrips - a.paidTrips;
    }
    return berthSortValue(a.berthCode) - berthSortValue(b.berthCode);
  });
}
