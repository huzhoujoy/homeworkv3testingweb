import type { SeasonCategory } from '../types/clusters';
import {
  SOLAR_TERMS,
  getSolarTermByName,
  type MerrillSeasonKey,
  type SolarTermMeta,
} from './merrillClock';

/** 股票版美林时钟的四类风格主线：永远满仓，只做风格轮动 */
export type StyleCategory = SeasonCategory;

export interface StyleMeta {
  key: StyleCategory;
  /** 卡片 / 图例展示名 */
  label: string;
  /** 文案中的短名，如「进攻仓位」 */
  shortLabel: string;
  /** 文案中作为资产称谓，如「下一季商品受益资产」 */
  assetPhrase: string;
  /** 对应的美林季节（该风格是哪个季节的主线） */
  seasonKey: MerrillSeasonKey;
  seasonLabel: string;
  colorVar: string;
}

/** 展示顺序固定：进攻 → 商品受益 → 类现金 → 防御 */
export const STYLE_ORDER: StyleCategory[] = ['OFFENSIVE', 'COMMODITY', 'ADVANCED', 'DEFENSIVE'];

export const STYLE_META: Record<StyleCategory, StyleMeta> = {
  OFFENSIVE: {
    key: 'OFFENSIVE',
    label: '进攻资产',
    shortLabel: '进攻',
    assetPhrase: '进攻资产',
    seasonKey: 'overheat',
    seasonLabel: '夏季主线',
    colorVar: '--style-offensive',
  },
  COMMODITY: {
    key: 'COMMODITY',
    label: '商品受益',
    shortLabel: '商品受益',
    assetPhrase: '商品受益资产',
    seasonKey: 'stagflation',
    seasonLabel: '秋季主线',
    colorVar: '--style-commodity',
  },
  ADVANCED: {
    key: 'ADVANCED',
    label: '类现金',
    shortLabel: '类现金',
    assetPhrase: '类现金资产',
    seasonKey: 'recession',
    seasonLabel: '冬季主线',
    colorVar: '--style-cash',
  },
  DEFENSIVE: {
    key: 'DEFENSIVE',
    label: '防御资产',
    shortLabel: '防御',
    assetPhrase: '防御资产',
    seasonKey: 'recovery',
    seasonLabel: '春季主线',
    colorVar: '--style-defensive',
  },
};

/** 季节 → 该季节的主线风格（春防御 / 夏进攻 / 秋商品受益 / 冬类现金） */
export const SEASON_MAIN_STYLE: Record<MerrillSeasonKey, StyleCategory> = {
  recovery: 'DEFENSIVE',
  overheat: 'OFFENSIVE',
  stagflation: 'COMMODITY',
  recession: 'ADVANCED',
};

const NEXT_SEASON: Record<MerrillSeasonKey, MerrillSeasonKey> = {
  recovery: 'overheat',
  overheat: 'stagflation',
  stagflation: 'recession',
  recession: 'recovery',
};

/**
 * 24 节气 · 股票风格标准配比（四类主线合计恒为 100%，永远满仓）。
 * 配比随节气平滑轮动：每个季节的主线资产在该季见顶，并在前一季末启动向下一季主线的预算切换。
 * 其中「大暑」为口径锚点：进攻 42.0%（−8.0pp）/ 商品受益 24.0%（+8.0pp）/ 类现金 20.0%（+2.0pp）/ 防御 14.0%（−2.0pp）。
 */
