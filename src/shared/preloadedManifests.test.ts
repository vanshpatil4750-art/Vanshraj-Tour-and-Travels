import assert from 'node:assert/strict';
import test from 'node:test';
import { buildInitialFleet } from './fleetSeed.ts';
import {
  buildInitialManifestMap,
  buildManifestBookingEntries,
  buildManifestPnr,
  parseManifestPnr,
} from './preloadedManifests.ts';
import type { BookingRecord } from './types.ts';

test('all 10 preloaded bus manifests have exact passenger counts (202 total)', () => {
  const manifests = buildInitialManifestMap('2026-12-20');
  const expected: Record<number, number> = {
    1: 26,
    2: 23,
    3: 21,
    4: 27,
    5: 15,
    6: 17,
    7: 19,
    8: 17,
    9: 21,
    10: 16,
  };
  let total = 0;
  for (const [id, count] of Object.entries(expected)) {
    const list = manifests[Number(id)];
    assert.equal(list.length, count, `Coach #${id} manifest count mismatch`);
    total += list.length;
  }
  assert.equal(total, 202);
});

test('manifest PNR round-trips cleanly', () => {
  assert.equal(buildManifestPnr(1, 'L1'), 'MFT-C01-L1');
  assert.equal(buildManifestPnr(10, 'u17'), 'MFT-C10-U17');
  assert.deepEqual(parseManifestPnr('MFT-C09-U15'), { coachId: 9, berthCode: 'U15' });
  assert.equal(parseManifestPnr('VTT-ABC123'), null);
});

test('buildManifestBookingEntries converts all manifest passengers without duplicating live bookings', () => {
  const coaches = buildInitialFleet();
  const manifests = buildInitialManifestMap('2026-12-20');
  manifests[1].push({
    id: 'LIVE-1',
    coachId: 1,
    berthCode: 'L8',
    deck: 'lower',
    passengerName: 'Live Passenger',
    age: 30,
    gender: 'Male',
    pnr: 'VTT-LIVE01',
    journeyDate: '2026-12-20',
    source: 'booking',
    attendance: 'pending',
  });
  const liveBooking: BookingRecord = {
    id: 'b-1',
    pnr: 'VTT-LIVE01',
    coachId: 1,
    coachCode: 'Coach #1',
    operatorName: 'Bhagyalaxmi Travels',
    coachNumber: 'MH-19-CV-1001',
    busType: 'AC Sleeper',
    journeyDate: '2026-12-20',
    fromCity: 'Pune',
    toCity: 'Jalgaon',
    departureTime: '09:00 PM',
    arrivalTime: '05:30 AM',
    duration: '8h 30m',
    boardingPoint: 'Swargate',
    boardingTime: '09:00 PM',
    droppingPoint: 'Jalgaon',
    droppingTime: '05:30 AM',
    countryCode: '+91',
    mobile: '9876543210',
    email: 'test@example.com',
    stateOfResidence: 'Maharashtra',
    whatsappUpdates: false,
    passengers: [{ berthCode: 'L8', fullName: 'Live Passenger', age: 30, gender: 'Male', fare: 1000 }],
    totalFare: 1000,
    status: 'confirmed',
    createdAt: '2026-12-20T00:00:00.000Z',
  };

  const entries = buildManifestBookingEntries({
    coaches,
    manifests,
    bookings: [liveBooking],
  });

  assert.equal(entries.length, 202);
  assert.equal(entries.some((e) => e.pnr === 'VTT-LIVE01'), false);
  assert.equal(entries[0].pnr, 'MFT-C01-L1');
  assert.equal(entries[0].passengers[0].fullName, 'Govind Patil');
  assert.equal(entries[0].recordSource, 'manifest');
  assert.equal(entries[entries.length - 1].pnr, 'MFT-C10-U17');
  assert.equal(entries[entries.length - 1].passengers[0].fullName, 'Janvi Dhere');
});
