import type { StockMarket } from './investment';

export type ClusterMode = 'return' | 'fundamental' | 'hybrid';

export type SeasonCategory = 'DEFENSIVE' | 'OFFENSIVE' | 'ADVANCED' | 'COMMODITY';

export const SEASON_CATEGORY_LABEL: Record<SeasonCategory, string> = {
  DEFENSIVE: '防御',
  OFFENSIVE: '进攻',
  ADVANCED: '类现金',
  COMMODITY: '商品',
};

export interface StyleDriftInfo {
  detected: boolean;
  expectedCategory: SeasonCategory;
  actualClusterCategory: SeasonCategory;
  note: string;
}

export interface ClusterProfile {
  clusterId: string;
  name: string;
  market: StockMarket;
  dominantCategory: SeasonCategory;
  mode: ClusterMode;
  featureSummary: string;
  crowdingScore: number; // 0..100
  breadthPct: number;
  ret5dPct: number;
  ret20dPct: number;
  ret60dPct: number;
  retSeasonPct: number;
  turnoverSharePct: number;
  maxDrawdownPct: number;
  normalRiskContribPct?: number;
  stressRiskContribPct?: number;
  stressLoss20Pct?: number;
}

export interface ClusterCorrelationPair {
  clusterA: string;
  clusterB: string;
  corr: number;
  delta20d: number;
}

export interface ClusterScatterPoint {
  ticker: string;
  name: string;
  x: number;
  y: number;
  weightPct: number;
  marketCapOrSignal: number;
  clusterId: string;
  clusterName: string;
  seasonCategory: SeasonCategory;
  styleDrift?: StyleDriftInfo;
}

export interface HierarchyMemberItem {
  ticker: string;
  name: string;
  weightPct: number;
  auditStatus: 'PASS' | 'WATCH' | 'FAIL';
  redlineSummary?: string;
  volumeSignal?: {
    detected: boolean;
    ratio?: number;
  };
}

export interface HierarchyClusterBox {
  clusterId: string;
  name: string;
  currentWeightPct: number;
  maxClusterCapPct?: number;
  isCrowded?: boolean;
  hasStyleDrift?: boolean;
  members: HierarchyMemberItem[];
}

export interface ClusterHierarchyData {
  maxClusterCapPct?: number;
  boxes: HierarchyClusterBox[];
}

export interface MacroClustersResponse {
  market: StockMarket;
  mode: ClusterMode;
  effectiveBets?: number;
  clusters: ClusterProfile[];
  correlations: ClusterCorrelationPair[];
  points: ClusterScatterPoint[];
  driftItems: ClusterScatterPoint[];
  dataOrigin: 'live_api' | 'derived_mock';
  noticeText?: string;
}

export interface EvaluatedClusterRow {
  cluster: ClusterProfile;
  hbox?: HierarchyClusterBox;
  weightPct: number;
  maxClusterCapPct: number;
  isOverCap: boolean;
  isCrowded: boolean;
  hasStyleDrift: boolean;
  driftCount: number;
  usesRiskContrib: boolean;
}

export interface SwapReplacementCandidate {
  ticker: string;
  name: string;
  source: 'hierarchy_pass' | 'points_fallback';
  weightPct: number;
}

export interface ClusterSwapSuggestion {
  targetClusterId: string;
  targetClusterName: string;
  targetCategory: SeasonCategory;
  corr: number;
  usedDefaultCorr: boolean;
  candidates: SwapReplacementCandidate[];
}
