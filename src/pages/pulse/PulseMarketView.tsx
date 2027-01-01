import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { PulseSnapshot } from '../../types/investment';
import { getFreshnessTier, getPulseColor } from '../../utils/pulse';
import { DualPulseTreemap, type TreemapDatum } from '../../components/pulse/DualPulseTreemap';
import { PulseVisualLegend } from '../../components/pulse/PulseVisualLegend';
import { EChartBox, getChartPalette } from '../../components/common/EChartBox';

interface PulseMarketViewProps {
  snapshot: PulseSnapshot;
  onHoverStock: (symbol: string | null, e?: React.MouseEvent) => void;
}

type ChipDim =
  | 'volume'
  | 'inst'
  | 'insider'
  | 'unlock'
  | 'buyback'
  | 'epsRev'
  | 'gap'
  | 'trend';

const CHIP_DIMS: { key: ChipDim; label: string }[] = [
  { key: 'volume', label: '异常放量' },
  { key: 'inst', label: '机构增减持' },
  { key: 'insider', label: '管理层增减持' },
  { key: 'unlock', label: '股票解禁' },
  { key: 'buyback', label: '公司回购' },
  { key: 'epsRev', label: '盈利修正' },
  { key: 'gap', label: '财报预期差' },
  { key: 'trend', label: '市场趋势' },
];

