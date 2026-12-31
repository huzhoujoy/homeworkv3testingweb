import test from 'node:test';
import assert from 'node:assert/strict';
import { MOCK_STOCKS } from '../data/mockStocks';
import {
  buildPulseReplaySnapshots,
  classifyOpportunityQuadrant,
  computeFundamentalPulseScore,
  computeMarketPulseScore,
  getFreshnessTier,
  getPulseColor,
  squarifyTreemap,
} from './pulse';

test('fundamental and market pulse scores stay bounded in [-95, 95]', () => {
  for (const s of MOCK_STOCKS) {
    const f = computeFundamentalPulseScore(s);
    const m = computeMarketPulseScore(s, '30D');
    assert.ok(f >= -95 && f <= 95, `${s.symbol} fundamental=${f}`);
    assert.ok(m >= -95 && m <= 95, `${s.symbol} market=${m}`);
  }
});

test('classifyOpportunityQuadrant maps all four quadrants accurately', () => {
  assert.equal(classifyOpportunityQuadrant(20, -15), 'potential_opportunity');
  assert.equal(classifyOpportunityQuadrant(20, 15), 'positive_resonance');
  assert.equal(classifyOpportunityQuadrant(-20, -15), 'risk_release');
  assert.equal(classifyOpportunityQuadrant(-20, 15), 'potential_risk');
});

test('squarifyTreemap fills full bounding box without overlap or area loss', () => {
  const items = [
    { item: 'A', value: 50 },
    { item: 'B', value: 25 },
    { item: 'C', value: 15 },
    { item: 'D', value: 10 },
  ];
  const rects = squarifyTreemap(items, 0, 0, 100, 100);
  assert.equal(rects.length, 4);
  const sumArea = rects.reduce((acc, r) => acc + r.w * r.h, 0);
  assert.ok(Math.abs(sumArea - 10000) < 0.01, `expected area 10000, got ${sumArea}`);
  for (const r of rects) {
    assert.ok(r.x >= -0.01 && r.y >= -0.01 && r.x + r.w <= 100.01 && r.y + r.h <= 100.01);
  }
});

test('getPulseColor flips semantic direction when switching green_up vs red_up', () => {
  const greenUpPos = getPulseColor(60, 'green_up', true);
  const redUpPos = getPulseColor(60, 'red_up', true);
  assert.notEqual(greenUpPos, redUpPos);
  assert.equal(getPulseColor(60, 'red_up', true), getPulseColor(-60, 'green_up', true));
});

test('buildPulseReplaySnapshots enforces Q3 13F disclosure lag before 2026-11-14', () => {
  const snaps = buildPulseReplaySnapshots(MOCK_STOCKS);
  assert.equal(snaps.length, 7);
  const octSnap = snaps.find((sn) => sn.date === '2026-10-31');
  const novSnap = snaps.find((sn) => sn.date === '2026-11-30');
  assert.ok(octSnap && novSnap);
  assert.equal(octSnap.points['NVDA'].disclosed13FVisible, false);
  assert.equal(octSnap.points['NVDA'].instDeltaQtrPp, 0);
  assert.equal(novSnap.points['NVDA'].disclosed13FVisible, true);
  assert.ok(novSnap.points['NVDA'].instDeltaQtrPp > 0);
});

test('getFreshnessTier returns valid enum tier for every stock', () => {
  const valid = new Set(['fresh_24h', 'recent_3d', 'normal_7d', 'aging_30d', 'old', 'stale']);
  for (const s of MOCK_STOCKS) {
    assert.ok(valid.has(getFreshnessTier(s)));
  }
});
