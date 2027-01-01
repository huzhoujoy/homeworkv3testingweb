import type { MerrillClockSnapshot } from './mockMerrillClock';
import type { MerrillSeasonKey } from '../utils/merrillClock';
import {
  SEASON_MAIN_STYLE,
  STYLE_META,
  getTermStyleAllocation,
  getTermStyleDelta,
  type StyleCategory,
} from '../utils/styleAllocation';

export interface SolarTermRulerNode {
  name: string;
  /** 季节内进度百分比（0 / 25 / 50 / 75 / 100） */
  pct: number;
  /** 单字阶段：启 / 盈 / 强 / 极值 / 换季 */
  phase: string;
}

export interface SpreadSeriesPoint {
  /** 轴标签：日线 / 周线为 MM-DD，月线为 YY-MM，年线为 YYYY */
  date: string;
  /** 该点对应的完整日期 YYYY-MM-DD */
  fullDate: string;
  value: number; // 相对剪刀差 D(t)，百分数
}

/** 剪刀差走势的粒度：每个点分别代表 1 个交易日 / 1 周 / 1 个月 / 1 年 */
export type SpreadGrain = 'day' | 'week' | 'month' | 'year';

export const SPREAD_GRAIN_OPTIONS: { key: SpreadGrain; label: string; hint: string }[] = [
  { key: 'day', label: '日线', hint: '每个点 = 1 个交易日 · 近 3 个月' },
  { key: 'week', label: '周线', hint: '每个点 = 1 周 · 近 1 年' },
  { key: 'month', label: '月线', hint: '每个点 = 1 个月 · 近 5 年' },
  { key: 'year', label: '年线', hint: '每个点 = 1 年 · 近 15 年' },
];

export interface SolarTermStyleRow {
  key: StyleCategory;
  name: string;
  seasonLabel: string;
  pct: number;
  deltaPct: number;
  color: string;
}

export interface SolarTermDetail {
  market: 'US' | 'CN';
  seasonTitle: string;
  termName: string;
  phaseWord: string;
  /** 季节内进度百分比 0..100 */
  progressPct: number;
  dataDate: string;
  ruler: SolarTermRulerNode[];
  ratchet: {
    locked: boolean;
    days: number;
    drawdownPct: number;
    laggingAsset: string;
    laggingDrawdownPct: number;
  };
  spread: {
    dominantAsset: string;
    successorAsset: string;
    currentD: number;
    dMax: number;
    peakAnchorText: string;
    thresholdPct: number;
    convergencePct: number;
    pulledBackPct: number;
    triggerLineValue: number;
    handoverTermName: string;
    series: SpreadSeriesPoint[];
    /** 峰值在「当前粒度序列」里的轴标签；该粒度窗口不含峰值时为 null（不画拐点标注） */
    peakDate: string | null;
    grain: SpreadGrain;
  };
  allocationTitle: string;
  allocation: SolarTermStyleRow[];
  allocationNote: string;
}

/** 季节展示名（夏 = 进攻主升 来自设计稿，其余三季为同结构演示文案） */
const SEASON_TITLES: Record<MerrillSeasonKey, string> = {
  recovery: '春·复苏布局',
  overheat: '夏·进攻主升',
  stagflation: '秋·防守切换',
  recession: '冬·现金防御',
};

/** 四季各自的 5 个刻度（0% 启 / 25% 盈 / 50% 强 / 75% 极值锚点 / 100% 换季） */
const SEASON_RULERS: Record<MerrillSeasonKey, SolarTermRulerNode[]> = {
  recovery: [
    { name: '立春', pct: 0, phase: '启' },
    { name: '惊蛰', pct: 25, phase: '盈' },
    { name: '春分', pct: 50, phase: '强' },
    { name: '清明', pct: 75, phase: '极值' },
    { name: '立夏', pct: 100, phase: '换季' },
  ],
  overheat: [
    { name: '立夏', pct: 0, phase: '启' },
    { name: '芒种', pct: 25, phase: '盈' },
    { name: '夏至', pct: 50, phase: '强' },
    { name: '大暑', pct: 75, phase: '极值' },
    { name: '立秋', pct: 100, phase: '换季' },
  ],
  stagflation: [
    { name: '立秋', pct: 0, phase: '启' },
    { name: '白露', pct: 25, phase: '盈' },
    { name: '秋分', pct: 50, phase: '强' },
    { name: '寒露', pct: 75, phase: '极值' },
    { name: '立冬', pct: 100, phase: '换季' },
  ],
  recession: [
    { name: '立冬', pct: 0, phase: '启' },
    { name: '大雪', pct: 25, phase: '盈' },
    { name: '冬至', pct: 50, phase: '强' },
    { name: '小寒', pct: 75, phase: '极值' },
    { name: '立春', pct: 100, phase: '换季' },
  ],
};

