import type { QuarterlyCapexRecord } from '../data/mockCapex';
import { USD_CNY_RATE } from './flowSankey';

export interface ResolvedCapexStock {
  symbol: string;
  name: string;
  market: 'US' | 'CN';
  currency: 'USD' | 'CNY';
  sector: string;
  reportPeriod: string;
  disclosedAt: string;
  convertedFromYtd: boolean;
  /** Standalone single-quarter values in original currency (M) */
  capexCurrOrigM: number | null;
  capexPrevOrigM: number | null;
  revCurrOrigM: number | null;
  revPrevOrigM: number | null;
  /** Standalone single-quarter values normalized to USD (M) via USD/CNY = 7.2 for cross-market aggregation */
  capexCurrUsdM: number | null;
  capexPrevUsdM: number | null;
  revCurrUsdM: number | null;
  revPrevUsdM: number | null;
  /** CapEx YoY dollar/orig change */
  capexDeltaOrigM: number | null;
  capexDeltaUsdM: number | null;
  /** CapEx YoY growth %. Null when prior-year CapEx === 0 or missing ("不可比") */
  capexYoYPct: number | null;
  /** Revenue YoY growth %. Null when prior-year Rev === 0 or missing */
  revYoYPct: number | null;
  /** Trailing 4 quarters CapEx / Revenue (%) */
  ttmCapexToRevPct: number | null;
  ttmCapexUsdM: number | null;
  ttmRevUsdM: number | null;
  /** True when prior-year CapEx === 0 specifically */
  priorCapexIsZero: boolean;
  /** True when eligible for same-sample sector YoY aggregation */
  isComparable: boolean;
  nonComparableReason?: string;
  note?: string;
}

export interface SectorCapexBubble {
  sector: string;
  reportPeriod: string;
  totalCount: number;
  comparableCount: number;
  excludedCount: number;
  excludedSymbols: { symbol: string; name: string; reason: string }[];
  capexCurrUsdM: number;
  capexPrevUsdM: number;
  capexDeltaUsdM: number;
  /** Computed by summing amounts across the same comparable cohort FIRST, then dividing */
  capexYoYPct: number | null;
  revYoYPct: number | null;
  ttmCapexToRevPct: number | null;
  ttmCapexUsdM: number;
  ttmRevUsdM: number;
  priorCapexIsZero: boolean;
  ytdConvertedCount: number;
  currencyLabel: string;
}

function toUsdM(val: number | null | undefined, currency: 'USD' | 'CNY'): number | null {
  if (val === null || val === undefined || !Number.isFinite(val)) return null;
  return currency === 'CNY' ? val / USD_CNY_RATE : val;
}

/**
 * Converts a QuarterlyCapexRecord into a standalone single-quarter record.
 * When `basis === 'ytd'`, subtracts the prior quarter's cumulative YTD figure
 * (for Q2–Q4) for both current year and prior year before computing YoY changes.
 */
