export type MarketType = 'ALL' | 'US' | 'CN';
export type StockMarket = 'US' | 'CN';
export type TimeWindow = '1D' | '7D' | '30D' | '90D' | '180D' | '1Y';
export type ThemeMode = 'dark' | 'light';
export type ColorConvention = 'green_up' | 'red_up';

export type NavRoute =
  | 'today'
  | 'overview'
  | 'market-regime'
  | 'growth'
  | 'shareholder-return'
  | 'market-pricing'
  | 'expected-irr'
  | 'portfolio'
  | 'settings'
  | 'stock-detail';

export type ViewMode = 'data' | 'pulse';

export type PulseTab = 'overview' | 'fundamental' | 'sentiment' | 'flow' | 'opportunity';

export type FreshnessTier = 'fresh_24h' | 'recent_3d' | 'normal_7d' | 'aging_30d' | 'old' | 'stale';

export type TodayWindow =
  | '1h'
  | '4h'
  | '12h'
  | '24h'
  | '48h'
  | '7d'
  | 'today_cal'
  | 'since_last'
  | 'unread'
  | 'custom';

export type TodayTab =
  | 'overview'
  | 'volume'
  | 'news'
  | 'earnings_est'
  | 'inst_13f'
  | 'insider_f4'
  | 'research'
  | 'investor'
  | 'filings'
  | 'holdings';

export type TodayCategoryTab =
  | 'all'
  | 'fundamental'
  | 'sentiment'
  | 'flow'
  | 'opportunity'
  | 'archived'
  | 'trade'
  | 'business'
  | 'expectation'
  | 'chips'
  | 'opinion';

export type TodayLogicBucket = 'growth' | 'return' | 'expectation' | 'chips_sentiment';

export type TodayTableGranularity = 'stock' | 'event';

export type TodaySidebarFilter = 'latest' | 'important' | 'holding';

export type TodaySourceType =
  | 'volume'
  | 'news'
  | 'estimate'
  | '13f'
  | 'form4'
  | 'research'
  | 'investor'
  | 'filing';

export type TodayDirection = 'positive' | 'negative' | 'neutral' | 'pending';

export type TodayFreshness = 'new_15m' | 'hot_1h' | 'fresh_4h' | 'normal_12h' | 'dim_24h' | 'expired';

export type TodayDataSourceStatus =
  | 'ok_mock'
  | 'no_new'
  | 'pending_crawl'
  | 'unavailable'
  | 'unconnected'
  | 'delayed'
  | 'unknown_time';

export interface TodayDataSourceMeta {
  id: TodaySourceType;
  label: string;
  status: TodayDataSourceStatus;
  statusText: string;
  lastCheckedAt: string;
  detail: string;
}

export interface TodayEvent {
  id: string;
  clusterId: string;
  sourceType: TodaySourceType;
  title: string;
  summary: string;
  deltaHighlight: string;
  direction: TodayDirection;
  importance: number; // 1..100
  isMajor: boolean;
  effectiveTimeIso: string; // publication / disclosure / trigger time (NEVER ingestion time)
  txOrReportDate?: string;  // actual quarter or Form 4 transaction date when distinct from disclosure
  sourceName: string;
  sourceUrl?: string;
  repostCount: number;      // e.g. 20 media outlets reporting same story -> 1 independent event
  markets: StockMarket[];
  sectors: string[];
  themes: string[];
  symbols: string[];
  categoryTag: string;
  beforeAfter?: { metric: string; before: string; after: string; delta: string }[];
  rawSnippet: string;
  hasPublicCatalyst?: boolean; // for volume spikes
  volumeRatio?: number;
  relStrengthPct?: number;
  priceChangeTodayPct?: number;
  epsRevisionPct?: number;
  irrDeltaPp?: number;
  isLogicRisk?: boolean;
  // 13F specifics
  instName?: string;
  instAction?: 'first_buy' | 'add' | 'trim' | 'exit';
  estAmountM?: number;
  isAmendment?: boolean;
  amendmentNote?: string;
  // Form 4 specifics
  insiderRole?: string;
  form4Type?: 'active_buy' | 'active_sell' | 'cluster_buy' | 'large_unplanned_sell' | 'rare_buy' | 'option_exercise' | 'plan_10b5_1';
  isRoutinePlan?: boolean;
  // Research specifics
  broker?: string;
  ratingChange?: string;
  targetChange?: string;
  // Investor X specifics
  investorName?: string;
  investorOrg?: string;
  claimType?: 'opinion_bull' | 'opinion_bear' | 'opinion_neutral' | 'self_reported_buy' | 'filed_buy';
  stanceChanged?: boolean;
  isFirstTimeMention?: boolean;
  // Filing / Earnings specifics
  filingType?: 'earnings' | 'call_notes' | 'guidance' | 'order' | 'buyback' | 'issuance' | 'reduction' | 'unlock' | 'mna' | 'personnel';
  surpriseMetrics?: { metric: string; consensus: string; actual: string; surprisePct: number }[];
}