const PHASE_WORDS: Record<string, string> = {
  启: '启位',
  盈: '盈位',
  强: '强位',
  极值: '极值位',
  换季: '换季位',
};

/** 展示顺序：春（防御）→ 夏（进攻）→ 秋（商品受益）→ 冬（类现金） */
const STYLE_DISPLAY_ORDER: StyleCategory[] = ['DEFENSIVE', 'OFFENSIVE', 'COMMODITY', 'ADVANCED'];

/** 按节气取四类主线的标准配比与环比变动（与风险敞口「风格目标 vs 持仓」同一口径） */
function buildTermAllocation(termName: string): SolarTermStyleRow[] {
  const standard = getTermStyleAllocation(termName);
  const delta = getTermStyleDelta(termName);
  return STYLE_DISPLAY_ORDER.map((key) => ({
    key,
    name: STYLE_META[key].label,
    seasonLabel: STYLE_META[key].seasonLabel,
    pct: standard[key],
    deltaPct: delta[key],
    color: `var(${STYLE_META[key].colorVar})`,
  }));
}

const NEXT_SEASON: Record<MerrillSeasonKey, MerrillSeasonKey> = {
  recovery: 'overheat',
  overheat: 'stagflation',
  stagflation: 'recession',
  recession: 'recovery',
};

