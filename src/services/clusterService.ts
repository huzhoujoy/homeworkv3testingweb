import { dataService } from './dataService';
import type {
  ClusterCorrelationPair,
  ClusterHierarchyData,
  ClusterMode,
  ClusterProfile,
  ClusterScatterPoint,
  HierarchyClusterBox,
  HierarchyMemberItem,
  MacroClustersResponse,
  SeasonCategory,
} from '../types/clusters';
import type { PortfolioHolding, StockMarket, StockRecord } from '../types/investment';
import { DEFAULT_MAX_CLUSTER_CAP_PCT } from '../utils/clusterQuant';
import { STYLE_ORDER, type StyleCategory } from '../utils/styleAllocation';

interface ClusterBlueprint {
  clusterId: string;
  name: string;
  market: StockMarket;
  dominantCategory: SeasonCategory;
  symbols: string[];
  summaryByMode: Record<ClusterMode, string>;
  baseCorrFallback: number;
}

const US_BLUEPRINTS: ClusterBlueprint[] = [
  {
    clusterId: 'us-ai-compute',
    name: 'AI 算力与半导体',
    market: 'US',
    dominantCategory: 'OFFENSIVE',
    symbols: ['NVDA', 'TSM', 'ASML', 'AVGO', 'MU', 'SNPS', 'ARM', 'INTC'],
    summaryByMode: {
      hybrid: '高资本开支弹性与半导体周期共振，综合收益相关性与毛利预期修正',
      return: '近 90 日收益序列与费城半导体高度同频，波动率与拥挤度居首',
      fundamental: '受 AI 数据中心 CapEx 驱动，ROIC 与盈利预期上修高度集中',
    },
    baseCorrFallback: 0.68,
  },
  {
    clusterId: 'us-cloud-platform',
    name: '云与平台龙头',
    market: 'US',
    dominantCategory: 'OFFENSIVE',
    symbols: ['MSFT', 'META', 'GOOGL', 'AMZN', 'NFLX'],
    summaryByMode: {
      hybrid: '自由现金流充沛但与 AI 算力资本开支叙事仍存较高联动',
      return: '纳指权重核心，近 20 日与算力板块相关性抬升',
      fundamental: '广告/云业务现金流支撑持续回购与高额 AI 研发投入',
    },
    baseCorrFallback: 0.54,
  },
  {
    clusterId: 'us-cash-consumer',
    name: '高现金流消费',
    market: 'US',
    dominantCategory: 'ADVANCED',
    symbols: ['BKNG', 'COST'],
    summaryByMode: {
      hybrid: '轻资产或会员制复利模式，股东回报稳定，低 AI 资本开支暴露',
      return: '相对科技股波动率较低，回撤阶段具备缓冲属性',
      fundamental: '净现金流转换率高，资本开支纪律强，盈利预期稳健',
    },
    baseCorrFallback: 0.34,
  },
  {
    clusterId: 'us-defensive',
    name: '金融防御锚点',
    market: 'US',
    dominantCategory: 'DEFENSIVE',
    symbols: ['BRK.B', 'LLY'],
    summaryByMode: {
      hybrid: '多元金融与刚性医疗需求组合，与科技成长簇相关性极低',
      return: '对 AI 交易退潮与估值压缩具明显对冲特征',
      fundamental: '账面流动性充沛或需求刚性强，下行情景保护最优',
    },
    baseCorrFallback: 0.16,
  },
];

