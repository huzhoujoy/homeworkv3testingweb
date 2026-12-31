import { useMemo, useState } from 'react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { StockRecord, TodayEvent, TodaySourceType } from '../../types/investment';
import { getPulseColor, squarifyTreemap } from '../../utils/pulse';
import { fmtRelativeTime, getTodayFreshnessTier } from '../../utils/today';

type MapDim = 'all' | 'fundamental' | 'sentiment' | 'estimate' | 'volume' | '13f' | 'news';

const MAP_DIMS: { key: MapDim; label: string; sources?: TodaySourceType[] }[] = [
  { key: 'all', label: '综合事件' },
  { key: 'fundamental', label: '经营变化', sources: ['news', 'research', 'filing'] },
  { key: 'sentiment', label: '市场情绪', sources: ['volume', 'investor'] },
  { key: 'estimate', label: '盈利修正', sources: ['estimate', 'research'] },
  { key: 'volume', label: '异常成交', sources: ['volume'] },
  { key: '13f', label: '机构筹码', sources: ['13f', 'form4'] },
  { key: 'news', label: '新闻热点', sources: ['news'] },
];

interface TodayMapProps {
  events: TodayEvent[];
  onSelectSymbol: (symbol: string) => void;
}

interface StockNode {
  stock: StockRecord;
  events: TodayEvent[];
  score: number;
  weight: number;
  signalCount: number;
  latestIso: string;
  isNew15m: boolean;
  isHot1h: boolean;
  isUnread: boolean;
}

