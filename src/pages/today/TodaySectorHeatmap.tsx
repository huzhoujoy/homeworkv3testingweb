import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  FileText,
  Layers,
  MessageSquare,
  Newspaper,
  PanelRightClose,
  PanelRightOpen,
  TrendingUp,
} from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type {
  TodayCategoryTab,
  TodayEvent,
  TodaySidebarFilter,
  TodaySourceType,
} from '../../types/investment';
import { getPulseColor, squarifyTreemap } from '../../utils/pulse';
import {
  buildTodaySectorGroups,
  fmtRelativeTime,
  type TodayAggregatedStockNode,
  type TodayHeatmapMetric,
} from '../../utils/today';
import { SOURCE_LABELS } from './TodayTimeline';

interface TodaySectorHeatmapProps {
  events: TodayEvent[];
  categoryTab: TodayCategoryTab;
  onOpenDetail: (symbol: string) => void;
}

const SOURCE_ICON: Record<TodaySourceType, typeof Newspaper> = {
  volume: BarChart3,
  news: Newspaper,
  estimate: TrendingUp,
  '13f': Layers,
  form4: Briefcase,
  research: FileText,
  investor: MessageSquare,
  filing: FileText,
};

function getSemanticBg(
  node: TodayAggregatedStockNode,
  conv: 'green_up' | 'red_up',
  isDark: boolean,
): string {
  if (node.direction === 'pending') {
    return isDark ? 'rgba(215, 165, 74, 0.36)' : 'rgba(215, 165, 74, 0.28)';
  }
  if (node.direction === 'neutral') {
    return isDark ? '#252E3A' : '#E2E8F0';
  }
  return getPulseColor(node.directionScore, conv, isDark, false);
}

function getDirTextColor(dir: TodayEvent['direction']): string {
  if (dir === 'positive') return 'text-[var(--sig-green)]';
  if (dir === 'negative') return 'text-[var(--sig-red)]';
  if (dir === 'pending') return 'text-[var(--sig-warn)]';
  return 'text-[var(--text-secondary)]';
}

function getDirLabel(dir: TodayEvent['direction']): string {
  if (dir === 'positive') return '正向';
  if (dir === 'negative') return '负向';
  if (dir === 'pending') return '待确认';
  return '中性';
}

