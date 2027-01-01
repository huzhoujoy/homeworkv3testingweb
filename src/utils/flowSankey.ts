import type { FlowRecord } from '../data/mockPulse';
import type { FlowInsiderRecord, InsiderEventKind } from '../data/mockFlowInsider';

export const USD_CNY_RATE = 7.2;

export type FlowDirection = 'inflow' | 'outflow' | 'missing';
export type Metric13FMode = 'amount' | 'ratio';
export type MetricInsiderMode = 'amount' | 'shares';
export type InsiderRole = 'CEO' | 'CFO' | '董事' | '其他高管';

export const ACTIVE_INSIDER_KINDS: ReadonlySet<InsiderEventKind> = new Set([
  '主动买入',
  '主动卖出',
]);

export interface SankeyTooltipLine {
  label: string;
  value: string;
  tone?: 'inflow' | 'outflow' | 'muted' | 'strong';
}

export interface SankeyNodeSpec {
  id: string;
  col: 0 | 1 | 2;
  label: string;
  sublabel?: string;
  /** Optional stock symbol for click-to-open drawer */
  symbol?: string;
  /** Deterministic order key independent of toggled line-width metric */
  stableSortValue: number;
  /** Total magnitude in current metric (for tooltip) */
  inValue: number;
  outValue: number;
  hasMissing?: boolean;
  missingLabel?: string;
  tooltipLines: SankeyTooltipLine[];
}

export interface SankeyLinkSpec {
  id: string;
  colFrom: 0 | 1;
  sourceId: string;
  targetId: string;
  direction: FlowDirection;
  /** Strictly proportional width value in the currently active metric mode */
  value: number;
  /** Signed inflow - outflow for the exact same (sourceId, targetId) pair */
  pairNet: number;
  /** True when both inflow and outflow links exist between the exact same (sourceId, targetId) pair */
  hasDualBand: boolean;
  /** Path IDs tying this link to full left-to-right chains for hover highlighting */
  chainIds: string[];
  label: string;
  tooltipLines: SankeyTooltipLine[];
}

export interface SankeyModel {
  nodes: SankeyNodeSpec[];
  links: SankeyLinkSpec[];
  /** Node IDs ordered per column (col 0, col 1, col 2) — stable across metric mode switches */
  columnOrder: [string[], string[], string[]];
  metricLabel: string;
  formulaText: string;
  disclaimer?: string;
  periodInfo?: string;
  unitSuffix: string;
  valueFormatter: (v: number) => string;
  hasMissingData: boolean;
  missingNotice?: string;
}