const DAY_MS = 86_400_000;
const HISTORY_END = Date.UTC(2026, 11, 31); // 2026-12-31（数据日期）
const HISTORY_START_YEAR = 2012;
/** 本季峰值拐点：大暑 2026-07-23，D_max = +0.2% */
const PEAK_MS = Date.UTC(2026, 6, 23);
const PEAK_VALUE = 0.2;
/** 峰值之后：大暑 +0.2% → 12-15 低点 −5.3% → 12-31 回升到 −2.2%（当前 D(t)） */
const POST_ANCHORS: { ms: number; value: number }[] = [
  { ms: PEAK_MS, value: PEAK_VALUE },
  { ms: Date.UTC(2026, 11, 15), value: -5.3 },
  { ms: HISTORY_END, value: -2.2 },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isoDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function mmdd(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** 确定性伪随机 [-1, 1]，保证每次刷新序列一致 */
function hashNoise(ms: number): number {
  const x = Math.sin((ms / DAY_MS) * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/** 2026-07-23 之前：按节气季节周期波动（峰值约在大暑、谷值约在年初），叠加年度振幅差与日噪声 */
function cyclicalValue(ms: number): number {
  const year = new Date(ms).getUTCFullYear();
  const startOfYear = Date.UTC(year, 0, 1);
  const doy = (ms - startOfYear) / DAY_MS + 1;
  const yearNoise = hashNoise(startOfYear);
  const amp = year === 2026 ? 2.8 : 2.2 + 0.9 * Math.abs(yearNoise);
  const offset = year === 2026 ? -2.6 : -2.8 + 0.7 * yearNoise;
  const phase = Math.PI / 2 + (2 * Math.PI * (doy - 204)) / 365.25;
  // 越接近 2026 峰值噪声越小，保证 2026-07-23 正好落在 +0.2%
  const distToPeakDays = Math.abs(PEAK_MS - ms) / DAY_MS;
  const env = year === 2026 ? Math.min(1, distToPeakDays / 30) : 1;
  const noise = env * (0.2 * Math.sin((ms / DAY_MS) * 0.55) + 0.2 * hashNoise(ms));
  return offset + amp * Math.sin(phase) + noise;
}

/** 任意日期的 D(t)（%）：峰值前用季节周期，峰值后用锚点平滑过渡 */
function spreadValueAt(ms: number): number {
  if (ms >= PEAK_MS) {
    for (let i = 0; i < POST_ANCHORS.length - 1; i += 1) {
      const a = POST_ANCHORS[i];
      const b = POST_ANCHORS[i + 1];
      if (ms >= a.ms && ms <= b.ms) {
        const t = (ms - a.ms) / (b.ms - a.ms);
        const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
        const env = Math.min(1, t * 8, (1 - t) * 8);
        const noise = env * (0.14 * Math.sin((ms / DAY_MS) * 0.7) + 0.1 * hashNoise(ms));
        return a.value + (b.value - a.value) * eased + noise;
      }
    }
    return POST_ANCHORS[POST_ANCHORS.length - 1].value;
  }
  return cyclicalValue(ms);
}

function makePoint(ms: number, label: string): SpreadSeriesPoint {
  return {
    date: label,
    fullDate: isoDate(ms),
    value: Math.round(spreadValueAt(ms) * 100) / 100,
  };
}

/** 按粒度采样：日线近 90 个交易日、周线近 52 周、月线近 60 个月、年线近 15 年 */
function buildSeries(grain: SpreadGrain): SpreadSeriesPoint[] {
  const points: SpreadSeriesPoint[] = [];
  if (grain === 'day') {
    for (let i = 89; i >= 0; i -= 1) {
      const ms = HISTORY_END - i * DAY_MS;
      points.push(makePoint(ms, mmdd(ms)));
    }
  } else if (grain === 'week') {
    for (let i = 51; i >= 0; i -= 1) {
      const ms = HISTORY_END - i * 7 * DAY_MS;
      points.push(makePoint(ms, mmdd(ms)));
    }
  } else if (grain === 'month') {
    for (let i = 59; i >= 0; i -= 1) {
      const ms = Date.UTC(2026, 11 - i + 1, 0); // 当月最后一天
      const d = new Date(ms);
      points.push(makePoint(ms, `${String(d.getUTCFullYear()).slice(2)}-${pad2(d.getUTCMonth() + 1)}`));
    }
  } else {
    for (let y = HISTORY_START_YEAR; y <= 2026; y += 1) {
      const ms = Date.UTC(y, 11, 31);
      points.push(makePoint(ms, String(y)));
    }
  }
  return points;
}

/**
 * 节气详情面板（右上角「芒种」小卡片点开）的演示数据。
 * 节气名 / 阶段 / 进度 / 数据日期 跟随当前美林快照；剪刀差与配比为 Mock 演示口径。
 */
export function getSolarTermDetail(snapshot: MerrillClockSnapshot, grain: SpreadGrain = 'day'): SolarTermDetail {
  const season = snapshot.season;
  const ruler = SEASON_RULERS[season];
  const progressPct = Math.max(0, Math.min(100, snapshot.pendingPreview.solarTermProgress * 100));
  // 当前所处的刻度：最后一个已到达的节点
  let currentIdx = 0;
  for (let i = 0; i < ruler.length; i += 1) {
    if (progressPct >= ruler[i].pct) currentIdx = i;
  }
  const current = ruler[currentIdx];

  const series = buildSeries(grain);
  // 当前 D(t) 与 本季极值用全量日度口径，切换粒度不影响 KPI
  const currentD = Math.round(spreadValueAt(HISTORY_END) * 100) / 100;
  const peakAnchor = series.find((pt) => pt.fullDate === isoDate(PEAK_MS));
  const dominantAsset = STYLE_META[SEASON_MAIN_STYLE[season]].assetPhrase;
  const successorAsset = STYLE_META[SEASON_MAIN_STYLE[NEXT_SEASON[season]]].assetPhrase;

  return {
    market: snapshot.market,
    seasonTitle: SEASON_TITLES[season],
    termName: current.name,
    phaseWord: PHASE_WORDS[current.phase] ?? '启位',
    progressPct,
    dataDate: snapshot.snapshotDate,
    ruler,
    ratchet: {
      locked: true,
      days: 15,
      drawdownPct: -2.5,
      laggingAsset: successorAsset,
      laggingDrawdownPct: 2.544,
    },
    spread: {
      dominantAsset,
      successorAsset,
      currentD,
      dMax: PEAK_VALUE,
      peakAnchorText: `锚定 ${ruler[3].name} 峰顶基线`,
      thresholdPct: 35.0,
      convergencePct: 0.0,
      pulledBackPct: 0.0,
      triggerLineValue: 0.1,
      handoverTermName: ruler[4].name,
      series,
      peakDate: peakAnchor ? peakAnchor.date : null,
      grain,
    },
    allocationTitle: current.name,
    allocation: buildTermAllocation(current.name),
    allocationNote: `节气进度锁定，已连续 15 个交易日；${successorAsset}较季内高点回撤 2.5440%，等待价差重新确认。周频季节信号决定换季。`,
  };
}
