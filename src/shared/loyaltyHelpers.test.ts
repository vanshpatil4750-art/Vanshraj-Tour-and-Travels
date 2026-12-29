import assert from 'node:assert/strict';
import test from 'node:test';
import { buildInitialFleet } from './fleetSeed.ts';
import { buildInitialManifestMap } from './preloadedManifests.ts';
import {
  buildJogeshwariLoyaltyEntries,
  formatJogeshwariOfferStatus,
  getManifestLoyaltyKey,
  isJogeshwariCoach,
} from './loyaltyHelpers.ts';

test('isJogeshwariCoach matches only Jogeshwari Travels operators', () => {
  assert.equal(isJogeshwariCoach('Jogeshwari Travels'), true);
  assert.equal(isJogeshwariCoach('jogeshwari sleeper'), true);
  assert.equal(isJogeshwariCoach('Vanshraj Travels'), false);
  assert.equal(isJogeshwariCoach(undefined), false);
});

test('formatJogeshwariOfferStatus computes 3+1 rewards accurately', () => {
  assert.equal(formatJogeshwariOfferStatus(1).freeTripsEarned, 0);
  assert.equal(formatJogeshwariOfferStatus(1).tripsToFreeBerth, 2);
  assert.match(formatJogeshwariOfferStatus(2).offerStatus, /1 more trip/);
  assert.equal(formatJogeshwariOfferStatus(3).freeTripsEarned, 1);
  assert.equal(formatJogeshwariOfferStatus(3).tripsToFreeBerth, 0);
  assert.match(formatJogeshwariOfferStatus(3).offerStatus, /1 Free Berth Ready/);
  assert.equal(formatJogeshwariOfferStatus(6).freeTripsEarned, 2);
});

test('buildJogeshwariLoyaltyEntries syncs all 21 preloaded Coach #9 manifest passengers', () => {
  const coaches = buildInitialFleet();
  const manifests = buildInitialManifestMap('2026-12-20');
  const result = buildJogeshwariLoyaltyEntries({
    coaches,
    manifests,
    bookings: [],
    manualLoyalty: [],
  });

  assert.equal(result.length, 21);
  assert.ok(result.every((item) => item.coachId === 9));
  assert.ok(result.every((item) => isJogeshwariCoach(item.operatorName)));
  assert.ok(result.every((item) => item.paidTrips === 1 && item.freeTripsEarned === 0));
  assert.ok(result.some((item) => item.berthCode === 'L1' && item.passengerName === 'Aabha Ajesh'));
  assert.ok(result.some((item) => item.berthCode === 'U15' && item.passengerName === 'Sarvesha Kolte'));
});

test('buildJogeshwariLoyaltyEntries merges manual updates and excludes non-Jogeshwari bookings', () => {
  const coaches = buildInitialFleet();
  const manifests = buildInitialManifestMap('2026-12-20');
  const l1Key = getManifestLoyaltyKey(9, 'L1');
  const result = buildJogeshwariLoyaltyEntries({
    coaches,
    manifests,
    bookings: [
      {
        id: 'b-other',
        pnr: 'VTT1111',
        coachId: 1,
        coachCode: 'Coach #1',
        operatorName: 'Vanshraj Travels',
        coachNumber: 'MH-12-VT-9601',
        busType: 'AC Sleeper',
        journeyDate: '2026-12-20',
        fromCity: 'Pune',
        toCity: 'Jalgaon',
        departureTime: '09:00 PM',
        arrivalTime: '05:30 AM',
        duration: '8h 30m',
        boardingPoint: 'Wakad',
        boardingTime: '09:00 PM',
        droppingPoint: 'Jalgaon',
        droppingTime: '05:30 AM',
        countryCode: '+91',
        mobile: '9876543210',
        email: 'a@example.com',
        stateOfResidence: 'Maharashtra',
        whatsappUpdates: false,
        passengers: [{ berthCode: 'L2', fullName: 'Other Bus Pax', age: 30, gender: 'Male', fare: 1000 }],
        totalFare: 1000,
        status: 'confirmed',
        createdAt: '2026-12-20T00:00:00.000Z',
      },
      {
        id: 'b-jog',
        pnr: 'VTT9999',
        coachId: 9,
        coachCode: 'Coach #9',
        operatorName: 'Jogeshwari Travels',
        coachNumber: 'MH-12-JT-9609',
        busType: 'AC Sleeper',
        journeyDate: '2026-12-20',
        fromCity: 'Pune',
        toCity: 'Jalgaon',
        departureTime: '09:00 PM',
        arrivalTime: '05:30 AM',
        duration: '8h 30m',
        boardingPoint: 'Wakad',
        boardingTime: '09:00 PM',
        droppingPoint: 'Jalgaon',
        droppingTime: '05:30 AM',
        countryCode: '+91',
        mobile: '9811112222',
        email: 'b@example.com',
        stateOfResidence: 'Maharashtra',
        whatsappUpdates: false,
        passengers: [{ berthCode: 'L2', fullName: 'Jogeshwari Online Pax', age: 28, gender: 'Female', fare: 1100 }],
        totalFare: 1100,
        status: 'confirmed',
        createdAt: '2026-12-20T00:00:00.000Z',
      },
    ],
    manualLoyalty: [
      {
        entryKey: l1Key,
        mobile: '9822223333',
        passengerName: 'Aabha Ajesh',
        coachId: 9,
        operatorName: 'Jogeshwari Travels',
        berthCode: 'L1',
        paidTrips: 3,
        freeTripsEarned: 1,
        lastTripDate: '2026-12-20',
      },
    ],
  });

  // 21 preloaded + 1 new online booking on Coach #9 (other bus excluded)
  assert.equal(result.length, 22);
  assert.equal(result.some((r) => r.passengerName === 'Other Bus Pax'), false);
  const top = result[0];
  assert.equal(top.passengerName, 'Aabha Ajesh');
  assert.equal(top.paidTrips, 3);
  assert.equal(top.freeTripsEarned, 1);
  assert.equal(top.berthCode, 'L1');
  const online = result.find((r) => r.pnr === 'VTT9999');
  assert.ok(online);
  assert.equal(online.passengerName, 'Jogeshwari Online Pax');
  assert.equal(online.source, 'booking');
});