export interface TodayAggregatedEvent {
  clusterId: string;
  primary: TodayEvent;
  items: TodayEvent[];
  sourceTypes: TodaySourceType[];
  independentSignalCount: number;
  totalReposts: number;
  maxImportance: number;
  latestTimeIso: string;
  isUnread: boolean;
  symbols: string[];
  sectors: string[];
}

export interface TodayHoldingCard {
  symbol: string;
  name: string;
  market: StockMarket;
  weightPct: number;
  priorityTier: 1 | 2 | 3 | 4 | 5 | 6;
  priorityLabel: string;
  events: TodayEvent[];
  unreadCount: number;
  irrCurrent: number;
  irrDeltaPp: number;
}

export type PulseFilterType = 'all' | 'new_only' | 'major' | 'positive' | 'negative' | 'divergence';

export type PulseAreaWeight = 'marketCap' | 'equal' | 'turnover' | 'deltaAmount';

export type PulseHierarchy = 'sector' | 'theme' | 'stock';

export interface FourTimestamps {
  occurredAt: string;
  disclosedAt: string;
  ingestedAt: string;
  reportPeriod: string;
}

export interface PulseSnapshotPoint {
  symbol: string;
  fundamentalScore: number;   // -100 to +100
  marketScore: number;        // -100 to +100
  demandDelta: number;        // -100 to +100
  supplyDelta: number;        // -100 to +100
  expectedIRR: number;
  priceChangeWindow: number;
  epsRevisionWindow: number;
  volumeRatio: number;
  instDeltaQtrPp: number;
  roicDelta: number;
  marketShareDelta: number;
  disclosed13FVisible: boolean;
}

export interface PulseSnapshot {
  id: string;
  label: string;
  date: string;
  daysAgo: number;
  note: string;
  points: Record<string, PulseSnapshotPoint>;
}

export type DataStatus =
  | 'normal'
  | 'stale'
  | 'insufficient'
  | 'uncovered'
  | 'abnormal';

export type OpportunityCategory =
  | 'today_new'
  | 'irr_up'
  | 'eps_up'
  | 'divergence'
  | 'volume_spike'
  | 'multi_signal'
  | 'my_holding';

export type SupplyDemandQuadrant =
  | 'focus'        // 需求增长 + 供给收紧
  | 'gap_watch'    // 需求增长 + 供给扩张
  | 'clearing'     // 需求下降 + 供给收紧
  | 'oversupply';  // 需求下降 + 供给扩张

export type PricingState =
  | 'expectation_gap' // 股价下跌 + 盈利上调
  | 'digest_val'      // 股价横盘 + 盈利上调
  | 'positive_res'    // 股价上涨 + 盈利上调
  | 'val_risk'        // 股价上涨 + 盈利下调
  | 'negative_res';   // 股价下跌 + 盈利下调