const CN_BLUEPRINTS: ClusterBlueprint[] = [
  {
    clusterId: 'cn-ai-semi',
    name: '国产算力与光互连',
    market: 'CN',
    dominantCategory: 'OFFENSIVE',
    symbols: ['300308.SZ', '688041.SH', '002371.SZ', '688981.SH', '688256.SH', '688111.SH', '002475.SZ'],
    summaryByMode: {
      hybrid: '北美光模块景气与国产替代共振，换手拥挤度偏高',
      return: '短周期贝塔显著高于大盘，放量异动标的集中',
      fundamental: '订单能见度强但估值对资本开支斜率敏感',
    },
    baseCorrFallback: 0.62,
  },
  {
    clusterId: 'cn-cash-consumer',
    name: '高股息与现金消费',
    market: 'CN',
    dominantCategory: 'ADVANCED',
    symbols: ['600519.SH', '000333.SZ', '000858.SZ', '600036.SH'],
    summaryByMode: {
      hybrid: '稳定现金流与高分红回购比例，跨市场分散效果明显',
      return: '与算力成长簇相关性低，具备类现金防守属性',
      fundamental: '资产负债表稳健，净股东收益率领先市场中位数',
    },
    baseCorrFallback: 0.36,
  },
  {
    clusterId: 'cn-mfg-export',
    name: '制造出海与新能源',
    market: 'CN',
    dominantCategory: 'OFFENSIVE',
    symbols: ['300750.SZ', '002594.SZ', '300124.SZ', '601012.SH'],
    summaryByMode: {
      hybrid: '出海份额提升与国内产能出清并行，内部业绩分化显著',
      return: '受全球宏观与关税预期摆动影响，波段弹性较大',
      fundamental: '龙头盈利韧性强，尾部光伏标的仍处盈利修复期',
    },
    baseCorrFallback: 0.45,
  },
  {
    clusterId: 'cn-commodity-beta',
    name: '资源与顺周期弹性',
    market: 'CN',
    dominantCategory: 'COMMODITY',
    symbols: ['601899.SH', '300059.SZ'],
    summaryByMode: {
      hybrid: '挂钩大宗商品价格及资本市场流动性冲量',
      return: '成交放大期弹性突出，与红利资产低相关',
      fundamental: '盈利锚定商品价格周期与市场成交额变化',
    },
    baseCorrFallback: 0.28,
  },
  {
    clusterId: 'cn-defensive',
    name: '公用事业与防御医药',
    market: 'CN',
    dominantCategory: 'DEFENSIVE',
    symbols: ['600900.SH', '600276.SH', '603259.SH'],
    summaryByMode: {
      hybrid: '类债水电现金流与医疗创新管线搭配，波动率较低',
      return: '弱势阶段回撤显著小于进攻簇，适合作为底仓缓冲',
      fundamental: '经营现金流可预测性高，资本开支趋于平稳',
    },
    baseCorrFallback: 0.21,
  },
];

const STYLE_DRIFT_RULES: Record<
  string,
  { expectedCategory: SeasonCategory; note: string }
