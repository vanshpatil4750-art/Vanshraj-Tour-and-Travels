import { isJogeshwariCoach } from './loyaltyHelpers.ts';
import type { PaymentMethod } from './types.ts';

export interface CouponOffer {
  code: string;
  title: string;
  description: string;
  minFare: number;
  minBerths?: number;
  jogeshwariOnly?: boolean;
  firstBookingOnly?: boolean;
}

export const FREE_CANCELLATION_PER_BERTH = 49;
export const TRIP_ASSURANCE_PER_BERTH = 29;

export const BOOKING_COUPONS: CouponOffer[] = [
  {
    code: 'FIRST',
    title: 'First Ride Offer',
    description: '10% off up to ₹150 on your first sleeper booking',
    minFare: 400,
    firstBookingOnly: true,
  },
  {
    code: 'VANSH100',
    title: 'Flat ₹100 Off',
    description: 'Save ₹100 on any sleeper ticket worth ₹900 or more',
    minFare: 900,
  },
  {
    code: 'GROUP150',
    title: 'Group Travel Saver',
    description: 'Flat ₹150 off when booking 2 or more sleeper berths',
    minFare: 1000,
    minBerths: 2,
  },
  {
    code: 'JOGESHWARI3',
    title: 'Jogeshwari 3+1 Perk',
    description: 'Flat ₹120 off on Coach #9 Jogeshwari Travels bookings',
    minFare: 600,
    jogeshwariOnly: true,
  },
];

export const PAYMENT_METHOD_OPTIONS: {
  id: PaymentMethod;
  label: string;
  subtitle: string;
}[] = [
  { id: 'upi', label: 'UPI (GPay / PhonePe / Paytm)', subtitle: 'Instant confirmation · zero fee' },
  { id: 'card', label: 'Debit / Credit Card', subtitle: 'Visa, Mastercard, RuPay' },
  { id: 'netbanking', label: 'Net Banking', subtitle: 'All major Indian banks' },
  { id: 'boarding', label: 'Pay at Boarding Point', subtitle: 'Reserve berth now, pay conductor' },
];

export interface FareComputationInput {
  baseFare: number;
  berthCount: number;
  operatorName: string;
  couponCode?: string;
  freeCancellation?: boolean;
  tripAssurance?: boolean;
  isFirstBooking?: boolean;
}

export interface FareComputationResult {
  baseFare: number;
  discountAmount: number;
  appliedCoupon?: string;
  couponError?: string;
  freeCancellationFee: number;
  tripAssuranceFee: number;
  addonTotal: number;
  totalFare: number;
}

export function computeFareBreakdown({
  baseFare,
  berthCount,
  operatorName,
  couponCode,
  freeCancellation = false,
  tripAssurance = false,
  isFirstBooking = true,
}: FareComputationInput): FareComputationResult {
  const safeBase = Math.max(0, Math.round(Number(baseFare) || 0));
  const safeBerths = Math.max(1, Math.floor(Number(berthCount) || 1));
  const freeCancellationFee = freeCancellation ? safeBerths * FREE_CANCELLATION_PER_BERTH : 0;
  const tripAssuranceFee = tripAssurance ? safeBerths * TRIP_ASSURANCE_PER_BERTH : 0;
  const addonTotal = freeCancellationFee + tripAssuranceFee;

  const cleanedCode = String(couponCode || '').trim().toUpperCase();
  let discountAmount = 0;
  let appliedCoupon: string | undefined;
  let couponError: string | undefined;

  if (cleanedCode) {
    const offer = BOOKING_COUPONS.find((c) => c.code === cleanedCode);
    if (!offer) {
      couponError = `Coupon "${cleanedCode}" is not valid.`;
    } else if (safeBase < offer.minFare) {
      couponError = `${offer.code} requires a minimum fare of ₹${offer.minFare}.`;
    } else if (offer.minBerths && safeBerths < offer.minBerths) {
      couponError = `${offer.code} requires at least ${offer.minBerths} sleeper berths.`;
    } else if (offer.jogeshwariOnly && !isJogeshwariCoach(operatorName)) {
      couponError = `${offer.code} applies only to Jogeshwari Travels (Coach #9).`;
    } else if (offer.firstBookingOnly && !isFirstBooking) {
      couponError = `${offer.code} is valid only on your first booking.`;
    } else {
      appliedCoupon = offer.code;
      if (offer.code === 'FIRST') {
        discountAmount = Math.min(150, Math.round(safeBase * 0.1));
      } else if (offer.code === 'VANSH100') {
        discountAmount = 100;
      } else if (offer.code === 'GROUP150') {
        discountAmount = 150;
      } else if (offer.code === 'JOGESHWARI3') {
        discountAmount = 120;
      }
    }
  }

  discountAmount = Math.min(discountAmount, Math.max(0, safeBase - 100));
  const totalFare = Math.max(100, safeBase - discountAmount + addonTotal);

  return {
    baseFare: safeBase,
    discountAmount,
    appliedCoupon,
    couponError,
    freeCancellationFee,
    tripAssuranceFee,
    addonTotal,
    totalFare,
  };
}

export function sanitizePaymentMethod(value: unknown): PaymentMethod {
  if (value === 'card' || value === 'netbanking' || value === 'boarding') return value;
  return 'upi';
}