export interface MetricDelta {
  current: number | null;
  previous: number | null;
  delta: number | null;
  unit: '%' | 'pp' | 'x' | 'currency' | 'bps' | 'raw';
  updatedAt: string;
  reason?: string;
}

export interface ScenarioCase {
  name: 'Bear' | 'Base' | 'Bull';
  revenueGrowth: number;   // %
  terminalMargin: number;  // %
  terminalPE: number;      // x
  probability: number;     // 0-1
  terminalMarketCap: number; // Billions (USD or CNY)
  discountedValue: number;   // Billions present value
  annualIRR: number;       // %
  description: string;
}

export interface IRRAttributionItem {
  label: string;
  contributionPp: number;
  detail: string;
}

export interface ExpectationPoint {
  date: string;
  priceIdx: number;          // Normalized base 100
  epsConsensusIdx: number;   // Normalized base 100
  netIncomeConsensusIdx: number;
  myForecastIdx: number;
  forwardPE: number;
  rawPrice: number;
  eventLabel?: string;
}

export interface GrowthSeriesPoint {
  period: string;
  isForecast: boolean;
  revGrowth: number | null;
  niGrowth: number | null;
  consensusRevGrowth: number | null;
  consensusNiGrowth: number | null;
  myNiGrowth: number | null;
}

export interface EventItem {
  id: string;
  symbol: string;
  stockName: string;
  market: StockMarket;
  timestamp: string;
  type:
    | '盈利预期'
    | '需求变化'
    | '供给变化'
    | '内部人交易'
    | '13F机构'
    | '回购与解禁'
    | '异常放量'
    | '财报指引'
    | '公司新闻'
    | '持仓风险';
  title: string;
  fact: string;
  deltaText: string;
  impact: 'positive' | 'negative' | 'neutral' | 'warning';
  affectedMetric: string;
  sourceStatus?: 'confirmed' | 'unconfirmed';
}

export interface InstitutionalHolding {
  institution: string;
  period: string;          // e.g. "2026Q3"
  disclosedAt: string;
  lagDays: number;
  action: '新建仓' | '增持' | '减持' | '清仓' | '持有';
  ownershipPct: number;
  prevOwnershipPct: number;
  changePct: number;
  sharesValueB: number;
  styleTag: string;
}

export interface InsiderTransaction {
  id: string;
  symbol: string;
  stockName: string;
  market: StockMarket;
  date: string;
  person: string;
  role: string;
  txType: '主动买入' | '主动减持' | '10b5-1计划' | '股权激励' | '解禁' | '公司回购' | '增发';
  amountM: number;
  price: number;
  isAbnormal: boolean;
  isRoutinePlan: boolean;
  note: string;
  floatRatioPct?: number;
}

export interface StockRecord {
  symbol: string;
  name: string;
  englishName: string;
  market: StockMarket;
  currency: 'USD' | 'CNY';
  exchange: string;
  sector: string;
  theme: string;
  price: number;
  priceChange1D: number;
  priceChange30D: number;
  priceChange90D: number;
  marketCapB: number; // USD billions or CNY billions
  status: DataStatus;
  updatedAt: string;
  valuationUpdatedAt: string;
  dataLagNote?: string;
  categories: OpportunityCategory[];
  archetype: string; // e.g. 高质量合理估值 / 盈利与股价背离

  // Core Expected IRR & Decision
  expectedIRR: number;
  prevIRR7D: number;
  prevIRR30D: number;
  prevIRR90D: number;
  cashFlowIRR: number;
  bearIRR: number;
  baseIRR: number;
  bullIRR: number;
  bearDownsidePct: number;
  irrTrend30D: number[]; // sparkline
  irrAttribution30D: IRRAttributionItem[];
  expectedTerminalCapB: number;
  baseTerminalCapB: number;
  bearTerminalCapB: number;
  bullTerminalCapB: number;
  terminalYear: number;
  discountRatePct: number;
  currentVsBasePct: number; // 当前/Base兑现率
  impliedGrowthPct: number;
  myGrowthForecastPct: number;
  keyRisk: string;
  suggestedWeightPct: number;
  currentWeightPct: number;
  watchState: '重点追踪' | '持有观察' | '等待买点' | '警惕证伪' | '常规覆盖';
  coreChangeHeadline: string;
  coreChangeDetail: string;

