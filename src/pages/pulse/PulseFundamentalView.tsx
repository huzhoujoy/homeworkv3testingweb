import { useMemo, useState } from 'react';
import type { EChartsOption, SeriesOption } from 'echarts';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import {
  AI_SUPPLY_CHAIN_EDGES,
  AI_SUPPLY_CHAIN_NODES,
  NEWS_CLUSTER_EVENTS,
} from '../../data/mockPulse';
import type { PulseSnapshot } from '../../types/investment';
import {
  getContrastTextColors,
  getFreshnessTier,
  getPulseColor,
} from '../../utils/pulse';
import { EChartBox, getChartPalette } from '../../components/common/EChartBox';
import { QuarterlyCapexChart } from '../../components/charts/QuarterlyCapexChart';

interface PulseFundamentalViewProps {
  snapshot: PulseSnapshot;
  prevSnapshot: PulseSnapshot;
  onHoverStock: (symbol: string | null, e?: React.MouseEvent) => void;
}

export function PulseFundamentalView({ snapshot, prevSnapshot }: PulseFundamentalViewProps) {
  const market = useAppStore((s) => s.market);
  const theme = useAppStore((s) => s.theme);
  const conv = useAppStore((s) => s.colorConvention);
  const comparePrev = useAppStore((s) => s.pulseComparePrev);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);
  const selectedEventId = useAppStore((s) => s.pulseSelectedEventId);
  const setSelectedEventId = useAppStore((s) => s.setPulseSelectedEventId);

  const [moatColorMetric, setMoatColorMetric] = useState<'gm' | 'nm' | 'roic'>('gm');
  const [groupMode, setGroupMode] = useState<'stock' | 'sector'>('stock');

  const p = getChartPalette(theme);
  const isDark = theme === 'dark';
  const stocks = useMemo(() => dataService.getStocks(market), [market]);

  // 6.1 Supply/Demand 4-Quadrant Bubble Chart with Ghost Previous Position + Arrow
  const sdOption: EChartsOption = useMemo(() => {
    const entries =
      groupMode === 'stock'
        ? stocks.map((s) => {
            const curr = snapshot.points[s.symbol];
            const prev = prevSnapshot.points[s.symbol];
            return {
              id: s.symbol,
              name: s.market === 'CN' ? s.name : s.symbol,
              x: curr?.demandDelta ?? s.demandGrowthDelta,
              y: curr?.supplyDelta ?? s.supplyGrowthDelta,
              px: prev?.demandDelta ?? s.demandGrowthDelta,
              py: prev?.supplyDelta ?? s.supplyGrowthDelta,
              rev: curr?.epsRevisionWindow ?? s.epsRevision30D,
              cap: s.market === 'CN' ? s.marketCapB / 7.2 : s.marketCapB,
              fresh: getFreshnessTier(s) === 'fresh_24h',
              isStock: true,
            };
          })
        : Array.from(
            stocks.reduce<Map<string, typeof stocks>>((acc, s) => {
              const arr = acc.get(s.sector) ?? [];
              arr.push(s);
              acc.set(s.sector, arr);
              return acc;
            }, new Map()),
          ).map(([sec, list]) => {
            const avg = (fn: (s: (typeof stocks)[number]) => number) =>
              list.reduce((a, b) => a + fn(b), 0) / Math.max(1, list.length);
            return {
              id: sec,
              name: sec,
              x: Math.round(avg((s) => snapshot.points[s.symbol]?.demandDelta ?? s.demandGrowthDelta)),
              y: Math.round(avg((s) => snapshot.points[s.symbol]?.supplyDelta ?? s.supplyGrowthDelta)),
              px: Math.round(avg((s) => prevSnapshot.points[s.symbol]?.demandDelta ?? s.demandGrowthDelta)),
              py: Math.round(avg((s) => prevSnapshot.points[s.symbol]?.supplyDelta ?? s.supplyGrowthDelta)),
              rev: Number(avg((s) => snapshot.points[s.symbol]?.epsRevisionWindow ?? s.epsRevision30D).toFixed(1)),
              cap: list.reduce((a, b) => a + (b.market === 'CN' ? b.marketCapB / 7.2 : b.marketCapB), 0),
              fresh: false,
              isStock: false,
            };
          });

    const lines = comparePrev
      ? entries
          .filter((e) => Math.hypot(e.x - e.px, e.y - e.py) > 3)
          .map((e) => ({
            coords: [
              [e.px, e.py],
              [e.x, e.y],
            ],
            lineStyle: { color: p.muted, width: 1, opacity: 0.45 },
          }))
      : [];

    const series: SeriesOption[] = [];

    if (comparePrev) {
      series.push({
        type: 'lines',
        coordinateSystem: 'cartesian2d',
        symbol: ['none', 'arrow'],
        symbolSize: [0, 5],
        silent: true,
        z: 1,
        data: lines,
      } as SeriesOption);

      series.push({
        type: 'scatter',
        silent: true,
        z: 2,
        symbolSize: (val: number[]) => Math.max(8, Math.min(26, Math.pow(val[2], 0.34) * 2.2)),
        itemStyle: { color: 'transparent', borderColor: p.muted, borderWidth: 1, borderType: 'dashed', opacity: 0.45 },
        data: entries
          .filter((e) => Math.hypot(e.x - e.px, e.y - e.py) > 3)
          .map((e) => [e.px, e.py, e.cap]),
      });
    }

    // Adaptive axes so points spread across plot instead of bunching in top-right
    const rawMinX = Math.min(0, ...entries.map((e) => e.x));
    const rawMaxX = Math.max(0, ...entries.map((e) => e.x));
    const rawMinY = Math.min(0, ...entries.map((e) => e.y));
    const rawMaxY = Math.max(0, ...entries.map((e) => e.y));
    const spanX = Math.max(15, rawMaxX - rawMinX);
    const spanY = Math.max(15, rawMaxY - rawMinY);
    const xMin = Math.floor((rawMinX - spanX * 0.2) / 10) * 10;
    const xMax = Math.ceil((rawMaxX + spanX * 0.24) / 10) * 10;
    const yMin = Math.floor((rawMinY - spanY * 0.2) / 10) * 10;
    const yMax = Math.ceil((rawMaxY + spanY * 0.26) / 10) * 10;
    const quadBg = isDark ? 'rgba(19,23,29,0.8)' : 'rgba(255,255,255,0.88)';

    series.push({
      type: 'scatter',
      z: 3,
      symbolSize: (val: number[]) => Math.max(12, Math.min(40, Math.pow(val[2], 0.36) * (groupMode === 'sector' ? 2.9 : 2.5))),
      label: {
        show: true,
        position: 'top',
        distance: 6,
        formatter: (params: unknown) => (params as { data: { name: string } }).data.name,
        color: p.text,
        fontSize: 10,
        fontWeight: 500,
        textBorderColor: p.panel,
        textBorderWidth: 2.5,
      },
      labelLayout: { hideOverlap: true, moveOverlap: 'shiftY' },
      labelLine: { show: true, length: 6, lineStyle: { color: p.muted, width: 0.8, opacity: 0.5 } },
      data: entries.map((e) => ({
        name: e.name,
        value: [e.x, e.y, e.cap, e.rev],
        symbolId: e.id,
        isStock: e.isStock,
        itemStyle: {
          color: getPulseColor(e.rev * 6, conv, isDark),
          borderColor: e.fresh ? p.accent : p.panel,
          borderWidth: e.fresh ? 2 : 1,
          opacity: 0.9,
        },
      })),
      markArea: {
        silent: true,
        label: {
          color: p.muted,
          fontSize: 10,
          fontWeight: 600,
          distance: 8,
          padding: [3, 6],
          borderRadius: 3,
          backgroundColor: quadBg,
        },
        data: [
          [{ xAxis: 0, yAxis: 0, itemStyle: { color: 'rgba(50,184,144,0.06)' }, name: '供不应求 · 利润扩张', label: { position: 'insideTopRight', color: p.green } }, { xAxis: xMax, yAxis: yMax }],
          [{ xAxis: xMin, yAxis: 0, itemStyle: { color: 'rgba(87,157,255,0.04)' }, name: '行业出清 · 潜在反转', label: { position: 'insideTopLeft' } }, { xAxis: 0, yAxis: yMax }],
          [{ xAxis: 0, yAxis: yMin, itemStyle: { color: 'rgba(215,165,74,0.04)' }, name: '增长竞争 · 关注扩产', label: { position: 'insideBottomRight' } }, { xAxis: xMax, yAxis: 0 }],
          [{ xAxis: xMin, yAxis: yMin, itemStyle: { color: 'rgba(227,107,114,0.05)' }, name: '供给过剩 · 盈利承压', label: { position: 'insideBottomLeft', color: p.red } }, { xAxis: 0, yAxis: 0 }],
        ],
      },
    });

    return {
      tooltip: {
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        formatter: (params: unknown) => {
          const d = (params as { data: { name: string; value: number[] } }).data;
          if (!d?.value) return '';
          return `<strong>${d.name}</strong><br/>需求变化：${d.value[0]}<br/>供给收紧：${d.value[1]}<br/>盈利修正：${d.value[3] > 0 ? '+' : ''}${d.value[3]}%`;
        },
      },
      grid: { top: 52, left: 52, right: 26, bottom: 42 },
      xAxis: {
        type: 'value',
        name: '需求收缩 ← 需求变化 → 需求爆发',
        nameLocation: 'middle',
        nameGap: 24,
        min: xMin,
        max: xMax,
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: '供给收紧 ↑',
        nameGap: 12,
        nameTextStyle: { align: 'left' },
        min: yMin,
        max: yMax,
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      series,
    };
  }, [stocks, snapshot, prevSnapshot, comparePrev, groupMode, p, conv, isDark]);

  // 6.3 Competitive Advantage Matrix (ROIC delta x Market Share delta)
  const moatOption: EChartsOption = useMemo(() => {
    const data = stocks.map((s) => {
      const pt = snapshot.points[s.symbol];
      const roicD = pt?.roicDelta ?? Number((s.roic - s.roicPrev).toFixed(1));
      const shareD = pt?.marketShareDelta ?? Number(((s.industryRankPct - 55) * 0.08).toFixed(1));
      const colorScore =
        moatColorMetric === 'gm'
          ? (s.grossMargin - s.grossMarginPrev) * 14
          : moatColorMetric === 'nm'
            ? (s.netMargin - s.netMarginPrev) * 14
            : roicD * 9;
      return {
        name: s.market === 'CN' ? s.name : s.symbol,
        stockSymbol: s.symbol,
        value: [roicD, shareD, s.market === 'CN' ? s.marketCapB / 7.2 : s.marketCapB, colorScore],
        itemStyle: {
          color: getPulseColor(colorScore, conv, isDark),
          borderColor: p.border,
          borderWidth: 1,
          opacity: 0.9,
        },
      };
    });

    return {
      tooltip: {
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        formatter: (params: unknown) => {
          const d = (params as { data: { name: string; value: number[] } }).data;
          return `<strong>${d.name}</strong><br/>ROIC变化：${d.value[0] > 0 ? '+' : ''}${d.value[0]}pp<br/>份额变化：${d.value[1] > 0 ? '+' : ''}${d.value[1]}pp`;
        },
      },
      grid: { top: 24, left: 48, right: 20, bottom: 38 },
      xAxis: {
        type: 'value',
        name: 'ROIC 变化 (pp)',
        nameLocation: 'middle',
        nameGap: 22,
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: '份额变化(pp)',
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: (val: number[]) => Math.max(11, Math.min(34, Math.pow(val[2], 0.34) * 2.5)),
          label: {
            show: true,
            position: 'top',
            distance: 5,
            formatter: (pr: unknown) => (pr as { data: { name: string } }).data.name,
            fontSize: 10,
            color: p.text,
            textBorderColor: p.panel,
            textBorderWidth: 2.5,
          },
          labelLayout: { hideOverlap: true, moveOverlap: 'shiftY' },
          labelLine: { show: true, length: 5, lineStyle: { color: p.muted, width: 0.8, opacity: 0.5 } },
          data,
        },
      ],
    };
  }, [stocks, snapshot, moatColorMetric, conv, isDark, p]);

  // 6.4 Earnings Growth Heat Matrix (separate scale for revisions vs forward level)
  const sectorRows = useMemo(() => {
    const map = new Map<string, typeof stocks>();
    for (const s of stocks) {
      const arr = map.get(s.sector) ?? [];
      arr.push(s);
      map.set(s.sector, arr);
    }
    return Array.from(map.entries())
      .slice(0, 10)
      .map(([sec, list]) => {
        const avg = (fn: (s: (typeof stocks)[number]) => number) =>
          Number((list.reduce((a, b) => a + fn(b), 0) / Math.max(1, list.length)).toFixed(1));
        return {
          sector: sec,
          r7: avg((s) => s.epsRevision7D),
          r30: avg((s) => s.epsRevision30D),
          r90: avg((s) => s.epsRevision90D),
          y1: avg((s) => s.nextYrNiGrowth),
          y2: avg((s) => s.yr2NiGrowth),
        };
      });
  }, [stocks]);

  const activeEvent = NEWS_CLUSTER_EVENTS.find((e) => e.id === selectedEventId) ?? NEWS_CLUSTER_EVENTS[0];
  const highlightedIds = new Set(activeEvent?.chainNodeIds ?? []);

  // SVG positions for 4-stage AI supply chain propagation graph
  const nodePos: Record<string, { x: number; y: number }> = {
    capex: { x: 86, y: 120 },
    server: { x: 256, y: 120 },
    gpu: { x: 430, y: 66 },
    network: { x: 430, y: 174 },
    hbm: { x: 616, y: 34 },
    cowos: { x: 616, y: 92 },
    optical: { x: 616, y: 150 },
    pcb: { x: 616, y: 208 },
  };

  return (
    <div className="space-y-3">
      {/* P0: Supply / Demand 4-Quadrant Bubble Chart + Ghost Arrows */}
      <section className="terminal-panel p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">供需变化四象限气泡图</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              虚线轮廓与箭头展示相对上一观察期的位置迁移 · 颜色=盈利预测修正方向 · 面积=企业规模
            </p>
          </div>
          <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]">
            {(['stock', 'sector'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setGroupMode(m)}
                className={`px-2.5 py-0.5 rounded-sm cursor-pointer ${
                  groupMode === m ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                }`}
              >
                {m === 'stock' ? '个股级' : '行业级'}
              </button>
            ))}
          </div>
        </div>
        <EChartBox
          option={sdOption}
          height={385}
          testId="pulse-sd-quadrant"
          onChartClick={(params) => {
            const d = (params as { data?: { symbolId?: string; isStock?: boolean } }).data;
            if (d?.isStock && d.symbolId) openPulseDrawer(d.symbolId);
          }}
        />
      </section>

      {/* P0: Quarterly CapEx Change Bubble Chart (reuses layout, filters & drill-down) */}
      <QuarterlyCapexChart />

      {/* P0: Supply Chain Propagation Graph */}
      <section className="terminal-panel p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">产业链供需传导图</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              点击下方事件自动高亮传导路径 · 实线=已确认影响，虚线=推测待验证（不以虚构线宽伪造定量金额）
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {NEWS_CLUSTER_EVENTS.slice(0, 3).map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedEventId(ev.id)}
                className={`px-2 py-0.5 rounded border cursor-pointer ${
                  activeEvent?.id === ev.id
                    ? 'border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {ev.topic}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto bg-[var(--bg-canvas)] rounded border border-[var(--border-subtle)] p-2">
          <svg viewBox="0 0 710 242" className="w-full min-w-[660px] h-[230px]">
            {AI_SUPPLY_CHAIN_EDGES.map((edge) => {
              const a = nodePos[edge.from];
              const b = nodePos[edge.to];
              const active = highlightedIds.has(edge.from) && highlightedIds.has(edge.to);
              const mx = (a.x + b.x) / 2;
              return (
                <path
                  key={`${edge.from}-${edge.to}`}
                  d={`M ${a.x + 68} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x - 68} ${b.y}`}
                  fill="none"
                  stroke={active ? p.accent : p.border}
                  strokeWidth={active ? 2.2 : 1.3}
                  strokeDasharray={edge.confidence === 'inferred' ? '5 4' : undefined}
                  opacity={active ? 0.95 : 0.55}
                />
              );
            })}

            {AI_SUPPLY_CHAIN_NODES.map((node) => {
              const pos = nodePos[node.id];
              const active = highlightedIds.has(node.id);
              const nodeBg = getPulseColor(node.revision * 5.5, conv, isDark);
              const nodeTextCol = getContrastTextColors(nodeBg, isDark).primary;
              return (
                <g
                  key={node.id}
                  transform={`translate(${pos.x - 68}, ${pos.y - 21})`}
                  className="cursor-pointer"
                  onClick={() => node.symbols[0] && openPulseDrawer(node.symbols[0])}
                >
                  <rect
                    width={136}
                    height={42}
                    rx={4}
                    fill={nodeBg}
                    stroke={active ? p.accent : p.border}
                    strokeWidth={active ? 2 : 1}
                    opacity={active || highlightedIds.size === 0 ? 1 : 0.45}
                  />
                  <text
                    x={68}
                    y={17}
                    textAnchor="middle"
                    fill={nodeTextCol}
                    fontSize={11}
                    fontWeight={600}
                  >
                    {node.label}
                  </text>
                  <text
                    x={68}
                    y={33}
                    textAnchor="middle"
                    fill={isDark ? 'rgba(241,245,249,0.78)' : 'rgba(15,23,42,0.75)'}
                    fontSize={9.5}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {node.demand} · {node.revision > 0 ? '+' : ''}
                    {node.revision}%
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        {activeEvent && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
            <span>
              当前高亮事件：<strong className="text-[var(--text-primary)]">{activeEvent.title}</strong>
            </span>
            <span className="text-[var(--text-muted)]">{activeEvent.source}</span>
          </div>
        )}
      </section>

      {/* Bottom Grid: Competitive Advantage Matrix + Earnings Growth Heat Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <section className="terminal-panel p-3.5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div>
              <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">竞争优势变化矩阵</h2>
              <p className="text-[11px] text-[var(--text-muted)]">ROIC变化 × 行业份额变化 · 面积=规模</p>
            </div>
            <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[10.5px]">
              {[
                { k: 'gm', l: '毛利率' },
                { k: 'nm', l: '净利率' },
                { k: 'roic', l: 'ROIC变化' },
              ].map((m) => (
                <button
                  key={m.k}
                  type="button"
                  onClick={() => setMoatColorMetric(m.k as 'gm' | 'nm' | 'roic')}
                  className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                    moatColorMetric === m.k ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {m.l}
                </button>
              ))}
            </div>
          </div>
          <EChartBox
            option={moatOption}
            height={305}
            onChartClick={(pr) => {
              const d = (pr as { data?: { stockSymbol?: string } }).data;
              if (d?.stockSymbol) openPulseDrawer(d.stockSymbol);
            }}
          />
        </section>

        <section className="terminal-panel p-3.5 lg:col-span-6 flex flex-col">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">盈利增长热力矩阵</h2>
              <p className="text-[11px] text-[var(--text-muted)]">独立色阶：修正变化（绿/红）与前瞻增速水平（蓝）分开编码</p>
            </div>
          </div>
          <div className="flex-1 overflow-x-auto">
            <div className="min-w-[400px] space-y-1">
              <div className="grid grid-cols-6 gap-1 text-[10.5px] text-[var(--text-muted)] px-1 pb-1">
                <span>行业</span>
                <span className="text-center">7D修正</span>
                <span className="text-center">30D修正</span>
                <span className="text-center">90D修正</span>
                <span className="text-center text-[var(--accent)]">明年增速</span>
                <span className="text-center text-[var(--accent)]">后年增速</span>
              </div>
              {sectorRows.map((row) => (
                <div key={row.sector} className="grid grid-cols-6 gap-1 items-center text-[11px]">
                  <span className="truncate text-[var(--text-secondary)] px-1" title={row.sector}>
                    {row.sector}
                  </span>
                  {[row.r7, row.r30, row.r90].map((v, idx) => {
                    const cellBg = getPulseColor(v * 7, conv, isDark);
                    return (
                      <div
                        key={idx}
                        title={`${row.sector}: ${v > 0 ? '+' : ''}${v}%`}
                        className="h-6 rounded-[2px] flex items-center justify-center font-mono-num text-[10px] font-medium transition-transform hover:scale-[1.03]"
                        style={{ backgroundColor: cellBg, color: getContrastTextColors(cellBg, isDark).primary }}
                      >
                        {v > 0 ? '+' : ''}
                        {v}%
                      </div>
                    );
                  })}
                  {[row.y1, row.y2].map((v, idx) => (
                    <div
                      key={`g-${idx}`}
                      title={`${row.sector} 预测增速: ${v}%`}
                      className="h-6 rounded-[2px] flex items-center justify-center font-mono-num text-[10px] text-white/0 hover:text-white transition-colors"
                      style={{
                        backgroundColor:
                          v >= 28
                            ? isDark
                              ? '#1F6FEB'
                              : '#1D63DC'
                            : v >= 16
                              ? isDark
                                ? '#2A5598'
                                : '#4A83E6'
                              : isDark
                                ? '#32445C'
                                : '#8FB2F0',
                      }}
                    >
                      {v}%
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <p className="text-[10.5px] text-[var(--text-muted)] mt-2">
            提示：悬停色块查看具体数值，观察盈利改善向哪些行业扩散。
          </p>
        </section>
      </div>
    </div>
  );
}
