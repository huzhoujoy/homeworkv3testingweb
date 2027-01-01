import type {
  PortfolioAlert,
  PortfolioConstraints,
  PortfolioHolding,
  TimeWindow,
} from '../types/investment';

export const DEFAULT_CONSTRAINTS: PortfolioConstraints = {
  maxActiveHoldings: 10,
  maxSingleStockPct: 15,
  maxSingleThemePct: 30,
  maxTopTwoThemesPct: 50,
  maxTopThreeThemesPct: 65,
  targetMaxDrawdownPct: 30,
};

export const PORTFOLIO_TOTAL_VALUE_USD = 2_400_000;

/** 10 年期美债收益率（Mock 基础数值）：计算股债收益比时统一扣除 */
export const US_TREASURY_10Y_YIELD_PCT = 5.07;

/** 股债收益比（组合口径）历史水位（Mock 百分位，越低代表股债性价比越差） */
export const PORTFOLIO_SPREAD_PERCENTILE = 12;

/**
 * 基准指数估值（Mock）：用于「我的组合」顶部估值指标对照
 * - 前瞻 PE / 前瞻 PEG / 5 年 TTM PE 分位
 * - earningsYieldSpreadPct：股债收益比 = 100 / 对应 PE − 10 年期美债收益率（US_TREASURY_10Y_YIELD_PCT）
 * - spreadPercentile：股债收益比历史水位（百分位，越低代表股债性价比越差）
 */
export const BENCHMARK_VALUATION: {
  symbol: string;
  forwardPE: number;
  forwardPEG: number;
  pePercentile5Y: number;
  earningsYieldSpreadPct: number;
  spreadPercentile: number;
}[] = [
  { symbol: 'SPY', forwardPE: 22.9, forwardPEG: 2.10, pePercentile5Y: 78, earningsYieldSpreadPct: -0.70, spreadPercentile: 21 },
  { symbol: 'QQQ', forwardPE: 27.8, forwardPEG: 1.90, pePercentile5Y: 71, earningsYieldSpreadPct: -1.47, spreadPercentile: 9 },
];