export function resolveCapexRecord(r: QuarterlyCapexRecord): ResolvedCapexStock {
  let capexCurrOrigM: number | null = null;
  let capexPrevOrigM: number | null = null;
  let revCurrOrigM: number | null = null;
  let revPrevOrigM: number | null = null;
  let convertedFromYtd = false;

  if (r.basis === 'ytd') {
    convertedFromYtd = true;
    if (r.quarterOfYear === 1) {
      capexCurrOrigM = r.ytdCapexCurrM ?? null;
      capexPrevOrigM = r.ytdCapexPrevYearCurrM ?? null;
      revCurrOrigM = r.ytdRevCurrM ?? null;
      revPrevOrigM = r.ytdRevPrevYearCurrM ?? null;
    } else {
      capexCurrOrigM =
        r.ytdCapexCurrM != null && r.ytdCapexPrevQuarterM != null
          ? Number((r.ytdCapexCurrM - r.ytdCapexPrevQuarterM).toFixed(2))
          : null;
      capexPrevOrigM =
        r.ytdCapexPrevYearCurrM != null && r.ytdCapexPrevYearPrevQuarterM != null
          ? Number((r.ytdCapexPrevYearCurrM - r.ytdCapexPrevYearPrevQuarterM).toFixed(2))
          : null;
      revCurrOrigM =
        r.ytdRevCurrM != null && r.ytdRevPrevQuarterM != null
          ? Number((r.ytdRevCurrM - r.ytdRevPrevQuarterM).toFixed(2))
          : null;
      revPrevOrigM =
        r.ytdRevPrevYearCurrM != null && r.ytdRevPrevYearPrevQuarterM != null
          ? Number((r.ytdRevPrevYearCurrM - r.ytdRevPrevYearPrevQuarterM).toFixed(2))
          : null;
    }
  } else {
    capexCurrOrigM = r.capexCurrM ?? null;
    capexPrevOrigM = r.capexPrevYearM ?? null;
    revCurrOrigM = r.revCurrM ?? null;
    revPrevOrigM = r.revPrevYearM ?? null;
  }

  const capexCurrUsdM = toUsdM(capexCurrOrigM, r.currency);
  const capexPrevUsdM = toUsdM(capexPrevOrigM, r.currency);
  const revCurrUsdM = toUsdM(revCurrOrigM, r.currency);
  const revPrevUsdM = toUsdM(revPrevOrigM, r.currency);

  const capexDeltaOrigM =
    capexCurrOrigM !== null && capexPrevOrigM !== null
      ? Number((capexCurrOrigM - capexPrevOrigM).toFixed(2))
      : null;
  const capexDeltaUsdM =
    capexCurrUsdM !== null && capexPrevUsdM !== null
      ? Number((capexCurrUsdM - capexPrevUsdM).toFixed(2))
      : null;

  const priorCapexIsZero = capexPrevOrigM === 0;
  const capexYoYPct =
    capexCurrOrigM !== null && capexPrevOrigM !== null && capexPrevOrigM > 0
      ? Number((((capexCurrOrigM - capexPrevOrigM) / capexPrevOrigM) * 100).toFixed(2))
      : null;

  const revYoYPct =
    revCurrOrigM !== null && revPrevOrigM !== null && revPrevOrigM > 0
      ? Number((((revCurrOrigM - revPrevOrigM) / revPrevOrigM) * 100).toFixed(2))
      : null;

  const ttmCapexToRevPct =
    r.ttmCapexM !== null && r.ttmRevM !== null && r.ttmRevM > 0
      ? Number(((r.ttmCapexM / r.ttmRevM) * 100).toFixed(2))
      : null;

  let isComparable = true;
  let nonComparableReason: string | undefined;
  if (priorCapexIsZero) {
    isComparable = false;
    nonComparableReason = '去年同期资本开支为零（不可比）';
  } else if (capexCurrUsdM === null || capexPrevUsdM === null || capexPrevUsdM < 0) {
    isComparable = false;
    nonComparableReason = '缺少可比单季度资本开支数据';
  } else if (revCurrUsdM === null || revPrevUsdM === null || revPrevUsdM <= 0) {
    isComparable = false;
    nonComparableReason = '缺少可比单季度营收数据';
  }

  return {
    symbol: r.symbol,
    name: r.name,
    market: r.market,
    currency: r.currency,
    sector: r.sector,
    reportPeriod: r.reportPeriod,
    disclosedAt: r.disclosedAt,
    convertedFromYtd,
    capexCurrOrigM,
    capexPrevOrigM,
    revCurrOrigM,
    revPrevOrigM,
    capexCurrUsdM,
    capexPrevUsdM,
    revCurrUsdM,
    revPrevUsdM,
    capexDeltaOrigM,
    capexDeltaUsdM,
    capexYoYPct,
    revYoYPct,
    ttmCapexToRevPct,
    ttmCapexUsdM: toUsdM(r.ttmCapexM, r.currency),
    ttmRevUsdM: toUsdM(r.ttmRevM, r.currency),
    priorCapexIsZero,
    isComparable,
    nonComparableReason,
    note: r.note,
  };
}

/**
 * Aggregates resolved stock CapEx records into sector bubbles.
 * Strictly enforces: SAME-SAMPLE cohort — sums amounts across comparable companies FIRST,
 * then computes sector CapEx YoY, Revenue YoY, and TTM CapEx/Revenue ratio.
 */
export function aggregateSectorCapex(stocks: ResolvedCapexStock[]): SectorCapexBubble[] {
  const bySector = new Map<string, ResolvedCapexStock[]>();
  for (const s of stocks) {
    const arr = bySector.get(s.sector) ?? [];
    arr.push(s);
    bySector.set(s.sector, arr);
  }

  const out: SectorCapexBubble[] = [];
  for (const [sector, list] of bySector.entries()) {
    const comparable = list.filter((s) => s.isComparable);
    const excluded = list.filter((s) => !s.isComparable);
    const totalCount = list.length;
    const comparableCount = comparable.length;
    const reportPeriod = list[0]?.reportPeriod ?? '';

    const currencies = new Set(list.map((s) => s.currency));
    const currencyLabel =
      currencies.size > 1 ? `USD折算（CNY/${USD_CNY_RATE}）` : currencies.has('CNY') ? 'USD折算（CNY/7.2）' : 'USD';

    const capexCurrUsdM = comparable.reduce((a, s) => a + (s.capexCurrUsdM ?? 0), 0);
    const capexPrevUsdM = comparable.reduce((a, s) => a + (s.capexPrevUsdM ?? 0), 0);
    const revCurrUsdM = comparable.reduce((a, s) => a + (s.revCurrUsdM ?? 0), 0);
    const revPrevUsdM = comparable.reduce((a, s) => a + (s.revPrevUsdM ?? 0), 0);

    const ttmValid = comparable.filter((s) => s.ttmCapexUsdM !== null && s.ttmRevUsdM !== null);
    const ttmCapexUsdM = ttmValid.reduce((a, s) => a + (s.ttmCapexUsdM ?? 0), 0);
    const ttmRevUsdM = ttmValid.reduce((a, s) => a + (s.ttmRevUsdM ?? 0), 0);

    const capexDeltaUsdM = Number((capexCurrUsdM - capexPrevUsdM).toFixed(2));
    const priorCapexIsZero = comparableCount > 0 && capexPrevUsdM === 0;

    const capexYoYPct =
      comparableCount > 0 && capexPrevUsdM > 0
        ? Number((((capexCurrUsdM - capexPrevUsdM) / capexPrevUsdM) * 100).toFixed(2))
        : null;
    const revYoYPct =
      comparableCount > 0 && revPrevUsdM > 0
        ? Number((((revCurrUsdM - revPrevUsdM) / revPrevUsdM) * 100).toFixed(2))
        : null;
    const ttmCapexToRevPct =
      ttmRevUsdM > 0 ? Number(((ttmCapexUsdM / ttmRevUsdM) * 100).toFixed(2)) : null;

    out.push({
      sector,
      reportPeriod,
      totalCount,
      comparableCount,
      excludedCount: excluded.length,
      excludedSymbols: excluded.map((s) => ({
        symbol: s.symbol,
        name: s.name,
        reason: s.nonComparableReason ?? '不可比',
      })),
      capexCurrUsdM: Number(capexCurrUsdM.toFixed(2)),
      capexPrevUsdM: Number(capexPrevUsdM.toFixed(2)),
      capexDeltaUsdM,
      capexYoYPct,
      revYoYPct,
      ttmCapexToRevPct,
      ttmCapexUsdM: Number(ttmCapexUsdM.toFixed(2)),
      ttmRevUsdM: Number(ttmRevUsdM.toFixed(2)),
      priorCapexIsZero,
      ytdConvertedCount: comparable.filter((s) => s.convertedFromYtd).length,
      currencyLabel,
    });
  }

  return out.sort((a, b) => Math.abs(b.capexDeltaUsdM) - Math.abs(a.capexDeltaUsdM));
}