  // Operating Quality & Growth
  roe: number;
  roePrev: number;
  roic: number;
  roicPrev: number;
  incrementalRoic: number | null;
  grossMargin: number;
  grossMarginPrev: number;
  netMargin: number;
  netMarginPrev: number;
  revGrowthCurr: number;
  niGrowthCurr: number;
  niGrowthPrev: number;
  nextYrRevGrowth: number;
  nextYrNiGrowth: number;
  yr2NiGrowth: number;
  cagr3Y: number;
  mgmtGuidance: string;
  consensusNiGrowth: number;
  forecastDiffPp: number;
  industryRankPct: number; // 0-100 top percentile
  moatTrend: '强化' | '稳定' | '收窄';
  techDisruptionRisk: '低' | '中' | '高';

  // Supply & Demand
  supplyDemandQuadrant: SupplyDemandQuadrant;
  demandGrowthDelta: number; // -100 to +100
  supplyGrowthDelta: number; // -100 to +100
  backlogChangePct: number | null;
  capexChangePct: number | null;
  capacityUtilPct: number | null;
  inventoryTrend: string;
  demandNote: string;
  supplyNote: string;

  // Shareholder Return & Cash Flow
  ocfB: number;
  fcfB: number;
  ocfToNi: number;
  fcfYieldPct: number;
  fcfYieldPrevPct: number;
  capexB: number;
  fcfGrowthPct: number;
  reinvestmentRatePct: number;
  debtToEbitda: number | null;
  debtChangePct: number;
  dividendYieldPct: number;
  buybackYieldPct: number;
  shareCancellationPct: number;
  dilutionYieldPct: number; // negative or positive drag magnitude
  netShareCountChangePct: number;
  shareholderYieldPct: number;
  shareholderYieldPrevPct: number;
  cashDivergenceFlag: boolean;

  // Market Pricing & Flow
  forwardPE: number;
  forwardPEPrev: number;
  pePercentile5Y: number;
  forwardPEG: number | null;
  forwardPEGPrev: number | null;
  epsRevision30D: number;
  epsRevision7D: number;
  epsRevision90D: number;
  revRevision30D: number;
  upgradeRatioPct: number;
  analystDispersionPct: number;
  pricingState: PricingState;
  instOwnershipPct: number;
  instOwnershipPrevPct: number;
  instDeltaQtrPp: number;
  instConsensus: '一致增持' | '分歧加大' | '一致减持' | '中性';
  insiderSignal: string;
  insiderAbnormal: boolean;
  volumeRatio: number; // relative to 60D median
  volumeConsecutiveDays: number;
  turnoverChangePct: number;
  relStrengthSectorPct: number;
  ma20DiffPct: number;
  ma200DiffPct: number;
  volumeReason: string; // "原因待确认" when unknown
  hasUpcomingUnlock: boolean;
  unlockDate?: string;
  unlockFloatPct?: number;

  // Risk Factors & Deep Research
  riskFactorExposure: {
    aiCapex: number;
    semiCycle: number;
    rateSensitivity: number;
    macroCycle: number;
  };
  scenarios: ScenarioCase[];
  expectationSeries: ExpectationPoint[];
  growthSeries: GrowthSeriesPoint[];
  events: EventItem[];
  institutionalHoldings: InstitutionalHolding[];
  insiderTransactions: InsiderTransaction[];
  deepResearch: {
    businessModel: string;
    tamSamSom: string;
    marketShare: string;
    customersOrders: string;
    capacityCheck: string;
    financialSummary: string;
    mgmtAssessment: string;
    techRisks: string;
    valuationSummary: string;
    bearRebuttal: string;
    irrMathNote: string;
    kellyMathNote: string;
  };
}

