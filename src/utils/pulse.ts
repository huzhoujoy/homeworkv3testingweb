import type {
  ColorConvention,
  FourTimestamps,
  FreshnessTier,
  PulseAreaWeight,
  PulseSnapshot,
  PulseSnapshotPoint,
  StockRecord,
  TimeWindow,
} from '../types/investment';

export const PULSE_AS_OF_DATE = '2026-12-30';
export const PULSE_AS_OF_MS = Date.parse('2026-12-30T15:00:00Z');

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Pure Fundamental Pulse score (-100 to +100).
 * Intentionally independent of price, volume, PE multiple, or institutional flow.
 * Inputs: supply/demand balance, backlog, ROIC delta, margin delta, forward profit growth.
 */
export function computeFundamentalPulseScore(s: StockRecord): number {
  const sdBalance = (s.demandGrowthDelta - s.supplyGrowthDelta) * 0.35;
  const roicDelta = (s.roic - s.roicPrev) * 4.5;
  const gmDelta = (s.grossMargin - s.grossMarginPrev) * 6.0;
  const nmDelta = (s.netMargin - s.netMarginPrev) * 5.0;
  const growthAccel = (s.nextYrNiGrowth - Math.min(s.niGrowthPrev, 45)) * 0.55;
  const backlogBoost = s.backlogChangePct !== null ? s.backlogChangePct * 0.45 : 0;
  const moatBoost = s.moatTrend === '强化' ? 12 : s.moatTrend === '收窄' ? -14 : 0;
  const raw = sdBalance + roicDelta + gmDelta + nmDelta + growthAccel + backlogBoost + moatBoost;
  return Math.round(clamp(raw, -95, 95) * 10) / 10;
}

/**
 * Pure Market Pulse score (-100 to +100).
 * Intentionally independent of fundamental orders/ROIC/margins.
 * Inputs: price momentum, PE re-rating, volume ratio direction, 13F delta, insider signal.
 */
export function computeMarketPulseScore(s: StockRecord, window: TimeWindow = '30D'): number {
  const priceChg =
    window === '1D'
      ? s.priceChange1D * 4.5
      : window === '7D'
        ? s.priceChange30D * 0.85
        : window === '90D'
          ? s.priceChange90D * 0.9
          : window === '180D' || window === '1Y'
            ? s.priceChange90D * 1.15
            : s.priceChange30D * 2.2;

  const peShift = ((s.forwardPE - s.forwardPEPrev) / Math.max(8, s.forwardPEPrev)) * 75;
  const instFlow = s.instDeltaQtrPp * 5.5;
  const volSign = s.priceChange30D >= 0 ? 1 : -1;
  const volHeat = s.volumeRatio >= 1.6 ? (s.volumeRatio - 1.2) * 8 * volSign : 0;
  const revMood = s.epsRevision30D * 1.1; // lightweight market expectation proxy
  const raw = priceChg + peShift + instFlow + volHeat + revMood * 0.35;
  return Math.round(clamp(raw, -95, 95) * 10) / 10;
}

export type OpportunityQuadrant =
  | 'potential_opportunity' // 左上: 经营改善 + 市场降温
  | 'positive_resonance'    // 右上: 经营改善 + 市场升温
  | 'risk_release'          // 左下: 经营恶化 + 市场降温
  | 'potential_risk';       // 右下: 经营恶化 + 市场升温

export function classifyOpportunityQuadrant(
  fundamentalScore: number,
  marketScore: number,
): OpportunityQuadrant {
  if (fundamentalScore >= 0 && marketScore < 0) return 'potential_opportunity';
  if (fundamentalScore >= 0 && marketScore >= 0) return 'positive_resonance';
  if (fundamentalScore < 0 && marketScore < 0) return 'risk_release';
  return 'potential_risk';
}

export function getQuadLabel(q: OpportunityQuadrant): { title: string; subtitle: string } {
  switch (q) {
    case 'potential_opportunity':
      return { title: '潜在价值发现区', subtitle: '经营改善 · 市场冷却' };
    case 'positive_resonance':
      return { title: '正向共振区', subtitle: '经营改善 · 市场升温' };
    case 'risk_release':
      return { title: '风险释放区', subtitle: '经营恶化 · 资金撤离' };
    case 'potential_risk':
      return { title: '潜在风险区', subtitle: '经营恶化 · 市场追捧' };
  }
}

