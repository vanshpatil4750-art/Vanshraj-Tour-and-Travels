import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCancellationSlabsFromPolicy,
  isSafeHttpUrl,
  isValidAttachmentDataUrl,
  isValidLogoDataUrl,
  maskAccountNumber,
  parseStopList,
  sanitizePortals,
  validatePartnerApplication,
} from './partnerValidation';

const validPayload = {
  operatorName: 'Sahyadri Luxury Sleeper',
  contactPerson: 'Rajesh Patil',
  contactCity: 'Pune',
  mobile: '9822334455',
  email: 'ops@sahyadritravels.in',
  fleetCount: 3,
  coachNumber: 'MH-12-VT-9971',
  acType: 'AC Sleeper' as const,
  busType: 'Volvo 9600 SLX Multi-Axle AC Sleeper (2+1)',
  fromCity: 'Pune',
  toCity: 'Nagpur',
  departureTime: '08:30 PM',
  arrivalTime: '07:00 AM',
  duration: '10h 30m',
  baseFare: 1250,
  boardingPointsText: 'Swargate @ 08:30 PM, Viman Nagar @ 09:00 PM',
  droppingPointsText: 'Sitabuldi @ 07:00 AM',
  rtoPermitNumber: 'MH-AITP-2026-4455',
  gstNumber: '27ABCDE1234F1Z5',
  panNumber: 'ABCDE1234F',
  cancellationPolicy: 'Standard',
  bankAccountHolder: 'Sahyadri Luxury Travels Pvt Ltd',
  bankAccountNumber: '50200012345678',
  bankIfsc: 'HDFC0001234',
  integrationMode: 'dashboard' as const,
  portalListings: ['redBus', 'MakeMyTrip', 'UnknownPortal'],
};

test('validates a complete partner application', () => {
  const result = validatePartnerApplication(validPayload);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, {});
});

test('flags invalid mobile, IFSC, fare, and matching cities', () => {
  const result = validatePartnerApplication({
    ...validPayload,
    mobile: '12345',
    toCity: 'Pune',
    baseFare: 150,
    bankIfsc: 'BADIFSC',
    integrationMode: 'gds_api',
    apiBaseUrl: '',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.mobile);
  assert.ok(result.errors.toCity);
  assert.ok(result.errors.baseFare);
  assert.ok(result.errors.bankIfsc);
  assert.ok(result.errors.apiBaseUrl);
});

test('masks bank account numbers and rejects unsafe URL schemes', () => {
  assert.equal(maskAccountNumber('50200012345678'), 'XXXXXXXXXX5678');
  assert.equal(isSafeHttpUrl('https://api.example.com/v1'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
});

test('parses boarding stops with optional @ time suffix', () => {
  const stops = parseStopList('Swargate @ 08:30 PM, Wakad', 'Pune', '09:00 PM');
  assert.equal(stops.length, 2);
  assert.equal(stops[0].name, 'Swargate');
  assert.equal(stops[0].time, '08:30 PM');
  assert.equal(stops[1].name, 'Wakad');
  assert.equal(stops[1].time, '09:00 PM');
});

test('filters portal allowlist and builds cancellation slabs', () => {
  assert.deepEqual(sanitizePortals(['redBus', 'Invalid', 'Paytm', 'redBus']), ['redBus', 'Paytm']);
  const flexible = buildCancellationSlabsFromPolicy('Flexible cancellation');
  assert.equal(flexible[0].refund, '95% Refund');
  const strict = buildCancellationSlabsFromPolicy('Strict policy');
  assert.equal(strict[2].refund, '0% Refund');
});

test('validates safe attachment and logo data URLs', () => {
  assert.equal(isValidLogoDataUrl('data:image/png;base64,AAAA'), true);
  assert.equal(isValidLogoDataUrl('data:image/svg+xml;base64,AAAA'), false);
  assert.equal(isValidAttachmentDataUrl('data:application/pdf;base64,JVBERi0='), true);
  assert.equal(isValidAttachmentDataUrl('data:text/html;base64,PHNjcmlwdD4='), false);
});

test('rejects invalid fleet count and missing contact city', () => {
  const result = validatePartnerApplication({
    ...validPayload,
    contactCity: '',
    fleetCount: 0,
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.contactCity);
  assert.ok(result.errors.fleetCount);
});
