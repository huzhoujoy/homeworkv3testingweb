import type {
  StockRecord,
  TodayAggregatedEvent,
  TodayCategoryTab,
  TodayDirection,
  TodayEvent,
  TodayFreshness,
  TodayHoldingCard,
  TodayLogicBucket,
  TodaySourceType,
  TodayWindow,
} from '../types/investment';
import { TODAY_AS_OF_ISO, TODAY_CAL_START_ISO } from '../data/mockToday';

export const TODAY_AS_OF_MS = Date.parse(TODAY_AS_OF_ISO);

export interface TodayFilterParams {
  window: TodayWindow;
  lastVisitIso: string;
  readIds: string[];
  onlyNew: boolean;
  onlyUnread: boolean;
  onlyMajor: boolean;
  scope: 'ALL' | 'US' | 'CN' | 'holding' | 'watchlist';
  direction: 'ALL' | TodayDirection;
  watchlist: string[];
  holdingSymbols: Set<string>;
  customStartIso?: string;
  customEndIso?: string;
  sourceFilter?: TodaySourceType | 'ALL';
  empty13F?: boolean;
}

export function getWindowBoundsMs(
  window: TodayWindow,
  lastVisitIso: string,
  customStartIso?: string,
  customEndIso?: string,
): { startMs: number; endMs: number; label: string } {
  const endMs = TODAY_AS_OF_MS;
  switch (window) {
    case '1h':
      return { startMs: endMs - 1 * 3600 * 1000, endMs, label: '最近1小时' };
    case '4h':
      return { startMs: endMs - 4 * 3600 * 1000, endMs, label: '最近4小时' };
    case '12h':
      return { startMs: endMs - 12 * 3600 * 1000, endMs, label: '最近12小时' };
    case '24h':
      return { startMs: endMs - 24 * 3600 * 1000, endMs, label: '最近24小时' };
    case '48h':
      return { startMs: endMs - 48 * 3600 * 1000, endMs, label: '最近48小时' };
    case '7d':
      return { startMs: endMs - 7 * 24 * 3600 * 1000, endMs, label: '最近7天' };
    case 'today_cal':
      return { startMs: Date.parse(TODAY_CAL_START_ISO), endMs, label: '今日（00:00起）' };
    case 'since_last': {
      const parsed = Date.parse(lastVisitIso);
      const startMs = Number.isFinite(parsed) ? Math.min(parsed, endMs) : endMs - 11 * 3600 * 1000;
      return { startMs, endMs, label: '上次查看以来' };
    }
    case 'unread':
      return { startMs: 0, endMs, label: '全部未读' };
    case 'custom': {
      const s = customStartIso ? Date.parse(customStartIso) : endMs - 24 * 3600 * 1000;
      const e = customEndIso ? Date.parse(customEndIso) : endMs;
      return {
        startMs: Number.isFinite(s) ? s : endMs - 24 * 3600 * 1000,
        endMs: Number.isFinite(e) ? Math.min(e, endMs) : endMs,
        label: '自定义时间',
      };
    }
  }
}

export function getTodayFreshnessTier(effectiveTimeIso: string, asOfMs = TODAY_AS_OF_MS): TodayFreshness {
  const ts = Date.parse(effectiveTimeIso);
  if (!Number.isFinite(ts)) return 'expired';
  const ageMin = (asOfMs - ts) / 60000;
  if (ageMin < 0 || ageMin > 24 * 60) return 'expired';
  if (ageMin <= 15) return 'new_15m';
  if (ageMin <= 60) return 'hot_1h';
  if (ageMin <= 240) return 'fresh_4h';
  if (ageMin <= 720) return 'normal_12h';
  return 'dim_24h';
}

export function fmtRelativeTime(effectiveTimeIso: string, asOfMs = TODAY_AS_OF_MS): string {
  const ts = Date.parse(effectiveTimeIso);
  if (!Number.isFinite(ts)) return '时间待确认';
  const diffMin = Math.max(0, Math.round((asOfMs - ts) / 60000));
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin}分钟前`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}小时前`;
  const diffD = Math.floor(diffH / 24);
  return `${diffD}天前`;
}