/**
 * Bubble color encoding specifically for CapEx YoY change (site-wide green=positive, red=negative):
 * - Increase (delta > 0): GREEN, deeper/stronger saturation with larger |YoY %|
 * - Decrease (delta < 0): RED, deeper/stronger saturation with larger |YoY %|
 * - Flat (delta === 0): neutral slate gray
 */
export function getCapexColor(
  capexDelta: number,
  capexYoYPct: number | null,
  isDark: boolean,
): string {
  if (capexDelta === 0) return isDark ? '#475569' : '#94A3B8';
  const mag = Math.min(1, Math.abs(capexYoYPct ?? 25) / 50);

  if (capexDelta < 0) {
    // Red ramp (decrease)
    if (isDark) {
      if (mag >= 0.7) return 'rgba(220, 62, 74, 0.92)';
      if (mag >= 0.35) return 'rgba(224, 99, 107, 0.80)';
      return 'rgba(232, 134, 140, 0.64)';
    }
    if (mag >= 0.7) return 'rgba(197, 40, 49, 0.88)';
    if (mag >= 0.35) return 'rgba(220, 60, 69, 0.74)';
    return 'rgba(235, 118, 124, 0.62)';
  }

  // Green ramp (increase)
  if (isDark) {
    if (mag >= 0.7) return 'rgba(24, 169, 122, 0.92)';
    if (mag >= 0.35) return 'rgba(46, 184, 138, 0.80)';
    return 'rgba(89, 204, 165, 0.64)';
  }
  if (mag >= 0.7) return 'rgba(10, 133, 92, 0.88)';
  if (mag >= 0.35) return 'rgba(14, 159, 110, 0.74)';
  return 'rgba(69, 188, 148, 0.62)';
}

/**
 * Bubble diameter calculation ensuring AREA is strictly proportional to |capexDeltaUsdM|.
 * ECharts `symbolSize` is diameter, so diameter = sqrt(|delta| / max|delta|).
 */
export function getCapexBubbleDiameter(absDeltaUsdM: number, maxAbsDeltaUsdM: number): number {
  const minD = 14;
  const maxD = 54;
  if (maxAbsDeltaUsdM <= 0 || absDeltaUsdM <= 0) return minD;
  const ratio = Math.min(1, absDeltaUsdM / maxAbsDeltaUsdM);
  const d = minD + Math.sqrt(ratio) * (maxD - minD);
  return Number(d.toFixed(1));
}

export function fmtMoneyM(valM: number, currency: 'USD' | 'CNY' = 'USD'): string {
  const sym = currency === 'CNY' ? '¥' : '$';
  const sign = valM < 0 ? '-' : '';
  const abs = Math.abs(valM);
  if (abs >= 1000) return `${sign}${sym}${(abs / 1000).toFixed(2)}B`;
  if (abs >= 10) return `${sign}${sym}${abs.toFixed(0)}M`;
  return `${sign}${sym}${abs.toFixed(1)}M`;
}

export function fmtSignedMoneyM(valM: number, currency: 'USD' | 'CNY' = 'USD'): string {
  const prefix = valM > 0 ? '+' : '';
  return `${prefix}${fmtMoneyM(valM, currency)}`;
}

export function fmtYoYPct(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct)) return '不可比';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(1)}%`;
}