export interface PortfolioHolding {
  symbol: string;
  market: StockMarket;
  positionValueUSD: number;
  currentWeightPct: number;
  targetWeightPct: number;
  costBasis: number;
  buyTimeIRR: number;
  currentIRR: number;
  irrChangePp: number;
  bearRiskPct: number;
  excessReturnVsQQQM: number;
  kellyFullPct: number;
  kellyHalfPct: number;
  kellyQuarterPct: number;
  corrAdjustedPct: number;
  actionNote: string;
  rebalanceDeltaUSD: number;
  theme: string;
}

export interface PortfolioConstraints {
  maxActiveHoldings: number;
  maxSingleStockPct: number;
  maxSingleThemePct: number;
  maxTopTwoThemesPct: number;
  maxTopThreeThemesPct: number;
  targetMaxDrawdownPct: number;
}

export interface PortfolioAlert {
  id: string;
  symbol: string;
  stockName: string;
  market: StockMarket;
  severity: 'high' | 'medium' | 'info';
  category: string;
  title: string;
  detail: string;
  timestamp: string;
  metricChange: string;
}

export interface MarketStatusMetric {
  id: string;
  label: string;
  value: string;
  prevValue: string;
  direction: 'up' | 'down' | 'flat';
  changed: boolean;
  tone: 'positive' | 'negative' | 'warning' | 'neutral';
  targetTab: 'cycle' | 'liquidity' | 'valuation' | 'sentiment' | 'style';
  note: string;
}

export interface MarketRegimeData {
  updatedAt: string;
  cyclePhase: '复苏' | '过热' | '滞胀' | '衰退';
  prevCyclePhase: '复苏' | '过热' | '滞胀' | '衰退';
  riskState: '中性偏进攻' | '审慎防守' | '积极进攻' | '高度防御';
  recommendedStyle: string;
  equityBudgetPct: number;
  prevEquityBudgetPct: number;
  defenseBudgetPct: number;
  prevDefenseBudgetPct: number;
  changeSummary: string;
  statusMetrics: MarketStatusMetric[];
  merrillTrajectory: { month: string; growth: number; inflation: number; phase: string }[];
  assetPerformanceByPhase: { phase: string; equity: number; bond: number; commodity: number; cash: number }[];
  liquiditySeries: {
    dates: string[];
    us10Y: number[];
    us2Y: number[];
    termSpread: number[];
    igSpreadBps: number[];
    hySpreadBps: number[];
    cdsBps: number[];
  };
  creditFinancingList: {
    symbol: string;
    name: string;
    market: StockMarket;
    rating: string;
    yieldPct: number;
    spreadBps: number;
    spreadDelta90DBps: number;
    refBenchmark: string;
  }[];
  valuationData: {
    dates: string[];
    pe: number[];
    earningsYield: number[];
    equityBondRatio: number[];
    erp: number[];
    goldM2: number[];
    pePercentile: number;
    erpPercentile: number;
    currentPE: number;
    currentERP: number;
    currentGoldM2: number;
  };
  sentimentData: {
    dates: string[];
    pctAboveMA20: number[];
    pctAboveMA200: number[];
    nhNlRatio: number[];
    top10Concentration: number[];
    etfSharePct: number[];
    indexIdx: number[];
    breadthIdx: number[];
  };
  styleData: {
    dates: string[];
    growthVsValue: number[];
    largeVsSmall: number[];
    cyclicalVsDefensive: number[];
    sectorFlows: { sector: string; flow30DB: number; flowDeltaPct: number; crowding: number }[];
    sectorCorrLabels: string[];
    sectorCorrMatrix: number[][];
    portfolioStyleMatchPct: number;
  };
}