export function filterTodayEvents(events: TodayEvent[], params: TodayFilterParams): TodayEvent[] {
  const readSet = new Set(params.readIds);
  const watchSet = new Set(params.watchlist);
  const { startMs, endMs } = getWindowBoundsMs(
    params.window,
    params.lastVisitIso,
    params.customStartIso,
    params.customEndIso,
  );
  const lastVisitMs = Date.parse(params.lastVisitIso) || TODAY_AS_OF_MS - 11 * 3600 * 1000;

  return events.filter((ev) => {
    if (params.empty13F && ev.sourceType === '13f') return false;

    const ts = Date.parse(ev.effectiveTimeIso);
    if (!Number.isFinite(ts)) return false;

    // Strict (startMs, endMs] window check using publication/disclosure time
    if (params.window !== 'unread') {
      if (ts <= startMs || ts > endMs) return false;
    } else if (readSet.has(ev.id)) {
      return false;
    }

    if (params.onlyNew && ts <= lastVisitMs) return false;
    if (params.onlyUnread && readSet.has(ev.id)) return false;
    if (params.onlyMajor && !ev.isMajor) return false;
    if (params.direction !== 'ALL' && ev.direction !== params.direction) return false;
    if (params.sourceFilter && params.sourceFilter !== 'ALL' && ev.sourceType !== params.sourceFilter) {
      return false;
    }

    if (params.scope === 'US' && !ev.markets.includes('US')) return false;
    if (params.scope === 'CN' && !ev.markets.includes('CN')) return false;
    if (params.scope === 'holding' && !ev.symbols.some((sym) => params.holdingSymbols.has(sym))) {
      return false;
    }
    if (params.scope === 'watchlist' && !ev.symbols.some((sym) => watchSet.has(sym))) {
      return false;
    }

    return true;
  });
}

export function aggregateTodayEventsByCluster(
  events: TodayEvent[],
  readIds: string[],
  sortBy: 'latest' | 'importance' = 'latest',
): TodayAggregatedEvent[] {
  const readSet = new Set(readIds);
  const map = new Map<string, TodayEvent[]>();
  for (const ev of events) {
    const arr = map.get(ev.clusterId) ?? [];
    arr.push(ev);
    map.set(ev.clusterId, arr);
  }

  const aggregated: TodayAggregatedEvent[] = [];
  for (const [clusterId, items] of map.entries()) {
    const sorted = [...items].sort((a, b) => b.importance - a.importance);
    const primary = sorted[0];
    const sourceTypes = Array.from(new Set(items.map((i) => i.sourceType)));
    const totalReposts = items.reduce((acc, i) => acc + i.repostCount, 0);
    const latestTimeIso = items.reduce(
      (max, i) => (i.effectiveTimeIso > max ? i.effectiveTimeIso : max),
      items[0].effectiveTimeIso,
    );
    const symbols = Array.from(new Set(items.flatMap((i) => i.symbols)));
    const sectors = Array.from(new Set(items.flatMap((i) => i.sectors)));

    aggregated.push({
      clusterId,
      primary,
      items: [...items].sort((a, b) => b.effectiveTimeIso.localeCompare(a.effectiveTimeIso)),
      sourceTypes,
      independentSignalCount: sourceTypes.length,
      totalReposts,
      maxImportance: primary.importance,
      latestTimeIso,
      isUnread: items.some((i) => !readSet.has(i.id)),
      symbols,
      sectors,
    });
  }

  return aggregated.sort((a, b) =>
    sortBy === 'importance'
      ? b.maxImportance - a.maxImportance
      : b.latestTimeIso.localeCompare(a.latestTimeIso),
  );
}

export function buildTodayTopFive(events: TodayEvent[], readIds: string[]): TodayAggregatedEvent[] {
  return aggregateTodayEventsByCluster(events, readIds, 'importance').slice(0, 5);
}

export function countTodayBySource(
  events: TodayEvent[],
  readIds: string[],
): Record<TodaySourceType, { total: number; unread: number }> {
  const readSet = new Set(readIds);
  const res: Record<TodaySourceType, { total: number; unread: number }> = {
    volume: { total: 0, unread: 0 },
    news: { total: 0, unread: 0 },
    estimate: { total: 0, unread: 0 },
    '13f': { total: 0, unread: 0 },
    form4: { total: 0, unread: 0 },
    research: { total: 0, unread: 0 },
    investor: { total: 0, unread: 0 },
    filing: { total: 0, unread: 0 },
  };
  for (const ev of events) {
    res[ev.sourceType].total += 1;
    if (!readSet.has(ev.id)) res[ev.sourceType].unread += 1;
  }
  return res;
}

