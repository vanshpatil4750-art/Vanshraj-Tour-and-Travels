import type { BookingRecord, PassengerProfile } from './types.ts';

export type TicketBucket = 'upcoming' | 'completed' | 'cancelled';

export function normalizePassengerMobile(value?: string): string {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits.slice(-10);
}

export function isValidPassengerMobile(value?: string): boolean {
  const digits = normalizePassengerMobile(value);
  return /^[6-9]\d{9}$/.test(digits);
}

export function isValidPassengerPin(value?: string): boolean {
  const cleaned = String(value || '').trim();
  return /^\d{4,6}$/.test(cleaned);
}

export function isValidPassengerEmail(value?: string): boolean {
  const cleaned = String(value || '').trim().toLowerCase();
  return cleaned.length >= 5 && cleaned.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned);
}

export function doesBookingBelongToPassenger(
  booking: Pick<BookingRecord, 'passengerUid' | 'email' | 'mobile'>,
  passenger: Pick<PassengerProfile, 'uid' | 'email' | 'mobile'>
): boolean {
  if (booking.passengerUid && passenger.uid && booking.passengerUid === passenger.uid) {
    return true;
  }
  const pEmail = String(passenger.email || '').trim().toLowerCase();
  const bEmail = String(booking.email || '').trim().toLowerCase();
  if (pEmail && bEmail && pEmail === bEmail) {
    return true;
  }
  const pMobile = normalizePassengerMobile(passenger.mobile);
  const bMobile = normalizePassengerMobile(booking.mobile);
  if (pMobile.length === 10 && bMobile.length === 10 && pMobile === bMobile) {
    return true;
  }
  return false;
}

export function classifyTicketBucket(
  booking: Pick<BookingRecord, 'status' | 'journeyDate'>,
  todayIso: string
): TicketBucket {
  if (booking.status === 'cancelled') return 'cancelled';
  if (booking.journeyDate && booking.journeyDate < todayIso) return 'completed';
  return 'upcoming';
}

export function filterTicketsByBucket(
  tickets: BookingRecord[],
  bucket: TicketBucket,
  todayIso: string
): BookingRecord[] {
  return tickets
    .filter((t) => classifyTicketBucket(t, todayIso) === bucket)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}
