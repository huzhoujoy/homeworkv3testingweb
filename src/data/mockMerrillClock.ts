import type { MarketType } from '../types/investment';
import type { BucketKey, MerrillSeasonKey } from '../utils/merrillClock';

export interface ScissorsPoint {
  date: string;
  spread: number; // Growth-inflation / sentiment scissors spread (demo preview)
  fastRatchet: number;
  slowRatchet: number;
}

export interface MerrillClockSnapshot {
  market: Exclude<MarketType, 'ALL'>;
  isRealSnapshot: boolean;
  snapshotDate: string;
  sourceLabel: string;
  upstreamTable: string;
  upstreamStatusText: string;

  // Real persisted daily snapshot fields
  season: MerrillSeasonKey;
  confidence: number; // 0..100
  dominantBucket: BucketKey;
  nextBucket: BucketKey | null;
  xRatios: Record<BucketKey, number>;

  // Upstream pending fields (not yet persisted in table; preview only)
  pendingPreview: {
    solarTermProgress: number; // 0..1 within current season (mock preview)
    solarTermNote: string;
    outerRatchetLabel: string;
    innerRatchetLabel: string;
    outerRatchetAngleOffset: number; // relative offset for visual preview
    innerRatchetAngleOffset: number;
    holdProtectionActive: boolean;
    holdProtectionNote: string;
    scissorsSeries: ScissorsPoint[];
  };
}

/**
 * US real persisted daily snapshot provided from Alpha Ops (us_merrill_clock_ratchet pending upstream).
 */
export const US_MERRILL_CLOCK_SNAPSHOT: MerrillClockSnapshot = {
  market: 'US',
  isRealSnapshot: true,
  snapshotDate: '2026-12-30',
  sourceLabel: '已落库真实快照（日频信号）',
  upstreamTable: 'us_merrill_clock_ratchet',
  upstreamStatusText: 'N12 待上游落库：剪刀差序列 / 棘轮状态 / 节气进度 / holdProtection 无表（P-CLOCK）',

  season: 'overheat',
  confidence: 66,
  dominantBucket: '4',
  nextBucket: '3',
  xRatios: {
    '1': 0.2,
    '2': 0.3,
    '3': 0.3,
    '4': 0.2,
  },

  pendingPreview: {
    solarTermProgress: 0.44, // 芒种附近（仅用于界面预览，待上游落库）
    solarTermNote: '节气进度待上游落库，当前指针按过热期(夏)中前段演示',
    outerRatchetLabel: '增长快棘轮 · 锁定过热（演示）',
    innerRatchetLabel: '剪刀差慢棘轮 · 观察接棒（演示）',
    outerRatchetAngleOffset: 0,
    innerRatchetAngleOffset: -18,
    holdProtectionActive: false,
    holdProtectionNote: '待上游落库 · 预留滞胀/回撤持仓保护阀',
    scissorsSeries: [
      { date: '10-20', spread: 0.18, fastRatchet: 0.22, slowRatchet: 0.09 },
      { date: '10-30', spread: 0.26, fastRatchet: 0.29, slowRatchet: 0.12 },
      { date: '11-10', spread: 0.35, fastRatchet: 0.38, slowRatchet: 0.18 },
      { date: '11-20', spread: 0.44, fastRatchet: 0.46, slowRatchet: 0.24 },
      { date: '12-01', spread: 0.51, fastRatchet: 0.52, slowRatchet: 0.29 },
      { date: '12-10', spread: 0.46, fastRatchet: 0.52, slowRatchet: 0.31 },
      { date: '12-20', spread: 0.39, fastRatchet: 0.49, slowRatchet: 0.33 },
      { date: '12-30', spread: 0.42, fastRatchet: 0.49, slowRatchet: 0.34 },
    ],
  },
};

/**
 * CN mock snapshot (explicitly labeled as demo so CN market view never conflates with US persisted snapshot).
 */
export const CN_MERRILL_CLOCK_SNAPSHOT: MerrillClockSnapshot = {
  market: 'CN',
  isRealSnapshot: false,
  snapshotDate: '2026-12-30',
  sourceLabel: '演示快照（Mock · 非美股真实落库数据）',
  upstreamTable: 'cn_merrill_clock_ratchet',
  upstreamStatusText: 'A股双棘轮表待上游落库，当前为前端演示快照（切换到美股可查看已落库真实快照）',

  season: 'recovery',
  confidence: 58,
  dominantBucket: '1',
  nextBucket: '4',
  xRatios: {
    '1': 0.34,
    '2': 0.26,
    '3': 0.18,
    '4': 0.22,
  },

  pendingPreview: {
    solarTermProgress: 0.52, // 春分附近（仅演示）
    solarTermNote: '节气进度待上游落库，当前指针按复苏期(春)中段演示',
    outerRatchetLabel: '增长快棘轮 · 修复试探（演示）',
    innerRatchetLabel: '流动性慢棘轮 · 温和宽松（演示）',
    outerRatchetAngleOffset: 0,
    innerRatchetAngleOffset: -12,
    holdProtectionActive: false,
    holdProtectionNote: '待上游落库 · 预留回撤保护阀',
    scissorsSeries: [
      { date: '10-20', spread: -0.21, fastRatchet: -0.18, slowRatchet: -0.26 },
      { date: '10-30', spread: -0.14, fastRatchet: -0.12, slowRatchet: -0.23 },
      { date: '11-10', spread: -0.05, fastRatchet: -0.04, slowRatchet: -0.18 },
      { date: '11-20', spread: 0.04, fastRatchet: 0.06, slowRatchet: -0.12 },
      { date: '12-01', spread: 0.11, fastRatchet: 0.13, slowRatchet: -0.06 },
      { date: '12-10', spread: 0.09, fastRatchet: 0.13, slowRatchet: -0.02 },
      { date: '12-20', spread: 0.16, fastRatchet: 0.18, slowRatchet: 0.03 },
      { date: '12-30', spread: 0.21, fastRatchet: 0.22, slowRatchet: 0.07 },
    ],
  },
};

export function getMerrillClockSnapshot(market: MarketType): MerrillClockSnapshot {
  return market === 'CN' ? CN_MERRILL_CLOCK_SNAPSHOT : US_MERRILL_CLOCK_SNAPSHOT;
}