export function buildTodayHoldingCards(
  stocks: StockRecord[],
  events: TodayEvent[],
  readIds: string[],
): { active: TodayHoldingCard[]; quiet: StockRecord[] } {
  const readSet = new Set(readIds);
  const holdings = stocks.filter((s) => s.currentWeightPct > 0);
  const active: TodayHoldingCard[] = [];
  const quiet: StockRecord[] = [];

  for (const s of holdings) {
    const matched = events.filter((ev) => ev.symbols.includes(s.symbol));
    if (matched.length === 0) {
      quiet.push(s);
      continue;
    }

    let priorityTier: 1 | 2 | 3 | 4 | 5 | 6 = 6;
    let priorityLabel = '今日异常成交';
    if (matched.some((e) => e.isLogicRisk)) {
      priorityTier = 1;
      priorityLabel = '可能证伪原有逻辑';
    } else if (matched.some((e) => e.sourceType === 'filing' || e.categoryTag === '需求爆发' || e.categoryTag === '大额订单')) {
      priorityTier = 2;
      priorityLabel = '重大经营与利润变化';
    } else if (matched.some((e) => e.sourceType === 'estimate' && Math.abs(e.irrDeltaPp ?? 0) >= 1.5)) {
      priorityTier = 3;
      priorityLabel = 'Expected IRR 显著变动';
    } else if (matched.some((e) => e.sourceType === '13f' || (e.sourceType === 'form4' && !e.isRoutinePlan))) {
      priorityTier = 4;
      priorityLabel = '机构与管理层异常交易';
    } else if (matched.some((e) => e.sourceType === 'news' || e.sourceType === 'research')) {
      priorityTier = 5;
      priorityLabel = '今日重大新闻与研报';
    }

    const irrDeltaEv = matched.find((e) => typeof e.irrDeltaPp === 'number');
    active.push({
      symbol: s.symbol,
      name: s.name,
      market: s.market,
      weightPct: s.currentWeightPct,
      priorityTier,
      priorityLabel,
      events: [...matched].sort((a, b) => b.importance - a.importance),
      unreadCount: matched.filter((e) => !readSet.has(e.id)).length,
      irrCurrent: s.expectedIRR,
      irrDeltaPp: irrDeltaEv?.irrDeltaPp ?? Number((s.expectedIRR - s.prevIRR30D).toFixed(1)),
    });
  }

  active.sort((a, b) =>
    a.priorityTier !== b.priorityTier
      ? a.priorityTier - b.priorityTier
      : b.events.length - a.events.length,
  );
  return { active, quiet };
}

/* ==================== 6-Tab Today Architecture Helpers ==================== */

export function getEventCategoryTab(ev: TodayEvent): Exclude<TodayCategoryTab, 'all' | 'archived'> {
  if (ev.sourceType === 'volume') return 'trade';
  if (ev.sourceType === 'estimate' || ev.sourceType === 'research') return 'expectation';
  if (ev.sourceType === '13f' || ev.sourceType === 'form4') return 'chips';
  if (ev.sourceType === 'investor') return 'opinion';
  if (
    ev.sourceType === 'filing' &&
    (ev.filingType === 'buyback' ||
      ev.filingType === 'unlock' ||
      ev.filingType === 'issuance' ||
      ev.filingType === 'reduction')
  ) {
    return 'chips';
  }
  return 'business';
}

export function filterEventsByCategoryTab(events: TodayEvent[], tab: TodayCategoryTab): TodayEvent[] {
  if (tab === 'all' || tab === 'archived') return events;
  // 「资讯」= 全部新闻资讯（不含放量异动，放量在总览单独展示）
  if (tab === 'opportunity') return events.filter((ev) => ev.sourceType !== 'volume');
  return events.filter((ev) => {
    const c = getEventCategoryTab(ev);
    if (tab === 'fundamental') return c === 'business';
    if (tab === 'sentiment') return c === 'trade';
    if (tab === 'flow') return c === 'chips';
    return c === tab;
  });
}