export const SOLAR_TERM_STYLE_ALLOCATION: Record<string, Record<StyleCategory, number>> = {
  // ── 春 · 防御资产主线 ──────────────────────────────────────────────
  立春: { OFFENSIVE: 30, COMMODITY: 8, ADVANCED: 20, DEFENSIVE: 42 },
  雨水: { OFFENSIVE: 31, COMMODITY: 8, ADVANCED: 19, DEFENSIVE: 42 },
  惊蛰: { OFFENSIVE: 32, COMMODITY: 8, ADVANCED: 19, DEFENSIVE: 41 },
  春分: { OFFENSIVE: 34, COMMODITY: 8, ADVANCED: 19, DEFENSIVE: 39 },
  清明: { OFFENSIVE: 38, COMMODITY: 8, ADVANCED: 18, DEFENSIVE: 36 },
  谷雨: { OFFENSIVE: 42, COMMODITY: 8, ADVANCED: 17, DEFENSIVE: 33 },
  // ── 夏 · 进攻资产主线 ──────────────────────────────────────────────
  立夏: { OFFENSIVE: 46, COMMODITY: 8, ADVANCED: 17, DEFENSIVE: 29 },
  小满: { OFFENSIVE: 50, COMMODITY: 8, ADVANCED: 17, DEFENSIVE: 25 },
  芒种: { OFFENSIVE: 53, COMMODITY: 10, ADVANCED: 16, DEFENSIVE: 21 },
  夏至: { OFFENSIVE: 56, COMMODITY: 14, ADVANCED: 16, DEFENSIVE: 14 },
  小暑: { OFFENSIVE: 50, COMMODITY: 16, ADVANCED: 18, DEFENSIVE: 16 },
  大暑: { OFFENSIVE: 42, COMMODITY: 24, ADVANCED: 20, DEFENSIVE: 14 },
  // ── 秋 · 商品受益主线 ──────────────────────────────────────────────
  立秋: { OFFENSIVE: 34, COMMODITY: 32, ADVANCED: 20, DEFENSIVE: 14 },
  处暑: { OFFENSIVE: 28, COMMODITY: 36, ADVANCED: 22, DEFENSIVE: 14 },
  白露: { OFFENSIVE: 22, COMMODITY: 42, ADVANCED: 22, DEFENSIVE: 14 },
  秋分: { OFFENSIVE: 18, COMMODITY: 46, ADVANCED: 22, DEFENSIVE: 14 },
  寒露: { OFFENSIVE: 16, COMMODITY: 42, ADVANCED: 26, DEFENSIVE: 16 },
  霜降: { OFFENSIVE: 14, COMMODITY: 36, ADVANCED: 32, DEFENSIVE: 18 },
  // ── 冬 · 类现金主线 ────────────────────────────────────────────────
  立冬: { OFFENSIVE: 12, COMMODITY: 26, ADVANCED: 42, DEFENSIVE: 20 },
  小雪: { OFFENSIVE: 10, COMMODITY: 20, ADVANCED: 48, DEFENSIVE: 22 },
  大雪: { OFFENSIVE: 12, COMMODITY: 16, ADVANCED: 48, DEFENSIVE: 24 },
  冬至: { OFFENSIVE: 14, COMMODITY: 12, ADVANCED: 44, DEFENSIVE: 30 },
  小寒: { OFFENSIVE: 20, COMMODITY: 10, ADVANCED: 32, DEFENSIVE: 38 },
  大寒: { OFFENSIVE: 24, COMMODITY: 10, ADVANCED: 26, DEFENSIVE: 40 },
};

/** |我的 − 标准| 小于该阈值视为「均衡」，不再标记超配 / 低配 */
export const STYLE_GAP_TOLERANCE_PP = 2.5;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function getTermStyleAllocation(termName: string): Record<StyleCategory, number> {
  const found = SOLAR_TERM_STYLE_ALLOCATION[termName];
  if (!found) {
    throw new Error(`未知节气：${termName}`);
  }
  return found;
}

export function getPreviousTermName(termName: string): string {
  const idx = SOLAR_TERMS.findIndex((t) => t.name === termName);
  if (idx < 0) {
    throw new Error(`未知节气：${termName}`);
  }
  return SOLAR_TERMS[(idx - 1 + SOLAR_TERMS.length) % SOLAR_TERMS.length].name;
}

/** 当前节气标准配比相对上一节气的变动（pp，正数 = 增配） */
export function getTermStyleDelta(termName: string): Record<StyleCategory, number> {
  const current = getTermStyleAllocation(termName);
  const previous = getTermStyleAllocation(getPreviousTermName(termName));
  const out = {} as Record<StyleCategory, number>;
  for (const key of STYLE_ORDER) {
    out[key] = round1(current[key] - previous[key]);
  }
  return out;
}

export function sumStyleAllocation(map: Record<StyleCategory, number>): number {
  return round1(
    STYLE_ORDER.reduce((acc, key) => acc + (Number.isFinite(map[key]) ? map[key] : 0), 0),
  );
}

export type StyleGapStatus = 'over' | 'under' | 'aligned';

export interface StyleGapRow {
  key: StyleCategory;
  /** 节气标准配比 */
  standardPct: number;
  /** 相对上一节气的变动（pp） */
  deltaPp: number;
  /** 我的实盘风格配比（归一化到 100%） */
  minePct: number;
  /** 我的 − 标准（正数 = 超配） */
  gapPp: number;
  absGapPp: number;
  status: StyleGapStatus;
}

