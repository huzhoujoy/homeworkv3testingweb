import assert from 'node:assert/strict';
import test from 'node:test';
import { QUARTERLY_CAPEX_RECORDS } from '../data/mockCapex';
import {
  aggregateSectorCapex,
  fmtYoYPct,
  getCapexBubbleDiameter,
  getCapexColor,
  resolveCapexRecord,
} from './capex';

test('YTD cumulative CapEx converts to standalone single quarter before YoY comparison', () => {
  const smicRaw = QUARTERLY_CAPEX_RECORDS.find((r) => r.symbol === '688981.SH')!;
  const smic = resolveCapexRecord(smicRaw);
  assert.equal(smic.convertedFromYtd, true);
  // Q3 = 9M - 6M: 39600 - 27100 = 12500 vs 43800 - 29400 = 14400
  assert.equal(smic.capexCurrOrigM, 12500);
  assert.equal(smic.capexPrevOrigM, 14400);
  assert.equal(smic.capexDeltaOrigM, -1900);
  assert.ok(smic.capexYoYPct !== null && smic.capexYoYPct < 0);
  const expectedYoY = ((12500 - 14400) / 14400) * 100;
  assert.ok(Math.abs(smic.capexYoYPct - expectedYoY) < 0.02);

  // Q1 standalone from YTD equals raw Q1
  const q1 = resolveCapexRecord({
    symbol: 'TEST',
    name: 'Test Q1',
    market: 'CN',
    currency: 'CNY',
    sector: '测试',
    reportPeriod: '2026Q1',
    disclosedAt: '2026-04-28',
    basis: 'ytd',
    quarterOfYear: 1,
    ytdCapexCurrM: 120,
    ytdCapexPrevYearCurrM: 100,
    ytdRevCurrM: 1000,
    ytdRevPrevYearCurrM: 800,
    ttmCapexM: 450,
    ttmRevM: 3800,
  });
  assert.equal(q1.capexCurrOrigM, 120);
  assert.equal(q1.capexPrevOrigM, 100);
  assert.equal(q1.capexYoYPct, 20);
});

test('Prior-year CapEx === 0 shows delta amount and marks YoY growth as 不可比', () => {
  const cambRaw = QUARTERLY_CAPEX_RECORDS.find((r) => r.symbol === '688256.SH')!;
  const camb = resolveCapexRecord(cambRaw);
  assert.equal(camb.priorCapexIsZero, true);
  assert.equal(camb.capexDeltaOrigM, 185);
  assert.equal(camb.capexYoYPct, null);
  assert.equal(fmtYoYPct(camb.capexYoYPct), '不可比');
  assert.equal(camb.isComparable, false);
});

test('Sector aggregation uses same comparable cohort and sums amounts FIRST before dividing', () => {
  const semiResolved = QUARTERLY_CAPEX_RECORDS
    .filter((r) => r.sector === '半导体')
    .map(resolveCapexRecord);

  const [semi] = aggregateSectorCapex(semiResolved);
  // 8 total stocks in 半导体; 688256.SH (prevCapex = 0) excluded -> 7 comparable!
  assert.equal(semi.totalCount, 8);
  assert.equal(semi.comparableCount, 7);
  assert.equal(semi.excludedCount, 1);
  assert.equal(semi.excludedSymbols[0].symbol, '688256.SH');

  const comp = semiResolved.filter((s) => s.isComparable);
  const sumCurr = comp.reduce((a, s) => a + (s.capexCurrUsdM ?? 0), 0);
  const sumPrev = comp.reduce((a, s) => a + (s.capexPrevUsdM ?? 0), 0);
  const expectedSectorYoY = ((sumCurr - sumPrev) / sumPrev) * 100;
  assert.ok(semi.capexYoYPct !== null);
  assert.ok(Math.abs(semi.capexYoYPct - expectedSectorYoY) < 0.05);

  // Confirm sum-then-divide differs from naive average of stock YoY percentages!
  const naiveAvgYoY = comp.reduce((a, s) => a + (s.capexYoYPct ?? 0), 0) / comp.length;
  assert.ok(Math.abs(semi.capexYoYPct - naiveAvgYoY) > 1.0);
});

test('Bubble diameter uses sqrt scaling so area is proportional to |delta|, and color encodes red=up / green=down', () => {
  const dFull = getCapexBubbleDiameter(1000, 1000);
  const dQuarter = getCapexBubbleDiameter(250, 1000);
  // (dQuarter - minD) should be EXACTLY half of (dFull - minD)
  const minD = 14;
  assert.ok(Math.abs((dQuarter - minD) / (dFull - minD) - 0.5) < 0.01);

  const cUpLight = getCapexColor(500, 40, false);
  const cDownLight = getCapexColor(-500, -40, false);
  assert.ok(cUpLight.includes('220, 60, 69') || cUpLight.includes('197, 40, 49'), `Expected red for increase, got ${cUpLight}`);
  assert.ok(cDownLight.includes('14, 159, 110') || cDownLight.includes('10, 133, 92'), `Expected green for decrease, got ${cDownLight}`);
});
