import { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';
import type { PulseAreaWeight, PulseHierarchy, StockRecord } from '../../types/investment';
import {
  getFreshnessTier,
  getPulseColor,
  getWeightValue,
  squarifyTreemap,
  type LayoutRect,
} from '../../utils/pulse';

export interface TreemapDatum {
  stock: StockRecord;
  score: number | null;
  metricText: string;
  isAnomaly?: boolean;
  dimmed?: boolean;
}

interface DualPulseTreemapProps {
  items: TreemapDatum[];
  title: string;
  subtitle: string;
  hierarchy: PulseHierarchy;
  areaWeight: PulseAreaWeight;
  onSelectSector?: (sector: string) => void;
  onSelectStock: (symbol: string) => void;
  onHoverStock: (symbol: string | null, e?: React.MouseEvent) => void;
  height?: number;
  anomalyMode?: boolean;
}

interface GroupBox {
  key: string;
  rects: LayoutRect<TreemapDatum>[];
  x: number;
  y: number;
  w: number;
  h: number;
  avgScore: number;
}

/**
 * Renders a deterministic HTML/CSS squarified treemap whose EXACT (x,y,w,h) coordinates
 * stay synchronized across Dual Pulse maps (Fundamental vs Market) and fixed-layout metric switches.
 */
export function DualPulseTreemap({
  items,
  title,
  subtitle,
  hierarchy,
  areaWeight,
  onSelectSector,
  onSelectStock,
  onHoverStock,
  height = 420,
  anomalyMode = false,
}: DualPulseTreemapProps) {
  const theme = useAppStore((s) => s.theme);
  const conv = useAppStore((s) => s.colorConvention);
  const hoveredSymbol = useAppStore((s) => s.pulseHoveredSymbol);
  const watchlist = useAppStore((s) => s.watchlist);
  const isDark = theme === 'dark';

  const groups: GroupBox[] = useMemo(() => {
    if (items.length === 0) return [];

    if (hierarchy === 'stock') {
      const leafRects = squarifyTreemap(
        items.map((d) => ({ item: d, value: getWeightValue(d.stock, areaWeight) })),
        0,
        0,
        100,
        100,
      );
      return [{ key: '', rects: leafRects, x: 0, y: 0, w: 100, h: 100, avgScore: 0 }];
    }

    const map = new Map<string, TreemapDatum[]>();
    for (const d of items) {
      const k = hierarchy === 'theme' ? d.stock.theme : d.stock.sector;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(d);
    }

    const groupEntries = Array.from(map.entries()).map(([key, list]) => {
      const value = list.reduce((acc, d) => acc + getWeightValue(d.stock, areaWeight), 0);
      const validScores = list.filter((d) => d.score !== null).map((d) => d.score as number);
      const avgScore = validScores.length ? validScores.reduce((a, b) => a + b, 0) / validScores.length : 0;
      return { item: { key, list, avgScore }, value };
    });

    const outerRects = squarifyTreemap(groupEntries, 0, 0, 100, 100);
    return outerRects.map((g) => {
      const padTop = g.h > 14 ? 4.4 : 0;
      const innerRects = squarifyTreemap(
        g.item.list.map((d) => ({ item: d, value: getWeightValue(d.stock, areaWeight) })),
        g.x,
        g.y + padTop,
        g.w,
        Math.max(0.5, g.h - padTop),
      );
      return {
        key: g.item.key,
        rects: innerRects,
        x: g.x,
        y: g.y,
        w: g.w,
        h: g.h,
        avgScore: g.item.avgScore,
      };
    });
  }, [items, hierarchy, areaWeight]);

  return (
    <div className="terminal-panel p-2.5 flex flex-col min-w-0">
      <div className="flex items-baseline justify-between gap-2 px-1 pb-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">{title}</h2>
          <span className="text-[11px] text-[var(--text-muted)] truncate">{subtitle}</span>
        </div>
        <span className="text-[10.5px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
          双击板块下钻
        </span>
      </div>

      <div
        className="relative w-full rounded overflow-hidden bg-[var(--bg-canvas)] border border-[var(--border-subtle)] select-none"
        style={{ height: `${height}px` }}
        onMouseLeave={() => onHoverStock(null)}
      >
        {groups.length === 0 && (
          <div className="h-full flex items-center justify-center text-[12px] text-[var(--text-muted)]">
            当前筛选条件下无符合标的
          </div>
        )}

        {groups.map((grp) => (
          <div key={grp.key || 'all'}>
            {grp.key && grp.h > 14 && (
              <button
                type="button"
                onDoubleClick={() => onSelectSector?.(grp.key)}
                onClick={() => onSelectSector?.(grp.key)}
                style={{
                  left: `${grp.x}%`,
                  top: `${grp.y}%`,
                  width: `${grp.w}%`,
                  height: '4.4%',
                }}
                title={`点击下钻「${grp.key}」`}
                className="absolute px-1.5 flex items-center justify-between text-[10px] font-medium text-[var(--text-secondary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]/80 hover:text-[var(--accent)] truncate z-10 cursor-pointer"
              >
                <span className="truncate">{grp.key}</span>
                {grp.w > 18 && (
                  <span className="font-mono-num text-[9.5px] opacity-80 ml-1 shrink-0">
                    {grp.avgScore > 0 ? '+' : ''}
                    {grp.avgScore.toFixed(0)}
                  </span>
                )}
              </button>
            )}

            {grp.rects.map((rect) => {
              const { stock, score, metricText, isAnomaly, dimmed } = rect.item;
              const isHovered = hoveredSymbol === stock.symbol;
              const isHolding = stock.currentWeightPct > 0;
              const isWatched = watchlist.includes(stock.symbol);
              const tier = getFreshnessTier(stock);
              const isFresh24 = tier === 'fresh_24h';
              const isStale = tier === 'stale';
              const bg = getPulseColor(score, conv, isDark, isAnomaly ?? anomalyMode);

              const area = rect.w * rect.h;
              const showTicker = area >= 12 && rect.w >= 4.2 && rect.h >= 4.8;
              const showMetric = area >= 52 && rect.w >= 8.5 && rect.h >= 11;
              const showName = area >= 120 && rect.w >= 12 && rect.h >= 15;
              const showNewBadge = isFresh24 && rect.w >= 10 && rect.h >= 11;
              const showNewDot = isFresh24 && !showNewBadge && area >= 16;

              const borderClass = isHovered
                ? 'z-30 ring-2 ring-[var(--accent)] brightness-115'
                : isFresh24
                  ? 'z-20 border-[1.5px] border-[#E6EDF3]/95 dark:border-[#E6EDF3]/90'
                  : isStale
                    ? 'border border-dashed border-[var(--sig-warn)]'
                    : 'border border-[var(--bg-canvas)]/90';

              return (
                <button
                  key={stock.symbol}
                  type="button"
                  onMouseEnter={(e) => onHoverStock(stock.symbol, e)}
                  onMouseMove={(e) => onHoverStock(stock.symbol, e)}
                  onClick={() => onSelectStock(stock.symbol)}
                  style={{
                    left: `${rect.x}%`,
                    top: `${rect.y}%`,
                    width: `${rect.w}%`,
                    height: `${rect.h}%`,
                    backgroundColor: bg,
                    opacity: dimmed ? 0.34 : tier === 'old' ? 0.72 : 1,
                    backgroundImage: isStale
                      ? 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(255,255,255,0.08) 4px, rgba(255,255,255,0.08) 8px)'
                      : undefined,
                  }}
                  aria-label={`${stock.name} ${stock.symbol} ${metricText}`}
                  className={`absolute flex flex-col items-center justify-center px-0.5 overflow-hidden transition-opacity duration-150 cursor-pointer ${borderClass}`}
                >
                  {/* Subtle corner markers: holding (blue dot) / watchlist (amber dot) / fresh 24h pulse */}
                  {(isHolding || isWatched) && area >= 18 && (
                    <span
                      className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
                        isHolding ? 'bg-[var(--accent)]' : 'bg-[var(--sig-warn)]'
                      }`}
                    />
                  )}
                  {showNewBadge && (
                    <span className="absolute top-0.5 left-1 text-[8px] font-mono-num font-bold tracking-tight text-white/95">
                      NEW
                    </span>
                  )}
                  {showNewDot && (
                    <span className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-white/90" />
                  )}

                  {showTicker && (
                    <span
                      className={`font-mono-num font-semibold leading-tight truncate max-w-[94%] ${
                        isDark ? 'text-[#F1F5F9]' : 'text-[#0F172A]'
                      } ${area >= 120 ? 'text-[12px]' : 'text-[9.5px]'}`}
                    >
                      {stock.market === 'CN' ? stock.name : stock.symbol}
                    </span>
                  )}
                  {showName && stock.market === 'US' && (
                    <span
                      className={`text-[10px] leading-tight mt-0.5 truncate max-w-[92%] ${
                        isDark ? 'text-white/75' : 'text-[#0F172A]/75'
                      }`}
                    >
                      {stock.name}
                    </span>
                  )}
                  {showMetric && (
                    <span
                      className={`font-mono-num text-[10px] font-medium mt-0.5 leading-none ${
                        isDark ? 'text-white/90' : 'text-[#0F172A]/90'
                      }`}
                    >
                      {metricText}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