export function TodayMap({ events, onSelectSymbol }: TodayMapProps) {
  const theme = useAppStore((s) => s.theme);
  const conv = useAppStore((s) => s.colorConvention);
  const watchlist = useAppStore((s) => s.watchlist);
  const readIds = useAppStore((s) => s.readEventIds);
  const isDark = theme === 'dark';

  const [dim, setDim] = useState<MapDim>('all');
  const [hoverNode, setHoverNode] = useState<StockNode | null>(null);

  const stockMap = useMemo(() => {
    const m = new Map<string, StockRecord>();
    for (const s of dataService.getStocks('ALL')) m.set(s.symbol, s);
    return m;
  }, []);

  // Only include stocks with VALID events in the active window & dimension!
  const nodes: StockNode[] = useMemo(() => {
    const dimCfg = MAP_DIMS.find((d) => d.key === dim);
    const filtered = dimCfg?.sources
      ? events.filter((e) => dimCfg.sources!.includes(e.sourceType))
      : events;
    const readSet = new Set(readIds);
    const bySym = new Map<string, TodayEvent[]>();
    for (const ev of filtered) {
      for (const sym of ev.symbols) {
        if (!stockMap.has(sym)) continue;
        const arr = bySym.get(sym) ?? [];
        arr.push(ev);
        bySym.set(sym, arr);
      }
    }

    const list: StockNode[] = [];
    for (const [sym, evs] of bySym.entries()) {
      const stock = stockMap.get(sym)!;
      const uniqueSources = new Set(evs.map((e) => e.sourceType));
      const maxImp = Math.max(...evs.map((e) => e.importance));
      const posScore = evs.reduce((acc, e) => {
        if (e.direction === 'positive') return acc + e.importance;
        if (e.direction === 'negative') return acc - e.importance;
        return acc;
      }, 0);
      const normScore = Math.max(-95, Math.min(95, posScore / Math.max(1, evs.length)));
      const latestIso = evs.reduce((m, e) => (e.effectiveTimeIso > m ? e.effectiveTimeIso : m), evs[0].effectiveTimeIso);
      const tier = getTodayFreshnessTier(latestIso);

      list.push({
        stock,
        events: evs,
        score: normScore,
        weight: Math.max(30, maxImp * 0.9 + uniqueSources.size * 28),
        signalCount: uniqueSources.size,
        latestIso,
        isNew15m: tier === 'new_15m',
        isHot1h: tier === 'hot_1h',
        isUnread: evs.some((e) => !readSet.has(e.id)),
      });
    }
    return list.sort((a, b) => b.weight - a.weight);
  }, [events, dim, stockMap, readIds]);

  const rects = useMemo(
    () => squarifyTreemap(nodes.map((n) => ({ item: n, value: n.weight })), 0, 0, 100, 100),
    [nodes],
  );

  return (
    <div className="terminal-panel p-3 flex flex-col min-w-0 h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
        <div>
          <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
            今日重大变化地图
          </h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            仅展示当前窗口内产生新事件的 {nodes.length} 只标的 · 面积=影响程度 · 角标=独立信号数
          </p>
        </div>

        <div className="flex flex-wrap items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
          {MAP_DIMS.map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => setDim(d.key)}
              className={`px-2 py-0.5 text-[10.5px] rounded-sm cursor-pointer whitespace-nowrap ${
                dim === d.key
                  ? 'bg-[var(--bg-panel)] text-[var(--accent)] font-medium border border-[var(--border-strong)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      <div
        className="relative w-full rounded overflow-hidden bg-[var(--bg-canvas)] border border-[var(--border-subtle)] select-none"
        style={{ height: '355px' }}
        onMouseLeave={() => setHoverNode(null)}
      >
        {rects.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-[12px] text-[var(--text-muted)] gap-1">
            <span>当前时间窗口及筛选条件下无新增有效事件</span>
            <span className="text-[10.5px]">不会用历史旧数据填充地图</span>
          </div>
        ) : (
          rects.map((r) => {
            const n = r.item;
            const isHolding = n.stock.currentWeightPct > 0;
            const isWatched = watchlist.includes(n.stock.symbol);
            const hasPending = n.events.some((e) => e.direction === 'pending');
            const bg = getPulseColor(
              n.score,
              conv,
              isDark,
              dim === 'volume' || (hasPending && Math.abs(n.score) < 15),
            );
            const area = r.w * r.h;
            const showSub = area >= 180 && r.w >= 14 && r.h >= 16;
            const showNewTag = n.isNew15m && r.w >= 11 && r.h >= 13;

            const borderStyle = n.isNew15m
              ? 'border-2 border-[#E6EDF3] ring-1 ring-[var(--accent)] z-20'
              : n.isHot1h
                ? 'border-[1.5px] border-[#E6EDF3]/85 z-10'
                : n.isUnread
                  ? 'border border-[var(--bg-canvas)]/90'
                  : 'border border-[var(--bg-canvas)]/90 opacity-70';

            return (
              <button
                key={n.stock.symbol}
                type="button"
                onClick={() => onSelectSymbol(n.stock.symbol)}
                onMouseEnter={() => setHoverNode(n)}
                style={{
                  left: `${r.x}%`,
                  top: `${r.y}%`,
                  width: `${r.w}%`,
                  height: `${r.h}%`,
                  backgroundColor: bg,
                }}
                aria-label={`${n.stock.name} ${n.stock.symbol} ${n.signalCount}项信号`}
                className={`absolute flex flex-col items-center justify-center px-1 overflow-hidden transition-opacity hover:brightness-115 cursor-pointer ${borderStyle}`}
              >
                {showNewTag && (
                  <span className="absolute top-1 left-1 px-1 rounded-sm bg-[var(--accent)] text-white text-[8px] font-mono-num font-bold leading-tight">
                    NEW
                  </span>
                )}
                {/* Independent signal count badge */}
                <span className="absolute top-1 right-1 flex items-center gap-1">
                  {isHolding && <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" title="持仓" />}
                  {!isHolding && isWatched && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--sig-warn)]" title="自选" />
                  )}
                  <span className="px-1 rounded-sm bg-black/40 text-white text-[9px] font-mono-num leading-tight">
                    {n.signalCount}
                  </span>
                </span>

                <span
                  className={`font-mono-num font-semibold leading-tight truncate max-w-[92%] ${
                    isDark ? 'text-[#F1F5F9]' : 'text-[#0F172A]'
                  } ${area >= 220 ? 'text-[13px]' : 'text-[10.5px]'}`}
                >
                  {n.stock.market === 'CN' ? n.stock.name : n.stock.symbol}
                </span>
                {showSub && (
                  <span
                    className={`text-[10px] leading-tight mt-0.5 truncate max-w-[90%] ${
                      isDark ? 'text-white/80' : 'text-[#0F172A]/80'
                    }`}
                  >
                    {n.events[0].deltaHighlight} · {fmtRelativeTime(n.latestIso)}
                  </span>
                )}
              </button>
            );
          })
        )}

        {/* Lightweight Hover Readout pinned inside map bottom */}
        {hoverNode && (
          <div className="pointer-events-none absolute left-2 bottom-2 max-w-[85%] px-2.5 py-1.5 rounded bg-[var(--bg-elevated)]/95 border border-[var(--border-strong)] text-[11px] text-[var(--text-primary)] z-30 shadow-md">
            <div className="flex items-center gap-2 font-semibold">
              <span>{hoverNode.stock.name}</span>
              <span className="font-mono-num text-[var(--text-muted)]">{hoverNode.stock.symbol}</span>
              <span className="text-[var(--accent)] font-mono-num">{hoverNode.signalCount} 类独立信号</span>
              <span className="text-[var(--text-muted)] font-normal">{fmtRelativeTime(hoverNode.latestIso)}</span>
            </div>
            <p className="text-[var(--text-secondary)] truncate mt-0.5">{hoverNode.events[0].title}</p>
          </div>
        )}
      </div>

      {/* Subtle Visual Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[10.5px] text-[var(--text-muted)]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm border border-[#E6EDF3] bg-[var(--accent)]/60" />
            0–15分钟新增
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
            持仓
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[var(--sig-warn)]" />
            自选
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#D7A54A]/70" />
            放量/待确认
          </span>
        </div>
        <span>点击节点查看该股全部今日变化</span>
      </div>
    </div>
  );
}
