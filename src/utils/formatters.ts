import type { BookingRecord } from '../shared/types';

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function formatReadableDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const VANSHRAJ_WHATSAPP_NUMBER = '918668443522';
export const VANSHRAJ_WHATSAPP_DISPLAY = '+91 8668443522';
export const VANSHRAJ_SITE_URL = 'https://vanshraj-tours-travels-4750.ai.studio';

function formatMonthDateYear(iso: string): string {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function buildLiveTrackingUrl(booking: BookingRecord): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : VANSHRAJ_SITE_URL;
  return `${origin}/?pnr=${encodeURIComponent(booking.pnr)}&track=live`;
}

export function buildTicketSummaryText(booking: BookingRecord): string {
  const primaryName = booking.passengers[0]?.fullName || 'Passenger';
  const passengerNames = booking.passengers
    .map((p) => `${p.fullName} (${p.age}/${p.gender[0]})`)
    .join(', ');
  const seatNumbers = booking.passengers.map((p) => p.berthCode).join(', ');
  const journeyDateLong = formatMonthDateYear(booking.journeyDate);
  const boardingTime = booking.boardingTime || booking.departureTime;
  const boardingAddress = `${booking.boardingPoint}, ${booking.fromCity}`;
  const liveTrackingUrl = buildLiveTrackingUrl(booking);

  return [
    `Dear *${primaryName}*,`,
    '',
    `Your bus booking from *${booking.fromCity}* to *${booking.toCity}* is confirmed with *${booking.operatorName}* for *${journeyDateLong}* at *${boardingTime}*`,
    '',
    '*Here are the details*📝:',
    '',
    `*Ticket No.*: ${booking.pnr}`,
    `*Passenger(s)*: ${passengerNames}`,
    `*PNR*: ${booking.pnr}`,
    `*Seat Number(s)*: ${seatNumbers}`,
    `*Boarding point*: ${booking.boardingPoint}`,
    `*Address*: ${boardingAddress}`,
    `*Boarding point contact*: ${VANSHRAJ_WHATSAPP_DISPLAY}`,
    '',
    `*For any queries, contact Vanshraj Tour and Travels Support*😇: ${VANSHRAJ_WHATSAPP_DISPLAY}`,
    `Live Tracking: ${liveTrackingUrl}`,
    VANSHRAJ_SITE_URL,
    '-',
    'This M-ticket can be used as proof of your booking. By not printing the ticket, you make the world a greener place!',
    '',
    '*Team Vanshraj Tours and Travels*',
  ].join('\n');
}

export function buildWhatsAppUrl(booking: BookingRecord): string {
  const text = encodeURIComponent(buildTicketSummaryText(booking));
  return `https://wa.me/${VANSHRAJ_WHATSAPP_NUMBER}?text=${text}`;
}

export function buildPassengerWhatsAppUrl(booking: BookingRecord): string {
  const text = encodeURIComponent(buildTicketSummaryText(booking));
  const rawDigits = `${booking.countryCode}${booking.mobile}`.replace(/[^\d]/g, '');
  if (rawDigits.length >= 10) {
    return `https://wa.me/${rawDigits}?text=${text}`;
  }
  return `https://wa.me/?text=${text}`;
}

export function buildTrackingDetailsText(booking: BookingRecord): string {
  const primaryName = booking.passengers[0]?.fullName || 'Passenger';
  return [
    `Dear ${primaryName}, please see below the *tracking details* for your upcoming trip from ${booking.fromCity} to ${booking.toCity}`,
    '',
    `*Bus No.*-${booking.coachNumber}`,
    `*Driver Contact Details*-${VANSHRAJ_WHATSAPP_DISPLAY}`,
    `*Boarding point contact* -${VANSHRAJ_WHATSAPP_DISPLAY}`,
    '',
    `You can track the bus at ${VANSHRAJ_SITE_URL}`,
    '',
    '*Team Vanshraj Tours and Travels*',
  ].join('\n');
}

export function buildTrackingWhatsAppUrl(booking: BookingRecord): string {
  const text = encodeURIComponent(buildTrackingDetailsText(booking));
  return `https://wa.me/${VANSHRAJ_WHATSAPP_NUMBER}?text=${text}`;
}

