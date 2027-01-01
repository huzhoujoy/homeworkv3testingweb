import { useMemo, useRef, useState } from 'react';
import { ArrowRight, PanelRightClose, PanelRightOpen } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { EChartBox, getChartPalette } from '../../components/common/EChartBox';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type {
  TodayCategoryTab,
  TodayEvent,
  TodaySidebarFilter,
} from '../../types/investment';
import { fmtPct, fmtPp, getDirectionColorClass } from '../../utils/calculations';
import { getContrastTextColors, getPulseColor, getTreemapHeatColor, squarifyTreemap } from '../../utils/pulse';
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

function getBarSemanticColor(
  node: TodayAggregatedStockNode,
  conv: 'green_up' | 'red_up',
  isDark: boolean,
): string {
  if (node.direction === 'pending') return isDark ? 'rgba(217, 164, 65, 0.55)' : 'rgba(217, 164, 65, 0.5)';
  if (node.direction === 'neutral') return isDark ? '#3A4452' : '#CBD5E1';
  return getPulseColor(node.directionScore, conv, isDark, false);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

interface TilePresentation {
  text: string;
  colorScore: number;
  intensity: number;
}

function computeTilePresentation(
  node: TodayAggregatedStockNode,
  categoryTab: TodayCategoryTab,
  tradeMetric: 'volumeRatio' | 'turnover' | 'relStrength',
  expMetric: 'epsRevision' | 'tamRevision' | 'irrDelta' | 'divergence',
  colorMetric: TodayHeatmapMetric,
  sharedPrimaryCount: number,
): TilePresentation {
  const dirSign = node.direction === 'positive' ? 1 : node.direction === 'negative' ? -1 : 0;
  const epsPres = (): TilePresentation => {
    const val = node.events.find((e) => typeof e.epsRevisionPct === 'number')?.epsRevisionPct ?? node.stock.epsRevision7D;
    return {
      text: `EPS ${val >= 0 ? '+' : ''}${val.toFixed(1)}%`,
      colorScore: Math.abs(val) < 0.15 ? 0 : Math.sign(val) * 60,
      intensity: Math.abs(val) < 0.15 ? 0 : clamp01(Math.abs(val) / 6),
    };
  };

  if (categoryTab === 'trade') {
    if (tradeMetric === 'volumeRatio') {
      const vr = Math.max(...node.events.map((e) => e.volumeRatio ?? node.stock.volumeRatio));
      return { text: `${vr.toFixed(1)}x`, colorScore: dirSign * 60, intensity: clamp01((vr - 1) / 2.8) };
    }
    if (tradeMetric === 'turnover') {
      const tc = node.stock.turnoverChangePct;
      return {
        text: `成交 ${tc >= 0 ? '+' : ''}${tc.toFixed(0)}%`,
        colorScore: Math.sign(tc) * 60,
        intensity: clamp01(Math.abs(tc) / 55),
      };
    }
    const rs = node.events.find((e) => typeof e.relStrengthPct === 'number')?.relStrengthPct ?? node.stock.relStrengthSectorPct;
    return {
      text: `强弱 ${rs >= 0 ? '+' : ''}${rs.toFixed(1)}%`,
      colorScore: Math.sign(rs || dirSign) * 60,
      intensity: clamp01(Math.abs(rs) / 15),
    };
  }

  if (categoryTab === 'expectation') {
    if (expMetric === 'epsRevision') return epsPres();
    if (expMetric === 'tamRevision') {
      const tamEv = node.events.find((e) => e.deltaHighlight?.includes('TAM'));
      return tamEv
        ? { text: tamEv.deltaHighlight, colorScore: dirSign * 60, intensity: clamp01(node.importanceMax / 100) }
        : { text: `重要度 ${node.importanceMax}`, colorScore: 0, intensity: 0 };
    }
    if (expMetric === 'irrDelta') {
      const irr = node.events.find((e) => typeof e.irrDeltaPp === 'number')?.irrDeltaPp ?? node.irrDeltaPp;
      if (irr === null || irr === undefined) return { text: node.displayDelta, colorScore: 0, intensity: 0 };
      return {
        text: `IRR ${irr >= 0 ? '+' : ''}${irr.toFixed(1)}pp`,
        colorScore: Math.sign(irr) * 60,
        intensity: clamp01(Math.abs(irr) / 3.5),
      };
    }
    return { text: node.displayDelta, colorScore: node.directionScore, intensity: 0.5 };
  }

  if (colorMetric === 'epsRevision') return epsPres();

  // Importance-colored tabs: avoid repeating identical headline tags on many tiles
  let text = node.displayDelta;
  if (sharedPrimaryCount >= 3) {
    const specific = node.events.find((e) => e.symbols.length === 1 && e.deltaHighlight);
    text = specific?.deltaHighlight ?? `价${node.stock.priceChange1D >= 0 ? '+' : ''}${node.stock.priceChange1D.toFixed(1)}%`;
  }
  return {
    text,
    colorScore: dirSign * 60,
    intensity: clamp01((node.importanceMax - 35) / 75),
  };
}

function getTreemapTileBg(
  node: TodayAggregatedStockNode,
  pres: TilePresentation,
  conv: 'green_up' | 'red_up',
  isDark: boolean,
): string {
  if (node.direction === 'pending') {
    return getTreemapHeatColor(10, 0.5, conv, isDark, true);
  }
  return getTreemapHeatColor(pres.colorScore, pres.intensity, conv, isDark);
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

  const asideRef = useRef<HTMLElement | null>(null);
  const sharedPrimaryCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const g of groups) {
      for (const n of g.nodes) m.set(n.primary.id, (m.get(n.primary.id) ?? 0) + 1);
    }
    return m;
  }, [groups]);
  const tilePresMap = useMemo(() => {
    const m = new Map<string, TilePresentation>();
    for (const g of groups) {
      for (const n of g.nodes) {
        m.set(n.symbol, computeTilePresentation(n, categoryTab, tradeMetric, expMetric, colorMetric, sharedPrimaryCounts.get(n.primary.id) ?? 1));
      }
    }
    return m;
  }, [groups, categoryTab, tradeMetric, expMetric, colorMetric, sharedPrimaryCounts]);
  const areaCaption =
    weightMetric === 'count'
      ? '面积 · 事件数'
      : weightMetric === 'turnover'
        ? '面积 · 成交额变化'
        : weightMetric === 'relStrength'
          ? '面积 · 相对强弱'
          : weightMetric === 'volumeRatio'
            ? '面积 · 放量倍数'
            : weightMetric === 'tamRevision'
              ? '面积 · TAM修正权重'
              : '面积 · 重要度';

  const handleSelectSymbolFromMap = (sym: string) => {
    const next = selectedSymbol === sym ? null : sym;
    setSelectedSymbol(next);
    if (next && typeof window !== 'undefined' && window.innerWidth < 768) {
      setTimeout(() => asideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
    }
  };

  const sectorRects = useMemo(
    () => squarifyTreemap(groups.map((g) => ({ item: g, value: g.totalWeight })), 0, 0, 100, 100),
    [groups],
  );

  // Trade tab + 放量 metric renders as a sorted bar chart instead of treemap
  const isVolumeBar = categoryTab === 'trade' && tradeMetric === 'volumeRatio';
  const volumeBarItems = useMemo(() => {
    if (!isVolumeBar) return [];
    return groups
      .flatMap((g) => g.nodes)
      .map((node) => {
        const vr = Math.max(...node.events.map((e) => e.volumeRatio ?? node.stock.volumeRatio));
        return { node, vr: Number.isFinite(vr) && vr > 0 ? vr : 1 };
      })
      .sort((a, b) => b.vr - a.vr);
  }, [groups, isVolumeBar]);

  const volumeBarOption = useMemo<EChartsOption>(() => {
    const pal = getChartPalette(isDark ? 'dark' : 'light');
    return {
      grid: { left: 52, right: 24, top: 46, bottom: 56, containLabel: false },
      tooltip: {
        trigger: 'item',
        backgroundColor: pal.panel,
        borderColor: pal.border,
        textStyle: { color: pal.text, fontSize: 12 },
        extraCssText: 'box-shadow: var(--shadow-popover); border-radius: 8px; padding: 10px 12px;',
        formatter: (params: unknown) => {
          const sym = (params as { data?: { stockSymbol?: string } })?.data?.stockSymbol;
          const item = volumeBarItems.find((it) => it.node.symbol === sym);
          if (!item) return '';
          const { node, vr } = item;
          const s = node.stock;
          const pxColor = s.priceChange1D >= 0 ? pal.green : pal.red;
          const row = (k: string, v: string, color = pal.text) =>
            `<div style="display:flex;justify-content:space-between;gap:20px;line-height:1.8"><span style="color:${pal.secondary}">${k}</span><span style="font-family:'IBM Plex Mono',monospace;color:${color}">${v}</span></div>`;
          return (
            `<div style="font-weight:600;margin-bottom:4px;color:${pal.text}">${node.name} <span style="font-weight:400;font-family:'IBM Plex Mono',monospace;color:${pal.muted};font-size:11px">${shortTicker(node.symbol)}</span></div>` +
            row('放量倍数', `${vr.toFixed(1)}x`, vr >= 2 ? pal.warn : pal.text) +
            row('涨跌幅', `${s.priceChange1D >= 0 ? '+' : ''}${s.priceChange1D.toFixed(1)}%`, pxColor) +
            row('MA20偏离', `${s.ma20DiffPct >= 0 ? '+' : ''}${s.ma20DiffPct.toFixed(1)}%`) +
            row('预期IRR', `${s.expectedIRR.toFixed(1)}%`) +
            `<div style="margin-top:6px;padding-top:6px;border-top:1px solid ${pal.border};max-width:250px;line-height:1.5;font-size:11px;color:${pal.secondary}">${node.primary.title}</div>`
          );
        },
      },
      xAxis: {
        type: 'category',
        data: volumeBarItems.map((it) => `${it.node.name}\n${shortTicker(it.node.symbol)}`),
        axisLine: { lineStyle: { color: pal.border } },
        axisTick: { show: false },
        axisLabel: {
          interval: 0,
          color: pal.secondary,
          fontSize: 11,
          lineHeight: 17,
          formatter: (val: string) => {
            const [name, sym] = val.split('\n');
            return `{name|${name}}\n{sym|${sym}}`;
          },
          rich: {
            name: { color: pal.text, fontSize: 11.5, fontWeight: 500, lineHeight: 20 },
            sym: { color: pal.muted, fontSize: 10, fontFamily: 'IBM Plex Mono, monospace', lineHeight: 15 },
          },
        },
      },
      yAxis: {
        type: 'value',
        name: '放量倍数',
        nameTextStyle: { color: pal.muted, fontSize: 11, padding: [0, 0, 0, -34] },
        min: 0,
        max: (val: { max: number }) => Math.max(2, Math.ceil(val.max * 1.18 * 10) / 10),
        axisLabel: {
          color: pal.muted,
          fontSize: 11,
          fontFamily: 'IBM Plex Mono, monospace',
          formatter: (v: number) => `${v}x`,
        },
        splitLine: { lineStyle: { color: pal.splitLine } },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 64,
          barCategoryGap: '38%',
          itemStyle: { borderRadius: [4, 4, 0, 0] },
          label: {
            show: true,
            position: 'top',
            formatter: (p: unknown) => `${((p as { value?: number }).value ?? 0).toFixed(1)}x`,
            color: pal.text,
            fontFamily: 'IBM Plex Mono, monospace',
            fontSize: 12,
            fontWeight: 600,
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: pal.secondary, type: 'dashed', width: 1, opacity: 0.65 },
            label: { formatter: '常态 1.0x', position: 'insideEndTop', color: pal.muted, fontSize: 10 },
            data: [{ yAxis: 1 }],
          },
          data: volumeBarItems.map(({ node, vr }) => {
            const isSel = selectedSymbol === node.symbol;
            const dimmed = selectedSymbol !== null && !isSel;
            return {
              value: Number(vr.toFixed(2)),
              stockSymbol: node.symbol,
              itemStyle: {
                color: getBarSemanticColor(node, conv, isDark),
                opacity: dimmed ? 0.38 : 0.92,
                borderColor: isSel ? pal.accent : 'transparent',
                borderWidth: isSel ? 2 : 0,
              },
            };
          }),
        },
      ],
    };
  }, [volumeBarItems, isDark, conv, selectedSymbol]);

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
    <div className="flex flex-col md:flex-row gap-5 items-stretch">
      {/* Left: Borderless Continuous Finviz-style Market Map */}
      <div className={`flex flex-col min-w-0 ${sidebarCollapsed ? 'flex-1' : 'md:w-[68%]'}`}>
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
                    onClick={() => {
                      setTradeMetric(k);
                      setHoverInfo(null);
                    }}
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

        {/* Trade Volume Bar Chart OR Continuous Borderless Treemap */}
        {isVolumeBar ? (
          <div className="relative w-full min-h-[540px] h-[calc(100vh-205px)] max-h-[700px] flex flex-col">
            {volumeBarItems.length === 0 ? (
              <div className="h-full min-h-[420px] flex items-center justify-center text-[13px] text-[var(--text-muted)]">
                暂无数据
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pb-1 shrink-0">
                  <span>按放量倍数降序 · 柱色代表当日涨跌方向 · 点击柱体联动右侧事件</span>
                  {selectedSymbol && (
                    <button
                      type="button"
                      onClick={() => setSelectedSymbol(null)}
                      className="text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      清除选中 ×
                    </button>
                  )}
                </div>
                <div className="flex-1 min-h-0 flex items-center">
                  <EChartBox
                    option={volumeBarOption}
                    height="100%"
                    testId="today-trade-volume-bar"
                    onChartClick={(p: unknown) => {
                      const sym = (p as { data?: { stockSymbol?: string } })?.data?.stockSymbol;
                      if (!sym) return;
                      const item = volumeBarItems.find((it) => it.node.symbol === sym);
                      setSelectedSymbol(selectedSymbol === sym ? null : sym);
                      if (selectedSymbol !== sym && typeof window !== 'undefined' && window.innerWidth < 768) {
                        setTimeout(() => asideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
                      }
                      if (item) markEventsRead(item.node.events.map((e) => e.id));
                    }}
                  />
                </div>
              </>
            )}
          </div>
        ) : (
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
                      const pres = tilePresMap.get(n.symbol) ?? { text: n.displayDelta, colorScore: 0, intensity: 0 };
                      const bg = getTreemapTileBg(n, pres, conv, isDark);
                      const textCol = getContrastTextColors(bg, isDark);
                      const isHold = n.stock.currentWeightPct > 0;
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
                            handleSelectSymbolFromMap(n.symbol);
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
                              <span
                                className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: textCol.primary, opacity: 0.85 }}
                              />
                            )}

                            {/* Quiet bottom accent bar for holding */}
                            {isHold && (
                              <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[var(--accent)]" />
                            )}

                            {tier === 'xl' && (
                              <>
                                <span
                                  className="text-[13px] font-medium leading-tight truncate max-w-[90%]"
                                  style={{ color: textCol.primary }}
                                >
                                  {n.name.length <= 9 ? n.name : shortTicker(n.symbol)}
                                </span>
                                <span
                                  className="font-mono-num text-[11px] mt-1 truncate max-w-[92%]"
                                  style={{ color: textCol.secondary }}
                                >
                                  {pres.text}
                                </span>
                              </>
                            )}

                            {tier === 'lg' && (
                              <span
                                className="text-[11.5px] font-medium leading-tight truncate max-w-[90%]"
                                style={{ color: textCol.primary }}
                              >
                                {n.name.length <= 9 ? n.name : shortTicker(n.symbol)}
                              </span>
                            )}

                            {tier === 'md' && (
                              <span
                                className={`text-[10px] leading-tight truncate max-w-[92%] ${n.market === 'US' ? 'font-mono-num' : ''}`}
                                style={{ color: textCol.primary }}
                              >
                                {n.market === 'CN' ? n.name.slice(0, 3) : shortTicker(n.symbol)}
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
        )}

        {/* Color Key matching the actual tile ramp */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[10.5px] text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <span className="mr-0.5">正向</span>
              {[0.2, 0.55, 0.95].map((t, idx) => (
                <span
                  key={`pos-${idx}`}
                  className="w-3 h-2.5 rounded-[1px]"
                  style={{ backgroundColor: getTreemapHeatColor(60, t, conv, isDark) }}
                />
              ))}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="mr-0.5">负向</span>
              {[0.2, 0.55, 0.95].map((t, idx) => (
                <span
                  key={`neg-${idx}`}
                  className="w-3 h-2.5 rounded-[1px]"
                  style={{ backgroundColor: getTreemapHeatColor(-60, t, conv, isDark) }}
                />
              ))}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-[1px]"
                style={{ backgroundColor: getTreemapHeatColor(0, 0, conv, isDark) }}
              />
              中性
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-[1px]"
                style={{ backgroundColor: getTreemapHeatColor(10, 0.5, conv, isDark, true) }}
              />
              待确认
            </span>
            {!isVolumeBar && <span className="hidden xl:inline text-[10px]">浅色=弱信号 · 深色=强信号</span>}
          </div>
          <span className="hidden sm:inline">{isVolumeBar ? '柱高 · 放量倍数' : areaCaption}</span>
        </div>
      </div>

      {/* Right: Quiet Borderless Event Stream */}
      {!sidebarCollapsed && (
        <aside
          ref={asideRef}
          data-testid="today-event-stream"
          className="md:w-[32%] md:min-w-[256px] flex flex-col max-h-[calc(100vh-175px)]"
        >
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
                <div key={ev.id} className="py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)]">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate">{SOURCE_LABELS[ev.sourceType]}</span>
                      <span
                        className={`px-1.5 py-[0.5px] rounded text-[10px] leading-4 shrink-0 ${getDirTextColor(ev.direction)}`}
                        style={{
                          backgroundColor:
                            ev.direction === 'positive'
                              ? 'var(--sig-green-bg)'
                              : ev.direction === 'negative'
                                ? 'var(--sig-red-bg)'
                                : ev.direction === 'pending'
                                  ? 'rgba(217, 164, 65, 0.14)'
                                  : 'var(--bg-elevated)',
                        }}
                      >
                        {getDirLabel(ev.direction)}
                      </span>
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
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      {ev.symbols.slice(0, 2).map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => onOpenDetail(sym)}
                          className="font-mono-num px-1 rounded-[3px] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          {shortTicker(sym)}
                        </button>
                      ))}
                    </div>
                    {ev.deltaHighlight && (
                      <span className="font-mono-num text-[10.5px] text-[var(--text-secondary)] shrink-0 truncate max-w-[55%]" title={ev.deltaHighlight}>
                        {ev.deltaHighlight}
                      </span>
                    )}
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
            <div className="pt-2 text-[10px] text-[var(--text-muted)] border-t border-[var(--border-subtle)] shrink-0">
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