export function countTodayByCategoryTab(
  events: TodayEvent[],
  readIds: string[],
): Record<TodayCategoryTab, { total: number; unread: number }> {
  const readSet = new Set(readIds);
  const res: Record<TodayCategoryTab, { total: number; unread: number }> = {
    all: { total: 0, unread: 0 },
    fundamental: { total: 0, unread: 0 },
    sentiment: { total: 0, unread: 0 },
    flow: { total: 0, unread: 0 },
    opportunity: { total: 0, unread: 0 },
    trade: { total: 0, unread: 0 },
    business: { total: 0, unread: 0 },
    expectation: { total: 0, unread: 0 },
    chips: { total: 0, unread: 0 },
    opinion: { total: 0, unread: 0 },
    archived: { total: 0, unread: 0 },
  };
  for (const ev of events) {
    const isUnread = !readSet.has(ev.id);
    const cat = getEventCategoryTab(ev);
    res.all.total += 1;
    res[cat].total += 1;
    const dimKey =
      cat === 'business'
        ? 'fundamental'
        : cat === 'trade'
          ? 'sentiment'
          : cat === 'chips'
            ? 'flow'
            : 'opportunity';
    res[dimKey].total += 1;
    if (isUnread) {
      res.all.unread += 1;
      res[cat].unread += 1;
      res[dimKey].unread += 1;
    }
  }
  return res;
}

export function getEventLogicBucket(ev: TodayEvent): TodayLogicBucket {
  if (ev.sourceType === 'estimate' || ev.sourceType === 'research') return 'expectation';
  if (ev.sourceType === '13f' || ev.sourceType === 'form4' || ev.sourceType === 'volume' || ev.sourceType === 'investor') {
    return 'chips_sentiment';
  }
  if (ev.sourceType === 'filing' && (ev.filingType === 'buyback' || ev.filingType === 'issuance')) {
    return 'return';
  }
  return 'growth';
}

export function groupEventsByInvestmentLogic(
  events: TodayEvent[],
): Record<TodayLogicBucket, TodayEvent[]> {
  const res: Record<TodayLogicBucket, TodayEvent[]> = {
    growth: [],
    return: [],
    expectation: [],
    chips_sentiment: [],
  };
  for (const ev of events) {
    res[getEventLogicBucket(ev)].push(ev);
  }
  for (const k of Object.keys(res) as TodayLogicBucket[]) {
    res[k].sort((a, b) => b.effectiveTimeIso.localeCompare(a.effectiveTimeIso));
  }
  return res;
}

export interface TodayAggregatedStockNode {
  symbol: string;
  name: string;
  sector: string;
  market: 'US' | 'CN';
  stock: StockRecord;
  events: TodayEvent[];
  primary: TodayEvent;
  eventCount: number;
  unreadCount: number;
  sourceTypes: TodaySourceType[];
  direction: TodayDirection;
  directionScore: number; // -100..+100 (bounded, never equates price change = fundamental)
  importanceMax: number;
  latestTimeIso: string;
  isNew15m: boolean;
  isHot1h: boolean;
  metricWeight: number;
  displayDelta: string;
  irrDeltaPp: number | null;
}

export interface TodaySectorGroup {
  sector: string;
  totalWeight: number;
  totalEvents: number;
  nodes: TodayAggregatedStockNode[];
}

export type TodayHeatmapMetric =
  | 'importance'
  | 'count'
  | 'volumeRatio'
  | 'turnover'
  | 'relStrength'
  | 'epsRevision'
  | 'tamRevision'
  | 'irrDelta'
  | 'divergence';

/**
 * Aggregates events by unique stock (each stock appears ONCE per tab), grouped by primary sector.
 * Strictly excludes stocks with zero events inside the active filtered event list.
 */