export function normalizePhoneDigits(mobile: string | undefined, countryCode = '+91'): string {
  if (!mobile) return '';
  const digits = mobile.replace(/[^\d]/g, '');
  if (digits.length < 10) return '';
  if (digits.length === 10) {
    const cc = countryCode.replace(/[^\d]/g, '') || '91';
    return `${cc}${digits}`;
  }
  return digits.slice(0, 15);
}

export function buildCallUrl(mobile: string | undefined, countryCode = '+91'): string {
  const digits = normalizePhoneDigits(mobile, countryCode);
  return digits ? `tel:+${digits}` : '';
}

export function buildSupportCallUrl(): string {
  return `tel:+${VANSHRAJ_WHATSAPP_NUMBER}`;
}

export function buildSupportWhatsAppUrl(message?: string): string {
  const text =
    message ||
    'Hello Vanshraj Tours & Travels, I need help with my bus booking and journey details.';
  return `https://wa.me/${VANSHRAJ_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

export function buildDirectWhatsAppUrl(
  mobile: string | undefined,
  message: string,
  countryCode = '+91'
): string {
  const digits = normalizePhoneDigits(mobile, countryCode);
  const encoded = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildManifestWhatsAppUrl(input: {
  passengerName: string;
  berthCode: string;
  mobile?: string;
  journeyDate?: string;
  coachCode?: string;
  operatorName?: string;
  coachNumber?: string;
  fromCity?: string;
  toCity?: string;
  departureTime?: string;
}): string {
  const lines = [
    `Hello *${input.passengerName}*,`,
    '',
    `This is a reminder from *Vanshraj Tours & Travels* regarding your sleeper bus journey:`,
    input.operatorName
      ? `*Bus*: ${input.coachCode ? `${input.coachCode} · ` : ''}${input.operatorName}${input.coachNumber ? ` (${input.coachNumber})` : ''}`
      : '',
    input.fromCity && input.toCity ? `*Route*: ${input.fromCity} → ${input.toCity}` : '',
    input.journeyDate ? `*Date*: ${formatReadableDate(input.journeyDate)}` : '',
    input.departureTime ? `*Departure*: ${input.departureTime}` : '',
    `*Berth*: ${input.berthCode}`,
    '',
    `Please report 20 minutes before departure. Support: ${VANSHRAJ_WHATSAPP_DISPLAY}`,
    '— Team Vanshraj Tours & Travels',
  ].filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''));
  return buildDirectWhatsAppUrl(input.mobile, lines.join('\n'));
}

export function buildLoyaltyWhatsAppUrl(input: {
  passengerName: string;
  mobile?: string;
  paidTrips: number;
  freeTripsEarned: number;
  berthCode?: string;
}): string {
  const remaining =
    input.paidTrips > 0 && input.paidTrips % 3 === 0 ? 0 : 3 - (input.paidTrips % 3);
  const statusLine =
    input.freeTripsEarned > 0
      ? `You have *${input.freeTripsEarned} FREE berth(s)* unlocked on Jogeshwari Travels!`
      : `You have completed *${input.paidTrips} paid trip(s)* (${remaining} more to unlock 1 FREE berth).`;
  const text = [
    `Hello *${input.passengerName}*,`,
    '',
    `Update on your *Jogeshwari Travels 3+1 Loyalty Offer*${input.berthCode ? ` (Berth ${input.berthCode})` : ''}:`,
    statusLine,
    '',
    `For booking or help, call/WhatsApp: ${VANSHRAJ_WHATSAPP_DISPLAY}`,
    '— Team Vanshraj Tours & Travels',
  ].join('\n');
  return buildDirectWhatsAppUrl(input.mobile, text);
}

export function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      reject(new Error('Please select a JPG, PNG, or WEBP image file.'));
      return;
    }
    if (file.size > 3.5 * 1024 * 1024) {
      reject(new Error('Image size must be under 3.5 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

export function safeCsvCell(value: string | number | undefined | null): string {
  const raw = String(value ?? '');
  const trimmed = raw.replace(/\r?\n/g, ' ');
  // Guard against spreadsheet formula injection
  const guarded = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${guarded.replace(/"/g, '""')}"`;
}