export function getFreshnessAgeDays(s: StockRecord): number {
  if (s.status === 'stale') return 45;
  if (s.categories.includes('today_new')) {
    let h = 0;
    for (let i = 0; i < s.symbol.length; i++) h = (h * 31 + s.symbol.charCodeAt(i)) | 0;
    return Number((0.2 + (Math.abs(h) % 7) * 0.1).toFixed(1));
  }
  let h = 0;
  for (let i = 0; i < s.symbol.length; i++) h = (h * 17 + s.symbol.charCodeAt(i)) | 0;
  const bucket = Math.abs(h) % 10;
  if (bucket <= 2) return 2.2;
  if (bucket <= 5) return 5.4;
  if (bucket <= 8) return 14.0;
  return 34.0;
}

export function getFreshnessTier(s: StockRecord): FreshnessTier {
  if (s.status === 'stale') return 'stale';
  const age = getFreshnessAgeDays(s);
  if (age <= 1.2) return 'fresh_24h';
  if (age <= 3.5) return 'recent_3d';
  if (age <= 7.5) return 'normal_7d';
  if (age <= 30) return 'aging_30d';
  return 'old';
}

export function getFreshnessLabel(tier: FreshnessTier): string {
  switch (tier) {
    case 'fresh_24h':
      return '24小时内新增';
    case 'recent_3d':
      return '1–3天更新';
    case 'normal_7d':
      return '3–7天内';
    case 'aging_30d':
      return '7–30天前';
    case 'old':
      return '超过30天';
    case 'stale':
      return '数据过期';
  }
}

export function getFourTimestamps(s: StockRecord): FourTimestamps {
  const latestPast = s.events
    .filter((e) => e.timestamp <= '2026-12-30 23:59')
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
  const latestInst = s.institutionalHoldings[0];
  return {
    occurredAt: latestPast ? latestPast.timestamp : s.updatedAt,
    disclosedAt: latestInst?.disclosedAt ?? '2026-11-15',
    ingestedAt: s.valuationUpdatedAt,
    reportPeriod: latestInst?.period ?? '2026Q3',
  };
}

/**
 * Semantic Pulse color ramp honoring user colorConvention.
 * Score in [-100, +100]. Never ties directly to raw price gain/loss blindly —
 * callers pass the semantic score for the active dimension.
 */
export function getPulseColor(
  score: number | null,
  conv: ColorConvention,
  isDark: boolean,
  isAnomaly = false,
): string {
  if (score === null || !Number.isFinite(score)) {
    return isDark ? '#1D242E' : '#E2E7EE';
  }
  if (isAnomaly) {
    const t = clamp(Math.abs(score) / 100, 0.15, 1);
    return isDark
      ? `rgba(215, 165, 74, ${(0.28 + t * 0.58).toFixed(2)})`
      : `rgba(184, 122, 20, ${(0.22 + t * 0.58).toFixed(2)})`;
  }

  const posIsGreen = conv === 'green_up';
  const mag = clamp(Math.abs(score) / 72, 0, 1);
  if (mag < 0.08) {
    return isDark ? '#28313D' : '#CBD4DF';
  }
  const useGreen = score > 0 ? posIsGreen : !posIsGreen;

  if (useGreen) {
    if (isDark) {
      return mag > 0.58 ? '#157A5E' : mag > 0.28 ? '#1D5E4C' : '#21473E';
    }
    return mag > 0.58 ? '#0F936C' : mag > 0.28 ? '#3EB38F' : '#8AD3BC';
  } else {
    if (isDark) {
      return mag > 0.58 ? '#9E323A' : mag > 0.28 ? '#722C33' : '#4E262B';
    }
    return mag > 0.58 ? '#D1434B' : mag > 0.28 ? '#E37A80' : '#F0B3B6';
  }
}

