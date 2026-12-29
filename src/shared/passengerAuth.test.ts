import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyTicketBucket,
  doesBookingBelongToPassenger,
  filterTicketsByBucket,
  isValidPassengerEmail,
  isValidPassengerMobile,
  isValidPassengerPin,
  normalizePassengerMobile,
} from './passengerAuth.ts';
import type { BookingRecord } from './types.ts';

function makeBooking(overrides: Partial<BookingRecord> = {}): BookingRecord {
  return {
    id: 'bk-test-1',
    pnr: 'VTT-ABC123',
    coachId: 1,
    coachCode: 'C1',
    operatorName: 'Vanshraj Travels',
    coachNumber: 'MH-12-VT-0001',
    busType: 'AC Sleeper',
    journeyDate: '2026-12-25',
    fromCity: 'Pune',
    toCity: 'Jalgaon',
    departureTime: '21:30',
    arrivalTime: '06:00',
    duration: '8h 30m',
    boardingPoint: 'Swargate',
    boardingTime: '21:30',
    droppingPoint: 'Jalgaon Bus Stand',
    droppingTime: '06:00',
    countryCode: '+91',
    mobile: '9876543210',
    email: 'rider@example.com',
    stateOfResidence: 'Maharashtra',
    whatsappUpdates: true,
    passengers: [{ berthCode: 'L1', fullName: 'Aarav', age: 28, gender: 'Male', fare: 900 }],
    totalFare: 900,
    status: 'confirmed',
    createdAt: '2026-12-20T05:00:00.000Z',
    ...overrides,
  };
}

test('normalizes and validates Indian mobile numbers, PINs, and emails', () => {
  assert.equal(normalizePassengerMobile('+91 98765-43210'), '9876543210');
  assert.equal(isValidPassengerMobile('+91 9876543210'), true);
  assert.equal(isValidPassengerMobile('5123456789'), false);
  assert.equal(isValidPassengerMobile('98765'), false);

  assert.equal(isValidPassengerPin('4750'), true);
  assert.equal(isValidPassengerPin('123456'), true);
  assert.equal(isValidPassengerPin('123'), false);
  assert.equal(isValidPassengerPin('abcd'), false);

  assert.equal(isValidPassengerEmail('user@gmail.com'), true);
  assert.equal(isValidPassengerEmail('bad-email'), false);
});

test('doesBookingBelongToPassenger matches by uid, email, or mobile only', () => {
  const pax = { uid: 'u-1', email: 'me@example.com', mobile: '9876543210' };

  assert.equal(
    doesBookingBelongToPassenger({ passengerUid: 'u-1', email: 'x@y.com', mobile: '9000000000' }, pax),
    true
  );
  assert.equal(
    doesBookingBelongToPassenger({ passengerUid: undefined, email: 'ME@EXAMPLE.COM', mobile: '9000000000' }, pax),
    true
  );
  assert.equal(
    doesBookingBelongToPassenger({ passengerUid: undefined, email: 'other@y.com', mobile: '+91 98765 43210' }, pax),
    true
  );
  assert.equal(
    doesBookingBelongToPassenger({ passengerUid: 'u-2', email: 'other@y.com', mobile: '9111111111' }, pax),
    false
  );
});

test('classifyTicketBucket and filterTicketsByBucket group and sort newest first', () => {
  const today = '2026-12-20';
  const upcomingOld = makeBooking({ pnr: 'VTT-UP1', journeyDate: '2026-12-21', createdAt: '2026-12-18T10:00:00Z' });
  const upcomingNew = makeBooking({ pnr: 'VTT-UP2', journeyDate: '2026-12-20', createdAt: '2026-12-19T10:00:00Z' });
  const completed = makeBooking({ pnr: 'VTT-DONE', journeyDate: '2026-12-15' });
  const cancelled = makeBooking({ pnr: 'VTT-CAN', journeyDate: '2026-12-25', status: 'cancelled' });

  assert.equal(classifyTicketBucket(upcomingNew, today), 'upcoming');
  assert.equal(classifyTicketBucket(completed, today), 'completed');
  assert.equal(classifyTicketBucket(cancelled, today), 'cancelled');

  const all = [upcomingOld, completed, cancelled, upcomingNew];
  assert.deepEqual(filterTicketsByBucket(all, 'upcoming', today).map((t) => t.pnr), ['VTT-UP2', 'VTT-UP1']);
  assert.deepEqual(filterTicketsByBucket(all, 'completed', today).map((t) => t.pnr), ['VTT-DONE']);
  assert.deepEqual(filterTicketsByBucket(all, 'cancelled', today).map((t) => t.pnr), ['VTT-CAN']);
});