export function buildTodaySectorGroups(
  events: TodayEvent[],
  stocks: StockRecord[],
  readIds: string[],
  weightMetric: TodayHeatmapMetric = 'importance',
  colorMetric: TodayHeatmapMetric = 'importance',
  groupBy: 'sector' | 'theme' = 'sector',
): { groups: TodaySectorGroup[]; unmappedEvents: TodayEvent[] } {
  const stockMap = new Map<string, StockRecord>();
  for (const s of stocks) stockMap.set(s.symbol, s);
  const readSet = new Set(readIds);

  const bySym = new Map<string, TodayEvent[]>();
  const unmappedEvents: TodayEvent[] = [];

  for (const ev of events) {
    const validSyms = ev.symbols.filter((sym) => stockMap.has(sym));
    if (validSyms.length === 0) {
      unmappedEvents.push(ev);
      continue;
    }
    for (const sym of validSyms) {
      const arr = bySym.get(sym) ?? [];
      arr.push(ev);
      bySym.set(sym, arr);
    }
  }

  const groupMap = new Map<string, TodayAggregatedStockNode[]>();

  for (const [sym, evs] of bySym.entries()) {
    const stock = stockMap.get(sym)!;
    const sorted = [...evs].sort((a, b) => b.importance - a.importance);
    const primary = sorted[0];
    const sourceTypes = Array.from(new Set(evs.map((e) => e.sourceType)));
    const latestTimeIso = evs.reduce(
      (max, e) => (e.effectiveTimeIso > max ? e.effectiveTimeIso : max),
      evs[0].effectiveTimeIso,
    );
    const tier = getTodayFreshnessTier(latestTimeIso);

    // Direction score strictly reflects explicit event direction — NOT stock price move
    const hasPendingOnly = evs.every((e) => e.direction === 'pending');
    const hasNeutralOnly = evs.every((e) => e.direction === 'neutral');
    let directionScore = 0;
    let direction: TodayDirection = 'neutral';

    if (colorMetric === 'divergence') {
      const epsEv = evs.find((e) => typeof e.epsRevisionPct === 'number');
      const eps = epsEv?.epsRevisionPct ?? stock.epsRevision30D;
      const px = epsEv?.priceChangeTodayPct ?? stock.priceChange1D;
      if (eps > 0 && px < 0) {
        directionScore = Math.min(90, 40 + eps * 6);
        direction = 'positive';
      } else if (eps < 0 && px > 0) {
        directionScore = Math.max(-90, -40 + eps * 6);
        direction = 'negative';
      } else {
        directionScore = Math.max(-75, Math.min(75, eps * 7));
        direction = eps > 0.5 ? 'positive' : eps < -0.5 ? 'negative' : 'neutral';
      }
    } else if (colorMetric === 'epsRevision') {
      const epsEv = evs.find((e) => typeof e.epsRevisionPct === 'number');
      const v = epsEv?.epsRevisionPct ?? 0;
      directionScore = Math.max(-95, Math.min(95, v * 9));
      direction = v > 0.2 ? 'positive' : v < -0.2 ? 'negative' : 'neutral';
    } else if (colorMetric === 'irrDelta') {
      const irrEv = evs.find((e) => typeof e.irrDeltaPp === 'number');
      const v = irrEv?.irrDeltaPp ?? 0;
      directionScore = Math.max(-95, Math.min(95, v * 16));
      direction = v > 0.3 ? 'positive' : v < -0.3 ? 'negative' : 'neutral';
    } else if (colorMetric === 'volumeRatio' || colorMetric === 'relStrength') {
      const volEv = evs.find((e) => typeof e.priceChangeTodayPct === 'number');
      const px = volEv?.priceChangeTodayPct ?? stock.priceChange1D;
      if (hasPendingOnly) {
        direction = 'pending';
        directionScore = 0;
      } else {
        directionScore = Math.max(-95, Math.min(95, px * 14));
        direction = px > 0.2 ? 'positive' : px < -0.2 ? 'negative' : 'neutral';
      }
    } else if (hasPendingOnly) {
      direction = 'pending';
      directionScore = 0;
    } else if (hasNeutralOnly) {
      direction = 'neutral';
      directionScore = 0;
    } else {
      const net = evs.reduce((acc, e) => {
        if (e.direction === 'positive') return acc + e.importance;
        if (e.direction === 'negative') return acc - e.importance;
        return acc;
      }, 0);
      directionScore = Math.max(-95, Math.min(95, net / evs.length));
      direction = directionScore > 12 ? 'positive' : directionScore < -12 ? 'negative' : 'neutral';
    }

    // Weight metric
    let metricWeight = Math.max(30, primary.importance * 0.8 + evs.length * 18);
    if (weightMetric === 'count') {
      metricWeight = Math.max(25, evs.length * 50);
    } else if (weightMetric === 'volumeRatio') {
      const vr = Math.max(...evs.map((e) => e.volumeRatio ?? stock.volumeRatio));
      metricWeight = Math.max(25, vr * 40);
    } else if (weightMetric === 'turnover') {
      metricWeight = Math.max(25, Math.abs(stock.turnoverChangePct) * 1.5 + 30);
    } else if (weightMetric === 'relStrength') {
      const rs = Math.max(...evs.map((e) => Math.abs(e.relStrengthPct ?? stock.relStrengthSectorPct)));
      metricWeight = Math.max(25, rs * 16 + 20);
    } else if (weightMetric === 'tamRevision') {
      metricWeight = primary.deltaHighlight.includes('TAM') ? 130 : Math.max(30, primary.importance);
    }

    const irrEv = evs.find((e) => typeof e.irrDeltaPp === 'number');
    let displayDelta = primary.deltaHighlight;
    if (colorMetric === 'epsRevision') {
      const ev = evs.find((e) => typeof e.epsRevisionPct === 'number');
      if (ev?.epsRevisionPct !== undefined) {
        displayDelta = `EPS ${ev.epsRevisionPct >= 0 ? '+' : ''}${ev.epsRevisionPct.toFixed(1)}%`;
      }
    } else if (colorMetric === 'irrDelta' && irrEv?.irrDeltaPp !== undefined) {
      displayDelta = `IRR ${irrEv.irrDeltaPp >= 0 ? '+' : ''}${irrEv.irrDeltaPp.toFixed(1)}pp`;
    } else if (colorMetric === 'divergence') {
      const ev = evs.find((e) => typeof e.epsRevisionPct === 'number');
      if (ev) {
        displayDelta = `EPS ${ev.epsRevisionPct! >= 0 ? '+' : ''}${ev.epsRevisionPct!.toFixed(1)}% / 价${ev.priceChangeTodayPct! >= 0 ? '+' : ''}${ev.priceChangeTodayPct!.toFixed(1)}%`;
      }
    }

    const groupKey = groupBy === 'theme' ? stock.theme : stock.sector;
    const node: TodayAggregatedStockNode = {
      symbol: sym,
      name: stock.name,
      sector: stock.sector,
      market: stock.market,
      stock,
      events: evs.sort((a, b) => b.effectiveTimeIso.localeCompare(a.effectiveTimeIso)),
      primary,
      eventCount: evs.length,
      unreadCount: evs.filter((e) => !readSet.has(e.id)).length,
      sourceTypes,
      direction,
      directionScore,
      importanceMax: primary.importance,
      latestTimeIso,
      isNew15m: tier === 'new_15m',
      isHot1h: tier === 'hot_1h',
      metricWeight,
      displayDelta,
      irrDeltaPp: irrEv?.irrDeltaPp ?? null,
    };

    const arr = groupMap.get(groupKey) ?? [];
    arr.push(node);
    groupMap.set(groupKey, arr);
  }

  const groups: TodaySectorGroup[] = Array.from(groupMap.entries())
    .map(([sector, nodes]) => ({
      sector,
      nodes: nodes.sort((a, b) => b.metricWeight - a.metricWeight),
      totalWeight: nodes.reduce((acc, n) => acc + n.metricWeight, 0),
      totalEvents: nodes.reduce((acc, n) => acc + n.eventCount, 0),
    }))
    .sort((a, b) => b.totalWeight - a.totalWeight);

  return { groups, unmappedEvents };
}

export function extractAvailableSectors(events: TodayEvent[], stocks: StockRecord[]): string[] {
  const stockMap = new Map<string, StockRecord>();
  for (const s of stocks) stockMap.set(s.symbol, s);
  const set = new Set<string>();
  for (const ev of events) {
    for (const sym of ev.symbols) {
      const st = stockMap.get(sym);
      if (st) set.add(st.sector);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'));
}