export function getIRRHeatmapColor(irr: number, isDark: boolean): string {
  const t = clamp((irr - 5) / 22, 0, 1);
  if (t >= 0.78) return isDark ? '#1F6FEB' : '#1D63DC';
  if (t >= 0.52) return isDark ? '#2A5598' : '#5B95EC';
  if (t >= 0.28) return isDark ? '#32445C' : '#A7C6F5';
  return isDark ? '#2A313C' : '#DCE6F2';
}

/**
 * Softer, well-separated 5-step ramp for treemap tiles so tiles don't all collapse
 * into one saturated bright green/red. intensity01 (0..1) controls depth explicitly.
 */
export function getTreemapHeatColor(
  score: number | null,
  intensity01: number | undefined,
  conv: ColorConvention,
  isDark: boolean,
  isAnomaly = false,
): string {
  if (isAnomaly) {
    const t = clamp(intensity01 ?? (score !== null ? Math.abs(score) / 70 : 0.4), 0, 1);
    if (t < 0.22) return isDark ? '#2B251B' : '#F7F0E1';
    if (t < 0.45) return isDark ? '#45381E' : '#F0DFB5';
    if (t < 0.72) return isDark ? '#6B5222' : '#E3BE70';
    return isDark ? '#966E27' : '#C9922E';
  }
  if (score === null || !Number.isFinite(score)) return isDark ? '#252D38' : '#E3E8EF';
  const t = clamp(intensity01 ?? Math.abs(score) / 65, 0, 1);
  if (t < 0.06) return isDark ? '#252D38' : '#E3E8EF';
  const posIsGreen = conv === 'green_up';
  const useGreen = score > 0 ? posIsGreen : !posIsGreen;

  if (useGreen) {
    if (isDark) {
      if (t < 0.25) return '#1D362F';
      if (t < 0.5) return '#1F4E3F';
      if (t < 0.76) return '#216C53';
      return '#1E8A65';
    }
    if (t < 0.25) return '#DDF1E9';
    if (t < 0.5) return '#AFE3CF';
    if (t < 0.76) return '#67C6A6';
    return '#229C77';
  } else {
    if (isDark) {
      if (t < 0.25) return '#372428';
      if (t < 0.5) return '#4F292E';
      if (t < 0.76) return '#712E35';
      return '#A03C44';
    }
    if (t < 0.25) return '#FBE5E7';
    if (t < 0.5) return '#F7C4C8';
    if (t < 0.76) return '#EE9199';
    return '#D95A62';
  }
}

function parseColorOverBg(color: string, isDark: boolean): [number, number, number] {
  const base: [number, number, number] = isDark ? [19, 24, 31] : [255, 255, 255];
  const rgbMatch = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    const a = rgbMatch[4] !== undefined ? Number(rgbMatch[4]) : 1;
    return [
      r * a + base[0] * (1 - a),
      g * a + base[1] * (1 - a),
      b * a + base[2] * (1 - a),
    ];
  }
  const hex = color.replace('#', '').trim();
  if (hex.length === 6) {
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  }
  return base;
}

