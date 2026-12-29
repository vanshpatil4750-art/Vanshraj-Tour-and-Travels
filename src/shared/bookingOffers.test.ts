import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FREE_CANCELLATION_PER_BERTH,
  TRIP_ASSURANCE_PER_BERTH,
  computeFareBreakdown,
  sanitizePaymentMethod,
} from './bookingOffers.ts';

test('FIRST coupon applies 10% capped at ₹150 on first booking only', () => {
  const firstSmall = computeFareBreakdown({
    baseFare: 1000,
    berthCount: 1,
    operatorName: 'Vanshraj Express',
    couponCode: 'first',
    isFirstBooking: true,
  });
  assert.equal(firstSmall.appliedCoupon, 'FIRST');
  assert.equal(firstSmall.discountAmount, 100);
  assert.equal(firstSmall.totalFare, 900);

  const firstLarge = computeFareBreakdown({
    baseFare: 2500,
    berthCount: 2,
    operatorName: 'Vanshraj Express',
    couponCode: 'FIRST',
    isFirstBooking: true,
  });
  assert.equal(firstLarge.discountAmount, 150);
  assert.equal(firstLarge.totalFare, 2350);

  const repeat = computeFareBreakdown({
    baseFare: 1200,
    berthCount: 1,
    operatorName: 'Vanshraj Express',
    couponCode: 'FIRST',
    isFirstBooking: false,
  });
  assert.equal(repeat.appliedCoupon, undefined);
  assert.equal(repeat.discountAmount, 0);
  assert.match(repeat.couponError || '', /first booking/i);
});

test('VANSH100 enforces minimum fare ₹900', () => {
  const rejected = computeFareBreakdown({
    baseFare: 850,
    berthCount: 1,
    operatorName: 'Vanshraj Express',
    couponCode: 'VANSH100',
  });
  assert.equal(rejected.discountAmount, 0);
  assert.match(rejected.couponError || '', /900/);

  const applied = computeFareBreakdown({
    baseFare: 900,
    berthCount: 1,
    operatorName: 'Vanshraj Express',
    couponCode: 'VANSH100',
  });
  assert.equal(applied.appliedCoupon, 'VANSH100');
  assert.equal(applied.discountAmount, 100);
  assert.equal(applied.totalFare, 800);
});

test('GROUP150 requires at least 2 berths and ₹1000 fare', () => {
  const singleBerth = computeFareBreakdown({
    baseFare: 1400,
    berthCount: 1,
    operatorName: 'Vanshraj Express',
    couponCode: 'GROUP150',
  });
  assert.equal(singleBerth.discountAmount, 0);
  assert.match(singleBerth.couponError || '', /2 sleeper berths/i);

  const twoBerths = computeFareBreakdown({
    baseFare: 1600,
    berthCount: 2,
    operatorName: 'Vanshraj Express',
    couponCode: 'GROUP150',
  });
  assert.equal(twoBerths.appliedCoupon, 'GROUP150');
  assert.equal(twoBerths.discountAmount, 150);
  assert.equal(twoBerths.totalFare, 1450);
});

test('JOGESHWARI3 applies only to Jogeshwari Travels coaches', () => {
  const other = computeFareBreakdown({
    baseFare: 1000,
    berthCount: 1,
    operatorName: 'Vanshraj Luxury Line',
    couponCode: 'JOGESHWARI3',
  });
  assert.equal(other.discountAmount, 0);
  assert.match(other.couponError || '', /Jogeshwari/i);

  const jogeshwari = computeFareBreakdown({
    baseFare: 1000,
    berthCount: 1,
    operatorName: 'Jogeshwari Travels',
    couponCode: 'JOGESHWARI3',
  });
  assert.equal(jogeshwari.appliedCoupon, 'JOGESHWARI3');
  assert.equal(jogeshwari.discountAmount, 120);
  assert.equal(jogeshwari.totalFare, 880);
});

test('Add-on fees multiply by berth count and invalid coupon returns error', () => {
  const res = computeFareBreakdown({
    baseFare: 1200,
    berthCount: 3,
    operatorName: 'Vanshraj Express',
    couponCode: 'BADCODE',
    freeCancellation: true,
    tripAssurance: true,
  });
  assert.equal(res.appliedCoupon, undefined);
  assert.match(res.couponError || '', /not valid/i);
  assert.equal(res.freeCancellationFee, 3 * FREE_CANCELLATION_PER_BERTH);
  assert.equal(res.tripAssuranceFee, 3 * TRIP_ASSURANCE_PER_BERTH);
  assert.equal(res.addonTotal, 3 * (FREE_CANCELLATION_PER_BERTH + TRIP_ASSURANCE_PER_BERTH));
  assert.equal(res.totalFare, 1200 + res.addonTotal);
});

test('Minimum payable fare clamp and sanitizePaymentMethod', () => {
  const clamped = computeFareBreakdown({
    baseFare: 50,
    berthCount: 1,
    operatorName: 'Vanshraj Express',
  });
  assert.equal(clamped.totalFare, 100);
  assert.equal(sanitizePaymentMethod('card'), 'card');
  assert.equal(sanitizePaymentMethod('netbanking'), 'netbanking');
  assert.equal(sanitizePaymentMethod('boarding'), 'boarding');
  assert.equal(sanitizePaymentMethod('crypto'), 'upi');
});
