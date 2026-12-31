import type {
  IRRAttributionItem,
  MarketType,
  PortfolioConstraints,
  ScenarioCase,
  StockMarket,
  StockRecord,
  TimeWindow,
} from '../types/investment';

/**
 * Pure financial calculations and formatting helpers for HomeworkV2.
 * Missing/null values MUST display "—" and never substitute 0.
 */

export function calculateShareholderYield(
  dividendsB: number,
  buybacksB: number,
  equityIssuanceB: number,
  marketCapB: number,
): number | null {
  if (!Number.isFinite(marketCapB) || marketCapB <= 0) return null;
  const yieldPct = ((dividendsB + buybacksB - equityIssuanceB) / marketCapB) * 100;
  return Number(yieldPct.toFixed(2));
}

export function calculateExpectedIRR(scenarios: ScenarioCase[]): number | null {
  if (!scenarios || scenarios.length === 0) return null;
  const probSum = scenarios.reduce((acc, s) => acc + s.probability, 0);
  if (probSum <= 0) return null;
  const weighted = scenarios.reduce((acc, s) => acc + s.annualIRR * (s.probability / probSum), 0);
  return Number(weighted.toFixed(2));
}

export function reconcileIRRAttribution(items: IRRAttributionItem[]): number {
  const sum = items.reduce((acc, item) => acc + item.contributionPp, 0);
  return Number(sum.toFixed(2));
}

export function computeKellyWeight(
  expectedReturnPct: number,
  riskFreePct: number,
  annualVolatilityPct: number,
  fraction: 1 | 0.5 | 0.25 = 0.5,
): number {
  if (annualVolatilityPct <= 0) return 0;
  const excess = (expectedReturnPct - riskFreePct) / 100;
  const variance = Math.pow(annualVolatilityPct / 100, 2);
  const fullKelly = Math.max(0, excess / variance);
  return Number((fullKelly * fraction * 100).toFixed(2));
}

export function applyPortfolioCap(
  rawWeightPct: number,
  constraints: PortfolioConstraints,
  currentThemeWeightPct: number,
  correlationPenalty = 1,
): { cappedWeightPct: number; limitedBy: 'none' | 'single_stock' | 'theme' } {
  const adjusted = Math.max(0, rawWeightPct * correlationPenalty);
  let capped = adjusted;
  let limitedBy: 'none' | 'single_stock' | 'theme' = 'none';

  if (capped > constraints.maxSingleStockPct) {
    capped = constraints.maxSingleStockPct;
    limitedBy = 'single_stock';
  }
  const themeRoom = Math.max(0, constraints.maxSingleThemePct - currentThemeWeightPct);
  if (capped > themeRoom && currentThemeWeightPct > 0) {
    capped = themeRoom;
    limitedBy = 'theme';
  }
  return {
    cappedWeightPct: Number(capped.toFixed(2)),
    limitedBy,
  };
}

export function getIRRDeltaByWindow(stock: StockRecord, window: TimeWindow): number {
  switch (window) {
    case '1D':
      return Number(((stock.expectedIRR - stock.prevIRR7D) * 0.22).toFixed(2));
    case '7D':
      return Number((stock.expectedIRR - stock.prevIRR7D).toFixed(2));
    case '30D':
      return Number((stock.expectedIRR - stock.prevIRR30D).toFixed(2));
    case '90D':
    case '180D':
    case '1Y':
      return Number((stock.expectedIRR - stock.prevIRR90D).toFixed(2));
    default:
      return Number((stock.expectedIRR - stock.prevIRR30D).toFixed(2));
  }
}

export function getPrevIRRByWindow(stock: StockRecord, window: TimeWindow): number {
  if (window === '7D' || window === '1D') return stock.prevIRR7D;
  if (window === '30D') return stock.prevIRR30D;
  return stock.prevIRR90D;
}

export function getEpsRevisionByWindow(stock: StockRecord, window: TimeWindow): number {
  if (window === '1D' || window === '7D') return stock.epsRevision7D;
  if (window === '30D') return stock.epsRevision30D;
  return stock.epsRevision90D;
}

export function filterByMarket<T extends { market: StockMarket }>(
  items: T[],
  market: MarketType,
): T[] {
  if (market === 'ALL') return items;
  return items.filter((item) => item.market === market);
}

export function fmtPct(value: number | null | undefined, digits = 1, signed = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = signed && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}%`;
}

export function fmtPp(value: number | null | undefined, digits = 1, signed = true): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = signed && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}pp`;
}

export function fmtMultiple(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toFixed(digits)}x`;
}

export function fmtNum(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

export function fmtPrice(value: number | null | undefined, currency: 'USD' | 'CNY'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const symbol = currency === 'USD' ? '$' : '¥';
  return `${symbol}${value.toFixed(2)}`;
}

export function fmtMarketCap(valueB: number | null | undefined, currency: 'USD' | 'CNY'): string {
  if (valueB === null || valueB === undefined || !Number.isFinite(valueB)) return '—';
  if (currency === 'USD') {
    if (valueB >= 1000) return `$${(valueB / 1000).toFixed(2)}T`;
    return `$${valueB.toFixed(0)}B`;
  }
  // CNY billions -> 亿 (1B CNY = 10亿)
  const yi = valueB * 10;
  if (yi >= 10000) return `¥${(yi / 10000).toFixed(2)}万亿`;
  return `¥${yi.toFixed(0)}亿`;
}

export function fmtUSD(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : value > 0 ? '+' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(0)}`;
}

export function fmtAbsUSD(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${value.toFixed(0)}`;
}

export function getDirectionColorClass(
  value: number | null | undefined,
  convention: 'green_up' | 'red_up',
): string {
  if (value === null || value === undefined || value === 0) {
    return 'text-[var(--text-secondary)]';
  }
  const isPositive = value > 0;
  if (convention === 'green_up') {
    return isPositive ? 'text-[var(--sig-green)]' : 'text-[var(--sig-red)]';
  }
  return isPositive ? 'text-[var(--sig-red)]' : 'text-[var(--sig-green)]';
}

export function getDirectionHex(
  isPositive: boolean,
  convention: 'green_up' | 'red_up',
  isDark = true,
): string {
  const green = isDark ? '#32B890' : '#0F936C';
  const red = isDark ? '#E36B72' : '#D1434B';
  if (convention === 'green_up') {
    return isPositive ? green : red;
  }
  return isPositive ? red : green;
}