export const MOCK_PORTFOLIO_HOLDINGS: PortfolioHolding[] = [
  {
    symbol: 'NVDA',
    market: 'US',
    positionValueUSD: 374_400,
    currentWeightPct: 15.6,
    targetWeightPct: 12.5,
    costBasis: 104.2,
    buyTimeIRR: 19.4,
    currentIRR: 22.4,
    irrChangePp: 3.0,
    bearRiskPct: -12.1,
    excessReturnVsQQQM: 10.6,
    kellyFullPct: 38.2,
    kellyHalfPct: 19.1,
    kellyQuarterPct: 9.6,
    corrAdjustedPct: 12.5,
    actionNote: '超15%单股上限，逢反抽减配3.1pp至目标权重',
    rebalanceDeltaUSD: -74_400,
    theme: 'AI算力基建',
  },
  {
    symbol: 'MSFT',
    market: 'US',
    positionValueUSD: 273_600,
    currentWeightPct: 11.4,
    targetWeightPct: 11.0,
    costBasis: 392.0,
    buyTimeIRR: 13.8,
    currentIRR: 14.2,
    irrChangePp: 0.4,
    bearRiskPct: 10.8,
    excessReturnVsQQQM: 2.4,
    kellyFullPct: 24.4,
    kellyHalfPct: 12.2,
    kellyQuarterPct: 6.1,
    corrAdjustedPct: 11.0,
    actionNote: '权重与目标接近，维持持有',
    rebalanceDeltaUSD: -9_600,
    theme: 'AI应用与云',
  },
  {
    symbol: 'TSM',
    market: 'US',
    positionValueUSD: 244_800,
    currentWeightPct: 10.2,
    targetWeightPct: 10.5,
    costBasis: 154.5,
    buyTimeIRR: 16.5,
    currentIRR: 19.8,
    irrChangePp: 3.3,
    bearRiskPct: -7.3,
    excessReturnVsQQQM: 8.0,
    kellyFullPct: 32.0,
    kellyHalfPct: 16.0,
    kellyQuarterPct: 8.0,
    corrAdjustedPct: 10.5,
    actionNote: '预期差扩大，维持核心配置',
    rebalanceDeltaUSD: 7_200,
    theme: 'AI算力基建',
  },
  {
    symbol: 'AMZN',
    market: 'US',
    positionValueUSD: 225_600,
    currentWeightPct: 9.4,
    targetWeightPct: 10.0,
    costBasis: 178.4,
    buyTimeIRR: 15.9,
    currentIRR: 17.2,
    irrChangePp: 1.3,
    bearRiskPct: 2.4,
    excessReturnVsQQQM: 5.4,
    kellyFullPct: 28.6,
    kellyHalfPct: 14.3,
    kellyQuarterPct: 7.2,
    corrAdjustedPct: 10.0,
    actionNote: 'FCF持续抬升，可逢回调小幅补足',
    rebalanceDeltaUSD: 14_400,
    theme: 'AI应用与云',
  },
  {
    symbol: 'META',
    market: 'US',
    positionValueUSD: 211_200,
    currentWeightPct: 8.8,
    targetWeightPct: 9.5,
    costBasis: 486.0,
    buyTimeIRR: 16.4,
    currentIRR: 17.6,
    irrChangePp: 1.2,
    bearRiskPct: -5.3,
    excessReturnVsQQQM: 5.8,
    kellyFullPct: 29.8,
    kellyHalfPct: 14.9,
    kellyQuarterPct: 7.4,
    corrAdjustedPct: 9.5,
    actionNote: '广告ROIC继续向上，小幅增配0.7pp',
    rebalanceDeltaUSD: 16_800,
    theme: 'AI应用与云',
  },
  {
    symbol: '300308.SZ',
    market: 'CN',
    positionValueUSD: 196_800,
    currentWeightPct: 8.2,
    targetWeightPct: 8.5,
    costBasis: 106.5,
    buyTimeIRR: 21.0,
    currentIRR: 25.6,
    irrChangePp: 4.6,
    bearRiskPct: -15.3,
    excessReturnVsQQQM: 13.8,
    kellyFullPct: 35.4,
    kellyHalfPct: 17.7,
    kellyQuarterPct: 8.8,
    corrAdjustedPct: 8.5,
    actionNote: '受AI主题30%上限约束（含NVDA/TSM合计34.0%超限）',
    rebalanceDeltaUSD: 7_200,
    theme: 'AI算力基建',
  },
  {
    symbol: 'BKNG',
    market: 'US',
    positionValueUSD: 170_400,
    currentWeightPct: 7.1,
    targetWeightPct: 7.5,
    costBasis: 4210.0,
    buyTimeIRR: 14.8,
    currentIRR: 15.8,
    irrChangePp: 1.0,
    bearRiskPct: 6.4,
    excessReturnVsQQQM: 4.0,
    kellyFullPct: 26.2,
    kellyHalfPct: 13.1,
    kellyQuarterPct: 6.6,
    corrAdjustedPct: 7.5,
    actionNote: '低AI相关性高质量回购标的',
    rebalanceDeltaUSD: 9_600,
    theme: '高股东回报价值',
  },
  {
    symbol: '600519.SH',
    market: 'CN',
    positionValueUSD: 163_200,
    currentWeightPct: 6.8,
    targetWeightPct: 7.0,
    costBasis: 1480.0,
    buyTimeIRR: 12.2,
    currentIRR: 13.8,
    irrChangePp: 1.6,
    bearRiskPct: 7.4,
    excessReturnVsQQQM: 2.0,
    kellyFullPct: 19.6,
    kellyHalfPct: 9.8,
    kellyQuarterPct: 4.9,
    corrAdjustedPct: 7.0,
    actionNote: '提供跨市场分散与分红缓冲',
    rebalanceDeltaUSD: 4_800,
    theme: '高股东回报价值',
  },
  {
    symbol: '000333.SZ',
    market: 'CN',
    positionValueUSD: 141_600,
    currentWeightPct: 5.9,
    targetWeightPct: 6.0,
    costBasis: 65.2,
    buyTimeIRR: 14.5,
    currentIRR: 15.2,
    irrChangePp: 0.7,
    bearRiskPct: 8.6,
    excessReturnVsQQQM: 3.4,
    kellyFullPct: 21.8,
    kellyHalfPct: 10.9,
    kellyQuarterPct: 5.5,
    corrAdjustedPct: 6.0,
    actionNote: '稳定现金奶牛，维持目标仓位',
    rebalanceDeltaUSD: 2_400,
    theme: '高股东回报价值',
  },
  {
    symbol: 'BRK.B',
    market: 'US',
    positionValueUSD: 139_200,
    currentWeightPct: 5.8,
    targetWeightPct: 6.0,
    costBasis: 428.0,
    buyTimeIRR: 9.9,
    currentIRR: 10.6,
    irrChangePp: 0.7,
    bearRiskPct: 9.9,
    excessReturnVsQQQM: -1.2,
    kellyFullPct: 14.0,
    kellyHalfPct: 7.0,
    kellyQuarterPct: 3.5,
    corrAdjustedPct: 6.0,
    actionNote: '组合下行保护锚点',
    rebalanceDeltaUSD: 4_800,
    theme: '防御质量资产',
  },
];

// Asset Allocation: Active Equities / QQQM / US Treasuries (scaled on total $3.33M portfolio base)
export const ASSET_ALLOCATION_SUMMARY = {
  totalCapitalUSD: 3_330_000,
  currentEquityBudgetPct: 76.0,
  recommendedEquityBudgetPct: 72.0,
  activeCurrentPct: 58.2,
  activeRecommendedPct: 54.0,
  qqqmCurrentPct: 17.8,
  qqqmRecommendedPct: 18.0,
  treasuryCurrentPct: 24.0,
  treasuryRecommendedPct: 28.0,
};