export function TodaySectorHeatmap({
  events,
  categoryTab,
  onOpenDetail,
}: TodaySectorHeatmapProps) {
  const theme = useAppStore((s) => s.theme);
  const conv = useAppStore((s) => s.colorConvention);
  const watchlist = useAppStore((s) => s.watchlist);
  const readIds = useAppStore((s) => s.readEventIds);
  const sectorFilter = useAppStore((s) => s.todaySectorFilter);
  const setSectorFilter = useAppStore((s) => s.setTodaySectorFilter);
  const selectedSymbol = useAppStore((s) => s.todaySelectedSymbol);
  const setSelectedSymbol = useAppStore((s) => s.setTodaySelectedSymbol);
  const sidebarTab = useAppStore((s) => s.todaySidebarTab);
  const setSidebarTab = useAppStore((s) => s.setTodaySidebarTab);
  const sidebarCollapsed = useAppStore((s) => s.todaySidebarCollapsed);
  const setSidebarCollapsed = useAppStore((s) => s.setTodaySidebarCollapsed);
  const markEventsRead = useAppStore((s) => s.markEventsRead);
  const empty13FDemo = useAppStore((s) => s.todayEmpty13FDemo);
  const setEmpty13FDemo = useAppStore((s) => s.setTodayEmpty13FDemo);

  const isDark = theme === 'dark';

  // Tab-specific visual switches
  const [tradeMetric, setTradeMetric] = useState<'volumeRatio' | 'turnover' | 'relStrength'>('volumeRatio');
  const [bizMetric, setBizMetric] = useState<'importance' | 'count'>('importance');
  const [expMetric, setExpMetric] = useState<'epsRevision' | 'tamRevision' | 'irrDelta' | 'divergence'>('epsRevision');
  const [chipsSub, setChipsSub] = useState<'all' | '13f' | 'form4' | 'unlock' | 'buyback'>('all');
  const [opinionGroup, setOpinionGroup] = useState<'sector' | 'theme'>('sector');
  const [hoverNode, setHoverNode] = useState<TodayAggregatedStockNode | null>(null);

  const allStocks = useMemo(() => dataService.getStocks('ALL'), []);
  const holdingSymbols = useMemo(
    () => new Set(allStocks.filter((s) => s.currentWeightPct > 0).map((s) => s.symbol)),
    [allStocks],
  );

  // Filter events by chips sub-switcher if inside chips tab
  const activeEvents = useMemo(() => {
    if (categoryTab !== 'chips' || chipsSub === 'all') return events;
    if (chipsSub === '13f') return events.filter((e) => e.sourceType === '13f');
    if (chipsSub === 'form4') return events.filter((e) => e.sourceType === 'form4');
    if (chipsSub === 'unlock') return events.filter((e) => e.filingType === 'unlock');
    return events.filter((e) => e.filingType === 'buyback' || e.filingType === 'issuance' || e.filingType === 'reduction');
  }, [events, categoryTab, chipsSub]);

  // Weight & color metric derived from tab
  const { weightMetric, colorMetric, groupBy } = useMemo<{
    weightMetric: TodayHeatmapMetric;
    colorMetric: TodayHeatmapMetric;
    groupBy: 'sector' | 'theme';
  }>(() => {
    if (categoryTab === 'trade') {
      return { weightMetric: tradeMetric, colorMetric: 'volumeRatio', groupBy: 'sector' };
    }
    if (categoryTab === 'business') {
      return { weightMetric: bizMetric, colorMetric: 'importance', groupBy: 'sector' };
    }
    if (categoryTab === 'expectation') {
      return {
        weightMetric: expMetric === 'tamRevision' ? 'tamRevision' : 'importance',
        colorMetric: expMetric,
        groupBy: 'sector',
      };
    }
    if (categoryTab === 'opinion') {
      return { weightMetric: 'count', colorMetric: 'importance', groupBy: opinionGroup };
    }
    return { weightMetric: 'importance', colorMetric: 'importance', groupBy: 'sector' };
  }, [categoryTab, tradeMetric, bizMetric, expMetric, opinionGroup]);

  const { groups, unmappedEvents } = useMemo(
    () => buildTodaySectorGroups(activeEvents, allStocks, readIds, weightMetric, colorMetric, groupBy),
    [activeEvents, allStocks, readIds, weightMetric, colorMetric, groupBy],
  );

  // Level 1 sector squarified layout
  const sectorRects = useMemo(
    () => squarifyTreemap(groups.map((g) => ({ item: g, value: g.totalWeight })), 0, 0, 100, 100),
    [groups],
  );

  // Right sidebar event stream
  const sidebarEvents = useMemo(() => {
    let base = activeEvents;
    if (selectedSymbol) {
      base = base.filter((e) => e.symbols.includes(selectedSymbol));
    } else if (sidebarTab === 'important') {
      base = base.filter((e) => e.isMajor);
    } else if (sidebarTab === 'holding') {
      base = base.filter((e) => e.symbols.some((sym) => holdingSymbols.has(sym)));
    }
    return [...base].sort((a, b) =>
      sidebarTab === 'important' && !selectedSymbol
        ? b.importance - a.importance
        : b.effectiveTimeIso.localeCompare(a.effectiveTimeIso),
    );
  }, [activeEvents, selectedSymbol, sidebarTab, holdingSymbols]);

  const selectedStockObj = useMemo(
    () => (selectedSymbol ? allStocks.find((s) => s.symbol === selectedSymbol) ?? null : null),
    [selectedSymbol, allStocks],
  );

  return (
    <div className="flex flex-col lg:flex-row gap-2.5 items-stretch min-h-[560px]">
      {/* Left: Main Sector-Grouped Treemap (~75% or 100% when sidebar collapsed) */}
      <div className={`terminal-panel p-2.5 flex flex-col min-w-0 ${sidebarCollapsed ? 'flex-1' : 'lg:w-[75%]'}`}>
        {/* Compact Treemap Header + Contextual Switchers */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-[12px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
              {groupBy === 'theme' ? '按主题聚合' : '按行业分组'}热力图
            </span>
            <span className="text-[10.5px] text-[var(--text-muted)] font-mono-num">
              {groups.length} 组 · {groups.reduce((a, g) => a + g.nodes.length, 0)} 只异动标的 · {activeEvents.length} 条事件
            </span>
            {sectorFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSectorFilter('ALL')}
                className="px-1.5 py-0.5 rounded bg-[var(--accent-subtle)] text-[var(--accent)] text-[10.5px] cursor-pointer hover:underline"
              >
                行业：{sectorFilter} ×
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Per-tab switcher */}
            {categoryTab === 'trade' && (
              <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[10.5px]">
                {(
                  [
                    ['volumeRatio', '放量倍数'],
                    ['turnover', '换手/成交额'],
                    ['relStrength', '相对强弱'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTradeMetric(k)}
                    className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                      tradeMetric === k ? 'bg-[var(--bg-panel)] text-[var(--accent)] font-medium border border-[var(--border-strong)]' : 'text-[var(--text-secondary)] border border-transparent'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            {categoryTab === 'business' && (
              <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[10.5px]">
                {(
                  [
                    ['importance', '重要程度'],
                    ['count', '事件数量'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setBizMetric(k)}
                    className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                      bizMetric === k ? 'bg-[var(--bg-panel)] text-[var(--accent)] font-medium border border-[var(--border-strong)]' : 'text-[var(--text-secondary)] border border-transparent'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            {categoryTab === 'expectation' && (
              <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[10.5px]">
                {(
                  [
                    ['epsRevision', '盈利修正'],
                    ['tamRevision', 'TAM修正'],
                    ['irrDelta', 'IRR变化'],
                    ['divergence', '预期背离'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setExpMetric(k)}
                    className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                      expMetric === k ? 'bg-[var(--bg-panel)] text-[var(--accent)] font-medium border border-[var(--border-strong)]' : 'text-[var(--text-secondary)] border border-transparent'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            {categoryTab === 'chips' && (
              <>
                <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[10.5px]">
                  {(
                    [
                      ['all', '全部'],
                      ['13f', '机构筹码'],
                      ['form4', '内部人'],
                      ['unlock', '解禁'],
                      ['buyback', '回购与增发'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setChipsSub(k)}
                      className={`px-1.5 py-0.5 rounded-sm cursor-pointer ${
                        chipsSub === k ? 'bg-[var(--bg-panel)] text-[var(--accent)] font-medium border border-[var(--border-strong)]' : 'text-[var(--text-secondary)] border border-transparent'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setEmpty13FDemo(!empty13FDemo)}
                  className={`px-1.5 py-0.5 rounded border text-[10px] cursor-pointer ${
                    empty13FDemo
                      ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-subtle)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {empty13FDemo ? '恢复13F' : '模拟无13F'}
                </button>
              </>
            )}

            {categoryTab === 'opinion' && (
              <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[10.5px]">
                {(
                  [
                    ['sector', '按行业/股票'],
                    ['theme', '按投资主题'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setOpinionGroup(k)}
                    className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                      opinionGroup === k ? 'bg-[var(--bg-panel)] text-[var(--accent)] font-medium border border-[var(--border-strong)]' : 'text-[var(--text-secondary)] border border-transparent'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label={sidebarCollapsed ? '展开右侧情报栏' : '收起右侧情报栏'}
              title={sidebarCollapsed ? '展开右侧情报栏' : '全屏热力图（收起情报栏）'}
              className="p-1 rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              {sidebarCollapsed ? <PanelRightOpen className="w-3.5 h-3.5" /> : <PanelRightClose className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* 2-Level Sector-Grouped Treemap Canvas */}
        <div
          className="relative flex-1 min-h-[480px] rounded overflow-hidden bg-[var(--bg-canvas)] border border-[var(--border-subtle)] select-none"
          onMouseLeave={() => setHoverNode(null)}
        >
          {sectorRects.length === 0 ? (
            <div className="h-full min-h-[460px] flex flex-col items-center justify-center text-center px-6 gap-1.5">
              <p className="text-[14px] font-medium text-[var(--text-primary)]">
                当前时间窗口与筛选条件下暂无新增有效事件
              </p>
              <p className="text-[11.5px] text-[var(--text-muted)]">
                严格遵循 24H 增量原则：不会用历史旧数据或静态行情填满热力图
              </p>
            </div>
          ) : (
            sectorRects.map((sr) => {
              const g = sr.item;
              const stockRects = squarifyTreemap(
                g.nodes.map((n) => ({ item: n, value: n.metricWeight })),
                0,
                0,
                100,
                100,
              );
              const showSectorHeader = sr.w >= 12 && sr.h >= 14;
              const isSectorSelected = sectorFilter === g.sector;

              return (
                <div
                  key={g.sector}
                  style={{
                    left: `${sr.x}%`,
                    top: `${sr.y}%`,
                    width: `${sr.w}%`,
                    height: `${sr.h}%`,
                  }}
                  className={`absolute p-[2px] flex flex-col ${
                    isSectorSelected ? 'z-20' : 'z-10'
                  }`}
                >
                  <div
                    className={`w-full h-full flex flex-col rounded-[3px] overflow-hidden border ${
                      isSectorSelected
                        ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/60'
                        : 'border-[var(--border-strong)]/80'
                    } bg-[var(--bg-elevated)]`}
                  >
                    {showSectorHeader && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSymbol(null);
                          setSectorFilter(sectorFilter === g.sector ? 'ALL' : g.sector);
                        }}
                        className="h-[19px] px-1.5 flex items-center justify-between gap-1 text-[10px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-panel)]/95 border-b border-[var(--border-subtle)] cursor-pointer shrink-0 truncate"
                        title={`点击按「${g.sector}」筛选`}
                      >
                        <span className="truncate">{g.sector}</span>
                        <span className="font-mono-num text-[9.5px] text-[var(--text-muted)] shrink-0">
                          {g.totalEvents}
                        </span>
                      </button>
                    )}

                    <div className="relative flex-1 min-h-0">
                      {stockRects.map((stR) => {
                        const n = stR.item;
                        const bg = getSemanticBg(n, conv, isDark);
                        const isHold = n.stock.currentWeightPct > 0;
                        const isWatch = watchlist.includes(n.symbol);
                        const isSel = selectedSymbol === n.symbol;
                        const Icon = SOURCE_ICON[n.primary.sourceType];

                        // Dynamic node size tier (inside its sector box)
                        const absArea = (sr.w * stR.w * sr.h * stR.h) / 10000;
                        const isLarge = absArea >= 6.5;
                        const isMedium = !isLarge && absArea >= 2.2;

                        const borderCls = isSel
                          ? 'ring-2 ring-inset ring-white z-30'
                          : isHold
                            ? 'ring-[1.5px] ring-inset ring-[var(--accent)]/85'
                            : isWatch
                              ? 'ring-1 ring-inset ring-[var(--sig-warn)]/80'
                              : 'border border-black/25';

                        return (
                          <button
                            key={n.symbol}
                            type="button"
                            onClick={() => {
                              setSelectedSymbol(selectedSymbol === n.symbol ? null : n.symbol);
                              markEventsRead(n.events.map((e) => e.id));
                            }}
                            onDoubleClick={() => onOpenDetail(n.symbol)}
                            onMouseEnter={() => setHoverNode(n)}
                            style={{
                              left: `${stR.x}%`,
                              top: `${stR.y}%`,
                              width: `${stR.w}%`,
                              height: `${stR.h}%`,
                              backgroundColor: bg,
                            }}
                            aria-label={`${n.name} ${n.symbol} ${n.eventCount}项事件`}
                            className={`absolute p-1 overflow-hidden flex flex-col items-center justify-center text-center transition-all hover:brightness-115 cursor-pointer ${borderCls}`}
                          >
                            {/* Top corners: NEW tag + independent event count badge */}
                            {isLarge && n.isNew15m && (
                              <span className="absolute top-1 left-1 px-1 rounded-[2px] bg-[var(--accent)] text-white text-[8px] font-mono-num font-bold leading-tight">
                                NEW
                              </span>
                            )}
                            {(isLarge || isMedium) && (
                              <span className="absolute top-1 right-1 flex items-center gap-0.5 px-1 rounded-[2px] bg-black/45 text-white text-[9px] font-mono-num leading-tight">
                                <Icon className="w-2.5 h-2.5 opacity-85" />
                                <span>{n.eventCount}</span>
                              </span>
                            )}

                            {/* Stock Identifier */}
                            <span
                              className={`font-semibold leading-tight truncate max-w-[94%] ${
                                isDark ? 'text-[#F8FAFC]' : 'text-[#0F172A]'
                              } ${isLarge ? 'text-[12.5px]' : isMedium ? 'text-[10.5px]' : 'text-[9px]'}`}
                            >
                              {isLarge ? `${n.name}` : n.market === 'CN' ? n.name : n.symbol}
                            </span>

                            {isLarge && (
                              <>
                                <span
                                  className={`font-mono-num text-[9.5px] leading-tight ${
                                    isDark ? 'text-white/70' : 'text-[#0F172A]/70'
                                  }`}
                                >
                                  {n.symbol}
                                </span>
                                <span
                                  className={`text-[10px] font-mono-num font-semibold mt-0.5 truncate max-w-[94%] ${
                                    isDark ? 'text-white/95' : 'text-[#0F172A]'
                                  }`}
                                >
                                  {n.displayDelta}
                                </span>
                                <span
                                  className={`text-[9.5px] leading-tight line-clamp-1 max-w-[94%] mt-0.5 ${
                                    isDark ? 'text-white/75' : 'text-[#0F172A]/75'
                                  }`}
                                >
                                  {n.primary.categoryTag} · {fmtRelativeTime(n.latestTimeIso)}
                                </span>
                              </>
                            )}

                            {isMedium && (
                              <span
                                className={`font-mono-num text-[9.5px] font-medium truncate max-w-[94%] mt-0.5 ${
                                  isDark ? 'text-white/90' : 'text-[#0F172A]/90'
                                }`}
                              >
                                {n.displayDelta}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {/* Hover Tooltip Readout pinned inside bottom */}
          {hoverNode && (
            <div className="pointer-events-none absolute left-2 bottom-2 max-w-[88%] px-3 py-2 rounded bg-[var(--bg-elevated)]/96 border border-[var(--border-strong)] shadow-lg z-40 text-[11px] space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-[var(--text-primary)]">{hoverNode.name}</span>
                <span className="font-mono-num text-[var(--text-muted)]">{hoverNode.symbol}</span>
                <span className="text-[var(--text-secondary)]">{hoverNode.sector}</span>
                <span className={`font-semibold ${getDirTextColor(hoverNode.direction)}`}>
                  {getDirLabel(hoverNode.direction)}
                </span>
                <span className="font-mono-num text-[var(--accent)]">{hoverNode.eventCount} 条新事件</span>
                <span className="font-mono-num text-[var(--text-muted)]">{fmtRelativeTime(hoverNode.latestTimeIso)}</span>
              </div>
              <p className="text-[var(--text-primary)] truncate">{hoverNode.primary.title}</p>
              <p className="text-[10.5px] text-[var(--text-muted)]">
                来源：{hoverNode.primary.sourceName} · 点击选中查看右侧全部事件，双击打开统一详情抽屉
              </p>
            </div>
          )}
        </div>

        {/* Compact Legend Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[10.5px] text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#2FA875]" /> 正向
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#E05252]" /> 负向
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#334155]" /> 中性
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#D7A54A]/60" /> 影响待确认
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2px] border border-[var(--accent)]" /> 持仓
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2px] border border-[var(--sig-warn)]" /> 自选
            </span>
          </div>
          <span>面积 = {categoryTab === 'trade' ? '异动强度' : categoryTab === 'opinion' ? '观点数' : '事件重要程度'} · 颜色 ≠ 股价涨跌</span>
        </div>
      </div>

      {/* Right: Collapsible Intelligence Sidebar (~25%) */}
      {!sidebarCollapsed && (
        <aside className="lg:w-[25%] min-w-[270px] terminal-panel p-2.5 flex flex-col max-h-[620px]">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)] shrink-0">
            {selectedStockObj ? (
              <div className="flex items-center justify-between w-full gap-1 min-w-0">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate">
                    {selectedStockObj.name} <span className="font-mono-num text-[11px] text-[var(--text-muted)]">{selectedStockObj.symbol}</span>
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    窗口内共 {sidebarEvents.length} 条相关事件
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(selectedStockObj.symbol)}
                    className="px-1.5 py-0.5 rounded bg-[var(--accent)] text-white text-[10.5px] font-medium cursor-pointer flex items-center gap-0.5"
                  >
                    <span>详情</span>
                    <ArrowRight className="w-2.5 h-2.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSymbol(null)}
                    className="px-1.5 py-0.5 rounded border border-[var(--border-subtle)] text-[10.5px] text-[var(--text-secondary)] cursor-pointer"
                  >
                    返回
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] w-full">
                {(
                  [
                    ['latest', '最新事件'],
                    ['important', '重要事件'],
                    ['holding', '持仓事件'],
                  ] as [TodaySidebarFilter, string][]
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setSidebarTab(k)}
                    className={`flex-1 py-1 text-[11px] rounded-sm cursor-pointer ${
                      sidebarTab === k
                        ? 'bg-[var(--bg-panel)] text-[var(--accent)] font-medium border border-[var(--border-strong)]'
                        : 'text-[var(--text-secondary)] border border-transparent'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)] mt-1 pr-0.5">
            {sidebarEvents.length === 0 ? (
              <div className="py-10 text-center text-[11.5px] text-[var(--text-muted)]">
                暂无匹配事件
              </div>
            ) : (
              sidebarEvents.map((ev) => (
                <div key={ev.id} className="py-2 space-y-1">
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="px-1 rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] shrink-0">
                        {SOURCE_LABELS[ev.sourceType]}
                      </span>
                      <span className={`font-medium shrink-0 ${getDirTextColor(ev.direction)}`}>
                        {getDirLabel(ev.direction)}
                      </span>
                    </div>
                    <span className="font-mono-num text-[var(--text-muted)] shrink-0">
                      {fmtRelativeTime(ev.effectiveTimeIso)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => ev.symbols[0] && onOpenDetail(ev.symbols[0])}
                    className="text-left w-full group cursor-pointer"
                  >
                    <p className="text-[12px] font-medium text-[var(--text-primary)] leading-snug group-hover:text-[var(--accent)] line-clamp-2">
                      {ev.title}
                    </p>
                  </button>

                  {ev.txOrReportDate && (
                    <div className="text-[10px] text-[var(--sig-warn)] font-mono-num">{ev.txOrReportDate}</div>
                  )}

                  {ev.sourceType === 'investor' && ev.claimType && (
                    <div className="text-[10px] text-[var(--accent)]">
                      {ev.claimType === 'filed_buy'
                        ? '文件证实买入'
                        : ev.claimType === 'self_reported_buy'
                          ? '自述买入（未经证实）'
                          : '公开观点（非持仓证实）'}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-1 text-[10.5px]">
                    <div className="flex flex-wrap gap-1 min-w-0">
                      {ev.symbols.slice(0, 3).map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => onOpenDetail(sym)}
                          className="font-mono-num text-[10px] text-[var(--accent)] hover:underline cursor-pointer"
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                    <span className="font-mono-num font-semibold text-[var(--text-primary)] shrink-0">
                      {ev.deltaHighlight}
                    </span>
                  </div>
                </div>
              ))
            )}

            {unmappedEvents.length > 0 && !selectedSymbol && (
              <div className="pt-2 text-[10.5px] text-[var(--text-muted)]">
                另含 {unmappedEvents.length} 条宏观/行业级事件（不强行映射个股）
              </div>
            )}
          </div>

          {categoryTab === 'opinion' && (
            <div className="mt-2 pt-1.5 border-t border-[var(--border-subtle)] text-[10px] text-[var(--sig-warn)]">
              X API 未接入（Mock 摘录），严格区分观点、自述买入与披露证实买入。
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