export function PulseMarketView({ snapshot, onHoverStock }: PulseMarketViewProps) {
  const market = useAppStore((s) => s.market);
  const theme = useAppStore((s) => s.theme);
  const conv = useAppStore((s) => s.colorConvention);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);

  const [dim, setDim] = useState<ChipDim>('volume');
  const [focusQuad, setFocusQuad] = useState<'ALL' | 'TL' | 'BR'>('ALL');
  const p = getChartPalette(theme);
  const isDark = theme === 'dark';

  const stocks = useMemo(() => dataService.getStocks(market), [market]);

  // 7.1 Market internal breadth strip (current vs prev)
  const breadthStats = useMemo(() => {
    const n = Math.max(1, stocks.length);
    const ma20 = Math.round((stocks.filter((s) => s.ma20DiffPct > 0).length / n) * 100);
    const ma200 = Math.round((stocks.filter((s) => s.ma200DiffPct > 0).length / n) * 100);
    const both = Math.round((stocks.filter((s) => s.ma20DiffPct > 0 && s.ma200DiffPct > 0).length / n) * 100);
    const volSpk = Math.round((stocks.filter((s) => s.volumeRatio >= 2.0).length / n) * 100);
    const epsUp = Math.round((stocks.filter((s) => s.epsRevision30D > 1).length / n) * 100);
    const epsDn = Math.round((stocks.filter((s) => s.epsRevision30D < -1).length / n) * 100);
    const instUp = Math.round((stocks.filter((s) => s.instDeltaQtrPp > 0.5).length / n) * 100);
    return [
      { label: 'MA20上方', curr: ma20, prev: Math.max(12, ma20 - 8), tone: 'accent' },
      { label: 'MA200上方', curr: ma200, prev: Math.max(18, ma200 - 4), tone: 'accent' },
      { label: '双均线共振', curr: both, prev: Math.max(10, both - 7), tone: 'green' },
      { label: '异常放量', curr: volSpk, prev: Math.max(5, volSpk - 6), tone: 'warn' },
      { label: '盈利上调', curr: epsUp, prev: Math.max(15, epsUp - 9), tone: 'green' },
      { label: '盈利下调', curr: epsDn, prev: Math.max(8, epsDn + 3), tone: 'red' },
      { label: '机构增持', curr: instUp, prev: Math.max(15, instUp - 5), tone: 'green' },
    ];
  }, [stocks]);

  // 7.2 Fixed-layout Treemap (changing dim NEVER shuffles stock rectangle coordinates!)
  const treemapItems: TreemapDatum[] = useMemo(
    () =>
      stocks.map((s) => {
        const pt = snapshot.points[s.symbol];
        switch (dim) {
          case 'volume':
            return {
              stock: s,
              score: Math.max(0, (s.volumeRatio - 1) * 38),
              metricText: `${s.volumeRatio.toFixed(1)}x`,
              isAnomaly: true,
            };
          case 'inst':
            return {
              stock: s,
              score: (pt?.instDeltaQtrPp ?? s.instDeltaQtrPp) * 18,
              metricText: `${(pt?.instDeltaQtrPp ?? s.instDeltaQtrPp) > 0 ? '+' : ''}${(pt?.instDeltaQtrPp ?? s.instDeltaQtrPp).toFixed(1)}pp`,
            };
          case 'insider':
            return {
              stock: s,
              score: s.insiderAbnormal ? (s.insiderSignal.includes('买入') || s.insiderSignal.includes('增持') ? 70 : -65) : 0,
              metricText: s.insiderAbnormal ? '异动' : '常规',
              dimmed: !s.insiderAbnormal,
            };
          case 'unlock':
            return {
              stock: s,
              score: s.hasUpcomingUnlock ? -68 : 0,
              metricText: s.hasUpcomingUnlock ? `${s.unlockFloatPct ?? 4}%` : '无',
              dimmed: !s.hasUpcomingUnlock,
            };
          case 'buyback':
            return {
              stock: s,
              score: s.buybackYieldPct * 22,
              metricText: `${s.buybackYieldPct.toFixed(1)}%`,
              dimmed: s.buybackYieldPct < 0.3,
            };
          case 'epsRev':
            return {
              stock: s,
              score: (pt?.epsRevisionWindow ?? s.epsRevision30D) * 9,
              metricText: `${(pt?.epsRevisionWindow ?? s.epsRevision30D) > 0 ? '+' : ''}${(pt?.epsRevisionWindow ?? s.epsRevision30D).toFixed(1)}%`,
            };
          case 'gap':
            return {
              stock: s,
              score: s.forecastDiffPp * 9,
              metricText: `${s.forecastDiffPp > 0 ? '+' : ''}${s.forecastDiffPp.toFixed(1)}pp`,
            };
          case 'trend':
          default:
            return {
              stock: s,
              score: s.ma20DiffPct * 5.5,
              metricText: `${s.ma20DiffPct > 0 ? '+' : ''}${s.ma20DiffPct.toFixed(1)}%`,
            };
        }
      }),
    [stocks, snapshot, dim],
  );

  // 7.3 Price vs Earnings Revision 4-Quadrant Divergence Scatter
  const divOption: EChartsOption = useMemo(() => {
    const filtered = stocks.filter((s) => {
      const pt = snapshot.points[s.symbol];
      const px = pt?.priceChangeWindow ?? s.priceChange30D;
      const rev = pt?.epsRevisionWindow ?? s.epsRevision30D;
      if (focusQuad === 'TL') return px < 0 && rev > 0;
      if (focusQuad === 'BR') return px > 0 && rev < 0;
      return true;
    });

    const pxVals = stocks.map((s) => snapshot.points[s.symbol]?.priceChangeWindow ?? s.priceChange30D);
    const revVals = stocks.map((s) => snapshot.points[s.symbol]?.epsRevisionWindow ?? s.epsRevision30D);
    const xMin = Math.min(-5, Math.floor((Math.min(0, ...pxVals) - 3) / 5) * 5);
    const xMax = Math.max(8, Math.ceil((Math.max(0, ...pxVals) + 4) / 5) * 5);
    const yMin = Math.min(-4, Math.floor((Math.min(0, ...revVals) - 1.5) * 2) / 2);
    const yMax = Math.max(6, Math.ceil((Math.max(0, ...revVals) + 2) * 2) / 2);

    return {
      tooltip: {
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        formatter: (pr: unknown) => {
          const d = (pr as { data: { name: string; value: number[] } }).data;
          return `<strong>${d.name}</strong><br/>股价变化：${d.value[0]}%<br/>盈利修正：${d.value[1]}%<br/>ΔIRR：${d.value[3] > 0 ? '+' : ''}${d.value[3]}pp`;
        },
      },
      grid: { top: 44, left: 50, right: 28, bottom: 44 },
      xAxis: {
        type: 'value',
        name: '股价变化 (%)',
        nameLocation: 'middle',
        nameGap: 24,
        min: xMin,
        max: xMax,
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: '盈利修正(%)',
        min: yMin,
        max: yMax,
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
            distance: 6,
            formatter: (pr: unknown) => (pr as { data: { name: string } }).data.name,
            fontSize: 10,
            color: p.text,
            textBorderColor: p.panel,
            textBorderWidth: 2.5,
          },
          labelLayout: { hideOverlap: true, moveOverlap: 'shiftY' },
          labelLine: { show: true, length: 6, lineStyle: { color: p.muted, width: 0.8, opacity: 0.55 } },
          data: filtered.map((s) => {
            const pt = snapshot.points[s.symbol];
            const px = pt?.priceChangeWindow ?? s.priceChange30D;
            const rev = pt?.epsRevisionWindow ?? s.epsRevision30D;
            const dIRR = Number((s.expectedIRR - s.prevIRR30D).toFixed(1));
            const fresh = getFreshnessTier(s) === 'fresh_24h';
            return {
              name: s.market === 'CN' ? s.name : s.symbol,
              stockSymbol: s.symbol,
              value: [px, rev, s.market === 'CN' ? s.marketCapB / 7.2 : s.marketCapB, dIRR],
              itemStyle: {
                color: getPulseColor(dIRR * 10, conv, isDark),
                borderColor: fresh ? p.accent : p.panel,
                borderWidth: fresh ? 2 : 1,
                opacity: 0.92,
              },
            };
          }),
          markArea: {
            silent: true,
            label: {
              color: p.muted,
              fontSize: 10.5,
              fontWeight: 600,
              distance: 8,
              padding: [3, 6],
              borderRadius: 3,
              backgroundColor: isDark ? 'rgba(19,23,29,0.78)' : 'rgba(255,255,255,0.88)',
            },
            data: [
              [
                { xAxis: xMin, yAxis: 0, itemStyle: { color: isDark ? 'rgba(50,184,144,0.07)' : 'rgba(50,184,144,0.08)' }, name: '潜在机会（上修但跌）', label: { position: 'insideTopLeft', color: p.green } },
                { xAxis: 0, yAxis: yMax },
              ],
              [
                { xAxis: 0, yAxis: yMin, itemStyle: { color: isDark ? 'rgba(227,107,114,0.07)' : 'rgba(227,107,114,0.08)' }, name: '估值风险（下修但涨）', label: { position: 'insideBottomRight', color: p.red } },
                { xAxis: xMax, yAxis: 0 },
              ],
            ],
          },
        },
      ],
    };
  }, [stocks, snapshot, focusQuad, p, conv, isDark]);

  // 7.4 Abnormal Volume Bubble Map
  const volOption: EChartsOption = useMemo(() => {
    const spikeStocks = stocks.filter((s) => s.volumeRatio >= 1.6);
    return {
      tooltip: {
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        formatter: (pr: unknown) => {
          const d = (pr as { data: { name: string; value: number[]; reason: string; unknown: boolean } }).data;
          return `<strong>${d.name}</strong><br/>放量倍数：${d.value[1]}x<br/>相对行业强弱：${d.value[0] > 0 ? '+' : ''}${d.value[0]}%<br/>原因：${d.unknown ? '<span style="color:#D7A54A">原因待确认</span>' : d.reason}`;
        },
      },
      grid: { top: 34, left: 50, right: 24, bottom: 44 },
      xAxis: {
        type: 'value',
        name: '相对行业涨跌幅 (%)',
        nameLocation: 'middle',
        nameGap: 24,
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: '放量倍数(x)',
        nameTextStyle: { align: 'left' },
        min: 1.2,
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: (val: number[]) => Math.max(16, Math.min(48, val[1] * 12)),
          label: {
            show: true,
            position: 'inside',
            formatter: (pr: unknown) => (pr as { data: { short: string } }).data.short,
            fontSize: 9.5,
            color: '#F8FAFC',
            textBorderColor: 'rgba(15,23,42,0.55)',
            textBorderWidth: 2,
          },
          emphasis: { scale: 1.15 },
          data: spikeStocks.map((s) => {
            const unknown = s.volumeReason.includes('待确认');
            return {
              name: `${s.name} (${s.symbol})`,
              short: s.market === 'CN' ? s.name.slice(0, 2) : s.symbol,
              stockSymbol: s.symbol,
              reason: s.volumeReason,
              unknown,
              value: [s.relStrengthSectorPct, s.volumeRatio],
              itemStyle: {
                color: getPulseColor(s.relStrengthSectorPct * 8, conv, isDark),
                borderColor: unknown ? p.warn : p.border,
                borderWidth: unknown ? 2.5 : 1,
                borderType: unknown ? 'dashed' : 'solid',
                opacity: 0.9,
              },
            };
          }),
        },
      ],
    };
  }, [stocks, p, conv, isDark]);

  return (
    <div className="space-y-3">
      {/* 7.1 Compact Market Breadth Bars */}
      <section className="terminal-panel p-3">
        <div className="flex items-baseline justify-between mb-2">
          <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">市场内部状态（当前 vs 上一窗口）</h2>
          <span className="text-[11px] text-[var(--text-muted)]">色条=当前占比 · 竖线=上一窗口 · pp=占比变化</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {breadthStats.map((st) => {
            const diff = st.curr - st.prev;
            return (
              <div key={st.label} className="space-y-1">
                <div className="flex items-baseline justify-between text-[11px] gap-1">
                  <span className="text-[var(--text-secondary)] truncate">{st.label}</span>
                  <span className="font-mono-num shrink-0">
                    <span className="font-semibold text-[var(--text-primary)]">{st.curr}%</span>
                    <span className={`ml-1 text-[10px] ${diff >= 0 ? 'text-[var(--sig-green)]' : 'text-[var(--sig-red)]'}`}>
                      {diff >= 0 ? '+' : ''}{diff}pp
                    </span>
                  </span>
                </div>
              <div className="relative h-2 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-visible">
                <div
                  className="h-full rounded-sm"
                  style={{
                    width: `${st.curr}%`,
                    backgroundColor:
                      st.tone === 'green'
                        ? 'var(--sig-green)'
                        : st.tone === 'red'
                          ? 'var(--sig-red)'
                          : st.tone === 'warn'
                            ? 'var(--sig-warn)'
                            : 'var(--accent)',
                  }}
                />
                <div
                  className="absolute -top-0.5 -bottom-0.5 w-[2px] bg-[var(--text-primary)]/80"
                  style={{ left: `${st.prev}%` }}
                  title={`上期: ${st.prev}%`}
                />
              </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7.2 Multi-Dimension Fixed-Layout Treemap */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 p-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)]">
            {CHIP_DIMS.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setDim(d.key)}
                className={`px-2.5 py-1 text-[11.5px] rounded-sm cursor-pointer ${
                  dim === d.key
                    ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <PulseVisualLegend mode={dim === 'volume' ? 'anomaly' : 'direction'} compact />
        </div>

        <DualPulseTreemap
          items={treemapItems}
          title={`市场筹码热图 · ${CHIP_DIMS.find((c) => c.key === dim)?.label}`}
          subtitle="切换维度时严格保持每只股票空间位置不变，利用空间记忆快速对比"
          hierarchy="sector"
          areaWeight="marketCap"
          anomalyMode={dim === 'volume'}
          onSelectStock={(sym) => openPulseDrawer(sym)}
          onHoverStock={onHoverStock}
          height={295}
        />
      </div>

      {/* 7.3 Divergence Scatter + 7.4 Abnormal Volume Bubble Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <section className="terminal-panel p-3.5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div>
              <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">股价与盈利预期背离四象限</h2>
              <p className="text-[11px] text-[var(--text-muted)]">重点高亮左上「上修但跌」与右下「下修但涨」</p>
            </div>
            <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[10.5px]">
              {[
                { k: 'ALL', l: '全部' },
                { k: 'TL', l: '放大机会' },
                { k: 'BR', l: '放大风险' },
              ].map((q) => (
                <button
                  key={q.k}
                  type="button"
                  onClick={() => setFocusQuad(q.k as 'ALL' | 'TL' | 'BR')}
                  className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                    focusQuad === q.k ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {q.l}
                </button>
              ))}
            </div>
          </div>
          <EChartBox
            option={divOption}
            height={330}
            onChartClick={(pr) => {
              const d = (pr as { data?: { stockSymbol?: string } }).data;
              if (d?.stockSymbol) openPulseDrawer(d.stockSymbol);
            }}
          />
        </section>

        <section className="terminal-panel p-3.5 lg:col-span-6">
          <div className="mb-2">
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">异常成交气泡地图</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              面积=放量程度 · 颜色=相对行业强弱 · 琥珀虚线框=「显著放量但原因待确认」
            </p>
          </div>
          <EChartBox
            option={volOption}
            height={330}
            onChartClick={(pr) => {
              const d = (pr as { data?: { stockSymbol?: string } }).data;
              if (d?.stockSymbol) openPulseDrawer(d.stockSymbol);
            }}
          />
        </section>
      </div>
    </div>
  );
}
