import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSeedPartnerApplications } from './partnerSeed.ts';

test('buildSeedPartnerApplications generates 25 unique pending partner bus records', () => {
  const apps = buildSeedPartnerApplications();
  assert.equal(apps.length, 25);

  const ids = new Set(apps.map((a) => a.id));
  const refs = new Set(apps.map((a) => a.referenceId));
  const coaches = new Set(apps.map((a) => a.coachNumber));
  assert.equal(ids.size, 25);
  assert.equal(refs.size, 25);
  assert.equal(coaches.size, 25);

  for (const app of apps) {
    assert.equal(app.status, 'pending');
    assert.ok(app.operatorName.length > 3);
    assert.ok(app.contactPerson.length > 2);
    assert.ok(app.fromCity && app.toCity && app.fromCity !== app.toCity);
    assert.ok(app.baseFare >= 600 && app.baseFare <= 2000);
    assert.ok(app.fleetCount >= 1 && app.fleetCount <= 10);
    assert.match(app.bankAccountMasked, /^XXXX XXXX \d{4}$/);
    assert.ok(app.email.endsWith('.example.com'));
    assert.ok(app.boardingPointsText.length > 5);
    assert.ok(app.droppingPointsText.length > 5);
    assert.ok(app.rtoPermitNumber.length > 5);
  }
});
