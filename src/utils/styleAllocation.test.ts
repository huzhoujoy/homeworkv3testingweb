import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SOLAR_TERMS,
  getSeasonMeta,
  getSolarTermAtSeasonProgress,
} from './merrillClock';
import {
  SEASON_MAIN_STYLE,
  SOLAR_TERM_STYLE_ALLOCATION,
  STYLE_GAP_TOLERANCE_PP,
  STYLE_ORDER,
  buildTermStyleNote,
  computeStyleGapRows,
  getPreviousTermName,
  getTermStyleAllocation,
  getTermStyleDelta,
  resolveStyleScaleMax,
  sumStyleAllocation,
  summarizeStyleGaps,
} from './styleAllocation';
import type { StockMarket } from '../types/investment';
import { computeStyleAllocation } from '../services/clusterService';

const ALL_MINE = { OFFENSIVE: 25, COMMODITY: 25, ADVANCED: 25, DEFENSIVE: 25 };

test('24 个节气都有股票风格标准配比，且四类主线合计恰好 100%', () => {
  assert.equal(SOLAR_TERMS.length, 24);
  for (const term of SOLAR_TERMS) {
    const ratios = SOLAR_TERM_STYLE_ALLOCATION[term.name];
    assert.ok(ratios, `缺少 ${term.name} 的标准配比`);
    assert.equal(sumStyleAllocation(ratios), 100, `${term.name} 合计应为 100%`);
  }
});

test('每个节气相对上一节气的四类变动之和为 0（总仓位永远 100%）', () => {
  for (const term of SOLAR_TERMS) {
    const delta = getTermStyleDelta(term.name);
    const sum = STYLE_ORDER.reduce((acc, k) => acc + delta[k], 0);
    assert.equal(Math.round(sum * 10) / 10, 0, `${term.name} 变动合计应为 0`);
  }
  // 立春的上一个节气跨年回到大寒
  assert.equal(getPreviousTermName('立春'), '大寒');
  assert.equal(getPreviousTermName('大暑'), '小暑');
});

test('大暑锚点：进攻 42.0%(-8.0) / 商品受益 24.0%(+8.0) / 类现金 20.0%(+2.0) / 防御 14.0%(-2.0)', () => {
  assert.deepEqual(getTermStyleAllocation('大暑'), {
    OFFENSIVE: 42,
    COMMODITY: 24,
    ADVANCED: 20,
    DEFENSIVE: 14,
  });
  assert.deepEqual(getTermStyleDelta('大暑'), {
    OFFENSIVE: -8,
    COMMODITY: 8,
    ADVANCED: 2,
    DEFENSIVE: -2,
  });
});

test('大暑调仓说明文案与产品口径一致', () => {
  assert.equal(
    buildTermStyleNote('大暑'),
    '大暑收敛期：进攻仓位降至 42.0%（相对峰值分批兑现），同步将 8.0% 预算切入下一季商品受益资产。',
  );
  for (const term of SOLAR_TERMS) {
    const note = buildTermStyleNote(term.name);
    assert.ok(note.startsWith(term.name), `${term.name} 说明应以节气名开头`);
    assert.ok(note.length > 8, `${term.name} 说明不应为空`);
  }
});

test('季节主线配比：每个季节的中心节气（二分二至）上该季主线风格应为最高', () => {
  const centerTermBySeason = {
    recovery: '春分',
    overheat: '夏至',
    stagflation: '秋分',
    recession: '冬至',
  } as const;
  for (const [season, termName] of Object.entries(centerTermBySeason)) {
    const mainStyle = SEASON_MAIN_STYLE[season as keyof typeof SEASON_MAIN_STYLE];
    const ratios = getTermStyleAllocation(termName);
    for (const k of STYLE_ORDER) {
      if (k === mainStyle) continue;
      assert.ok(
        ratios[mainStyle] > ratios[k],
        `${termName}：${mainStyle}(${ratios[mainStyle]}%) 应高于 ${k}(${ratios[k]}%)`,
      );
    }
    assert.equal(getSeasonMeta(season as keyof typeof centerTermBySeason).chineseSeason.length, 1);
  }
});

test('节气指针：美股快照（过热期 0.44）指向芒种，A股快照（复苏期 0.52）指向春分', () => {
  const markets: StockMarket[] = ['US', 'CN'];
  for (const market of markets) {
    const snap = computeStyleAllocation(market);
    assert.equal(sumStyleAllocation(snap.normalizedPct), 100, `${market} 实盘风格配比应归一化为 100%`);
  }
  const usTerm = getSolarTermAtSeasonProgress('overheat', 0.44).name;
  const cnTerm = getSolarTermAtSeasonProgress('recovery', 0.52).name;
  assert.equal(usTerm, '芒种');
  assert.equal(cnTerm, '春分');
});

