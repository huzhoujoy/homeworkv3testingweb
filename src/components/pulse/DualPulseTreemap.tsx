import { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';
import type { PulseAreaWeight, PulseHierarchy, StockRecord } from '../../types/investment';
import {
  getContrastTextColors,
  getFreshnessTier,
  getTreemapHeatColor,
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
}

function shortTicker(sym: string): string {
  return sym.replace(/\.(SH|SZ|HK)$/i, '');
}

function displayTileName(stock: StockRecord): string {
  // Avoid mid-word ellipsis like "Meta Platf…" / "Arm Holdi…"
  return stock.name.length <= 9 ? stock.name : shortTicker(stock.symbol);
}

/**
 * Borderless Finviz-style continuous treemap with synchronized (x,y,w,h) layout across Dual Pulse views.
 * Strict adaptive density: XL = name + 1 delta, L = name, M = ticker, S/XS = pure color block.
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
      return [{ key: '', rects: leafRects, x: 0, y: 0, w: 100, h: 100 }];
    }

    const map = new Map<string, TreemapDatum[]>();
    for (const d of items) {
      const k = hierarchy === 'theme' ? d.stock.theme : d.stock.sector;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(d);
    }

    const groupEntries = Array.from(map.entries()).map(([key, list]) => {
      const value = list.reduce((acc, d) => acc + getWeightValue(d.stock, areaWeight), 0);
      return { item: { key, list }, value };
    });

    const outerRects = squarifyTreemap(groupEntries, 0, 0, 100, 100);
    return outerRects.map((g) => {
      const padTop = g.h > 13 ? 4.2 : 0;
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
      };
    });
  }, [items, hierarchy, areaWeight]);

  return (
    <div className="flex flex-col min-w-0">
      <div className="flex items-baseline justify-between gap-2 pb-1.5">
        <h2 className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">{title}</h2>
        {subtitle && <span className="text-[11px] text-[var(--text-muted)] truncate hidden sm:inline">{subtitle}</span>}
      </div>

      <div
        className="relative w-full overflow-hidden select-none"
        style={{ height: `${height}px` }}
        onMouseLeave={() => onHoverStock(null)}
      >
        {groups.length === 0 && (
          <div className="h-full flex items-center justify-center text-[12.5px] text-[var(--text-muted)]">
            暂无数据
          </div>
        )}

        {groups.map((grp) => (
          <div key={grp.key || 'all'}>
            {grp.key && grp.h > 13 && grp.w >= 7 && (
              <button
                type="button"
                onClick={() => onSelectSector?.(grp.key)}
                style={{
                  left: `${grp.x}%`,
                  top: `${grp.y}%`,
                  width: `${grp.w}%`,
                  height: '4.2%',
                }}
                title={grp.key}
                className="absolute px-0.5 flex items-center text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] truncate z-10 cursor-pointer transition-colors"
              >
                <span className="truncate">{grp.key}</span>
              </button>
            )}

            {grp.rects.map((rect) => {
              const { stock, score, metricText, isAnomaly, dimmed } = rect.item;
              const isHovered = hoveredSymbol === stock.symbol;
              const isHolding = stock.currentWeightPct > 0;
              const tier = getFreshnessTier(stock);
              const isFresh24 = tier === 'fresh_24h';
              const isStale = tier === 'stale';
              const bg = getTreemapHeatColor(score, undefined, conv, isDark, isAnomaly ?? anomalyMode);
              const textCol = getContrastTextColors(bg, isDark);

              const area = rect.w * rect.h;
              const nodeTier =
                area >= 150 && rect.w >= 12 && rect.h >= 13
                  ? 'xl'
                  : area >= 60 && rect.w >= 8 && rect.h >= 9
                    ? 'lg'
                    : area >= 26 && rect.w >= 6.2 && rect.h >= 6.2
                      ? 'md'
                      : 'sm';
              const mainLabel = displayTileName(stock);
              const mdLabel =
                stock.market === 'CN'
                  ? stock.name.slice(0, 3)
                  : shortTicker(stock.symbol);
              const showMdLabel =
                nodeTier === 'md' &&
                !dimmed &&
                rect.w >= (stock.market === 'CN' ? 6.5 : 7.5);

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
                    opacity: dimmed ? 0.42 : tier === 'old' ? 0.72 : 1,
                  }}
                  aria-label={`${stock.name} ${stock.symbol}`}
                  className="absolute p-[0.75px] transition-opacity duration-150 focus:outline-none cursor-pointer"
                >
                  <div
                    style={{
                      backgroundColor: bg,
                      backgroundImage: isStale
                        ? 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(255,255,255,0.06) 4px, rgba(255,255,255,0.06) 8px)'
                        : undefined,
                    }}
                    className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden transition-all duration-100 ${
                      isHovered ? 'brightness-110 ring-1 ring-inset ring-white/90' : ''
                    }`}
                  >
                    {/* Tiny freshness dot instead of NEW badge */}
                    {isFresh24 && nodeTier !== 'sm' && (
                      <span
                        className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: textCol.primary, opacity: 0.85 }}
                      />
                    )}

                    {/* Quiet bottom accent bar for holding */}
                    {isHolding && (
                      <span className="absolute left-0 right-0 bottom-0 h-[1.5px] bg-[var(--accent)]/90" />
                    )}

                    {nodeTier === 'xl' && (
                      <>
                        <span
                          className="text-[12.5px] font-medium leading-tight truncate max-w-[90%]"
                          style={{ color: textCol.primary }}
                        >
                          {mainLabel}
                        </span>
                        <span
                          className="font-mono-num text-[10.5px] mt-0.5 leading-none"
                          style={{ color: textCol.secondary }}
                        >
                          {metricText}
                        </span>
                      </>
                    )}

                    {nodeTier === 'lg' && (
                      <span
                        className="text-[11px] font-medium leading-tight truncate max-w-[90%]"
                        style={{ color: textCol.primary }}
                      >
                        {mainLabel}
                      </span>
                    )}

                    {showMdLabel && (
                      <span
                        className={`text-[9.5px] leading-tight truncate max-w-[92%] ${stock.market === 'US' ? 'font-mono-num' : ''}`}
                        style={{ color: textCol.primary }}
                      >
                        {mdLabel}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
