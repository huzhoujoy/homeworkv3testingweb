import { useMemo } from 'react';
import type { SolarTermStyleRow } from '../../data/mockSolarTermDetail';
import { dataService } from '../../services/dataService';
import { buildDerivedClustersBundle, getStyleCategoryBySymbol } from '../../services/clusterService';
import { useAppStore } from '../../store/useAppStore';
import type { StyleCategory } from '../../utils/styleAllocation';
import type { MerrillSeasonKey } from '../../utils/merrillClock';
import { getSeasonColor } from '../charts/MerrillSolarTermBar';

/** 四季主线 ↔ 四季（颜色用节气进度轴同一套季节色：春绿 / 夏红 / 秋金 / 冬蓝） */
const STYLE_TO_SEASON: Record<StyleCategory, MerrillSeasonKey> = {
  DEFENSIVE: 'recovery',
  OFFENSIVE: 'overheat',
  COMMODITY: 'stagflation',
  ADVANCED: 'recession',
};

/** 列头短名：春夏秋冬 + 对应的资产类别（成长 / 资源 / 消费 / 防御，与美林四季错开对应） */
const SEASON_SHORT: Record<StyleCategory, string> = {
  DEFENSIVE: '春',
  OFFENSIVE: '夏',
  COMMODITY: '秋',
  ADVANCED: '冬',
};
const ASSET_SHORT: Record<StyleCategory, string> = {
  DEFENSIVE: '成长',
  OFFENSIVE: '资源',
  COMMODITY: '消费',
  ADVANCED: '防御',
};

interface TileInput {
  symbol: string;
  name: string;
  /** 实盘持仓权重（占股票仓位的原始权重，%） */
  weightPct: number;
  /** 在所属主线内的实盘占比（%，组内合计 100） */
  groupSharePct: number;
}