export interface StyleGapSummary {
  overCount: number;
  underCount: number;
  alignedCount: number;
  totalOverPp: number;
  totalUnderPp: number;
  largestGap: StyleGapRow | null;
}

/**
 * 对比「我的实盘风格配比」与指定节气的标准配比，输出四类主线的配比 / 环比 / 缺口行。
 */
export function computeStyleGapRows(
  termName: string,
  minePct: Record<StyleCategory, number>,
): StyleGapRow[] {
  const standard = getTermStyleAllocation(termName);
  const delta = getTermStyleDelta(termName);
  return STYLE_ORDER.map((key) => {
    const standardPct = round1(standard[key] ?? 0);
    const mine = round1(Number.isFinite(minePct[key]) ? minePct[key] : 0);
    const gapPp = round1(mine - standardPct);
    const status: StyleGapStatus =
      Math.abs(gapPp) < STYLE_GAP_TOLERANCE_PP ? 'aligned' : gapPp > 0 ? 'over' : 'under';
    return {
      key,
      standardPct,
      deltaPp: delta[key],
      minePct: mine,
      gapPp,
      absGapPp: round1(Math.abs(gapPp)),
      status,
    };
  });
}

export function summarizeStyleGaps(rows: StyleGapRow[]): StyleGapSummary {
  let overCount = 0;
  let underCount = 0;
  let alignedCount = 0;
  let totalOverPp = 0;
  let totalUnderPp = 0;
  let largestGap: StyleGapRow | null = null;

  for (const row of rows) {
    if (row.status === 'over') {
      overCount += 1;
      totalOverPp += row.gapPp;
    } else if (row.status === 'under') {
      underCount += 1;
      totalUnderPp += Math.abs(row.gapPp);
    } else {
      alignedCount += 1;
    }
    if (row.absGapPp > 0 && (!largestGap || row.absGapPp > largestGap.absGapPp)) {
      largestGap = row;
    }
  }

  return {
    overCount,
    underCount,
    alignedCount,
    totalOverPp: round1(totalOverPp),
    totalUnderPp: round1(totalUnderPp),
    largestGap,
  };
}

/** 比例尺上限：不低于 80%，按 20 向上取整 */
export function resolveStyleScaleMax(rows: StyleGapRow[]): number {
  const peak = rows.reduce((acc, row) => Math.max(acc, row.minePct, row.standardPct), 0);
  return Math.max(80, Math.ceil(peak / 20) * 20);
}

/**
 * 生成节气的调仓说明，例如：
 * 「大暑收敛期：进攻仓位降至 42.0%（相对峰值分批兑现），同步将 8.0% 预算切入下一季商品受益资产。」
 */
export function buildTermStyleNote(termName: string): string {
  const term: SolarTermMeta = getSolarTermByName(termName);
  const delta = getTermStyleDelta(termName);
  const mainStyle = SEASON_MAIN_STYLE[term.season];
  const mainDelta = delta[mainStyle];
  const phase = mainDelta < 0 ? '收敛期' : mainDelta > 0 ? '扩张期' : '平衡期';

  const maxDelta = Math.max(...STYLE_ORDER.map((k) => delta[k]));
  const minDelta = Math.min(...STYLE_ORDER.map((k) => delta[k]));
  if (maxDelta <= 0 || minDelta >= 0) {
    return `${term.name}${phase}：四类主线配比维持不变。`;
  }

  const incCandidates = STYLE_ORDER.filter((k) => delta[k] === maxDelta);
  const decCandidates = STYLE_ORDER.filter((k) => delta[k] === minDelta);
  const nextMain = SEASON_MAIN_STYLE[NEXT_SEASON[term.season]];
  const inc = incCandidates.includes(nextMain) ? nextMain : incCandidates[0];
  const dec = decCandidates.includes(mainStyle) ? mainStyle : decCandidates[0];

  const decAfter = getTermStyleAllocation(termName)[dec];
  const peakNote = dec === mainStyle ? '（相对峰值分批兑现）' : '';
  const incPhrase =
    inc === nextMain
      ? `下一季${STYLE_META[inc].assetPhrase}`
      : `${STYLE_META[inc].label}（${STYLE_META[inc].seasonLabel}）`;

  return `${term.name}${phase}：${STYLE_META[dec].shortLabel}仓位降至 ${decAfter.toFixed(1)}%${peakNote}，同步将 ${maxDelta.toFixed(1)}% 预算切入${incPhrase}。`;
}
