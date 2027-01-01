import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MERRILL_SEASONS,
  SOLAR_TERMS,
  describeArcPath,
  describeSectorPath,
  getSeasonProgressAngle,
  getSolarTermAtSeasonProgress,
  getSolarTermByName,
  normalizeXRatios,
  polarPoint,
} from './merrillClock';
import { US_MERRILL_CLOCK_SNAPSHOT } from '../data/mockMerrillClock';

test('SOLAR_TERMS contains all 24 real Chinese solar terms grouped evenly across 4 seasons', () => {
  assert.equal(SOLAR_TERMS.length, 24);
  const uniqueNames = new Set(SOLAR_TERMS.map((t) => t.name));
  assert.equal(uniqueNames.size, 24);

  for (const s of MERRILL_SEASONS) {
    const terms = SOLAR_TERMS.filter((t) => t.season === s.key);
    assert.equal(terms.length, 6, `${s.label} should have 6 solar terms`);
  }

  assert.equal(getSolarTermByName('立春').angleDeg, 270);
  assert.equal(getSolarTermByName('春分').angleDeg, 315);
  assert.equal(getSolarTermByName('立夏').angleDeg, 0);
  assert.equal(getSolarTermByName('夏至').angleDeg, 45);
  assert.equal(getSolarTermByName('立秋').angleDeg, 90);
  assert.equal(getSolarTermByName('秋分').angleDeg, 135);
  assert.equal(getSolarTermByName('立冬').angleDeg, 180);
  assert.equal(getSolarTermByName('冬至').angleDeg, 225);
});

test('US real persisted snapshot matches exact Alpha Ops daily values', () => {
  assert.equal(US_MERRILL_CLOCK_SNAPSHOT.isRealSnapshot, true);
  assert.equal(US_MERRILL_CLOCK_SNAPSHOT.season, 'overheat');
  assert.equal(US_MERRILL_CLOCK_SNAPSHOT.confidence, 66);
  assert.equal(US_MERRILL_CLOCK_SNAPSHOT.dominantBucket, '4');
  assert.equal(US_MERRILL_CLOCK_SNAPSHOT.nextBucket, '3');
  assert.deepEqual(US_MERRILL_CLOCK_SNAPSHOT.xRatios, {
    '1': 0.2,
    '2': 0.3,
    '3': 0.3,
    '4': 0.2,
  });
});

test('normalizeXRatios preserves valid proportions and handles zero totals cleanly', () => {
  const norm = normalizeXRatios({ '1': 0.2, '2': 0.3, '3': 0.3, '4': 0.2 });
  const sum = norm['1'] + norm['2'] + norm['3'] + norm['4'];
  assert.ok(Math.abs(sum - 1) < 1e-9);
  assert.deepEqual(normalizeXRatios({ '1': 0, '2': 0, '3': 0, '4': 0 }), {
    '1': 0,
    '2': 0,
    '3': 0,
    '4': 0,
  });
});

test('polar geometry, season progress angle, and SVG path builders produce valid output', () => {
  const top = polarPoint(200, 200, 100, 0);
  assert.ok(Math.abs(top.x - 200) < 0.01);
  assert.ok(Math.abs(top.y - 100) < 0.01);

  const right = polarPoint(200, 200, 100, 90);
  assert.ok(Math.abs(right.x - 300) < 0.01);
  assert.ok(Math.abs(right.y - 200) < 0.01);

  assert.equal(getSeasonProgressAngle('overheat', 0), 0);
  assert.equal(getSeasonProgressAngle('overheat', 0.5), 45);
  assert.equal(getSolarTermAtSeasonProgress('overheat', 0.02).name, '立夏');
  assert.equal(getSolarTermAtSeasonProgress('overheat', 0.44).name, '芒种');
  assert.equal(getSolarTermAtSeasonProgress('recovery', 0.55).name, '春分');

  assert.match(describeArcPath(200, 200, 100, 0, 90), /^M /);
  assert.match(describeSectorPath(200, 200, 60, 100, 0, 90), /Z$/);
});
