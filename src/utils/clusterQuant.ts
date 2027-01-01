import type {
  ClusterCorrelationPair,
  ClusterHierarchyData,
  ClusterProfile,
  ClusterScatterPoint,
  ClusterSwapSuggestion,
  EvaluatedClusterRow,
  SwapReplacementCandidate,
} from '../types/clusters';
import type { StockMarket } from '../types/investment';

export const CROWDING_ALERT_THRESHOLD = 75;
export const DEFAULT_MAX_CLUSTER_CAP_PCT = 35;
export const DEFAULT_FALLBACK_CORR = 0.4;
export const HIGH_CORR_THRESHOLD = 0.65;
export const CORR_DELTA_SPIKE_THRESHOLD = 0.15;
export const STRESS_RISK_CONTRIB_THRESHOLD = 45;
export const EFFECTIVE_BETS_LOW_THRESHOLD = 6;

export function formatDisplayTicker(ticker: string, _market: StockMarket): string {
  return ticker;
}

export function getClusterCapPct(
  hboxMaxCap?: number,
  hierarchyMaxCap?: number,
): number {
  return hboxMaxCap ?? hierarchyMaxCap ?? DEFAULT_MAX_CLUSTER_CAP_PCT;
}

export function isClusterCrowded(params: {
  hboxIsCrowded?: boolean;
  crowdingScore: number;
  weightPct: number;
  maxClusterCapPct: number;
  stressRiskContribPct?: number;
}): boolean {
  const { hboxIsCrowded, crowdingScore, weightPct, maxClusterCapPct, stressRiskContribPct } = params;
  return Boolean(
    hboxIsCrowded ||
      crowdingScore >= CROWDING_ALERT_THRESHOLD ||
      weightPct > maxClusterCapPct ||
      (typeof stressRiskContribPct === 'number' &&
        stressRiskContribPct > STRESS_RISK_CONTRIB_THRESHOLD),
  );
}

export function computeEffectiveBets(
  clusters: ClusterProfile[],
  hierarchy?: ClusterHierarchyData,
  explicitEffectiveBets?: number,
): number {
  if (typeof explicitEffectiveBets === 'number' && Number.isFinite(explicitEffectiveBets)) {
    return explicitEffectiveBets;
  }
  const weightByCluster = new Map<string, number>();
  for (const box of hierarchy?.boxes ?? []) {
    weightByCluster.set(box.clusterId, box.currentWeightPct);
  }
  let count = 0;
  for (const c of clusters) {
    if ((weightByCluster.get(c.clusterId) ?? 0) > 0) {
      count += 1;
    }
  }
  return count;
}

export function evaluateAndSortClusterRows(
  clusters: ClusterProfile[],
  hierarchy: ClusterHierarchyData | undefined,
  driftItems: ClusterScatterPoint[],
): EvaluatedClusterRow[] {
  const boxMap = new Map((hierarchy?.boxes ?? []).map((b) => [b.clusterId, b]));
  const driftCountByCluster = new Map<string, number>();
  for (const item of driftItems) {
    if (item.styleDrift?.detected !== false) {
      driftCountByCluster.set(
        item.clusterId,
        (driftCountByCluster.get(item.clusterId) ?? 0) + 1,
      );
    }
  }

  const rows: EvaluatedClusterRow[] = clusters.map((cluster) => {
    const hbox = boxMap.get(cluster.clusterId);
    const weightPct = hbox?.currentWeightPct ?? 0;
    const maxClusterCapPct = getClusterCapPct(
      hbox?.maxClusterCapPct,
      hierarchy?.maxClusterCapPct,
    );
    const isOverCap = weightPct > maxClusterCapPct;
    const crowded = isClusterCrowded({
      hboxIsCrowded: hbox?.isCrowded,
      crowdingScore: cluster.crowdingScore,
      weightPct,
      maxClusterCapPct,
      stressRiskContribPct: cluster.stressRiskContribPct,
    });
    const driftCount = driftCountByCluster.get(cluster.clusterId) ?? 0;
    const hasStyleDrift = Boolean(hbox?.hasStyleDrift || driftCount > 0);
    const usesRiskContrib =
      typeof cluster.normalRiskContribPct === 'number' &&
      typeof cluster.stressRiskContribPct === 'number';

    return {
      cluster,
      hbox,
      weightPct,
      maxClusterCapPct,
      isOverCap,
      isCrowded: crowded,
      hasStyleDrift,
      driftCount,
      usesRiskContrib,
    };
  });

  rows.sort((a, b) => {
    if (Math.abs(a.weightPct - b.weightPct) > 0.05) {
      return b.weightPct - a.weightPct;
    }
    const metricA = a.cluster.stressRiskContribPct ?? a.cluster.crowdingScore;
    const metricB = b.cluster.stressRiskContribPct ?? b.cluster.crowdingScore;
    return metricB - metricA;
  });

  return rows;
}