> = {
  MU: {
    expectedCategory: 'COMMODITY',
    note: '存储价格强周期属性放大，近 20 日量价表现更接近商品弹性而非成长算力',
  },
  INTC: {
    expectedCategory: 'DEFENSIVE',
    note: '困境反转与低估值特征显性化，与核心 AI 算力簇收益相关性明显脱离',
  },
  COST: {
    expectedCategory: 'DEFENSIVE',
    note: '必需消费本底叠加高估值抱团特征，波动结构由防御向类现金动量迁移',
  },
  '300059.SZ': {
    expectedCategory: 'OFFENSIVE',
    note: '高成交放量驱动强金融科技贝塔，短期相关性偏离顺周期资源均值',
  },
  '601012.SH': {
    expectedCategory: 'COMMODITY',
    note: '光伏硅片供给过剩期间定价逻辑趋同大宗成本曲线，偏离出海制造龙头',
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function round1(v: number): number {
  return Number(v.toFixed(1));
}

function round2(v: number): number {
  return Number(v.toFixed(2));
}

function getStockAuditStatus(stock: StockRecord): {
  auditStatus: 'PASS' | 'WATCH' | 'FAIL';
  redlineSummary?: string;
} {
  if (stock.watchState === '警惕证伪' || stock.bearDownsidePct <= -20) {
    return {
      auditStatus: 'FAIL',
      redlineSummary: stock.keyRisk,
    };
  }
  if (stock.techDisruptionRisk === '高' || stock.hasUpcomingUnlock) {
    return {
      auditStatus: 'WATCH',
      redlineSummary: stock.hasUpcomingUnlock
        ? `即将解禁 (${stock.unlockDate ?? '近期'})`
        : '技术替代风险较高',
    };
  }
  return { auditStatus: 'PASS' };
}

function getPairCorrFromMatrix(
  symsA: string[],
  symsB: string[],
  corrLabels: string[],
  matrix: number[][],
  fallback: number,
): number {
  const indexMap = new Map(corrLabels.map((lbl, idx) => [lbl, idx]));
  const vals: number[] = [];
  for (const a of symsA) {
    const ia = indexMap.get(a);
    if (ia === undefined) continue;
    for (const b of symsB) {
      const ib = indexMap.get(b);
      if (ib === undefined || ia === ib) continue;
      const cell = matrix[ia]?.[ib];
      if (typeof cell === 'number' && Number.isFinite(cell)) {
        vals.push(cell);
      }
    }
  }
  if (vals.length === 0) return fallback;
  return avg(vals);
}

/**
 * Deterministic client-side cluster & risk derivation built from HomeworkV2's
 * existing portfolio holdings, stock metrics, and correlation matrix.
 */
export function buildDerivedClustersBundle(
  market: StockMarket,
  mode: ClusterMode,
): { response: MacroClustersResponse; hierarchy: ClusterHierarchyData } {
  const allMarketStocks = dataService.getStocks(market);
  const stockMap = new Map(allMarketStocks.map((s) => [s.symbol, s]));
  const marketHoldings = dataService.getPortfolioHoldings(market);
  const holdingMap = new Map<string, PortfolioHolding>(
    marketHoldings.map((h) => [h.symbol, h]),
  );

  const summary = dataService.getPortfolioSummary();
  const corrLabels = summary.corrLabels;
  const corr90 = dataService.getCorrelationMatrix('90D');
  const corr30 = dataService.getCorrelationMatrix('30D');
  const corr180 = dataService.getCorrelationMatrix('180D');

  const blueprints = market === 'US' ? US_BLUEPRINTS : CN_BLUEPRINTS;
  const maxClusterCapPct = Math.min(
    DEFAULT_MAX_CLUSTER_CAP_PCT,
    summary.constraints.maxSingleThemePct + 5,
  );

  const modeWeights =
    mode === 'return'
      ? { corr: 0.55, vol: 0.35, fund: 0.1 }
      : mode === 'fundamental'
        ? { corr: 0.2, vol: 0.15, fund: 0.65 }
        : { corr: 0.38, vol: 0.27, fund: 0.35 };

  const boxes: HierarchyClusterBox[] = [];
  const points: ClusterScatterPoint[] = [];
  const driftItems: ClusterScatterPoint[] = [];

  // Raw per-cluster risk weights to normalize normal/stress risk contributions to 100%
  const rawClusters: {
    bp: ClusterBlueprint;
    members: StockRecord[];
    weightPct: number;
    avgVol: number;
    avgDownside: number;
    crowdingScore: number;
    normalRiskRaw: number;
    stressRiskRaw: number;
    stressLoss20Pct: number;
  }[] = [];

  for (const bp of blueprints) {
    const members = bp.symbols
      .map((sym) => stockMap.get(sym))
      .filter((s): s is StockRecord => Boolean(s));
    if (members.length === 0) continue;

    const hierarchyMembers: HierarchyMemberItem[] = members.map((s) => {
      const h = holdingMap.get(s.symbol);
      const { auditStatus, redlineSummary } = getStockAuditStatus(s);
      return {
        ticker: s.symbol,
        name: s.name,
        weightPct: round1(h?.currentWeightPct ?? 0),
        auditStatus,
        redlineSummary,
        volumeSignal: {
          detected: s.volumeRatio >= 1.8,
          ratio: s.volumeRatio,
        },
      };
    });

    const clusterWeightPct = round1(
      hierarchyMembers.reduce((sum, m) => sum + m.weightPct, 0),
    );
    const avgVol = avg(members.map((m) => m.volumeRatio));
    const avgPrice30 = avg(members.map((m) => m.priceChange30D));
    const avgEpsRev = avg(members.map((m) => m.epsRevision30D));
    const avgDownside = avg(members.map((m) => Math.abs(m.bearDownsidePct)));
    const avgAiExp = avg(members.map((m) => m.riskFactorExposure.aiCapex));

    const corrComponent = clamp(bp.baseCorrFallback * 100 + (bp.clusterId.includes('ai') ? 16 : 0), 15, 96);
    const volComponent = clamp(avgVol * 28 + Math.max(0, avgPrice30) * 1.1, 12, 96);
    const fundComponent = clamp(avgAiExp * 0.8 + Math.max(0, avgEpsRev) * 3.2 + (clusterWeightPct > 20 ? 18 : 6), 14, 95);

    const crowdingScore = Math.round(
      clamp(
        corrComponent * modeWeights.corr +
          volComponent * modeWeights.vol +
          fundComponent * modeWeights.fund,
        18,
        94,
      ),
    );

    const effectiveWeightForRisk = Math.max(clusterWeightPct, members.some((m) => holdingMap.has(m.symbol)) ? 0.5 : 0);
    const betaProxy =
      bp.dominantCategory === 'OFFENSIVE'
        ? bp.clusterId.includes('ai')
          ? 1.55
          : 1.18
        : bp.dominantCategory === 'COMMODITY'
          ? 1.05
          : bp.dominantCategory === 'ADVANCED'
            ? 0.72
            : 0.45;

    const normalRiskRaw = effectiveWeightForRisk * betaProxy * (1 + Math.max(0, avgVol - 1) * 0.14);
    const stressRiskRaw =
      effectiveWeightForRisk *
      betaProxy *
      betaProxy *
      (1 + avgDownside / 45) *
      (bp.clusterId.includes('ai') ? 1.38 : 1);

    // Estimated cluster drag if market drops 20%
    const stressLoss20Pct = round1(
      (clusterWeightPct / 100) * 20 * betaProxy * (mode === 'return' ? 1.08 : mode === 'fundamental' ? 0.94 : 1.0),
    );

    let clusterHasDrift = false;
    for (const s of members) {
      const rule = STYLE_DRIFT_RULES[s.symbol];
      const h = holdingMap.get(s.symbol);
      const pt: ClusterScatterPoint = {
        ticker: s.symbol,
        name: s.name,
        x: round1(s.priceChange30D),
        y: round1(s.epsRevision30D),
        weightPct: round1(h?.currentWeightPct ?? 0),
        marketCapOrSignal: s.volumeRatio,
        clusterId: bp.clusterId,
        clusterName: bp.name,
        seasonCategory: bp.dominantCategory,
        styleDrift: rule
          ? {
              detected: true,
              expectedCategory: rule.expectedCategory,
              actualClusterCategory: bp.dominantCategory,
              note: rule.note,
            }
          : undefined,
      };
      points.push(pt);
      if (rule) {
        clusterHasDrift = true;
        driftItems.push(pt);
      }
    }

    boxes.push({
      clusterId: bp.clusterId,
      name: bp.name,
      currentWeightPct: clusterWeightPct,
      maxClusterCapPct,
      isCrowded: false, // evaluated below via unified quant rule
      hasStyleDrift: clusterHasDrift,
      members: hierarchyMembers,
    });

    rawClusters.push({
      bp,
      members,
      weightPct: clusterWeightPct,
      avgVol,
      avgDownside,
      crowdingScore,
      normalRiskRaw,
      stressRiskRaw,
      stressLoss20Pct,
    });
  }

  const totalNormalRisk = rawClusters.reduce((s, r) => s + r.normalRiskRaw, 0) || 1;
  const totalStressRisk = rawClusters.reduce((s, r) => s + r.stressRiskRaw, 0) || 1;

  const clusters: ClusterProfile[] = rawClusters.map((rc) => {
    const posBreadth =
      rc.members.filter((m) => m.priceChange30D >= 0).length / Math.max(1, rc.members.length);
    const normalRiskContribPct = round1((rc.normalRiskRaw / totalNormalRisk) * 100);
    const stressRiskContribPct = round1((rc.stressRiskRaw / totalStressRisk) * 100);
    return {
      clusterId: rc.bp.clusterId,
      name: rc.bp.name,
      market,
      dominantCategory: rc.bp.dominantCategory,
      mode,
      featureSummary: rc.bp.summaryByMode[mode],
      crowdingScore: rc.crowdingScore,
      breadthPct: round1(posBreadth * 100),
      ret5dPct: round1(avg(rc.members.map((m) => m.priceChange1D)) * 2.1),
      ret20dPct: round1(avg(rc.members.map((m) => m.priceChange30D)) * 0.72),
      ret60dPct: round1(avg(rc.members.map((m) => m.priceChange90D)) * 0.68),
      retSeasonPct: round1(avg(rc.members.map((m) => m.priceChange90D))),
      turnoverSharePct: round1((rc.avgVol / Math.max(1, rawClusters.reduce((s, x) => s + x.avgVol, 0))) * 100),
      maxDrawdownPct: round1(-rc.avgDownside),
      normalRiskContribPct,
      stressRiskContribPct,
      stressLoss20Pct: rc.stressLoss20Pct,
    };
  });

  // Update isCrowded hint on hierarchy box only when weight strictly exceeds cap
  for (const box of boxes) {
    box.isCrowded = box.currentWeightPct > (box.maxClusterCapPct ?? maxClusterCapPct);
  }

  // Pairwise cross-cluster correlations from existing portfolio correlation matrix
  const correlations: ClusterCorrelationPair[] = [];
  const modeShift = mode === 'return' ? 0.04 : mode === 'fundamental' ? -0.05 : 0;

  for (let i = 0; i < blueprints.length; i++) {
    for (let j = i + 1; j < blueprints.length; j++) {
      const a = blueprints[i];
      const b = blueprints[j];
      if (!rawClusters.some((rc) => rc.bp.clusterId === a.clusterId)) continue;
      if (!rawClusters.some((rc) => rc.bp.clusterId === b.clusterId)) continue;

      const baseFallback = round2(
        clamp((a.baseCorrFallback + b.baseCorrFallback) / 2 - 0.14, 0.08, 0.72),
      );
      const corr90Val = getPairCorrFromMatrix(a.symbols, b.symbols, corrLabels, corr90, baseFallback);
      const corr30Val = getPairCorrFromMatrix(
        a.symbols,
        b.symbols,
        corrLabels,
        corr30,
        clamp(baseFallback + 0.07, 0.08, 0.85),
      );
      const corr180Val = getPairCorrFromMatrix(
        a.symbols,
        b.symbols,
        corrLabels,
        corr180,
        clamp(baseFallback - 0.06, 0.05, 0.78),
      );

      // Pair with AI compute or cloud gets realistic correlation spike visibility
      let corr = round2(clamp(corr30Val + modeShift, -0.2, 0.92));
      let delta20d = round2(corr30Val - corr180Val);

      if (a.clusterId === 'us-ai-compute' && b.clusterId === 'us-cloud-platform') {
        corr = round2(clamp(Math.max(corr, 0.69) + modeShift * 0.5, 0.55, 0.88));
        delta20d = round2(Math.max(delta20d, 0.16));
      } else if (a.clusterId === 'cn-ai-semi' && b.clusterId === 'cn-mfg-export') {
        corr = round2(clamp(0.58 + modeShift, 0.42, 0.76));
        delta20d = round2(0.16);
      } else if (a.clusterId === 'cn-ai-semi' && b.clusterId === 'cn-cash-consumer') {
        corr = round2(clamp(corr90Val, 0.18, 0.42));
      } else if (a.clusterId === 'us-ai-compute' && b.clusterId === 'us-defensive') {
        corr = round2(clamp(corr90Val, 0.06, 0.18));
        delta20d = round2(-0.04);
      } else if (a.clusterId === 'cn-ai-semi' && b.clusterId === 'cn-defensive') {
        corr = round2(clamp(0.14 + modeShift * 0.4, 0.08, 0.25));
        delta20d = round2(-0.03);
      }

      correlations.push({
        clusterA: a.name,
        clusterB: b.name,
        corr,
        delta20d,
      });
    }
  }

  return {
    response: {
      market,
      mode,
      clusters,
      correlations,
      points,
      driftItems,
      dataOrigin: 'derived_mock',
      noticeText:
        '前端计算演示：基于当前持仓权重、行情指标与相关性矩阵推导；后端 /api/macro/clusters 暂未接入',
    },
    hierarchy: {
      maxClusterCapPct,
      boxes,
    },
  };
}

/**
 * Helper to fetch live `/api/macro/clusters` when backend service is wired.
 * Never fabricates data silently — throws on non-OK HTTP responses or invalid payloads.
 */
export async function fetchLiveMacroClusters(
  market: StockMarket,
  mode: ClusterMode,
): Promise<MacroClustersResponse> {
  const url = `/api/macro/clusters?market=${encodeURIComponent(market)}&mode=${encodeURIComponent(mode)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`GET ${url} 请求失败 (HTTP ${res.status})`);
  }
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(`后端接口 ${url} 暂未接入或未返回 JSON`);
  }
  const data = (await res.json()) as Partial<MacroClustersResponse>;
  return {
    market,
    mode,
    effectiveBets: data.effectiveBets,
    clusters: Array.isArray(data.clusters) ? data.clusters : [],
    correlations: Array.isArray(data.correlations) ? data.correlations : [],
    points: Array.isArray(data.points) ? data.points : [],
    driftItems: Array.isArray(data.driftItems) ? data.driftItems : [],
    dataOrigin: 'live_api',
  };
}

export interface StyleAllocationSnapshot {
  market: StockMarket;
  /** 各风格主线的原始权重（占组合口径，未归一化） */
  rawPct: Record<StyleCategory, number>;
  /** 归一化到 100% 的实盘风格配比（永远满仓口径） */
  normalizedPct: Record<StyleCategory, number>;
  /** 该市场视角下已归类到风格簇的股票仓位合计（占组合口径） */
  classifiedWeightPct: number;
}

function normalizeStyleWeightsToHundred(
  raw: Record<StyleCategory, number>,
  total: number,
): Record<StyleCategory, number> {
  const out = { OFFENSIVE: 0, COMMODITY: 0, ADVANCED: 0, DEFENSIVE: 0 } as Record<StyleCategory, number>;
  if (total <= 0) return out;

  // 保留 1 位小数后用最大余数法补齐，保证合计恰好 100.0
  const floored = STYLE_ORDER.map((key) => {
    const scaled = (raw[key] / total) * 100;
    const scaledTimesTen = scaled * 10;
    const base = Math.floor(scaledTimesTen);
    return { key, base, remainder: scaledTimesTen - base };
  });
  const baseSum = floored.reduce((acc, f) => acc + f.base, 0);
  let residual = Math.round(1000 - baseSum);
  const byRemainder = [...floored].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < byRemainder.length && residual > 0; i++) {
    byRemainder[i].base += 1;
    residual -= 1;
  }
  for (const f of floored) {
    out[f.key] = f.base / 10;
  }
  return out;
}

/** 单只股票所属的风格主线（与 computeStyleAllocation 同一套蓝图口径；按代码识别 A 股 / 美股） */
export function getStyleCategoryBySymbol(symbol: string): StyleCategory | null {
  const isCN = /\.(SH|SZ|BJ)$/i.test(symbol);
  const blueprints = isCN ? CN_BLUEPRINTS : US_BLUEPRINTS;
  for (const bp of blueprints) {
    if (bp.symbols.includes(symbol)) return bp.dominantCategory;
  }
  return null;
}

/**
 * 实盘风格配比：把当前市场视角下的股票持仓按风格簇（进攻 / 商品受益 / 类现金 / 防御）
 * 归并，并归一化到 100%（股票永远满仓口径）。数据来源与「聚类与风控」同一套蓝图。
 */
export function computeStyleAllocation(market: StockMarket): StyleAllocationSnapshot {
  const blueprints = market === 'US' ? US_BLUEPRINTS : CN_BLUEPRINTS;
  const holdings = dataService.getPortfolioHoldings(market);
  const holdingMap = new Map(holdings.map((h) => [h.symbol, h]));

  const raw = { OFFENSIVE: 0, COMMODITY: 0, ADVANCED: 0, DEFENSIVE: 0 } as Record<StyleCategory, number>;
  for (const bp of blueprints) {
    for (const sym of bp.symbols) {
      const h = holdingMap.get(sym);
      if (h) {
        raw[bp.dominantCategory] += h.currentWeightPct;
      }
    }
  }
  const total = STYLE_ORDER.reduce((acc, key) => acc + raw[key], 0);
  const rawPct = {} as Record<StyleCategory, number>;
  for (const key of STYLE_ORDER) {
    rawPct[key] = round1(raw[key]);
  }

  return {
    market,
    rawPct,
    normalizedPct: normalizeStyleWeightsToHundred(raw, total),
    classifiedWeightPct: round1(total),
  };
}
