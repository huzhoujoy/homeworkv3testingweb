import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateShareholderYield,
  calculateExpectedIRR,
  reconcileIRRAttribution,
  computeKellyWeight,
  applyPortfolioCap,
  filterByMarket,
  fmtPct,
  fmtPp,
  fmtMultiple,
  fmtMarketCap,
} from './calculations';
import type { ScenarioCase, PortfolioConstraints } from '../types/investment';

test('calculateShareholderYield uses dividends + buybacks - issuance over marketCap', () => {
  // Example from spec: Dividends +1.8%, Buybacks +4.5%, Issuance -1.2% => 5.1%
  const y = calculateShareholderYield(1.8, 4.5, 1.2, 100);
  assert.equal(y, 5.1);
  assert.equal(calculateShareholderYield(1, 2, 0.5, 0), null);
});

test('calculateExpectedIRR returns probability-weighted IRR', () => {
  const scenarios: ScenarioCase[] = [
    {
      name: 'Bear',
      revenueGrowth: 5,
      terminalMargin: 18,
      terminalPE: 18,
      probability: 0.2,
      terminalMarketCap: 80,
      discountedValue: 65,
      annualIRR: -3,
      description: 'Downside',
    },
    {
      name: 'Base',
      revenueGrowth: 15,
      terminalMargin: 25,
      terminalPE: 28,
      probability: 0.55,
      terminalMarketCap: 150,
      discountedValue: 120,
      annualIRR: 18,
      description: 'Base',
    },
    {
      name: 'Bull',
      revenueGrowth: 25,
      terminalMargin: 30,
      terminalPE: 36,
      probability: 0.25,
      terminalMarketCap: 230,
      discountedValue: 180,
      annualIRR: 35,
      description: 'Bull',
    },
  ];
  // -0.6 + 9.9 + 8.75 = 18.05
  assert.equal(calculateExpectedIRR(scenarios), 18.05);
  assert.equal(calculateExpectedIRR([]), null);
});

test('reconcileIRRAttribution sums contribution items cleanly', () => {
  // Example from spec: +3.2 + 2.5 + 1.1 - 0.2 = +6.6
  const total = reconcileIRRAttribution([
    { label: '股价下降', contributionPp: 3.2, detail: '' },
    { label: '盈利预测提升', contributionPp: 2.5, detail: '' },
    { label: '终局估值变化', contributionPp: 1.1, detail: '' },
    { label: '股东回报变化', contributionPp: -0.2, detail: '' },
  ]);
  assert.equal(total, 6.6);
});

test('computeKellyWeight scales properly and floors negative excess at 0', () => {
  const half = computeKellyWeight(18, 4.2, 35, 0.5);
  // excess = 0.138, var = 0.1225, full = 1.1265, half = 56.33%
  assert.equal(half, 56.33);
  assert.equal(computeKellyWeight(3, 4.2, 30, 0.5), 0);
});

test('applyPortfolioCap enforces single stock and theme caps', () => {
  const constraints: PortfolioConstraints = {
    maxActiveHoldings: 10,
    maxSingleStockPct: 15,
    maxSingleThemePct: 30,
    maxTopTwoThemesPct: 50,
    maxTopThreeThemesPct: 65,
    targetMaxDrawdownPct: 30,
  };
  const single = applyPortfolioCap(24, constraints, 10, 1);
  assert.equal(single.cappedWeightPct, 15);
  assert.equal(single.limitedBy, 'single_stock');

  const theme = applyPortfolioCap(14, constraints, 24, 1);
  assert.equal(theme.cappedWeightPct, 6);
  assert.equal(theme.limitedBy, 'theme');
});

test('formatters render — for missing values instead of 0', () => {
  assert.equal(fmtPct(null), '—');
  assert.equal(fmtPp(undefined), '—');
  assert.equal(fmtMultiple(null), '—');
  assert.equal(fmtPct(12.34, 1, true), '+12.3%');
  assert.equal(fmtPp(3.2), '+3.2pp');
  assert.equal(fmtMultiple(3.8), '3.8x');
  assert.equal(fmtMarketCap(3250, 'USD'), '$3.25T');
  assert.equal(fmtMarketCap(1850, 'CNY'), '¥1.85万亿');
});

test('filterByMarket isolates US, CN, and ALL records', () => {
  const rows = [
    { symbol: 'NVDA', market: 'US' as const },
    { symbol: '600519.SH', market: 'CN' as const },
  ];
  assert.equal(filterByMarket(rows, 'ALL').length, 2);
  assert.equal(filterByMarket(rows, 'US').length, 1);
  assert.equal(filterByMarket(rows, 'CN')[0].symbol, '600519.SH');
});
