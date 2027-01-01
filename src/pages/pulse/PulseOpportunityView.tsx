import { useMemo, useState } from 'react';
import type { EChartsOption, SeriesOption } from 'echarts';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import { NEWS_CLUSTER_EVENTS } from '../../data/mockPulse';
import type { PulseSnapshot } from '../../types/investment';
import {
  classifyOpportunityQuadrant,
  getFreshnessTier,
  getIRRHeatmapColor,
  getPulseColor,
} from '../../utils/pulse';
import { DualPulseTreemap, type TreemapDatum } from '../../components/pulse/DualPulseTreemap';
import { PulseVisualLegend } from '../../components/pulse/PulseVisualLegend';
import { EChartBox, getChartPalette } from '../../components/common/EChartBox';

interface PulseOpportunityViewProps {
  snapshot: PulseSnapshot;
  prevSnapshot: PulseSnapshot;
  onHoverStock: (symbol: string | null, e?: React.MouseEvent) => void;
}

type FundAxis = 'fundScore' | 'roicDelta' | 'growth';
type MktAxis = 'mktScore' | 'priceChange' | 'peChange';

export function PulseOpportunityView({
  snapshot,
  prevSnapshot,
  onHoverStock,
}: PulseOpportunityViewProps) {
  const market = useAppStore((s) => s.market);
  const theme = useAppStore((s) => s.theme);
  const conv = useAppStore((s) => s.colorConvention);
  const comparePrev = useAppStore((s) => s.pulseComparePrev);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);
  const openAttribution = useAppStore((s) => s.openAttribution);
  const selectedEventId = useAppStore((s) => s.pulseSelectedEventId);
  const setSelectedEventId = useAppStore((s) => s.setPulseSelectedEventId);

  const [yAxisMode, setYAxisMode] = useState<FundAxis>('fundScore');
  const [xAxisMode, setXAxisMode] = useState<MktAxis>('mktScore');
  const [colorBy, setColorBy] = useState<'irr' | 'deltaIrr'>('irr');

  const p = getChartPalette(theme);
  const isDark = theme === 'dark';
  const stocks = useMemo(() => dataService.getStocks(market), [market]);

  // P0 Signature Chart: Fundamental Pulse x Market Pulse Cross-Quadrant Opportunity Map
  const crossOption: EChartsOption = useMemo(() => {
    const getX = (s: (typeof stocks)[number], snap: PulseSnapshot) => {
      const pt = snap.points[s.symbol];
      if (xAxisMode === 'priceChange') return pt?.priceChangeWindow ?? s.priceChange30D;
      if (xAxisMode === 'peChange') return Number((((s.forwardPE - s.forwardPEPrev) / Math.max(8, s.forwardPEPrev)) * 100).toFixed(1));
      return pt?.marketScore ?? 0;
    };
    const getY = (s: (typeof stocks)[number], snap: PulseSnapshot) => {
      const pt = snap.points[s.symbol];
      if (yAxisMode === 'roicDelta') return pt?.roicDelta ?? Number((s.roic - s.roicPrev).toFixed(1));
      if (yAxisMode === 'growth') return s.nextYrNiGrowth;
      return pt?.fundamentalScore ?? 0;
    };

    const items = stocks.map((s) => {
      const pt = snapshot.points[s.symbol];
      const currX = getX(s, snapshot);
      const currY = getY(s, snapshot);
      const prevX = getX(s, prevSnapshot);
      const prevY = getY(s, prevSnapshot);
      const irr = pt?.expectedIRR ?? s.expectedIRR;
      const dIrr = Number((s.expectedIRR - s.prevIRR30D).toFixed(1));
      const quad = classifyOpportunityQuadrant(pt?.fundamentalScore ?? 0, pt?.marketScore ?? 0);
      return {
        s,
        currX,
        currY,
        prevX,
        prevY,
        irr,
        dIrr,
        quad,
        fresh: getFreshnessTier(s) === 'fresh_24h',
        cap: s.market === 'CN' ? s.marketCapB / 7.2 : s.marketCapB,
      };
    });

    const isDefaultAxes = xAxisMode === 'mktScore' && yAxisMode === 'fundScore';
    const series: SeriesOption[] = [];

    if (comparePrev && snapshot.id !== prevSnapshot.id) {
      series.push({
        type: 'lines',
        coordinateSystem: 'cartesian2d',
        symbol: ['none', 'arrow'],
        symbolSize: [0, 6],
        silent: true,
        z: 1,
        data: items
          .filter((it) => Math.hypot(it.currX - it.prevX, it.currY - it.prevY) > 1.5)
          .map((it) => ({
            coords: [
              [it.prevX, it.prevY],
              [it.currX, it.currY],
            ],
            lineStyle: {
              color: it.quad === 'potential_opportunity' ? p.green : p.muted,
              width: it.quad === 'potential_opportunity' ? 1.5 : 1,
              opacity: it.quad === 'potential_opportunity' ? 0.65 : 0.32,
            },
          })),
      } as SeriesOption);

      series.push({
        type: 'scatter',
        silent: true,
        z: 2,
        symbolSize: 8,
        itemStyle: { color: 'transparent', borderColor: p.muted, borderWidth: 1, borderType: 'dashed', opacity: 0.45 },
        data: items
          .filter((it) => Math.hypot(it.currX - it.prevX, it.currY - it.prevY) > 1.5)
          .map((it) => [it.prevX, it.prevY]),
      });
    }

    // Fit axes to actual data (with comfortable headroom, keeping zero in view)
    // so bubbles don't bunch into the top-right corner of a -100..100 box.
    const xs = items.flatMap((it) => [it.currX, ...(comparePrev ? [it.prevX] : [])]);
    const ys = items.flatMap((it) => [it.currY, ...(comparePrev ? [it.prevY] : [])]);
    const rawMinX = Math.min(0, ...xs);
    const rawMaxX = Math.max(0, ...xs);
    const rawMinY = Math.min(0, ...ys);
    const rawMaxY = Math.max(0, ...ys);
    const spanX = Math.max(20, rawMaxX - rawMinX);
    const spanY = Math.max(20, rawMaxY - rawMinY);
    const xMin = isDefaultAxes ? Math.floor((rawMinX - spanX * 0.18) / 10) * 10 : undefined;
    const xMax = isDefaultAxes ? Math.ceil((rawMaxX + spanX * 0.18) / 10) * 10 : undefined;
    const yMin = isDefaultAxes ? Math.floor((rawMinY - spanY * 0.2) / 10) * 10 : undefined;
    const yMax = isDefaultAxes ? Math.ceil((rawMaxY + spanY * 0.24) / 10) * 10 : undefined;
    const mx0 = xMin ?? -100;
    const mx1 = xMax ?? 100;
    const my0 = yMin ?? -100;
    const my1 = yMax ?? 100;

    const quadBadgeBg = isDark ? 'rgba(19,23,29,0.82)' : 'rgba(255,255,255,0.9)';

    series.push({
      type: 'scatter',
      z: 3,
      symbolSize: (val: number[]) => Math.max(13, Math.min(42, Math.pow(val[2], 0.36) * 2.8)),
      label: {
        show: true,
        position: 'top',
        distance: 6,
        formatter: (pr: unknown) => (pr as { data: { displayLabel: string } }).data.displayLabel,
        color: p.text,
        fontSize: 10,
        fontWeight: 500,
        textBorderColor: p.panel,
        textBorderWidth: 2.5,
      },
      labelLayout: { hideOverlap: true, moveOverlap: 'shiftY' },
      labelLine: { show: true, length: 6, lineStyle: { color: p.muted, width: 0.8, opacity: 0.5 } },
      data: items.map((it) => ({
        name: `${it.s.name} (${it.s.symbol})`,
        displayLabel: it.s.market === 'CN' ? it.s.name : it.s.symbol,
        stockSymbol: it.s.symbol,
        value: [it.currX, it.currY, it.cap, it.irr, it.dIrr],
        itemStyle: {
          color: colorBy === 'irr' ? getIRRHeatmapColor(it.irr, isDark) : getPulseColor(it.dIrr * 12, conv, isDark),
          borderColor: it.fresh ? p.accent : it.s.currentWeightPct > 0 ? p.warn : p.panel,
          borderWidth: it.fresh ? 2.2 : it.s.currentWeightPct > 0 ? 1.8 : 1,
          opacity: 0.92,
        },
      })),
      markArea: isDefaultAxes
        ? {
            silent: true,
            label: {
              fontSize: 10.5,
              fontWeight: 600,
              distance: 8,
              padding: [3, 6],
              borderRadius: 3,
              backgroundColor: quadBadgeBg,
            },
            data: [
              [
                {
                  xAxis: mx0,
                  yAxis: 0,
                  itemStyle: { color: isDark ? 'rgba(50,184,144,0.08)' : 'rgba(15,147,108,0.06)' },
                  name: '潜在价值发现（改善 · 冷却）',
                  label: { color: p.green, position: 'insideTopLeft' },
                },
                { xAxis: 0, yAxis: my1 },
              ],
              [
                {
                  xAxis: 0,
                  yAxis: 0,
                  itemStyle: { color: isDark ? 'rgba(87,157,255,0.06)' : 'rgba(29,99,220,0.05)' },
                  name: '正向共振（改善 · 升温）',
                  label: { color: p.accent, position: 'insideTopRight' },
                },
                { xAxis: mx1, yAxis: my1 },
              ],
              [
                {
                  xAxis: mx0,
                  yAxis: my0,
                  itemStyle: { color: isDark ? 'rgba(101,114,131,0.06)' : 'rgba(100,116,139,0.05)' },
                  name: '风险释放（恶化 · 撤离）',
                  label: { color: p.muted, position: 'insideBottomLeft' },
                },
                { xAxis: 0, yAxis: 0 },
              ],
              [
                {
                  xAxis: 0,
                  yAxis: my0,
                  itemStyle: { color: isDark ? 'rgba(227,107,114,0.07)' : 'rgba(209,67,75,0.05)' },
                  name: '潜在风险（恶化 · 追捧）',
                  label: { color: p.red, position: 'insideBottomRight' },
                },
                { xAxis: mx1, yAxis: 0 },
              ],
            ],
          }
        : undefined,
    });

    return {
      tooltip: {
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        formatter: (pr: unknown) => {
          const d = (pr as { data: { name: string; value: number[] } }).data;
          if (!d?.value) return '';
          return `<strong>${d.name}</strong><br/>Expected IRR：${d.value[3]}%（Δ ${d.value[4] > 0 ? '+' : ''}${d.value[4]}pp）<br/>横轴：${d.value[0]} · 纵轴：${d.value[1]}`;
        },
      },
      grid: { top: 50, left: 54, right: 28, bottom: 44 },
      xAxis: {
        type: 'value',
        name:
          xAxisMode === 'mktScore'
            ? '市场冷却 ← 市场面变化 → 市场升温'
            : xAxisMode === 'priceChange'
              ? '期间股价变化 (%)'
              : 'Forward PE 变化 (%)',
        nameLocation: 'middle',
        nameGap: 25,
        min: xMin,
        max: xMax,
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: yAxisMode === 'fundScore' ? '经营改善 ↑' : yAxisMode === 'roicDelta' ? 'ROIC变化(pp)' : '利润增速(%)',
        nameGap: 12,
        nameTextStyle: { align: 'left' },
        min: yMin,
        max: yMax,
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      series,
    };
  }, [stocks, snapshot, prevSnapshot, xAxisMode, yAxisMode, colorBy, comparePrev, p, conv, isDark]);

  // 9.2 Valuation Deviation Scatter
  const valOption: EChartsOption = useMemo(() => {
    const data = stocks.map((s) => {
      const devPct = Number((((s.marketCapB - s.expectedTerminalCapB * 0.72) / Math.max(1, s.expectedTerminalCapB * 0.72)) * 100).toFixed(1));
      return {
        name: s.market === 'CN' ? s.name : s.symbol,
        stockSymbol: s.symbol,
        value: [devPct, s.cagr3Y, s.market === 'CN' ? s.marketCapB / 7.2 : s.marketCapB, s.expectedIRR],
        itemStyle: {
          color: getIRRHeatmapColor(s.expectedIRR, isDark),
          borderColor: s.currentWeightPct > 0 ? p.warn : p.border,
          borderWidth: s.currentWeightPct > 0 ? 1.8 : 1,
          opacity: 0.9,
        },
      };
    });

    return {
      tooltip: {
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        formatter: (pr: unknown) => {
          const d = (pr as { data: { name: string; value: number[] } }).data;
          return `<strong>${d.name}</strong><br/>估值偏离期望现值：${d.value[0] > 0 ? '+' : ''}${d.value[0]}%<br/>3Y利润CAGR：${d.value[1]}%<br/>Expected IRR：${d.value[3]}%`;
        },
      },
      grid: { top: 28, left: 48, right: 22, bottom: 40 },
      xAxis: {
        type: 'value',
        name: '折价 ← 当前市值 vs 期望现值偏离 (%) → 溢价',
        nameLocation: 'middle',
        nameGap: 24,
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: '3Y CAGR(%)',
        nameTextStyle: { align: 'left' },
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: (val: number[]) => Math.max(10, Math.min(32, Math.pow(val[2], 0.34) * 2.4)),
          label: {
            show: true,
            position: 'top',
            distance: 5,
            formatter: (pr: unknown) => (pr as { data: { name: string } }).data.name,
            fontSize: 9.5,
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
  }, [stocks, p, isDark]);

  // 9.3 IRR Change Treemap (clicking opens IRRAttributionDrawer waterfall!)
  const irrDeltaItems: TreemapDatum[] = useMemo(
    () =>
      stocks.map((s) => {
        const d = Number((s.expectedIRR - s.prevIRR30D).toFixed(1));
        return {
          stock: s,
          score: d * 12,
          metricText: `${d > 0 ? '+' : ''}${d}pp`,
        };
      }),
    [stocks],
  );

  // 10. News Cluster & Propagation
  const activeNews = NEWS_CLUSTER_EVENTS.find((e) => e.id === selectedEventId) ?? NEWS_CLUSTER_EVENTS[0];

  return (
    <div className="space-y-3">
      {/* P0 Signature Chart: Fundamental x Market Opportunity Cross Map */}
      <section className="terminal-panel p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              经营面 × 市场面交叉机会地图
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              左上角「潜在价值发现区」为经营改善但市场冷却的预期差机会 · 虚线轮廓与箭头展示相对上一快照的移动方向
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <select
              aria-label="纵轴经营指标"
              value={yAxisMode}
              onChange={(e) => setYAxisMode(e.target.value as FundAxis)}
              className="px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
            >
              <option value="fundScore">Y轴：经营面脉冲</option>
              <option value="roicDelta">Y轴：ROIC变化</option>
              <option value="growth">Y轴：明年利润增速</option>
            </select>
            <select
              aria-label="横轴市场指标"
              value={xAxisMode}
              onChange={(e) => setXAxisMode(e.target.value as MktAxis)}
              className="px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
            >
              <option value="mktScore">X轴：市场面脉冲</option>
              <option value="priceChange">X轴：股价变化</option>
              <option value="peChange">X轴：PE估值变化</option>
            </select>
            <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setColorBy('irr')}
                className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                  colorBy === 'irr' ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                }`}
              >
                色阶:IRR
              </button>
              <button
                type="button"
                onClick={() => setColorBy('deltaIrr')}
                className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                  colorBy === 'deltaIrr' ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                }`}
              >
                色阶:ΔIRR
              </button>
            </div>
          </div>
        </div>
        <div className="mb-1.5">
          <PulseVisualLegend mode={colorBy === 'irr' ? 'irr' : 'direction'} />
        </div>
        <EChartBox
          option={crossOption}
          height={400}
          testId="pulse-opportunity-cross"
          onChartClick={(pr) => {
            const d = (pr as { data?: { stockSymbol?: string } }).data;
            if (d?.stockSymbol) openPulseDrawer(d.stockSymbol);
          }}
        />
      </section>

      {/* Bottom Split: Valuation Deviation Scatter + 30D IRR Change Treemap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <section className="terminal-panel p-3.5 lg:col-span-6">
          <div className="mb-2">
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">估值偏离机会地图</h2>
            <p className="text-[11px] text-[var(--text-muted)]">折现后期望价值偏离度 × 3Y利润CAGR（左侧=折价安全边际）</p>
          </div>
          <EChartBox
            option={valOption}
            height={290}
            onChartClick={(pr) => {
              const d = (pr as { data?: { stockSymbol?: string } }).data;
              if (d?.stockSymbol) openPulseDrawer(d.stockSymbol);
            }}
          />
        </section>

        <div className="lg:col-span-6">
          <DualPulseTreemap
            items={irrDeltaItems}
            title="30日 IRR 变化地图（点击打开归因瀑布）"
            subtitle="面积=市值 · 颜色=30日Expected IRR变动"
            hierarchy="sector"
            areaWeight="marketCap"
            onSelectStock={(sym) => openAttribution(sym)}
            onHoverStock={onHoverStock}
            height={290}
          />
        </div>
      </div>

      {/* 10. News Event Clustering & Impact Propagation */}
      <section className="terminal-panel p-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
          <div>
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">新闻热点聚类与影响传播</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              重复新闻已去重聚合 · 实线=有证据支持，虚线=待验证推断 · 同一事件对不同公司可呈相反方向
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5 flex flex-wrap gap-2 content-start">
            {NEWS_CLUSTER_EVENTS.map((ev) => {
              const active = activeNews?.id === ev.id;
              const toneCls =
                ev.direction === 'positive'
                  ? 'border-[var(--sig-green)]/50 bg-[var(--sig-green-bg)]/50'
                  : ev.direction === 'negative'
                    ? 'border-[var(--sig-red)]/50 bg-[var(--sig-red-bg)]/50'
                    : 'border-[var(--sig-warn)]/50 bg-[var(--sig-warn-bg)]/50';
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedEventId(ev.id)}
                  className={`px-3 py-2 rounded border text-left transition-all cursor-pointer ${toneCls} ${
                    active ? 'ring-2 ring-[var(--accent)]' : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-[11px]">
                    <span className="font-semibold text-[var(--text-primary)]">{ev.topic}</span>
                    <span className="font-mono-num text-[var(--text-muted)]">{ev.ageHours}h前</span>
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    影响 {ev.affectedCount} 家核心标的
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 terminal-elevated p-3 space-y-2">
            {activeNews && (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">{activeNews.title}</span>
                  <span className="font-mono-num text-[10.5px] text-[var(--text-muted)]">{activeNews.disclosedAt}</span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">{activeNews.source}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {activeNews.impacts.map((imp, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => imp.symbol && openPulseDrawer(imp.symbol)}
                      className={`p-2 rounded text-left bg-[var(--bg-panel)] border cursor-pointer hover:border-[var(--accent)] ${
                        imp.confidence === 'inferred' ? 'border-dashed border-[var(--border-strong)]' : 'border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="font-medium text-[var(--text-primary)]">{imp.target}</span>
                        <span
                          className={`font-medium ${
                            imp.direction === 'positive' ? 'text-[var(--sig-green)]' : 'text-[var(--sig-red)]'
                          }`}
                        >
                          {imp.direction === 'positive' ? '利好 ↑' : '承压 ↓'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{imp.mechanism}</p>
                      <div className="text-[10px] text-[var(--text-muted)] mt-1">
                        {imp.confidence === 'confirmed' ? '已确认影响（实线）' : '推测性影响（虚线）'}
                        {imp.symbol ? ` · ${imp.symbol}` : ''}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