export function getPairCorrelation(
  clusterA: string,
  clusterB: string,
  correlations: ClusterCorrelationPair[],
  clusterAName?: string,
  clusterBName?: string,
): { corr: number; usedDefault: boolean } {
  const keysA = new Set([clusterA, ...(clusterAName ? [clusterAName] : [])]);
  const keysB = new Set([clusterB, ...(clusterBName ? [clusterBName] : [])]);
  const pair = correlations.find(
    (p) =>
      (keysA.has(p.clusterA) && keysB.has(p.clusterB)) ||
      (keysB.has(p.clusterA) && keysA.has(p.clusterB)),
  );
  if (!pair || !Number.isFinite(pair.corr)) {
    return { corr: DEFAULT_FALLBACK_CORR, usedDefault: true };
  }
  return { corr: pair.corr, usedDefault: false };
}

export function findLowestCorrReplacement(
  sourceClusterId: string,
  clusters: ClusterProfile[],
  correlations: ClusterCorrelationPair[],
  hierarchy: ClusterHierarchyData | undefined,
  points: ClusterScatterPoint[],
): ClusterSwapSuggestion | null {
  const sourceCluster = clusters.find((c) => c.clusterId === sourceClusterId);
  const others = clusters.filter((c) => c.clusterId !== sourceClusterId);
  if (others.length === 0) return null;

  let bestCluster: ClusterProfile | null = null;
  let bestCorr = Infinity;
  let bestUsedDefault = false;

  for (const candidate of others) {
    const { corr, usedDefault } = getPairCorrelation(
      sourceClusterId,
      candidate.clusterId,
      correlations,
      sourceCluster?.name,
      candidate.name,
    );
    if (corr < bestCorr) {
      bestCorr = corr;
      bestCluster = candidate;
      bestUsedDefault = usedDefault;
    }
  }

  if (!bestCluster) return null;

  const hbox = hierarchy?.boxes.find((b) => b.clusterId === bestCluster!.clusterId);
  const qualifiedMembers: SwapReplacementCandidate[] = (hbox?.members ?? [])
    .filter((m) => m.auditStatus === 'PASS' && !m.redlineSummary)
    .slice(0, 2)
    .map((m) => ({
      ticker: m.ticker,
      name: m.name,
      source: 'hierarchy_pass',
      weightPct: m.weightPct,
    }));

  let candidates: SwapReplacementCandidate[] = qualifiedMembers;
  if (candidates.length === 0) {
    candidates = points
      .filter((pt) => pt.clusterId === bestCluster!.clusterId)
      .slice(0, 2)
      .map((pt) => ({
        ticker: pt.ticker,
        name: pt.name,
        source: 'points_fallback',
        weightPct: pt.weightPct,
      }));
  }

  return {
    targetClusterId: bestCluster.clusterId,
    targetClusterName: bestCluster.name,
    targetCategory: bestCluster.dominantCategory,
    corr: Number(bestCorr.toFixed(2)),
    usedDefaultCorr: bestUsedDefault,
    candidates,
  };
}

export function getHighCorrelationPairs(
  correlations: ClusterCorrelationPair[],
  limit = 5,
): ClusterCorrelationPair[] {
  return correlations
    .filter(
      (p) =>
        p.corr >= HIGH_CORR_THRESHOLD || p.delta20d >= CORR_DELTA_SPIKE_THRESHOLD,
    )
    .slice()
    .sort((a, b) => b.corr - a.corr)
    .slice(0, limit);
}

export function countVolumeSignals(hierarchy?: ClusterHierarchyData): number {
  if (!hierarchy) return 0;
  let count = 0;
  const seen = new Set<string>();
  for (const box of hierarchy.boxes) {
    for (const m of box.members) {
      if (m.volumeSignal?.detected && !seen.has(m.ticker)) {
        seen.add(m.ticker);
        count += 1;
      }
    }
  }
  return count;
}