export const PORTFOLIO_RISK_FACTORS = [
  { id: 'aiCapex', label: 'AI资本开支', currentExposure: 61.4, budgetLimit: 50.0, delta30D: 5.2, status: 'over' as const },
  { id: 'semiCycle', label: '半导体周期', currentExposure: 44.8, budgetLimit: 40.0, delta30D: 3.1, status: 'over' as const },
  { id: 'rateSensitivity', label: '利率敏感性', currentExposure: 32.6, budgetLimit: 45.0, delta30D: -1.4, status: 'normal' as const },
  { id: 'macroCycle', label: '经济周期弹性', currentExposure: 38.2, budgetLimit: 50.0, delta30D: 1.8, status: 'normal' as const },
  { id: 'cnPolicy', label: 'A股内需与政策', currentExposure: 20.9, budgetLimit: 30.0, delta30D: -0.6, status: 'normal' as const },
  { id: 'fxExposure', label: '人民币汇率敞口', currentExposure: 20.9, budgetLimit: 35.0, delta30D: 0.4, status: 'normal' as const },
];

export const CORR_LABELS = ['NVDA', 'TSM', '300308.SZ', 'MSFT', 'META', 'AMZN', 'BKNG', '600519.SH', '000333.SZ', 'BRK.B'];

const BASE_CORR_90D: number[][] = [
  [1.00, 0.78, 0.66, 0.64, 0.58, 0.61, 0.34, 0.14, 0.11, 0.08],
  [0.78, 1.00, 0.62, 0.59, 0.52, 0.56, 0.31, 0.16, 0.14, 0.11],
  [0.66, 0.62, 1.00, 0.41, 0.38, 0.39, 0.19, 0.36, 0.32, 0.04],
  [0.64, 0.59, 0.41, 1.00, 0.71, 0.74, 0.42, 0.18, 0.16, 0.24],
  [0.58, 0.52, 0.38, 0.71, 1.00, 0.69, 0.39, 0.15, 0.12, 0.19],
  [0.61, 0.56, 0.39, 0.74, 0.69, 1.00, 0.44, 0.17, 0.15, 0.22],
  [0.34, 0.31, 0.19, 0.42, 0.39, 0.44, 1.00, 0.21, 0.24, 0.38],
  [0.14, 0.16, 0.36, 0.18, 0.15, 0.17, 0.21, 1.00, 0.68, 0.26],
  [0.11, 0.14, 0.32, 0.16, 0.12, 0.15, 0.24, 0.68, 1.00, 0.29],
  [0.08, 0.11, 0.04, 0.24, 0.19, 0.22, 0.38, 0.26, 0.29, 1.00],
];

export function getCorrelationMatrixByWindow(window: TimeWindow): number[][] {
  const shift = window === '30D' || window === '7D' || window === '1D' ? 0.08 : window === '90D' ? 0 : window === '180D' ? -0.05 : -0.10;
  return BASE_CORR_90D.map((row, i) =>
    row.map((val, j) => {
      if (i === j) return 1;
      const adjusted = Math.max(-0.2, Math.min(0.95, val + shift * (i < 6 && j < 6 ? 1.2 : 0.6)));
      return Number(adjusted.toFixed(2));
    }),
  );
}

export const MOCK_PORTFOLIO_ALERTS: PortfolioAlert[] = [
  {
    id: 'al-1',
    symbol: 'NVDA',
    stockName: '英伟达',
    market: 'US',
    severity: 'high',
    category: '仓位超限',
    title: '实际仓位超过单股上限（15.6% / 上限15.0%）',
    detail: '虽然期望IRR升至22.4%，但仍需遵守风控上限，建议在反弹窗口减配至12.5%。',
    timestamp: '2026-12-30 05:40',
    metricChange: '+0.6pp 超限',
  },
  {
    id: 'al-2',
    symbol: '300308.SZ',
    stockName: '中际旭创',
    market: 'CN',
    severity: 'high',
    category: '主题集中度',
    title: '「AI算力基建」主题合计权重达34.0%（上限30.0%）',
    detail: 'NVDA(15.6%) + TSM(10.2%) + 中际旭创(8.2%)共同暴露于AI资本开支因子，近30日组内相关性升至0.66。',
    timestamp: '2026-12-29 19:15',
    metricChange: '+4.0pp 超限',
  },
  {
    id: 'al-3',
    symbol: 'NVDA',
    stockName: '英伟达',
    market: 'US',
    severity: 'medium',
    category: '财报临近',
    title: '距下一财季业绩发布还有19个交易日',
    detail: '当前市场对Blackwell Ultra毛利率爬坡敏感度极高，需关注隐含波动率上升。',
    timestamp: '2026-12-29 10:00',
    metricChange: 'T-19 交易日',
  },
  {
    id: 'al-4',
    symbol: '600519.SH',
    stockName: '贵州茅台',
    market: 'CN',
    severity: 'info',
    category: '股东回报',
    title: '控股股东完成增持承诺，净股东收益率升至4.2%',
    detail: '分红率提升至75%兑现，对组合波动起到良好防守缓冲作用。',
    timestamp: '2026-12-27 16:30',
    metricChange: '+0.6pp 收益率',
  },
];
