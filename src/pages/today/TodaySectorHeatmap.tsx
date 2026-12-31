import { useMemo, useState } from 'react';
import { ArrowRight, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type {
  TodayCategoryTab,
  TodayEvent,
  TodaySidebarFilter,
} from '../../types/investment';
import { fmtPct, fmtPp, getDirectionColorClass } from '../../utils/calculations';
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

function getSemanticBg(
  node: TodayAggregatedStockNode,
  conv: 'green_up' | 'red_up',
  isDark: boolean,
): string {
  if (node.direction === 'pending') {
    return isDark ? 'rgba(217, 164, 65, 0.42)' : 'rgba(217, 164, 65, 0.34)';
  }
  if (node.direction === 'neutral') {
    return isDark ? '#252C36' : '#DCE2EA';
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

function shortTicker(sym: string): string {
  return sym.replace(/\.(SH|SZ|HK)$/i, '');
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

  const [tradeMetric, setTradeMetric] = useState<'volumeRatio' | 'turnover' | 'relStrength'>('volumeRatio');
  const [bizMetric, setBizMetric] = useState<'importance' | 'count'>('importance');
  const [expMetric, setExpMetric] = useState<'epsRevision' | 'tamRevision' | 'irrDelta' | 'divergence'>('epsRevision');
  const [chipsSub, setChipsSub] = useState<'all' | '13f' | 'form4' | 'unlock' | 'buyback'>('all');
  const [opinionGroup, setOpinionGroup] = useState<'sector' | 'theme'>('sector');
  const [hoverInfo, setHoverInfo] = useState<{ node: TodayAggregatedStockNode; x: number; y: number } | null>(null);

  const allStocks = useMemo(() => dataService.getStocks('ALL'), []);
  const holdingSymbols = useMemo(
    () => new Set(allStocks.filter((s) => s.currentWeightPct > 0).map((s) => s.symbol)),
    [allStocks],
  );

  const activeEvents = useMemo(() => {
    if (categoryTab !== 'chips' || chipsSub === 'all') return events;
    if (chipsSub === '13f') return events.filter((e) => e.sourceType === '13f');
    if (chipsSub === 'form4') return events.filter((e) => e.sourceType === 'form4');
    if (chipsSub === 'unlock') return events.filter((e) => e.filingType === 'unlock');
    return events.filter((e) => e.filingType === 'buyback' || e.filingType === 'issuance' || e.filingType === 'reduction');
  }, [events, categoryTab, chipsSub]);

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

  const sectorRects = useMemo(
    () => squarifyTreemap(groups.map((g) => ({ item: g, value: g.totalWeight })), 0, 0, 100, 100),
    [groups],
  );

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

  // Viewport-safe hover popover positioning
  const popW = 280;
  const popH = 220;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const popLeft = hoverInfo
    ? hoverInfo.x + 18 + popW > vw - 16
      ? Math.max(12, hoverInfo.x - popW - 14)
      : hoverInfo.x + 18
    : 0;
  const popTop = hoverInfo
    ? Math.max(52, Math.min(vh - popH - 16, hoverInfo.y - 16))
    : 0;

  // Dynamic hover rows tailored to active categoryTab
  const hoverRows = useMemo(() => {
    if (!hoverInfo) return [];
    const { node } = hoverInfo;
    const s = node.stock;
    const irrDelta = node.primary.irrDeltaPp ?? s.expectedIRR - s.prevIRR7D;
    if (categoryTab === 'trade') {
      return [
        { k: '放量倍数', v: `${(node.primary.volumeRatio ?? s.volumeRatio).toFixed(1)}x`, cls: (node.primary.volumeRatio ?? s.volumeRatio) >= 2 ? 'text-[var(--sig-warn)]' : '' },
        { k: '涨跌幅', v: `${s.priceChange1D >= 0 ? '+' : ''}${s.priceChange1D.toFixed(1)}%`, cls: getDirectionColorClass(s.priceChange1D, conv) },
        { k: 'MA20偏离', v: `${s.ma20DiffPct >= 0 ? '+' : ''}${s.ma20DiffPct.toFixed(1)}%`, cls: '' },
        { k: '预期IRR', v: fmtPct(s.expectedIRR, 1), cls: '' },
      ];
    }
    if (categoryTab === 'chips') {
      return [
        { k: '类型', v: SOURCE_LABELS[node.primary.sourceType], cls: '' },
        { k: '影响方向', v: getDirLabel(node.direction), cls: getDirTextColor(node.direction) },
        { k: '机构季度变动', v: `${s.instDeltaQtrPp > 0 ? '+' : ''}${s.instDeltaQtrPp.toFixed(1)}pp`, cls: getDirectionColorClass(s.instDeltaQtrPp, conv) },
        { k: '日期说明', v: node.primary.txOrReportDate ?? '披露当日', cls: 'text-[var(--sig-warn)]' },
      ];
    }
    return [
      { k: '预期IRR', v: fmtPct(s.expectedIRR, 1), delta: fmtPp(irrDelta, 1), cls: getDirectionColorClass(irrDelta, conv) },
      { k: '盈利预期', v: fmtPct(s.epsRevision30D, 1, true), cls: getDirectionColorClass(s.epsRevision30D, conv) },
      { k: '前瞻PEG', v: s.forwardPEG !== null ? s.forwardPEG.toFixed(2) : '—', cls: '' },
      { k: '成交量', v: `${s.volumeRatio.toFixed(1)}倍`, cls: s.volumeRatio >= 2 ? 'text-[var(--sig-warn)]' : '' },
    ];
  }, [hoverInfo, categoryTab, conv]);

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-stretch">
      {/* Left: Borderless Continuous Finviz-style Market Map */}
      <div className={`flex flex-col min-w-0 ${sidebarCollapsed ? 'flex-1' : 'lg:w-[75%]'}`}>
        {/* Contextual sub-switches (only rendered when needed) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[11.5px]">
          <div className="flex flex-wrap items-center gap-3">
            {sectorFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSectorFilter('ALL')}
                className="text-[var(--accent)] cursor-pointer hover:underline"
              >
                {sectorFilter} ×
              </button>
            )}

            {categoryTab === 'trade' && (
              <div className="flex items-center gap-3">
                {(
                  [
                    ['volumeRatio', '放量'],
                    ['turnover', '成交额'],
                    ['relStrength', '强弱'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTradeMetric(k)}
                    className={`cursor-pointer ${tradeMetric === k ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            {categoryTab === 'business' && (
              <div className="flex items-center gap-3">
                {(
                  [
                    ['importance', '重要度'],
                    ['count', '事件数'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setBizMetric(k)}
                    className={`cursor-pointer ${bizMetric === k ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            {categoryTab === 'expectation' && (
              <div className="flex items-center gap-3">
                {(
                  [
                    ['epsRevision', '盈利修正'],
                    ['tamRevision', 'TAM'],
                    ['irrDelta', 'IRR变化'],
                    ['divergence', '预期背离'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setExpMetric(k)}
                    className={`cursor-pointer ${expMetric === k ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            {categoryTab === 'chips' && (
              <div className="flex items-center gap-3">
                {(
                  [
                    ['all', '全部'],
                    ['13f', '13F'],
                    ['form4', '内部人'],
                    ['unlock', '解禁'],
                    ['buyback', '回购增发'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setChipsSub(k)}
                    className={`cursor-pointer ${chipsSub === k ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                  >
                    {lbl}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setEmpty13FDemo(!empty13FDemo)}
                  className={`cursor-pointer text-[11px] ${empty13FDemo ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                >
                  {empty13FDemo ? '恢复13F' : '模拟无13F'}
                </button>
              </div>
            )}

            {categoryTab === 'opinion' && (
              <div className="flex items-center gap-3">
                {(
                  [
                    ['sector', '按行业'],
                    ['theme', '按主题'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setOpinionGroup(k)}
                    className={`cursor-pointer ${opinionGroup === k ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? '展开事件栏' : '收起事件栏'}
            title={sidebarCollapsed ? '展开事件栏' : '全屏热力图'}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer p-0.5"
          >
            {sidebarCollapsed ? <PanelRightOpen className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Continuous Borderless Treemap */}
        <div
          className="relative w-full min-h-[540px] h-[calc(100vh-205px)] max-h-[700px] select-none"
          onMouseLeave={() => setHoverInfo(null)}
        >
          {sectorRects.length === 0 ? (
            <div className="h-full min-h-[420px] flex items-center justify-center text-[13px] text-[var(--text-muted)]">
              暂无数据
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
              const showSectorLabel = sr.w >= 9 && sr.h >= 11;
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
                  className="absolute p-[2px] flex flex-col"
                >
                  {showSectorLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSymbol(null);
                        setSectorFilter(sectorFilter === g.sector ? 'ALL' : g.sector);
                      }}
                      className={`h-[17px] px-0.5 flex items-center text-[10px] truncate shrink-0 cursor-pointer transition-colors ${
                        isSectorSelected
                          ? 'text-[var(--accent)] font-medium'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="truncate">{g.sector}</span>
                    </button>
                  )}

                  <div className="relative flex-1 min-h-0">
                    {stockRects.map((stR) => {
                      const n = stR.item;
                      const bg = getSemanticBg(n, conv, isDark);
                      const isHold = n.stock.currentWeightPct > 0;
                      const isWatch = watchlist.includes(n.symbol);
                      const isSel = selectedSymbol === n.symbol;

                      // Strict adaptive density per design spec:
                      // XL: name + 1 key delta | L: name | M: ticker | S/XS: color only
                      const tileW = (sr.w * stR.w) / 100;
                      const tileH = (sr.h * stR.h) / 100;
                      const pctArea = (tileW * tileH) / 100;
                      const tier =
                        pctArea >= 6.5 && tileW >= 14 && tileH >= 16
                          ? 'xl'
                          : pctArea >= 2.8 && tileW >= 9 && tileH >= 11
                            ? 'lg'
                            : pctArea >= 1.0 && tileW >= 5.5 && tileH >= 7
                              ? 'md'
                              : 'sm';

                      return (
                        <button
                          key={n.symbol}
                          type="button"
                          onClick={() => {
                            setSelectedSymbol(selectedSymbol === n.symbol ? null : n.symbol);
                            markEventsRead(n.events.map((e) => e.id));
                          }}
                          onDoubleClick={() => onOpenDetail(n.symbol)}
                          onMouseEnter={(e) => setHoverInfo({ node: n, x: e.clientX, y: e.clientY })}
                          onMouseMove={(e) => setHoverInfo({ node: n, x: e.clientX, y: e.clientY })}
                          onFocus={(e) => {
                            const r = e.currentTarget.getBoundingClientRect();
                            setHoverInfo({ node: n, x: r.left + r.width / 2, y: r.top + r.height / 2 });
                          }}
                          onBlur={() => setHoverInfo(null)}
                          style={{
                            left: `${stR.x}%`,
                            top: `${stR.y}%`,
                            width: `${stR.w}%`,
                            height: `${stR.h}%`,
                          }}
                          aria-label={`${n.name} ${n.symbol}`}
                          className="absolute p-[0.75px] focus:outline-none group cursor-pointer"
                        >
                          <div
                            style={{ backgroundColor: bg }}
                            className={`relative w-full h-full flex flex-col items-center justify-center text-center overflow-hidden transition-all duration-100 group-hover:brightness-115 ${
                              isSel ? 'brightness-120 ring-1 ring-inset ring-white/90' : ''
                            }`}
                          >
                            {/* Minimal freshness dot (top-right, no text badge) */}
                            {n.isNew15m && tier !== 'sm' && (
                              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-white/90" />
                            )}

                            {/* Quiet bottom accent bar for holding / watchlist */}
                            {(isHold || isWatch) && (
                              <span
                                className={`absolute left-0 right-0 bottom-0 h-[2px] ${
                                  isHold ? 'bg-[var(--accent)]/90' : 'bg-[var(--sig-warn)]/80'
                                }`}
                              />
                            )}

                            {tier === 'xl' && (
                              <>
                                <span
                                  className={`text-[13.5px] font-medium leading-tight truncate max-w-[90%] ${
                                    isDark ? 'text-white/95' : 'text-[#0F172A]'
                                  }`}
                                >
                                  {n.name}
                                </span>
                                <span
                                  className={`font-mono-num text-[11px] mt-1 truncate max-w-[90%] ${
                                    isDark ? 'text-white/80' : 'text-[#0F172A]/80'
                                  }`}
                                >
                                  {n.displayDelta}
                                </span>
                              </>
                            )}

                            {tier === 'lg' && (
                              <span
                                className={`text-[11.5px] font-medium leading-tight truncate max-w-[90%] ${
                                  isDark ? 'text-white/92' : 'text-[#0F172A]'
                                }`}
                              >
                                {n.name}
                              </span>
                            )}

                            {tier === 'md' && (
                              <span
                                className={`font-mono-num text-[10px] leading-tight truncate max-w-[90%] ${
                                  isDark ? 'text-white/85' : 'text-[#0F172A]/85'
                                }`}
                              >
                                {shortTicker(n.symbol)}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Minimal Single-Line Color Key */}
        <div className="flex items-center justify-between pt-2 text-[10.5px] text-[var(--text-muted)]">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 bg-[#2EB88A]" /> 正向
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 bg-[#E0636B]" /> 负向
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 bg-[#3A4350]" /> 中性
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 bg-[#D9A441]/65" /> 待确认
            </span>
          </div>
          <span className="hidden sm:inline">面积 · 重要度</span>
        </div>
      </div>

      {/* Right: Quiet Borderless Event Stream */}
      {!sidebarCollapsed && (
        <aside className="lg:w-[25%] min-w-[256px] flex flex-col max-h-[calc(100vh-175px)]">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)] shrink-0">
            {selectedStockObj ? (
              <div className="flex items-center justify-between w-full gap-2 min-w-0">
                <div className="text-[12.5px] font-medium text-[var(--text-primary)] truncate">
                  {selectedStockObj.name}
                  <span className="ml-1.5 font-mono-num text-[11px] font-normal text-[var(--text-muted)]">
                    {shortTicker(selectedStockObj.symbol)}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 text-[11.5px]">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(selectedStockObj.symbol)}
                    className="text-[var(--accent)] hover:underline cursor-pointer inline-flex items-center gap-0.5"
                  >
                    <span>详情</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSymbol(null)}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    返回
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4 text-[12px]">
                {(
                  [
                    ['latest', '最新'],
                    ['important', '重要'],
                    ['holding', '持仓'],
                  ] as [TodaySidebarFilter, string][]
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setSidebarTab(k)}
                    className={`cursor-pointer transition-colors ${
                      sidebarTab === k
                        ? 'text-[var(--text-primary)] font-medium'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)] pr-1">
            {sidebarEvents.length === 0 ? (
              <div className="py-12 text-center text-[12px] text-[var(--text-muted)]">暂无数据</div>
            ) : (
              sidebarEvents.map((ev) => (
                <div key={ev.id} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)]">
                    <span className="flex items-center gap-1.5 min-w-0 truncate">
                      <span>{SOURCE_LABELS[ev.sourceType]}</span>
                      <span className={getDirTextColor(ev.direction)}>{getDirLabel(ev.direction)}</span>
                    </span>
                    <span className="font-mono-num shrink-0">{fmtRelativeTime(ev.effectiveTimeIso)}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => ev.symbols[0] && onOpenDetail(ev.symbols[0])}
                    className="text-left w-full group cursor-pointer"
                  >
                    <p className="text-[12.5px] text-[var(--text-primary)] leading-snug group-hover:text-[var(--accent)] line-clamp-2 transition-colors">
                      {ev.title}
                    </p>
                  </button>

                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                    <div className="flex items-center gap-2 min-w-0 truncate">
                      {ev.symbols.slice(0, 2).map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => onOpenDetail(sym)}
                          className="font-mono-num text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          {shortTicker(sym)}
                        </button>
                      ))}
                    </div>
                    <span className={`font-mono-num shrink-0 ${getDirTextColor(ev.direction)}`}>
                      {ev.deltaHighlight}
                    </span>
                  </div>
                </div>
              ))
            )}

            {unmappedEvents.length > 0 && !selectedSymbol && (
              <div className="py-2.5 text-[11px] text-[var(--text-muted)]">
                另含 {unmappedEvents.length} 条行业级事件
              </div>
            )}
          </div>

          {categoryTab === 'opinion' && (
            <div className="pt-2 text-[10.5px] text-[var(--sig-warn)]">
              X 未接入 · Mock 摘录
            </div>
          )}
        </aside>
      )}

      {/* Dynamic Floating Hover Card (Layer 2 on demand) */}
      {hoverInfo && (
        <div
          role="tooltip"
          style={{
            left: `${popLeft}px`,
            top: `${popTop}px`,
            width: `${popW}px`,
            boxShadow: 'var(--shadow-popover)',
          }}
          className="fixed z-50 pointer-events-none terminal-elevated p-3 space-y-2.5 text-[11.5px]"
        >
          <div className="flex items-baseline justify-between gap-2">
            <div className="min-w-0 truncate">
              <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                {shortTicker(hoverInfo.node.symbol)}
              </span>
              <span className="ml-1.5 text-[var(--text-secondary)]">{hoverInfo.node.name}</span>
            </div>
            <span className={`text-[10.5px] shrink-0 ${getDirTextColor(hoverInfo.node.direction)}`}>
              {getDirLabel(hoverInfo.node.direction)}
            </span>
          </div>

          <div className="space-y-1 font-mono-num">
            {hoverRows.map((row) => (
              <div key={row.k} className="flex items-center justify-between gap-2">
                <span className="font-sans text-[var(--text-muted)]">{row.k}</span>
                <span className={`tabular-nums ${row.cls || 'text-[var(--text-primary)]'}`}>
                  {row.v}
                  {'delta' in row && row.delta && (
                    <span className="ml-1.5 opacity-85">{row.delta}</span>
                  )}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
            <p className="text-[11.5px] text-[var(--text-primary)] leading-snug line-clamp-2">
              {hoverInfo.node.primary.title}
            </p>
            <p className="text-[10.5px] text-[var(--text-muted)] font-mono-num">
              {fmtRelativeTime(hoverInfo.node.latestTimeIso)}更新 · {hoverInfo.node.eventCount} 条事件
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