function relLuminance(r: number, g: number, b: number): number {
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

/** Picks dark or light label text based on actual composited tile luminance. */
export function getContrastTextColors(
  bgColor: string,
  isDark: boolean,
): { primary: string; secondary: string } {
  const [r, g, b] = parseColorOverBg(bgColor, isDark);
  const lum = relLuminance(r, g, b);
  if (lum > 0.26) {
    return { primary: '#0F172A', secondary: 'rgba(15, 23, 42, 0.78)' };
  }
  return { primary: '#F8FAFC', secondary: 'rgba(248, 250, 252, 0.84)' };
}

export function getWeightValue(s: StockRecord, weight: PulseAreaWeight): number {
  const normCap = s.market === 'CN' ? s.marketCapB / 7.2 : s.marketCapB;
  switch (weight) {
    case 'equal':
      return 100;
    case 'turnover':
      return Math.max(12, Math.sqrt(normCap) * s.volumeRatio * 18);
    case 'deltaAmount': {
      const irrDeltaMag = Math.abs(s.expectedIRR - s.prevIRR30D);
      return Math.max(15, Math.sqrt(normCap) * (0.6 + irrDeltaMag * 0.45) * 14);
    }
    case 'marketCap':
    default:
      // Mild sqrt compression keeps mega-caps dominant without crushing A-share / mid-cap visibility
      return Math.max(24, Math.pow(normCap, 0.58) * 10);
  }
}

/**
 * Deterministic squarified treemap layout returning normalized 0..100 rects.
 * Shared across BOTH Fundamental Pulse & Market Pulse maps so every stock sits
 * at the EXACT same (x, y, w, h) coordinate on left and right maps!
 */
export interface LayoutRect<T> {
  item: T;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function squarifyTreemap<T>(
  items: { item: T; value: number }[],
  x = 0,
  y = 0,
  w = 100,
  h = 100,
): LayoutRect<T>[] {
  const filtered = items
    .filter((i) => i.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = filtered.reduce((acc, i) => acc + i.value, 0);
  if (total <= 0 || filtered.length === 0) return [];

  const results: LayoutRect<T>[] = [];
  let rem = [...filtered];
  let cx = x;
  let cy = y;
  let cw = w;
  let ch = h;
  let remTotal = total;

  while (rem.length > 0) {
    if (rem.length === 1) {
      results.push({ item: rem[0].item, x: cx, y: cy, w: cw, h: ch });
      break;
    }

    const horiz = cw >= ch;
    const shortSide = Math.min(cw, ch);
    const areaTotal = cw * ch;

    const worstAspect = (row: typeof rem) => {
      const sum = row.reduce((a, r) => a + r.value, 0);
      const rowArea = (sum / remTotal) * areaTotal;
      const side = shortSide > 0 ? rowArea / shortSide : 0;
      if (side <= 0) return Infinity;
      let maxRatio = 0;
      for (const r of row) {
        const len = (r.value / sum) * shortSide;
        if (len <= 0) continue;
        const ratio = Math.max(side / len, len / side);
        if (ratio > maxRatio) maxRatio = ratio;
      }
      return maxRatio;
    };

    const row: typeof rem = [rem[0]];
    let idx = 1;
    let best = worstAspect(row);
    while (idx < rem.length) {
      const next = [...row, rem[idx]];
      const nextWorst = worstAspect(next);
      if (nextWorst <= best) {
        row.push(rem[idx]);
        best = nextWorst;
        idx++;
      } else {
        break;
      }
    }

    const rowSum = row.reduce((a, r) => a + r.value, 0);
    const frac = rowSum / remTotal;

    if (horiz) {
      const stripW = cw * frac;
      let ry = cy;
      for (const r of row) {
        const rh = ch * (r.value / rowSum);
        results.push({ item: r.item, x: cx, y: ry, w: stripW, h: rh });
        ry += rh;
      }
      cx += stripW;
      cw -= stripW;
    } else {
      const stripH = ch * frac;
      let rx = cx;
      for (const r of row) {
        const rw = cw * (r.value / rowSum);
        results.push({ item: r.item, x: rx, y: cy, w: rw, h: stripH });
        rx += rw;
      }
      cy += stripH;
      ch -= stripH;
    }

    remTotal -= rowSum;
    rem = rem.slice(idx);
  }

  return results;
}

/**
 * Generates deterministic time-replay snapshots from D-180 to latest (2026-12-30).
 * Strictly respects disclosure lag: Q3 13F institutional holdings are marked NOT
 * disclosed before 2026-11-14!
 */
export function buildPulseReplaySnapshots(stocks: StockRecord[]): PulseSnapshot[] {
  const specs = [
    { id: 'd180', label: 'D-180', date: '2026-07-03', daysAgo: 180, note: '半年初快照（2026Q1 13F口径）', instVisible: false },
    { id: 'd120', label: 'D-120', date: '2026-09-01', daysAgo: 120, note: '暑期快照（2026Q2 13F已披露）', instVisible: false },
    { id: 'd90', label: 'D-90', date: '2026-10-01', daysAgo: 90, note: '三季度末（Q3 13F尚未披露）', instVisible: false },
    { id: 'd60', label: 'D-60', date: '2026-10-31', daysAgo: 60, note: '三季报披露期（Q3 13F滞后未出）', instVisible: false },
    { id: 'd30', label: 'D-30', date: '2026-11-30', daysAgo: 30, note: '2026Q3 13F已披露完毕（11-14）', instVisible: true },
    { id: 'd7', label: 'D-7', date: '2026-12-23', daysAgo: 7, note: '上周快照（盈利预期快速上修）', instVisible: true },
    { id: 'd0', label: '最新', date: '2026-12-30', daysAgo: 0, note: '最新有效披露快照（演示数据）', instVisible: true },
  ];

  // Deterministic seeded pseudo-drift per stock
  const hash = (str: string) => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 1000) / 1000;
  };

  return specs.map((spec) => {
    const t = spec.daysAgo / 180; // 0 = latest, 1 = 180d ago
    const points: Record<string, PulseSnapshotPoint> = {};

    for (const s of stocks) {
      const currFund = computeFundamentalPulseScore(s);
      const currMkt = computeMarketPulseScore(s, '30D');
      const h = hash(s.symbol);
      const wave = Math.sin(t * Math.PI * 1.4 + h * 6.28);

      // Show compelling drift trajectories (e.g. NVDA/300308/ASML moving toward upper-left opportunity)
      const fundDrift =
        s.pricingState === 'expectation_gap'
          ? -38 * t
          : s.pricingState === 'val_risk'
            ? 24 * t
            : (h - 0.45) * 34 * t;
      const mktDrift =
        s.pricingState === 'expectation_gap'
          ? 34 * t
          : s.pricingState === 'positive_res'
            ? -18 * t
            : wave * 28 * t;

      const prevIRR =
        spec.daysAgo === 0
          ? s.expectedIRR
          : spec.daysAgo <= 7
            ? s.prevIRR7D
            : spec.daysAgo <= 30
              ? s.prevIRR30D
              : s.prevIRR90D + (h - 0.5) * 2.5 * (t - 0.5);

      points[s.symbol] = {
        symbol: s.symbol,
        fundamentalScore: Math.round(clamp(currFund + fundDrift, -95, 95) * 10) / 10,
        marketScore: Math.round(clamp(currMkt + mktDrift, -95, 95) * 10) / 10,
        demandDelta: Math.round(clamp(s.demandGrowthDelta + fundDrift * 0.7, -95, 95)),
        supplyDelta: Math.round(clamp(s.supplyGrowthDelta - mktDrift * 0.25 + (h - 0.5) * 18 * t, -95, 95)),
        expectedIRR: Math.round(clamp(prevIRR, -5, 42) * 10) / 10,
        priceChangeWindow: Math.round((s.priceChange30D + mktDrift * 0.32) * 10) / 10,
        epsRevisionWindow: Math.round((s.epsRevision30D + fundDrift * 0.14) * 10) / 10,
        volumeRatio: Math.round(clamp(s.volumeRatio * (1 - t * 0.22) + (h - 0.5) * 0.4, 0.7, 5.5) * 10) / 10,
        instDeltaQtrPp: spec.instVisible ? s.instDeltaQtrPp : 0,
        roicDelta: Math.round((s.roic - s.roicPrev - t * 1.4 * (h - 0.3)) * 10) / 10,
        marketShareDelta: Math.round(((s.industryRankPct - 55) * 0.08 + (h - 0.5) * 2.4 * t) * 10) / 10,
        disclosed13FVisible: spec.instVisible,
      };
    }

    return {
      id: spec.id,
      label: spec.label,
      date: spec.date,
      daysAgo: spec.daysAgo,
      note: spec.note,
      points,
    };
  });
}

export interface MultiSignalFlags {
  instAdd: boolean;
  insiderAdd: boolean;
  buyback: boolean;
  epsUp: boolean;
  volumeSpike: boolean;
  priceDrop: boolean;
  unlockRisk: boolean;
}

export function getStockSignalFlags(s: StockRecord): MultiSignalFlags {
  return {
    instAdd: s.instDeltaQtrPp >= 1.2,
    insiderAdd:
      s.insiderAbnormal ||
      s.insiderTransactions.some((t) => t.txType === '主动买入'),
    buyback: s.buybackYieldPct >= 0.8,
    epsUp: s.epsRevision30D >= 2.0,
    volumeSpike: s.volumeRatio >= 2.0,
    priceDrop: s.priceChange30D <= -2.0,
    unlockRisk: s.hasUpcomingUnlock,
  };
}