export interface LayoutNode extends SankeyNodeSpec {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LayoutLink extends SankeyLinkSpec {
  thickness: number;
  hitWidth: number;
  isThin: boolean;
  y0Center: number;
  y1Center: number;
  ribbonD: string;
  centerPathD: string;
}

export interface SankeyLayoutResult {
  width: number;
  height: number;
  nodes: LayoutNode[];
  links: LayoutLink[];
  colX: [number, number, number];
  nodeWidth: number;
}

export function fmtUsdM(m: number): string {
  const abs = Math.abs(m);
  if (abs >= 1000) return `$${(m / 1000).toFixed(2)}B`;
  if (abs >= 1) return `$${m.toFixed(1).replace(/\.0$/, '')}M`;
  return `$${(m * 1000).toFixed(0)}K`;
}

export function fmtUsdExact(usd: number): string {
  const abs = Math.abs(usd);
  if (abs >= 1_000_000) return `$${(usd / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `$${Math.round(usd / 1_000).toLocaleString('en-US')}K`;
  return `$${Math.round(usd).toLocaleString('en-US')}`;
}

export function fmtOrigCurrency(amount: number, currency: 'USD' | 'CNY'): string {
  const sym = currency === 'CNY' ? '¥' : '$';
  const abs = Math.abs(amount);
  if (abs >= 10_000_000 && currency === 'CNY') return `${sym}${(amount / 10_000).toFixed(1)}万`;
  if (abs >= 1_000_000) return `${sym}${(amount / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${sym}${Math.round(amount / 1_000).toLocaleString('en-US')}K`;
  return `${sym}${Math.round(amount).toLocaleString('en-US')}`;
}

export function fmtShares(shares: number): string {
  return `${Math.round(shares).toLocaleString('en-US')} 股`;
}

export function fmtPct(pct: number): string {
  if (pct > 0 && pct < 0.01) return '<0.01%';
  return `${pct.toFixed(pct >= 10 ? 1 : 2).replace(/\.?0+$/, '')}%`;
}

/**
 * Primary role normalization — each transaction maps to ONE primary role so it is never double-counted.
 * Priority: CEO > CFO > 董事 (incl. 董事长/独立董事) > 其他高管.
 */
export function normalizePrimaryRole(rawRole: string): InsiderRole {
  const r = rawRole.toUpperCase();
  if (r.includes('CEO') || r.includes('首席执行官')) return 'CEO';
  if (r.includes('CFO') || r.includes('财务总监') || r.includes('首席财务官')) return 'CFO';
  if (r.includes('董事') || r.includes('DIRECTOR')) return '董事';
  return '其他高管';
}

/**
 * Convert an amount in USD or CNY to USD using the repository's fixed rate (USD/CNY = 7.2).
 */
export function toUsd(amount: number, currency: 'USD' | 'CNY'): number {
  return currency === 'CNY' ? amount / USD_CNY_RATE : amount;
}

/**
 * Splits a 13F FlowRecord across its theme weights so multi-theme stocks are never double-counted.
 * Normalized so weights always sum to exactly 1.
 */
export function split13FRecordByThemes(r: FlowRecord): { theme: string; weight: number; estChangeM: number; shareDelta: number | null }[] {
  if (!r.themeSplits || r.themeSplits.length === 0) {
    return [{ theme: r.theme, weight: 1, estChangeM: r.estChangeM, shareDelta: r.shareDelta ?? null }];
  }
  const totalW = r.themeSplits.reduce((acc, s) => acc + Math.max(0, s.weight), 0);
  if (totalW <= 0) {
    const eq = 1 / r.themeSplits.length;
    return r.themeSplits.map((s) => ({
      theme: s.theme,
      weight: eq,
      estChangeM: r.estChangeM * eq,
      shareDelta: r.shareDelta != null ? r.shareDelta * eq : null,
    }));
  }
  return r.themeSplits.map((s) => {
    const w = Math.max(0, s.weight) / totalW;
    return {
      theme: s.theme,
      weight: w,
      estChangeM: r.estChangeM * w,
      shareDelta: r.shareDelta != null ? r.shareDelta * w : null,
    };
  });
}

export interface Build13FOptions {
  metricMode: Metric13FMode;
  symbolSet?: Set<string>;
  stockNameMap?: Map<string, string>;
  actionFilter?: 'all' | '新建仓' | '增持' | '减持' | '清仓';
  themeFilter?: string; // 'all' or specific theme
  lockedColumnOrder?: [string[], string[], string[]];
}

interface AggEdge {
  sourceId: string;
  targetId: string;
  colFrom: 0 | 1;
  direction: FlowDirection;
  amountM: number;
  ratioPct: number;
  shareDeltaSum: number;
  hasShareDelta: boolean;
  chainIds: Set<string>;
  institutions: Set<string>;
  themes: Set<string>;
  symbols: Set<string>;
  actions: Set<string>;
  period: string;
  disclosedAt: string;
  priorPortfolioM: number | null;
  refPrice: number | null;
  hasMissingPrior: boolean;
}

export function build13FSankeyModel(
  records: FlowRecord[],
  opts: Build13FOptions,
): SankeyModel {
  const { metricMode, symbolSet, stockNameMap, actionFilter = 'all', themeFilter = 'all', lockedColumnOrder } = opts;

  // 1. Expand multi-theme splits first so filtering by theme NEVER double-counts or alters the full portfolio denominator.
  interface ExpandedSlice {
    chainId: string;
    institution: string;
    theme: string;
    symbol: string;
    action: FlowRecord['action'];
    direction: FlowDirection;
    weight: number;
    amountM: number;
    ratioPct: number; // Always divided by FULL prior-period portfolio (priorPortfolioM)!
    priorPortfolioM: number | null;
    hasComparablePrior: boolean;
    shareDelta: number | null;
    refPrice: number | null;
    period: string;
    disclosedAt: string;
  }

  const slices: ExpandedSlice[] = [];
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    if (symbolSet && !symbolSet.has(r.symbol)) continue;

    const missingPrior = r.hasComparablePrior === false || r.priorPortfolioM == null || r.priorPortfolioM <= 0;
    const isBuy = r.action === '新建仓' || r.action === '增持';
    const isSell = r.action === '减持' || r.action === '清仓';
    const direction: FlowDirection = missingPrior || (!isBuy && !isSell)
      ? 'missing'
      : isBuy
        ? 'inflow'
        : 'outflow';

    if (actionFilter !== 'all') {
      if (missingPrior || r.action !== actionFilter) continue;
    }

    const parts = split13FRecordByThemes(r);
    for (const part of parts) {
      if (themeFilter !== 'all' && part.theme !== themeFilter) continue;
      const ratioPct = !missingPrior && r.priorPortfolioM && r.priorPortfolioM > 0
        ? (Math.abs(part.estChangeM) / r.priorPortfolioM) * 100
        : 0;
      slices.push({
        chainId: `${r.id ?? i}::${part.theme}`,
        institution: r.institution,
        theme: part.theme,
        symbol: r.symbol,
        action: r.action,
        direction,
        weight: part.weight,
        amountM: Math.abs(part.estChangeM),
        ratioPct,
        priorPortfolioM: missingPrior ? null : (r.priorPortfolioM ?? null),
        hasComparablePrior: !missingPrior,
        shareDelta: part.shareDelta,
        refPrice: r.refPrice ?? null,
        period: r.period,
        disclosedAt: r.disclosedAt,
      });
    }
  }

  // 2. Aggregate edges separately by direction (NO merging inflow & outflow!).
  const edgeMap = new Map<string, AggEdge>();
  const addEdge = (
    colFrom: 0 | 1,
    sourceId: string,
    targetId: string,
    sl: ExpandedSlice,
  ) => {
    const k = `${colFrom}||${sourceId}||${targetId}||${sl.direction}`;
    let e = edgeMap.get(k);
    if (!e) {
      e = {
        sourceId,
        targetId,
        colFrom,
        direction: sl.direction,
        amountM: 0,
        ratioPct: 0,
        shareDeltaSum: 0,
        hasShareDelta: false,
        chainIds: new Set(),
        institutions: new Set(),
        themes: new Set(),
        symbols: new Set(),
        actions: new Set(),
        period: sl.period,
        disclosedAt: sl.disclosedAt,
        priorPortfolioM: sl.priorPortfolioM,
        refPrice: sl.refPrice,
        hasMissingPrior: false,
      };
      edgeMap.set(k, e);
    }
    e.amountM += sl.amountM;
    e.ratioPct += sl.ratioPct;
    if (sl.shareDelta != null) {
      e.shareDeltaSum += sl.shareDelta;
      e.hasShareDelta = true;
    }
    if (!sl.hasComparablePrior) e.hasMissingPrior = true;
    e.chainIds.add(sl.chainId);
    e.institutions.add(sl.institution);
    e.themes.add(sl.theme);
    e.symbols.add(sl.symbol);
    e.actions.add(sl.action);
  };

  const instIds = new Set<string>();
  const themeIds = new Set<string>();
  const stockIds = new Set<string>();
  const nodeMeta = new Map<string, {
    col: 0 | 1 | 2;
    label: string;
    symbol?: string;
    stableSortAmount: number;
    inVal: number;
    outVal: number;
    inAmtM: number;
    outAmtM: number;
    inRatio: number;
    outRatio: number;
    priorPortfolioM: number | null;
    hasMissing: boolean;
    chainCount: number;
  }>();

  const touchNode = (
    id: string,
    col: 0 | 1 | 2,
    label: string,
    sl: ExpandedSlice,
    symbol?: string,
  ) => {
    let m = nodeMeta.get(id);
    if (!m) {
      m = {
        col,
        label,
        symbol,
        stableSortAmount: 0,
        inVal: 0,
        outVal: 0,
        inAmtM: 0,
        outAmtM: 0,
        inRatio: 0,
        outRatio: 0,
        priorPortfolioM: col === 0 ? sl.priorPortfolioM : null,
        hasMissing: false,
        chainCount: 0,
      };
      nodeMeta.set(id, m);
    }
    const curVal = metricMode === 'amount' ? sl.amountM : sl.ratioPct;
    m.stableSortAmount += sl.amountM;
    m.chainCount += 1;
    if (!sl.hasComparablePrior) {
      m.hasMissing = true;
    } else if (sl.direction === 'inflow') {
      m.inVal += curVal;
      m.inAmtM += sl.amountM;
      m.inRatio += sl.ratioPct;
    } else if (sl.direction === 'outflow') {
      m.outVal += curVal;
      m.outAmtM += sl.amountM;
      m.outRatio += sl.ratioPct;
    }
  };

  for (const sl of slices) {
    const iId = `inst:${sl.institution}`;
    const tId = `theme:${sl.theme}`;
    const sId = `stock:${sl.symbol}`;
    instIds.add(iId);
    themeIds.add(tId);
    stockIds.add(sId);

    addEdge(0, iId, tId, sl);
    addEdge(1, tId, sId, sl);

    const stockName = stockNameMap?.get(sl.symbol);
    touchNode(iId, 0, sl.institution, sl);
    touchNode(tId, 1, sl.theme, sl);
    touchNode(sId, 2, stockName ? `${sl.symbol} ${stockName}` : sl.symbol, sl, sl.symbol);
  }

  // 3. Pair net & dual-band detection
  const pairTotals = new Map<string, { inVal: number; outVal: number; hasIn: boolean; hasOut: boolean }>();
  for (const e of edgeMap.values()) {
    const pk = `${e.colFrom}||${e.sourceId}||${e.targetId}`;
    const pt = pairTotals.get(pk) ?? { inVal: 0, outVal: 0, hasIn: false, hasOut: false };
    const v = metricMode === 'amount' ? e.amountM : e.ratioPct;
    if (e.direction === 'inflow') {
      pt.inVal += v;
      pt.hasIn = true;
    } else if (e.direction === 'outflow') {
      pt.outVal += v;
      pt.hasOut = true;
    }
    pairTotals.set(pk, pt);
  }

  const formatVal = (v: number) => (metricMode === 'amount' ? fmtUsdM(v) : fmtPct(v));
  const formulaLabel =
    metricMode === 'amount'
      ? '经拆股等公司行动调整后的持股数量变化 × 统一参考价格'
      : '|估算增减持金额| ÷ 该机构上期 13F 披露组合总市值';

  const links: SankeyLinkSpec[] = Array.from(edgeMap.values()).map((e) => {
    const pk = `${e.colFrom}||${e.sourceId}||${e.targetId}`;
    const pt = pairTotals.get(pk)!;
    const isMissing = e.direction === 'missing';
    const v = isMissing ? 0 : metricMode === 'amount' ? e.amountM : e.ratioPct;
    const srcLabel = nodeMeta.get(e.sourceId)?.label ?? e.sourceId;
    const tgtLabel = nodeMeta.get(e.targetId)?.label ?? e.targetId;
    const dirLabel = isMissing
      ? '缺少可比报告'
      : e.direction === 'inflow'
        ? `＋ 估算增持（${Array.from(e.actions).join('/')}）`
        : `－ 估算减持（${Array.from(e.actions).join('/')}）`;

    const dirTone: SankeyTooltipLine['tone'] = e.direction === 'inflow' ? 'inflow' : e.direction === 'outflow' ? 'outflow' : 'muted';
    const tooltipLines: SankeyTooltipLine[] = [
      { label: '路径', value: `${srcLabel} → ${tgtLabel}`, tone: 'strong' },
      { label: '方向', value: dirLabel, tone: dirTone },
      {
        label: metricMode === 'amount' ? '估算增持 / 减持金额' : '占机构上期组合比',
        value: isMissing ? '缺少可比报告（不推算新开/清仓）' : formatVal(v),
        tone: dirTone,
      },
    ];
    if (!isMissing) {
      if (metricMode === 'amount') {
        tooltipLines.push({ label: '占机构上期组合比', value: fmtPct(e.ratioPct) });
      } else {
        tooltipLines.push({ label: '估算增持 / 减持金额', value: fmtUsdM(e.amountM) });
        if (e.colFrom === 0 && e.priorPortfolioM != null) {
          tooltipLines.push({ label: '分母（上期完整组合）', value: fmtUsdM(e.priorPortfolioM) });
        }
        if (e.colFrom === 1) {
          tooltipLines.push({ label: '口径提示', value: '跨机构占比之和非市场份额或单机构仓位', tone: 'muted' });
        }
      }
      if (e.hasShareDelta) {
        const sText = `${e.shareDeltaSum >= 0 ? '+' : ''}${Math.round(e.shareDeltaSum).toLocaleString('en-US')} 股`;
        tooltipLines.push({ label: '调整后持股变动', value: sText });
      }
      if (e.refPrice != null && e.symbols.size === 1) {
        tooltipLines.push({ label: '统一参考价格', value: `$${e.refPrice.toFixed(2)}` });
      }
      if (pt.hasIn && pt.hasOut) {
        const net = pt.inVal - pt.outVal;
        tooltipLines.push({
          label: '同路径净额',
          value: `${net >= 0 ? '+' : '-'}${formatVal(Math.abs(net))}`,
          tone: net >= 0 ? 'inflow' : 'outflow',
        });
      }
    }
    tooltipLines.push({ label: '报告期 / 披露日', value: `${e.period} · ${e.disclosedAt}`, tone: 'muted' });
    tooltipLines.push({ label: '线宽计算口径', value: formulaLabel, tone: 'muted' });

    return {
      id: `${e.colFrom}|${e.sourceId}|${e.targetId}|${e.direction}`,
      colFrom: e.colFrom,
      sourceId: e.sourceId,
      targetId: e.targetId,
      direction: e.direction,
      value: v,
      pairNet: pt.inVal - pt.outVal,
      hasDualBand: pt.hasIn && pt.hasOut,
      chainIds: Array.from(e.chainIds),
      label: `${srcLabel} → ${tgtLabel}`,
      tooltipLines,
    };
  });

  const nodes: SankeyNodeSpec[] = Array.from(nodeMeta.entries()).map(([id, m]) => {
    const tooltipLines: SankeyTooltipLine[] = [
      { label: '节点', value: m.label, tone: 'strong' },
    ];
    if (m.col === 0 && m.priorPortfolioM != null) {
      tooltipLines.push({ label: '上期完整 13F 组合', value: fmtUsdM(m.priorPortfolioM) });
    }
    if (m.inVal > 0 || m.outVal > 0) {
      if (m.inVal > 0) {
        tooltipLines.push({
          label: metricMode === 'amount' ? '＋ 估算增持' : '＋ 占比合计（参考）',
          value: metricMode === 'amount' ? fmtUsdM(m.inAmtM) : fmtPct(m.inRatio),
          tone: 'inflow',
        });
      }
      if (m.outVal > 0) {
        tooltipLines.push({
          label: metricMode === 'amount' ? '－ 估算减持' : '－ 占比合计（参考）',
          value: metricMode === 'amount' ? fmtUsdM(m.outAmtM) : fmtPct(m.outRatio),
          tone: 'outflow',
        });
      }
      if (m.col === 1 && metricMode === 'ratio') {
        tooltipLines.push({
          label: '口径提示',
          value: '多机构占比之和不代表市场份额或单机构仓位',
          tone: 'muted',
        });
      }
    }
    if (m.hasMissing && m.inVal === 0 && m.outVal === 0) {
      tooltipLines.push({ label: '状态', value: '缺少可比报告，无法计算变动或占比', tone: 'muted' });
    } else if (m.hasMissing) {
      tooltipLines.push({ label: '提示', value: '含缺少可比报告的机构记录', tone: 'muted' });
    }
    if (m.symbol) {
      tooltipLines.push({ label: '操作', value: '点击打开个股详情抽屉', tone: 'muted' });
    }

    return {
      id,
      col: m.col,
      label: m.label,
      sublabel:
        m.col === 0 && m.priorPortfolioM != null
          ? `组合 ${fmtUsdM(m.priorPortfolioM)}`
          : m.hasMissing && m.inVal === 0 && m.outVal === 0
            ? '缺少可比报告'
            : undefined,
      symbol: m.symbol,
      stableSortValue: m.stableSortAmount,
      inValue: m.inVal,
      outValue: m.outVal,
      hasMissing: m.hasMissing,
      missingLabel: m.hasMissing ? '缺少可比报告' : undefined,
      tooltipLines,
    };
  });

  // 4. Deterministic locked column order (based on amount so switching to ratio keeps EVERY node in place!)
  const sortCol = (ids: Set<string>, colIdx: 0 | 1 | 2): string[] => {
    const arr = Array.from(ids);
    const locked = lockedColumnOrder?.[colIdx];
    const lockIdx = new Map<string, number>();
    if (locked) locked.forEach((id, idx) => lockIdx.set(id, idx));

    return arr.sort((a, b) => {
      if (locked) {
        const ia = lockIdx.get(a);
        const ib = lockIdx.get(b);
        if (ia !== undefined && ib !== undefined) return ia - ib;
        if (ia !== undefined) return -1;
        if (ib !== undefined) return 1;
      }
      const ma = nodeMeta.get(a)!;
      const mb = nodeMeta.get(b)!;
      // Push missing-only institutions neatly to the bottom
      const aMissOnly = ma.hasMissing && ma.stableSortAmount === 0;
      const bMissOnly = mb.hasMissing && mb.stableSortAmount === 0;
      if (aMissOnly !== bMissOnly) return aMissOnly ? 1 : -1;
      if (mb.stableSortAmount !== ma.stableSortAmount) return mb.stableSortAmount - ma.stableSortAmount;
      return ma.label.localeCompare(mb.label, 'zh-CN');
    });
  };

  const hasMissingData = slices.some((s) => !s.hasComparablePrior);

  return {
    nodes,
    links,
    columnOrder: [sortCol(instIds, 0), sortCol(themeIds, 1), sortCol(stockIds, 2)],
    metricLabel: metricMode === 'amount' ? '按金额（估算增持 / 减持金额）' : '按机构占比（相对上期完整组合）',
    formulaText: formulaLabel,
    disclaimer:
      metricMode === 'ratio'
        ? '占比分母始终为机构上期 13F 完整披露组合市值（不受主题/个股筛选影响）；主题节点多家占比之和不代表市场份额或单机构仓位。'
        : '多主题标的已按权重拆分避免重复计数；估算金额 ≠ 实时资金净流入。',
    periodInfo: '2026Q3 · 2026-11-14/15 披露',
    unitSuffix: metricMode === 'amount' ? 'USD' : '%',
    valueFormatter: formatVal,
    hasMissingData,
    missingNotice: hasMissingData ? '部分机构缺少可比上期报告，已标注「缺少可比报告」且不推算新建仓/清仓' : undefined,
  };
}

export interface BuildInsiderOptions {
  metricMode: MetricInsiderMode;
  symbolSet?: Set<string>;
  stockFilter?: string; // 'all' or specific symbol
  includeNonActive?: boolean;
  allowedNonActiveKinds?: Set<InsiderEventKind>;
  lockedColumnOrder?: [string[], string[], string[]];
}

interface InsiderResolved {
  id: string;
  chainId: string;
  role: InsiderRole;
  rawRole: string;
  person: string;
  personNodeId: string;
  symbol: string;
  stockName: string;
  currency: 'USD' | 'CNY';
  date: string;
  eventKind: InsiderEventKind;
  isActive: boolean;
  direction: FlowDirection;
  shares: number | null;
  unitPrice: number | null;
  amountOrig: number | null;
  amountUsd: number | null;
  amountSource: 'disclosed' | 'price_x_shares' | 'missing';
  note?: string;
}

interface InsiderAggEdge {
  colFrom: 0 | 1;
  sourceId: string;
  targetId: string;
  direction: FlowDirection;
  amountUsdSum: number;
  hasAmount: boolean;
  hasMissingAmount: boolean;
  sharesSum: number;
  hasShares: boolean;
  origAmounts: Map<'USD' | 'CNY', number>;
  chainIds: Set<string>;
  roles: Set<InsiderRole>;
  rawRoles: Set<string>;
  persons: Set<string>;
  symbols: Set<string>;
  eventKinds: Set<InsiderEventKind>;
  dates: string[];
  unitPrices: { price: number; currency: 'USD' | 'CNY' }[];
  notes: string[];
}

export function buildInsiderSankeyModel(
  records: FlowInsiderRecord[],
  opts: BuildInsiderOptions,
): SankeyModel {
  const {
    metricMode,
    symbolSet,
    stockFilter = 'all',
    includeNonActive = false,
    allowedNonActiveKinds,
    lockedColumnOrder,
  } = opts;

  const resolved: InsiderResolved[] = [];
  for (const r of records) {
    if (symbolSet && !symbolSet.has(r.symbol)) continue;
    if (stockFilter !== 'all' && r.symbol !== stockFilter) continue;

    const isActive = ACTIVE_INSIDER_KINDS.has(r.eventKind);
    if (!isActive) {
      if (!includeNonActive) continue;
      if (allowedNonActiveKinds && !allowedNonActiveKinds.has(r.eventKind)) continue;
    }

    const role = normalizePrimaryRole(r.rawRole);
    let amountOrig: number | null = null;
    let amountSource: InsiderResolved['amountSource'] = 'missing';

    if (r.disclosedAmount !== null && r.disclosedAmount !== undefined) {
      amountOrig = r.disclosedAmount;
      amountSource = 'disclosed';
    } else if (r.unitPrice !== null && r.shares !== null) {
      amountOrig = r.unitPrice * r.shares;
      amountSource = 'price_x_shares';
    }

    const amountUsd = amountOrig !== null ? toUsd(amountOrig, r.currency) : null;
    const isBuy = r.eventKind === '主动买入';
    const isSell = r.eventKind === '主动卖出' || r.eventKind === '10b5-1计划' || r.eventKind === '代扣税' || r.eventKind === '解禁';

    let direction: FlowDirection = isBuy ? 'inflow' : isSell ? 'outflow' : 'missing';
    if (metricMode === 'amount' && amountUsd === null) {
      direction = 'missing';
    } else if (metricMode === 'shares' && (r.shares === null || r.shares <= 0)) {
      direction = 'missing';
    }

    resolved.push({
      id: r.id,
      chainId: r.id,
      role,
      rawRole: r.rawRole,
      person: r.person,
      personNodeId: `person:${r.person}::${r.symbol}`,
      symbol: r.symbol,
      stockName: r.stockName,
      currency: r.currency,
      date: r.date,
      eventKind: r.eventKind,
      isActive,
      direction,
      shares: r.shares,
      unitPrice: r.unitPrice,
      amountOrig,
      amountUsd,
      amountSource,
      note: r.note,
    });
  }

  // Compute same-direction total shares per stock (for "占本期该股票管理层买入/卖出股数的 X%" tooltip)
  const stockDirShares = new Map<string, number>();
  for (const x of resolved) {
    if (x.shares === null || x.shares <= 0) continue;
    if (x.direction === 'inflow' || x.direction === 'outflow') {
      const k = `${x.symbol}||${x.direction}`;
      stockDirShares.set(k, (stockDirShares.get(k) ?? 0) + x.shares);
    } else if (x.eventKind === '主动买入' || x.eventKind === '主动卖出') {
      const dir = x.eventKind === '主动买入' ? 'inflow' : 'outflow';
      const k = `${x.symbol}||${dir}`;
      stockDirShares.set(k, (stockDirShares.get(k) ?? 0) + x.shares);
    }
  }

  const edgeMap = new Map<string, InsiderAggEdge>();
  const addEdge = (colFrom: 0 | 1, sourceId: string, targetId: string, x: InsiderResolved) => {
    const k = `${colFrom}||${sourceId}||${targetId}||${x.direction}`;
    let e = edgeMap.get(k);
    if (!e) {
      e = {
        colFrom,
        sourceId,
        targetId,
        direction: x.direction,
        amountUsdSum: 0,
        hasAmount: false,
        hasMissingAmount: false,
        sharesSum: 0,
        hasShares: false,
        origAmounts: new Map(),
        chainIds: new Set(),
        roles: new Set(),
        rawRoles: new Set(),
        persons: new Set(),
        symbols: new Set(),
        eventKinds: new Set(),
        dates: [],
        unitPrices: [],
        notes: [],
      };
      edgeMap.set(k, e);
    }
    if (x.amountUsd !== null && x.amountOrig !== null) {
      e.amountUsdSum += Math.abs(x.amountUsd);
      e.hasAmount = true;
      e.origAmounts.set(x.currency, (e.origAmounts.get(x.currency) ?? 0) + Math.abs(x.amountOrig));
    } else {
      e.hasMissingAmount = true;
    }
    if (x.shares !== null) {
      e.sharesSum += Math.abs(x.shares);
      e.hasShares = true;
    }
    e.chainIds.add(x.chainId);
    e.roles.add(x.role);
    e.rawRoles.add(x.rawRole);
    e.persons.add(x.person);
    e.symbols.add(x.symbol);
    e.eventKinds.add(x.eventKind);
    e.dates.push(x.date);
    if (x.unitPrice !== null) e.unitPrices.push({ price: x.unitPrice, currency: x.currency });
    if (x.note) e.notes.push(x.note);
  };

  const col0Ids = new Set<string>();
  const col1Ids = new Set<string>();
  const col2Ids = new Set<string>();
  const nodeMeta = new Map<string, {
    col: 0 | 1 | 2;
    label: string;
    sublabel?: string;
    symbol?: string;
    stableSortValue: number;
    inVal: number;
    outVal: number;
    inUsd: number;
    outUsd: number;
    inShares: number;
    outShares: number;
    hasMissing: boolean;
  }>();

  const touchNode = (
    id: string,
    col: 0 | 1 | 2,
    label: string,
    x: InsiderResolved,
    sublabel?: string,
    symbol?: string,
  ) => {
    let m = nodeMeta.get(id);
    if (!m) {
      m = {
        col,
        label,
        sublabel,
        symbol,
        stableSortValue: 0,
        inVal: 0,
        outVal: 0,
        inUsd: 0,
        outUsd: 0,
        inShares: 0,
        outShares: 0,
        hasMissing: false,
      };
      nodeMeta.set(id, m);
    }
    // Stable sort value uses USD amount (fallback shares * 15) — independent of metric toggle!
    m.stableSortValue += x.amountUsd !== null ? Math.abs(x.amountUsd) : (x.shares ?? 0) * 0.01;
    const v = metricMode === 'amount' ? (x.amountUsd ?? 0) : (x.shares ?? 0);
    if (x.direction === 'missing') {
      m.hasMissing = true;
    } else if (x.direction === 'inflow') {
      m.inVal += Math.abs(v);
      m.inUsd += Math.abs(x.amountUsd ?? 0);
      m.inShares += Math.abs(x.shares ?? 0);
    } else {
      m.outVal += Math.abs(v);
      m.outUsd += Math.abs(x.amountUsd ?? 0);
      m.outShares += Math.abs(x.shares ?? 0);
    }
  };

  for (const x of resolved) {
    const rId = `role:${x.role}`;
    const pId = x.personNodeId;
    const sId = `stock:${x.symbol}`;
    col0Ids.add(rId);
    col1Ids.add(pId);
    col2Ids.add(sId);

    addEdge(0, rId, pId, x);
    addEdge(1, pId, sId, x);

    touchNode(rId, 0, x.role, x);
    touchNode(pId, 1, x.person, x, stockFilter === 'all' ? `${x.role} · ${x.symbol}` : x.rawRole);
    touchNode(sId, 2, `${x.symbol} ${x.stockName}`, x, undefined, x.symbol);
  }

  const pairTotals = new Map<string, { inVal: number; outVal: number; hasIn: boolean; hasOut: boolean }>();
  for (const e of edgeMap.values()) {
    const pk = `${e.colFrom}||${e.sourceId}||${e.targetId}`;
    const pt = pairTotals.get(pk) ?? { inVal: 0, outVal: 0, hasIn: false, hasOut: false };
    const v = metricMode === 'amount' ? e.amountUsdSum : e.sharesSum;
    if (e.direction === 'inflow') {
      pt.inVal += v;
      pt.hasIn = true;
    } else if (e.direction === 'outflow') {
      pt.outVal += v;
      pt.hasOut = true;
    }
    pairTotals.set(pk, pt);
  }

  const fmtVal = (v: number) => (metricMode === 'amount' ? fmtUsdExact(v) : fmtShares(v));
  const formulaLabel =
    metricMode === 'amount'
      ? `披露成交金额优先，缺失则用 单价 × 股数（跨市场按 USD/CNY = ${USD_CNY_RATE} 折算）`
      : stockFilter === 'all'
        ? '实际成交股数（多股票视图仅供参考，跨股对比建议切换「按金额」）'
        : '该股票实际成交股数（买入 / 卖出各自独立聚合）';

  const links: SankeyLinkSpec[] = Array.from(edgeMap.values()).map((e) => {
    const pk = `${e.colFrom}||${e.sourceId}||${e.targetId}`;
    const pt = pairTotals.get(pk)!;
    const isMissing = e.direction === 'missing';
    const val = isMissing ? 0 : metricMode === 'amount' ? e.amountUsdSum : e.sharesSum;
    const srcLabel = nodeMeta.get(e.sourceId)?.label ?? e.sourceId;
    const tgtLabel = nodeMeta.get(e.targetId)?.label ?? e.targetId;
    const kindsText = Array.from(e.eventKinds).join('/');
    const dirLabel = isMissing
      ? metricMode === 'amount' && e.hasMissingAmount && !e.hasAmount
        ? `数据缺失（${kindsText}）`
        : kindsText
      : e.direction === 'inflow'
        ? `＋ ${kindsText}`
        : `－ ${kindsText}`;

    const origText = Array.from(e.origAmounts.entries())
      .map(([cur, amt]) => fmtOrigCurrency(amt, cur))
      .join(' + ');

    const dirTone: SankeyTooltipLine['tone'] = e.direction === 'inflow' ? 'inflow' : e.direction === 'outflow' ? 'outflow' : 'muted';
    const tooltipLines: SankeyTooltipLine[] = [
      { label: '路径', value: `${srcLabel} → ${tgtLabel}`, tone: 'strong' },
      { label: '类型 / 方向', value: dirLabel, tone: dirTone },
    ];

    if (metricMode === 'amount') {
      tooltipLines.push({
        label: '折算金额 (USD)',
        value: e.hasAmount ? fmtUsdExact(e.amountUsdSum) : '数据缺失',
        tone: e.hasAmount ? dirTone : 'muted',
      });
      if (origText) {
        tooltipLines.push({ label: '原币金额', value: origText });
      }
      if (e.hasShares) {
        tooltipLines.push({ label: '成交股数', value: fmtShares(e.sharesSum) });
      }
    } else {
      tooltipLines.push({
        label: '成交股数',
        value: e.hasShares ? fmtShares(e.sharesSum) : '数据缺失',
        tone: e.hasShares ? dirTone : 'muted',
      });
      tooltipLines.push({
        label: '折算金额 (USD)',
        value: e.hasAmount ? fmtUsdExact(e.amountUsdSum) : '数据缺失',
        tone: e.hasAmount ? undefined : 'muted',
      });
      if (origText && e.origAmounts.has('CNY')) {
        tooltipLines.push({ label: '原币金额', value: origText });
      }
    }

    // Role share of same-direction trades on that stock
    if (e.symbols.size === 1 && e.hasShares && (e.direction === 'inflow' || e.direction === 'outflow')) {
      const sym = Array.from(e.symbols)[0];
      const totalDir = stockDirShares.get(`${sym}||${e.direction}`) ?? 0;
      if (totalDir > 0) {
        const sharePct = (e.sharesSum / totalDir) * 100;
        const verb = e.direction === 'inflow' ? '买入' : '卖出';
        const roleName = Array.from(e.roles).join('/');
        tooltipLines.push({
          label: '同方向占比',
          value: `${roleName} ${verb} ${fmtShares(e.sharesSum)}，占本期该股票管理层${verb}股数的 ${fmtPct(sharePct)}`,
        });
      }
    }

    if (e.rawRoles.size === 1) {
      const rr = Array.from(e.rawRoles)[0];
      if (rr.includes('/')) {
        tooltipLines.push({ label: '角色归并', value: `原披露「${rr}」→ 主角色「${Array.from(e.roles)[0]}」（仅计1次）`, tone: 'muted' });
      }
    }

    if (pt.hasIn && pt.hasOut) {
      const net = pt.inVal - pt.outVal;
      tooltipLines.push({
        label: '同路径净额',
        value: `${net >= 0 ? '+' : '-'}${fmtVal(Math.abs(net))}`,
        tone: net >= 0 ? 'inflow' : 'outflow',
      });
    }

    if (e.dates.length > 0) {
      const uniq = Array.from(new Set(e.dates)).sort();
      tooltipLines.push({ label: '交易日期', value: uniq.join(', '), tone: 'muted' });
    }
    tooltipLines.push({ label: '线宽计算口径', value: formulaLabel, tone: 'muted' });

    return {
      id: `${e.colFrom}|${e.sourceId}|${e.targetId}|${e.direction}`,
      colFrom: e.colFrom,
      sourceId: e.sourceId,
      targetId: e.targetId,
      direction: e.direction,
      value: val,
      pairNet: pt.inVal - pt.outVal,
      hasDualBand: pt.hasIn && pt.hasOut,
      chainIds: Array.from(e.chainIds),
      label: `${srcLabel} → ${tgtLabel}`,
      tooltipLines,
    };
  });

  const nodes: SankeyNodeSpec[] = Array.from(nodeMeta.entries()).map(([id, m]) => {
    const tooltipLines: SankeyTooltipLine[] = [
      { label: '节点', value: m.label, tone: 'strong' },
    ];
    if (m.inUsd > 0 || m.inShares > 0) {
      tooltipLines.push({
        label: '＋ 买入汇总',
        value: metricMode === 'amount' ? fmtUsdExact(m.inUsd) : `${fmtShares(m.inShares)}（${fmtUsdExact(m.inUsd)}）`,
        tone: 'inflow',
      });
    }
    if (m.outUsd > 0 || m.outShares > 0) {
      tooltipLines.push({
        label: '－ 卖出汇总',
        value: metricMode === 'amount' ? fmtUsdExact(m.outUsd) : `${fmtShares(m.outShares)}（${fmtUsdExact(m.outUsd)}）`,
        tone: 'outflow',
      });
    }
    if (m.hasMissing) {
      tooltipLines.push({
        label: '缺失提示',
        value: metricMode === 'amount' ? '包含缺少价格/金额记录（数据缺失，非 0）' : '包含非主动/无股数记录',
        tone: 'muted',
      });
    }
    if (m.symbol) {
      tooltipLines.push({ label: '操作', value: '点击打开个股详情抽屉', tone: 'muted' });
    }
    return {
      id,
      col: m.col,
      label: m.label,
      sublabel: m.sublabel,
      symbol: m.symbol,
      stableSortValue: m.stableSortValue,
      inValue: m.inVal,
      outValue: m.outVal,
      hasMissing: m.hasMissing,
      missingLabel: m.hasMissing ? '数据缺失' : undefined,
      tooltipLines,
    };
  });

  const sortCol = (ids: Set<string>, colIdx: 0 | 1 | 2): string[] => {
    const arr = Array.from(ids);
    const locked = lockedColumnOrder?.[colIdx];
    const lockIdx = new Map<string, number>();
    if (locked) locked.forEach((id, idx) => lockIdx.set(id, idx));

    const roleRank: Record<string, number> = { CEO: 0, CFO: 1, 董事: 2, 其他高管: 3 };

    return arr.sort((a, b) => {
      if (locked) {
        const ia = lockIdx.get(a);
        const ib = lockIdx.get(b);
        if (ia !== undefined && ib !== undefined) return ia - ib;
        if (ia !== undefined) return -1;
        if (ib !== undefined) return 1;
      }
      const ma = nodeMeta.get(a)!;
      const mb = nodeMeta.get(b)!;
      if (colIdx === 0) {
        return (roleRank[ma.label] ?? 9) - (roleRank[mb.label] ?? 9);
      }
      if (mb.stableSortValue !== ma.stableSortValue) return mb.stableSortValue - ma.stableSortValue;
      return ma.label.localeCompare(mb.label, 'zh-CN');
    });
  };

  const hasMissingAmount = resolved.some((x) => x.amountUsd === null);

  return {
    nodes,
    links,
    columnOrder: [sortCol(col0Ids, 0), sortCol(col1Ids, 1), sortCol(col2Ids, 2)],
    metricLabel: metricMode === 'amount' ? '按金额（USD 折算口径）' : '按份额（实际成交股数）',
    formulaText: formulaLabel,
    disclaimer:
      stockFilter === 'all' && metricMode === 'shares'
        ? '多股票视图下按各自股数展示线宽，因每股价格差异较大，跨股比较建议切换至「按金额」或筛选单一股票。'
        : `多身份交易人仅取主披露身份（CEO > CFO > 董事 > 其他高管），每笔交易只计入一次；跨市场按 USD/CNY = ${USD_CNY_RATE} 折算。`,
    unitSuffix: metricMode === 'amount' ? 'USD' : '股',
    valueFormatter: fmtVal,
    hasMissingData: metricMode === 'amount' && hasMissingAmount,
    missingNotice:
      metricMode === 'amount' && hasMissingAmount
        ? '存在未披露成交价格的交易，在金额口径下标记为「数据缺失」（与 0 区分）；切换「按份额（股数）」可查看其完整股数。'
        : undefined,
  };
}

/**
 * Deterministic 3-column SVG Sankey geometry layout.
 * - Preserves exact `model.columnOrder` vertically across metric mode toggles!
 * - Keeps inflow & outflow as two strictly separate parallel ribbons.
 * - Uses proportional stroke widths with a minimum visible thickness and wide transparent hit target.
 */
export function layoutSankey3Col(
  model: SankeyModel,
  width: number,
  height: number,
): SankeyLayoutResult {
  const safeW = Math.max(460, width);
  const safeH = Math.max(260, height);
  // 实体节点为矩形卡片：内置文字 + 底部流入/流出占比条
  const nodeWidth = 124;
  const padLeft = 14;
  const padRight = 14;
  const padTop = 26;
  const padBottom = 18;
  const nodeGap = 9;
  const missingBandH = 4;
  const minPosBandH = 2;

  const usableW = safeW - padLeft - padRight - nodeWidth;
  const colX: [number, number, number] = [
    padLeft,
    padLeft + usableW * 0.5,
    padLeft + usableW,
  ];

  const nodeMap = new Map<string, SankeyNodeSpec>();
  for (const n of model.nodes) nodeMap.set(n.id, n);

  // Measure each node's raw outgoing / incoming magnitude for exact proportionality
  const rawOut = new Map<string, number>();
  const rawIn = new Map<string, number>();
  const missingOutCount = new Map<string, number>();
  const missingInCount = new Map<string, number>();

  for (const l of model.links) {
    if (l.direction === 'missing' || l.value <= 0) {
      missingOutCount.set(l.sourceId, (missingOutCount.get(l.sourceId) ?? 0) + 1);
      missingInCount.set(l.targetId, (missingInCount.get(l.targetId) ?? 0) + 1);
    } else {
      rawOut.set(l.sourceId, (rawOut.get(l.sourceId) ?? 0) + l.value);
      rawIn.set(l.targetId, (rawIn.get(l.targetId) ?? 0) + l.value);
    }
  }

  const colNodes = [
    model.columnOrder[0].map((id) => nodeMap.get(id)).filter((x): x is SankeyNodeSpec => Boolean(x)),
    model.columnOrder[1].map((id) => nodeMap.get(id)).filter((x): x is SankeyNodeSpec => Boolean(x)),
    model.columnOrder[2].map((id) => nodeMap.get(id)).filter((x): x is SankeyNodeSpec => Boolean(x)),
  ];

  const availH = safeH - padTop - padBottom;
  const nodeRawSum = (id: string) => Math.max(rawOut.get(id) ?? 0, rawIn.get(id) ?? 0);
  const nodeMissReserve = (id: string) =>
    Math.max(missingOutCount.get(id) ?? 0, missingInCount.get(id) ?? 0) * missingBandH;

  // Choose ONE shared vertical scale across all 3 columns so ribbons stay strictly proportional!
  let globalScale = Infinity;
  for (const list of colNodes) {
    if (list.length === 0) continue;
    const totalVal = list.reduce((a, n) => a + nodeRawSum(n.id), 0);
    const totalGap = Math.max(0, list.length - 1) * nodeGap;
    const totalMiss = list.reduce((a, n) => a + nodeMissReserve(n.id), 0);
    const minNodeReserve = list.length * 10; // ensure labels stay legible even on tiny flows
    const budget = Math.max(80, availH - totalGap - totalMiss);
    if (totalVal > 0) {
      globalScale = Math.min(globalScale, Math.max(budget - minNodeReserve * 0.2, budget * 0.85) / totalVal);
    }
  }
  if (!Number.isFinite(globalScale) || globalScale <= 0) globalScale = 1;

  // Compute node heights & vertical positions strictly respecting model.columnOrder
  const laidNodes: LayoutNode[] = [];
  const nodeLayoutMap = new Map<string, LayoutNode>();

  for (let c = 0; c < 3; c++) {
    const list = colNodes[c];
    if (list.length === 0) continue;

    // Raw desired height per node（下限给文字 + 占比条留位置）
    const minNodeH = Math.min(36, Math.max(16, ((availH - Math.max(0, list.length - 1) * nodeGap) / list.length) * 0.92));
    const heights = list.map((n) => {
      const valH = nodeRawSum(n.id) * globalScale;
      const missH = nodeMissReserve(n.id);
      return Math.max(minNodeH, valH + missH);
    });
    const totalH = heights.reduce((a, h) => a + h, 0) + Math.max(0, list.length - 1) * nodeGap;

    // Compress gently only if min-height padding overflows availH
    const compress = totalH > availH ? availH / totalH : 1;
    const adjGap = nodeGap * compress;
    const floorH = Math.min(minNodeH, Math.max(12, (availH - Math.max(0, list.length - 1) * adjGap) / list.length));
    const finalHeights = heights.map((h) => Math.max(floorH, h * compress));
    const finalTotal = finalHeights.reduce((a, h) => a + h, 0) + Math.max(0, list.length - 1) * adjGap;

    let y = padTop + (availH - finalTotal) * 0.5;
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      const ln: LayoutNode = {
        ...n,
        x: colX[c],
        y,
        w: nodeWidth,
        h: finalHeights[i],
      };
      laidNodes.push(ln);
      nodeLayoutMap.set(n.id, ln);
      y += finalHeights[i] + adjGap;
    }
  }

  // Order links deterministically: inflow (red) stacked above outflow (green) above missing (gray)
  const dirRank: Record<FlowDirection, number> = { inflow: 0, outflow: 1, missing: 2 };
  const nodeIdx = new Map<string, number>();
  for (let c = 0; c < 3; c++) {
    model.columnOrder[c].forEach((id, idx) => nodeIdx.set(id, idx));
  }

  // Pre-compute raw link thicknesses per side and scale gently to fit inside node rects
  const rawThick = new Map<string, number>();
  for (const l of model.links) {
    if (l.direction === 'missing' || l.value <= 0) {
      rawThick.set(l.id, missingBandH);
    } else {
      rawThick.set(l.id, Math.max(minPosBandH, l.value * globalScale));
    }
  }

  const outScaleFactor = new Map<string, number>();
  const inScaleFactor = new Map<string, number>();
  for (const ln of laidNodes) {
    const outLinks = model.links.filter((l) => l.sourceId === ln.id);
    const inLinks = model.links.filter((l) => l.targetId === ln.id);
    const outSum = outLinks.reduce((a, l) => a + (rawThick.get(l.id) ?? 0) + (outLinks.length > 1 ? 0.6 : 0), 0);
    const inSum = inLinks.reduce((a, l) => a + (rawThick.get(l.id) ?? 0) + (inLinks.length > 1 ? 0.6 : 0), 0);
    outScaleFactor.set(ln.id, outSum > ln.h ? ln.h / outSum : 1);
    inScaleFactor.set(ln.id, inSum > ln.h ? ln.h / inSum : 1);
  }

  // Compute ribbon Y anchors on source right edge and target left edge
  const outCursor = new Map<string, number>();
  const inCursor = new Map<string, number>();
  const outOffset = new Map<string, { y: number; h: number }>();
  const inOffset = new Map<string, { y: number; h: number }>();

  for (const ln of laidNodes) {
    const outLinks = model.links
      .filter((l) => l.sourceId === ln.id)
      .sort((a, b) => {
        const dy = (nodeIdx.get(a.targetId) ?? 0) - (nodeIdx.get(b.targetId) ?? 0);
        if (dy !== 0) return dy;
        return dirRank[a.direction] - dirRank[b.direction];
      });
    const outF = outScaleFactor.get(ln.id) ?? 1;
    const totalOutH = outLinks.reduce((a, l) => a + (rawThick.get(l.id) ?? 0) * outF, 0) + Math.max(0, outLinks.length - 1) * 0.6 * outF;
    let curY = ln.y + (ln.h - totalOutH) * 0.5;
    for (const l of outLinks) {
      const h = (rawThick.get(l.id) ?? 0) * outF;
      outOffset.set(l.id, { y: curY + h * 0.5, h });
      curY += h + 0.6 * outF;
    }
    outCursor.set(ln.id, curY);

    const inLinks = model.links
      .filter((l) => l.targetId === ln.id)
      .sort((a, b) => {
        const dy = (nodeIdx.get(a.sourceId) ?? 0) - (nodeIdx.get(b.sourceId) ?? 0);
        if (dy !== 0) return dy;
        return dirRank[a.direction] - dirRank[b.direction];
      });
    const inF = inScaleFactor.get(ln.id) ?? 1;
    const totalInH = inLinks.reduce((a, l) => a + (rawThick.get(l.id) ?? 0) * inF, 0) + Math.max(0, inLinks.length - 1) * 0.6 * inF;
    let curInY = ln.y + (ln.h - totalInH) * 0.5;
    for (const l of inLinks) {
      const h = (rawThick.get(l.id) ?? 0) * inF;
      inOffset.set(l.id, { y: curInY + h * 0.5, h });
      curInY += h + 0.6 * inF;
    }
    inCursor.set(ln.id, curInY);
  }

  // Use true proportional width (clamped to min of source/target anchor height only if compressed)
  const laidLinks: LayoutLink[] = model.links
    .map((l) => {
      const sNode = nodeLayoutMap.get(l.sourceId);
      const tNode = nodeLayoutMap.get(l.targetId);
      if (!sNode || !tNode) return null;

      const sAnchor = outOffset.get(l.id) ?? { y: sNode.y + sNode.h / 2, h: minPosBandH };
      const tAnchor = inOffset.get(l.id) ?? { y: tNode.y + tNode.h / 2, h: minPosBandH };
      const x0 = sNode.x + sNode.w;
      const x1 = tNode.x;
      const midX = (x0 + x1) * 0.5;

      const half0 = Math.max(0.9, sAnchor.h * 0.5);
      const half1 = Math.max(0.9, tAnchor.h * 0.5);
      const y0 = sAnchor.y;
      const y1 = tAnchor.y;

      const ribbonD = [
        `M ${x0.toFixed(1)} ${(y0 - half0).toFixed(1)}`,
        `C ${midX.toFixed(1)} ${(y0 - half0).toFixed(1)}, ${midX.toFixed(1)} ${(y1 - half1).toFixed(1)}, ${x1.toFixed(1)} ${(y1 - half1).toFixed(1)}`,
        `L ${x1.toFixed(1)} ${(y1 + half1).toFixed(1)}`,
        `C ${midX.toFixed(1)} ${(y1 + half1).toFixed(1)}, ${midX.toFixed(1)} ${(y0 + half0).toFixed(1)}, ${x0.toFixed(1)} ${(y0 + half0).toFixed(1)}`,
        'Z',
      ].join(' ');

      const centerPathD = `M ${x0.toFixed(1)} ${y0.toFixed(1)} C ${midX.toFixed(1)} ${y0.toFixed(1)}, ${midX.toFixed(1)} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
      const avgThick = Math.max(1.8, (sAnchor.h + tAnchor.h) * 0.5);

      return {
        ...l,
        thickness: avgThick,
        hitWidth: Math.max(avgThick + 6, 15),
        isThin: avgThick < 6,
        y0Center: y0,
        y1Center: y1,
        ribbonD,
        centerPathD,
      };
    })
    .filter((x): x is LayoutLink => x !== null);

  return {
    width: safeW,
    height: safeH,
    nodes: laidNodes,
    links: laidLinks,
    colX,
    nodeWidth,
  };
}