interface TileRect extends TileInput {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface LayoutNode {
  tile: TileInput;
  area: number;
}

/** 行最差长宽比（squarified treemap） */
function worstAspect(rowAreas: number[], side: number): number {
  if (rowAreas.length === 0) return Infinity;
  const sum = rowAreas.reduce((a, b) => a + b, 0);
  if (sum <= 0) return Infinity;
  const max = Math.max(...rowAreas);
  const min = Math.min(...rowAreas);
  if (min <= 0) return Infinity;
  const s2 = side * side;
  return Math.max((s2 * max) / (sum * sum), (sum * sum) / (s2 * min));
}

/** 把一组方块按权重等比铺满 w×h（百分比坐标） */
function squarifyTiles(tiles: TileInput[], width = 100, height = 100): TileRect[] {
  const totalValue = tiles.reduce((acc, t) => acc + t.groupSharePct, 0);
  if (totalValue <= 0) return [];
  const scale = (width * height) / totalValue;
  const nodes: LayoutNode[] = [...tiles]
    .sort((a, b) => b.groupSharePct - a.groupSharePct)
    .map((tile) => ({ tile, area: tile.groupSharePct * scale }));
  const rects: TileRect[] = [];
  let rx = 0;
  let ry = 0;
  let rw = width;
  let rh = height;
  let rest = nodes;

  while (rest.length > 0) {
    const side = Math.min(rw, rh);
    const row: LayoutNode[] = [rest[0]];
    rest = rest.slice(1);
    for (;;) {
      if (rest.length === 0) break;
      const curAreas = row.map((n) => n.area);
      const nextAreas = [...curAreas, rest[0].area];
      if (worstAspect(nextAreas, side) <= worstAspect(curAreas, side)) {
        row.push(rest[0]);
        rest = rest.slice(1);
      } else {
        break;
      }
    }
    const rowArea = row.reduce((acc, n) => acc + n.area, 0);
    if (rw >= rh) {
      const colW = rowArea / rh;
      let cy = ry;
      for (const n of row) {
        const th = colW > 0 ? n.area / colW : 0;
        rects.push({ ...n.tile, x: rx, y: cy, w: colW, h: th });
        cy += th;
      }
      rx += colW;
      rw -= colW;
    } else {
      const rowH = rowArea / rw;
      let cx = rx;
      for (const n of row) {
        const tw = rowH > 0 ? n.area / rowH : 0;
        rects.push({ ...n.tile, x: cx, y: ry, w: tw, h: rowH });
        cx += tw;
      }
      ry += rowH;
      rh -= rowH;
    }
  }
  return rects;
}

function rgbaFromHex(hex: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const num = parseInt(m[1], 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface ClusterShell {
  id: string;
  name: string;
  /** 该聚类持仓合计权重（%） */
  weight: number;
  /** 聚类内股票方块（面积按聚类内权重等比） */
  tiles: TileInput[];
}

/** 股票 → 所属聚类（AI 算力与半导体 / 云与平台龙头 …），口径与「全景地图」聚类一致 */
function buildClusterLookup(): Map<string, { id: string; name: string }> {
  const map = new Map<string, { id: string; name: string }>();
  for (const m of ['US', 'CN'] as const) {
    try {
      const bundle = buildDerivedClustersBundle(m, 'hybrid');
      for (const pt of bundle.response.points) {
        map.set(pt.ticker, { id: pt.clusterId, name: pt.clusterName });
      }
    } catch {
      // 聚类数据不可用时回退为「其他」
    }
  }
  return map;
}

/**
 * 节气标准配比 × 实盘持仓 方块图：
 * - 四季主线（春 / 夏 / 秋 / 冬）横向按「标准配比」等比分布（如芒种：春 21% / 夏 53% / 秋 10% / 冬 16%）
 * - 每列头部：主线名、标准配比、实盘占比、多配 / 缺配（pp）
 * - 列内把该主线的持仓股票按代码铺成小方块，面积 = 实盘权重占该主线的比例
 */
export function StyleAllocationTreemap({
  allocation,
  onSelectSymbol,
}: {
  allocation: SolarTermStyleRow[];
  onSelectSymbol: (symbol: string) => void;
}) {
  const market = useAppStore((s) => s.market);
  const theme = useAppStore((s) => s.theme);

  const groups = useMemo(() => {
    const holdings = dataService.getPortfolioHoldings(market);
    const nameBySymbol = new Map(dataService.getStocks('ALL').map((s) => [s.symbol, s.name]));
    const clusterLookup = buildClusterLookup();
    const totalWeight = holdings.reduce((acc, h) => acc + h.currentWeightPct, 0);
    const bucket = new Map<string, { symbol: string; name: string; weightPct: number; clusterId: string; clusterName: string }[]>();
    for (const row of allocation) bucket.set(row.key, []);
    for (const h of holdings) {
      const key = getStyleCategoryBySymbol(h.symbol);
      if (!key || !bucket.has(key)) continue;
      const cluster = clusterLookup.get(h.symbol);
      bucket.get(key)!.push({
        symbol: h.symbol,
        name: nameBySymbol.get(h.symbol) ?? h.symbol,
        weightPct: h.currentWeightPct,
        clusterId: cluster?.id ?? `solo-${h.symbol}`,
        clusterName: cluster?.name ?? '其他',
      });
    }
    return allocation.map((row) => {
      const raw = bucket.get(row.key) ?? [];
      const sum = raw.reduce((acc, t) => acc + t.weightPct, 0);
      const realPct = totalWeight > 0 ? (sum / totalWeight) * 100 : 0;

      // 同一聚类的股票收进同一个「壳」：壳的高度按聚类合计权重等比，壳内方块按聚类内权重等比
      const clusterMap = new Map<string, { id: string; name: string; weight: number; items: typeof raw }>();
      for (const t of raw) {
        const existing = clusterMap.get(t.clusterId);
        if (existing) {
          existing.weight += t.weightPct;
          existing.items.push(t);
        } else {
          clusterMap.set(t.clusterId, { id: t.clusterId, name: t.clusterName, weight: t.weightPct, items: [t] });
        }
      }
      const clusters: ClusterShell[] = [...clusterMap.values()]
        .sort((a, b) => b.weight - a.weight)
        .map((c) => ({
          id: c.id,
          name: c.name,
          weight: c.weight,
          tiles: [...c.items]
            .sort((a, b) => b.weightPct - a.weightPct)
            .map<TileInput>((t) => ({
              symbol: t.symbol,
              name: t.name,
              weightPct: t.weightPct,
              groupSharePct: c.weight > 0 ? (t.weightPct / c.weight) * 100 : 0,
            })),
        }));

      return {
        row,
        color: getSeasonColor(STYLE_TO_SEASON[row.key], theme === 'dark').solid,
        clusters,
        realPct,
        diff: realPct - row.pct,
      };
    });
  }, [allocation, market, theme]);

  return (
    <div
      className="flex gap-[2px] rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
      style={{ height: 360 }}
    >
      {groups.map((g) => {
        // 持仓超过推荐 = 有问题 → 红；持仓低于推荐 = 没问题 → 绿
        const isOver = g.diff > 0.049;
        const isUnder = g.diff < -0.049;
        const holdingColor = isOver ? 'var(--sig-red)' : isUnder ? 'var(--sig-green)' : 'var(--text-secondary)';
        return (
          <div
            key={g.row.key}
            className="flex flex-col min-w-0"
            style={{ width: `${g.row.pct}%` }}
            title={`${SEASON_SHORT[g.row.key]} · ${ASSET_SHORT[g.row.key]}｜持仓 ${g.realPct.toFixed(1)}% / 推荐 ${g.row.pct.toFixed(1)}%`}
          >
            {/* 列头：季节 + 类别（持仓%/推荐%，持仓超出推荐标红、未超绿） */}
            <div className="px-1 py-1.5 border-b border-[var(--border-subtle)] shrink-0 overflow-hidden">
              <div className="flex items-center gap-1 min-w-0">
                <span
                  className="w-1.5 h-1.5 rounded-sm shrink-0"
                  style={{ backgroundColor: g.color }}
                />
                <span className="text-[12px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
                  {SEASON_SHORT[g.row.key]}
                </span>
                <span className="text-[12px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
                  {ASSET_SHORT[g.row.key]}
                </span>
              </div>
              <div
                className="font-mono-num text-[11px] leading-[15px] font-semibold text-[var(--text-secondary)] whitespace-nowrap"
                style={{ textShadow: 'none' }}
              >
                <span style={{ color: holdingColor, fontWeight: 700 }}>{g.realPct.toFixed(1)}</span>/
                {g.row.pct.toFixed(1)}%
              </div>
            </div>

            {/* 列内：同主题（聚类）的股票先套一个壳，壳头写聚类名；壳内是该聚类的股票代码方块 */}
            <div className="relative flex-1 min-h-0 bg-[var(--bg-panel)]">
              {g.clusters.length === 0 ? (
                <div className="absolute inset-0 flex items-center justify-center text-[10px] text-[var(--text-muted)]">
                  暂无持仓
                </div>
              ) : (
                <div className="absolute inset-0 flex flex-col gap-[3px] p-[3px]">
                  {g.clusters.map((c) => {
                    const rects = squarifyTiles(c.tiles);
                    return (
                      <div
                        key={c.id}
                        className="flex flex-col min-h-0 rounded-[4px] overflow-hidden"
                        style={{
                          flex: `${c.weight} 1 0%`,
                          backgroundColor: rgbaFromHex(g.color, theme === 'dark' ? 0.14 : 0.07),
                          border: `1px solid ${rgbaFromHex(g.color, theme === 'dark' ? 0.45 : 0.3)}`,
                        }}
                        title={`聚类：${c.name}｜持仓合计 ${c.weight.toFixed(1)}%（占${SEASON_SHORT[g.row.key]} ${(g.clusters.reduce((acc, x) => acc + x.weight, 0) > 0 ? (c.weight / g.clusters.reduce((acc, x) => acc + x.weight, 0)) * 100 : 0).toFixed(1)}%）`}
                      >
                        <div className="flex items-center justify-between gap-1 px-1 py-[1px] shrink-0 min-w-0">
                          <span
                            className="text-[11px] leading-[15px] font-semibold truncate whitespace-nowrap"
                            style={{ color: g.color }}
                          >
                            {c.name}
                          </span>
                          <span
                            className="font-mono-num text-[11px] leading-[15px] font-semibold whitespace-nowrap"
                            style={{ color: g.color }}
                          >
                            {c.weight.toFixed(1)}%
                          </span>
                        </div>
                        <div className="relative flex-1 min-h-0 mx-[2px] mb-[2px]">
                          {rects.map((r, idx) => {
                            const alpha = Math.max(0.68, 1 - idx * 0.08);
                            const showSym = r.w >= 16 && r.h >= 16;
                            const showPct = r.w >= 24 && r.h >= 30;
                            return (
                              <button
                                key={r.symbol}
                                type="button"
                                onClick={() => onSelectSymbol(r.symbol)}
                                title={`${r.name}（${r.symbol}）· 持仓权重 ${r.weightPct.toFixed(1)}%（占聚类「${c.name}」${r.groupSharePct.toFixed(1)}%）`}
                                className="absolute overflow-hidden flex flex-col items-center justify-center text-white cursor-pointer transition-[filter] hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                                style={{
                                  left: `${r.x}%`,
                                  top: `${r.y}%`,
                                  width: `${r.w}%`,
                                  height: `${r.h}%`,
                                  padding: 1,
                                  backgroundColor: rgbaFromHex(g.color, alpha),
                                  border: '1.5px solid var(--bg-panel)',
                                  borderRadius: 3,
                                }}
                              >
                                {showSym && (
                                  <span
                                    className="font-mono-num text-[13px] font-bold leading-tight whitespace-nowrap"
                                    style={{ textShadow: '0 1px 2px rgba(0,0,0,0.55)' }}
                                  >
                                    {r.symbol}
                                  </span>
                                )}
                                {showPct && (
                                  <span
                                    className="font-mono-num text-[12px] font-semibold leading-tight text-white whitespace-nowrap"
                                    style={{ textShadow: '0 1px 2px rgba(0,0,0,0.55)' }}
                                  >
                                    {r.weightPct.toFixed(1)}%
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