test('美股视角实盘风格配比：进攻 81.1% / 类现金 10.4% / 防御 8.5% / 商品受益 0%', () => {
  const snap = computeStyleAllocation('US');
  assert.equal(snap.classifiedWeightPct, 68.3);
  assert.deepEqual(snap.rawPct, { OFFENSIVE: 55.4, COMMODITY: 0, ADVANCED: 7.1, DEFENSIVE: 5.8 });
  assert.deepEqual(snap.normalizedPct, {
    OFFENSIVE: 81.1,
    COMMODITY: 0,
    ADVANCED: 10.4,
    DEFENSIVE: 8.5,
  });
});

test('A股视角实盘风格配比：类现金 60.8% / 进攻 39.2% / 商品受益与防御为 0', () => {
  const snap = computeStyleAllocation('CN');
  assert.equal(snap.classifiedWeightPct, 20.9);
  assert.deepEqual(snap.normalizedPct, {
    OFFENSIVE: 39.2,
    COMMODITY: 0,
    ADVANCED: 60.8,
    DEFENSIVE: 0,
  });
});

test('大暑 gap 计算：美股实盘相对标准大幅超配进攻、低配商品受益', () => {
  const mine = computeStyleAllocation('US').normalizedPct;
  const rows = computeStyleGapRows('大暑', mine);
  const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));

  assert.deepEqual(rows.map((r) => r.key), STYLE_ORDER);
  assert.equal(byKey.OFFENSIVE.standardPct, 42);
  assert.equal(byKey.OFFENSIVE.minePct, 81.1);
  assert.equal(byKey.OFFENSIVE.gapPp, 39.1);
  assert.equal(byKey.OFFENSIVE.status, 'over');
  assert.equal(byKey.OFFENSIVE.deltaPp, -8);

  assert.equal(byKey.COMMODITY.gapPp, -24);
  assert.equal(byKey.COMMODITY.status, 'under');
  assert.equal(byKey.ADVANCED.gapPp, -9.6);
  assert.equal(byKey.ADVANCED.status, 'under');
  assert.equal(byKey.DEFENSIVE.gapPp, -5.5);
  assert.equal(byKey.DEFENSIVE.status, 'under');

  const summary = summarizeStyleGaps(rows);
  assert.equal(summary.overCount, 1);
  assert.equal(summary.underCount, 3);
  assert.equal(summary.alignedCount, 0);
  assert.equal(summary.totalOverPp, 39.1);
  assert.equal(summary.totalUnderPp, 39.1);
  assert.equal(summary.largestGap?.key, 'OFFENSIVE');
});

test('均衡判定：偏差绝对值小于阈值记 aligned，等于阈值即标记超/低配', () => {
  // 大暑标准：进攻 42 / 商品 24 / 类现金 20 / 防御 14
  const inside = { OFFENSIVE: 42 + STYLE_GAP_TOLERANCE_PP - 0.1, COMMODITY: 24, ADVANCED: 20, DEFENSIVE: 14 };
  assert.equal(computeStyleGapRows('大暑', inside).find((r) => r.key === 'OFFENSIVE')?.status, 'aligned');

  const edge = { OFFENSIVE: 42 + STYLE_GAP_TOLERANCE_PP, COMMODITY: 24, ADVANCED: 20, DEFENSIVE: 14 };
  const edgeRow = computeStyleGapRows('大暑', edge).find((r) => r.key === 'OFFENSIVE');
  assert.equal(edgeRow?.status, 'over');
  assert.equal(edgeRow?.gapPp, STYLE_GAP_TOLERANCE_PP);
});

test('完全对齐标准配比时四类全部均衡', () => {
  const rows = computeStyleGapRows('大暑', getTermStyleAllocation('大暑'));
  const summary = summarizeStyleGaps(rows);
  assert.equal(summary.alignedCount, 4);
  assert.equal(summary.overCount + summary.underCount, 0);
  assert.equal(summary.largestGap, null);
});

test('resolveStyleScaleMax 不低于 80 且按 20 向上取整', () => {
  const usRows = computeStyleGapRows('大暑', computeStyleAllocation('US').normalizedPct);
  assert.equal(resolveStyleScaleMax(usRows), 100);
  const cnRows = computeStyleGapRows('霜降', computeStyleAllocation('CN').normalizedPct);
  assert.equal(resolveStyleScaleMax(cnRows), 80);
  const allEqual = computeStyleGapRows('大暑', ALL_MINE);
  assert.equal(resolveStyleScaleMax(allEqual), 80);
});
