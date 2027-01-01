import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { dataService } from '../services/dataService';
import { useAppStore } from '../store/useAppStore';
import { EChartBox, getChartPalette } from '../components/common/EChartBox';
import { CorrelationHeatmap } from '../components/charts/CorrelationHeatmap';
import { DataFreshness, TabBar, type TabOption } from '../components/common/MetricPrimitives';
import { fmtPct, fmtPp, getDirectionColorClass } from '../utils/calculations';

type RegimeTab = 'cycle' | 'liquidity' | 'valuation' | 'sentiment' | 'style';

const TABS: TabOption<RegimeTab>[] = [
  { key: 'cycle', label: '经济周期' },
  { key: 'liquidity', label: '流动性与信用' },
  { key: 'valuation', label: '市场估值' },
  { key: 'sentiment', label: '市场情绪' },
  { key: 'style', label: '持仓风格' },
];

export function MarketRegimePage() {
  const regime = dataService.getMarketRegime();
  const market = useAppStore((s) => s.market);
  const tab = useAppStore((s) => s.marketRegimeTab);
  const setTab = useAppStore((s) => s.setMarketRegimeTab);
  const theme = useAppStore((s) => s.theme);
  const conv = useAppStore((s) => s.colorConvention);
  const openStockDetail = useAppStore((s) => s.openStockDetail);

  const p = getChartPalette(theme);

  // Merrill Clock 4-quadrant trajectory
  const merrillOption: EChartsOption = useMemo(() => {
    const pts = regime.merrillTrajectory;
    return {
      tooltip: {
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        formatter: (params: unknown) => {
          const item = (params as { data: { value: [number, number]; month: string; phase: string } }).data;
          return `${item.month} · ${item.phase}<br/>增长变化：${item.value[0]}<br/>通胀变化：${item.value[1]}`;
        },
      },
      grid: { top: 44, left: 54, right: 34, bottom: 44 },
      xAxis: {
        type: 'value',
        name: '经济增长变化 →',
        nameLocation: 'middle',
        nameGap: 26,
        min: -1,
        max: 1,
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: '通胀变化 ↑',
        nameGap: 10,
        nameTextStyle: { align: 'left' },
        min: -1,
        max: 1,
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      series: [
        {
          type: 'line',
          symbolSize: 8,
          lineStyle: { color: p.accent, width: 2 },
          itemStyle: { color: p.accent },
          data: pts.map((d, i) => ({
            value: [d.growth, d.inflation],
            month: d.month,
            phase: d.phase,
            symbolSize: i === pts.length - 1 ? 14 : i === 0 ? 9 : 6,
            itemStyle: {
              color: i === pts.length - 1 ? p.warn : p.accent,
              borderColor: p.panel,
              borderWidth: i === pts.length - 1 ? 2 : 0,
            },
            label:
              i === 0 || i === 5 || i === pts.length - 1
                ? {
                    show: true,
                    position: i === pts.length - 1 ? 'bottom' : 'top',
                    distance: i === pts.length - 1 ? 7 : 5,
                    formatter: d.month.slice(2),
                    color: i === pts.length - 1 ? p.warn : p.secondary,
                    fontSize: 10,
                    fontWeight: i === pts.length - 1 ? 'bold' : 'normal',
                  }
                : { show: false },
          })),
          markArea: {
            silent: true,
            label: { fontSize: 11.5, fontWeight: 600, distance: 10, padding: [3, 6], borderRadius: 3 },
            data: [
              [{ xAxis: 0, yAxis: 0, itemStyle: { color: 'rgba(215,165,74,0.07)' }, name: '过热 (商品)', label: { position: 'insideTopRight', color: p.warn, backgroundColor: theme === 'dark' ? 'rgba(19,23,29,0.7)' : 'rgba(255,255,255,0.85)' } }, { xAxis: 1, yAxis: 1 }],
              [{ xAxis: -1, yAxis: 0, itemStyle: { color: 'rgba(227,107,114,0.07)' }, name: '滞胀 (现金)', label: { position: 'insideTopLeft', color: p.red, backgroundColor: theme === 'dark' ? 'rgba(19,23,29,0.7)' : 'rgba(255,255,255,0.85)' } }, { xAxis: 0, yAxis: 1 }],
              [{ xAxis: -1, yAxis: -1, itemStyle: { color: 'rgba(87,157,255,0.07)' }, name: '衰退 (债券)', label: { position: 'insideBottomLeft', color: p.accent, backgroundColor: theme === 'dark' ? 'rgba(19,23,29,0.7)' : 'rgba(255,255,255,0.85)' } }, { xAxis: 0, yAxis: 0 }],
              [{ xAxis: 0, yAxis: -1, itemStyle: { color: 'rgba(50,184,144,0.08)' }, name: '复苏 (股票)', label: { position: 'insideBottomRight', color: p.green, backgroundColor: theme === 'dark' ? 'rgba(19,23,29,0.7)' : 'rgba(255,255,255,0.85)' } }, { xAxis: 1, yAxis: 0 }],
            ],
          },
        },
      ],
    };
  }, [regime, p, theme]);

  const phasePerfOption: EChartsOption = useMemo(() => {
    const phases = regime.assetPerformanceByPhase;
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: p.elevated, borderColor: p.border, textStyle: { color: p.text, fontSize: 12 } },
      legend: { top: 0, textStyle: { color: p.secondary, fontSize: 11 } },
      grid: { top: 32, left: 42, right: 16, bottom: 26 },
      xAxis: { type: 'category', data: phases.map((d) => d.phase), axisLabel: { color: p.secondary } },
      yAxis: { type: 'value', axisLabel: { color: p.muted, formatter: '{value}%' }, splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } } },
      series: [
        { name: '股票', type: 'bar', data: phases.map((d) => d.equity), itemStyle: { color: p.accent } },
        { name: '债券', type: 'bar', data: phases.map((d) => d.bond), itemStyle: { color: p.green } },
        { name: '商品', type: 'bar', data: phases.map((d) => d.commodity), itemStyle: { color: p.warn } },
        { name: '现金', type: 'bar', data: phases.map((d) => d.cash), itemStyle: { color: p.muted } },
      ],
    };
  }, [regime, p]);

  const yieldsOption: EChartsOption = useMemo(() => ({
    tooltip: { trigger: 'axis', backgroundColor: p.elevated, borderColor: p.border, textStyle: { color: p.text, fontSize: 12 } },
    legend: { top: 0, textStyle: { color: p.secondary, fontSize: 11 } },
    grid: { top: 30, left: 42, right: 42, bottom: 24 },
    xAxis: { type: 'category', data: regime.liquiditySeries.dates, boundaryGap: false, axisLabel: { color: p.muted, fontSize: 10 } },
    yAxis: [
      { type: 'value', scale: true, axisLabel: { color: p.muted, formatter: '{value}%' }, splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } } },
      { type: 'value', name: '利差bp', axisLabel: { color: p.muted, fontSize: 10 }, splitLine: { show: false } },
    ],
    series: [
      { name: 'US 10Y', type: 'line', data: regime.liquiditySeries.us10Y, lineStyle: { color: p.accent, width: 2 }, showSymbol: false },
      { name: 'US 2Y', type: 'line', data: regime.liquiditySeries.us2Y, lineStyle: { color: p.cyan, width: 1.6 }, showSymbol: false },
      { name: '10Y-2Y(bp)', type: 'bar', yAxisIndex: 1, data: regime.liquiditySeries.termSpread, itemStyle: { color: p.isDark ? 'rgba(50,184,144,0.35)' : 'rgba(15,147,108,0.28)' } },
    ],
  }), [regime, p]);

  const creditOption: EChartsOption = useMemo(() => ({
    tooltip: { trigger: 'axis', backgroundColor: p.elevated, borderColor: p.border, textStyle: { color: p.text, fontSize: 12 } },
    legend: { top: 0, textStyle: { color: p.secondary, fontSize: 11 } },
    grid: { top: 30, left: 44, right: 18, bottom: 24 },
    xAxis: { type: 'category', data: regime.liquiditySeries.dates, boundaryGap: false, axisLabel: { color: p.muted, fontSize: 10 } },
    yAxis: { type: 'value', scale: true, axisLabel: { color: p.muted, formatter: '{value}bp' }, splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } } },
    series: [
      { name: 'HY信用利差', type: 'line', data: regime.liquiditySeries.hySpreadBps, lineStyle: { color: p.warn, width: 2 }, showSymbol: false },
      { name: 'IG信用利差', type: 'line', data: regime.liquiditySeries.igSpreadBps, lineStyle: { color: p.accent, width: 2 }, showSymbol: false },
      { name: 'CDS指数', type: 'line', data: regime.liquiditySeries.cdsBps, lineStyle: { color: p.green, width: 1.6, type: 'dashed' }, showSymbol: false },
    ],
  }), [regime, p]);

  const valuationOption: EChartsOption = useMemo(() => ({
    tooltip: { trigger: 'axis', backgroundColor: p.elevated, borderColor: p.border, textStyle: { color: p.text, fontSize: 12 } },
    legend: { top: 0, textStyle: { color: p.secondary, fontSize: 11 } },
    grid: { top: 30, left: 44, right: 44, bottom: 24 },
    xAxis: { type: 'category', data: regime.valuationData.dates, boundaryGap: false, axisLabel: { color: p.muted, fontSize: 10 } },
    yAxis: [
      { type: 'value', scale: true, name: 'PE(x)', axisLabel: { color: p.muted }, splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } } },
      { type: 'value', name: 'ERP(%)', axisLabel: { color: p.muted, formatter: '{value}%' }, splitLine: { show: false } },
    ],
    series: [
      {
        name: 'Forward PE',
        type: 'line',
        data: regime.valuationData.pe,
        lineStyle: { color: p.accent, width: 2 },
        markLine: { silent: true, lineStyle: { color: p.warn, type: 'dashed' }, data: [{ yAxis: 19.8, name: '历史均值' }] },
      },
      { name: '股票风险溢价ERP', type: 'line', yAxisIndex: 1, data: regime.valuationData.erp, lineStyle: { color: p.green, width: 2 } },
    ],
  }), [regime, p]);

  const goldRatioOption: EChartsOption = useMemo(() => ({
    tooltip: { trigger: 'axis', backgroundColor: p.elevated, borderColor: p.border, textStyle: { color: p.text, fontSize: 12 } },
    legend: { top: 0, textStyle: { color: p.secondary, fontSize: 11 } },
    grid: { top: 30, left: 44, right: 44, bottom: 24 },
    xAxis: { type: 'category', data: regime.valuationData.dates, boundaryGap: false, axisLabel: { color: p.muted, fontSize: 10 } },
    yAxis: [
      { type: 'value', scale: true, axisLabel: { color: p.muted }, splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } } },
      { type: 'value', scale: true, axisLabel: { color: p.muted }, splitLine: { show: false } },
    ],
    series: [
      { name: '股债收益比', type: 'line', data: regime.valuationData.equityBondRatio, lineStyle: { color: p.accent, width: 2 } },
      { name: '黄金市值/M2', type: 'line', yAxisIndex: 1, data: regime.valuationData.goldM2, lineStyle: { color: p.warn, width: 2 } },
    ],
  }), [regime, p]);

  const breadthOption: EChartsOption = useMemo(() => ({
    tooltip: { trigger: 'axis', backgroundColor: p.elevated, borderColor: p.border, textStyle: { color: p.text, fontSize: 12 } },
    legend: { top: 0, textStyle: { color: p.secondary, fontSize: 11 } },
    grid: { top: 30, left: 44, right: 16, bottom: 24 },
    xAxis: { type: 'category', data: regime.sentimentData.dates, boundaryGap: false, axisLabel: { color: p.muted, fontSize: 10 } },
    yAxis: { type: 'value', min: 30, max: 90, axisLabel: { color: p.muted, formatter: '{value}%' }, splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } } },
    series: [
      { name: 'MA20以上占比', type: 'line', data: regime.sentimentData.pctAboveMA20, lineStyle: { color: p.accent, width: 2 }, showSymbol: false },
      { name: 'MA200以上占比', type: 'line', data: regime.sentimentData.pctAboveMA200, lineStyle: { color: p.green, width: 2 }, showSymbol: false },
      { name: 'Top10成交集中度', type: 'line', data: regime.sentimentData.top10Concentration, lineStyle: { color: p.warn, width: 1.6, type: 'dashed' }, showSymbol: false },
      { name: 'ETF成交占比', type: 'line', data: regime.sentimentData.etfSharePct, lineStyle: { color: p.purple, width: 1.6, type: 'dotted' }, showSymbol: false },
    ],
  }), [regime, p]);

  const divergenceOption: EChartsOption = useMemo(() => ({
    tooltip: { trigger: 'axis', backgroundColor: p.elevated, borderColor: p.border, textStyle: { color: p.text, fontSize: 12 } },
    legend: { top: 0, textStyle: { color: p.secondary, fontSize: 11 } },
    grid: { top: 30, left: 44, right: 16, bottom: 24 },
    xAxis: { type: 'category', data: regime.sentimentData.dates, boundaryGap: false, axisLabel: { color: p.muted, fontSize: 10 } },
    yAxis: { type: 'value', scale: true, axisLabel: { color: p.muted }, splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } } },
    series: [
      { name: '宽基指数 (基期=100)', type: 'line', data: regime.sentimentData.indexIdx, lineStyle: { color: p.accent, width: 2 }, showSymbol: false },
      { name: '市场广度指数 (基期=100)', type: 'line', data: regime.sentimentData.breadthIdx, lineStyle: { color: p.red, width: 2, type: 'dashed' }, showSymbol: false },
    ],
  }), [regime, p]);

  const styleOption: EChartsOption = useMemo(() => ({
    tooltip: { trigger: 'axis', backgroundColor: p.elevated, borderColor: p.border, textStyle: { color: p.text, fontSize: 12 } },
    legend: { top: 0, textStyle: { color: p.secondary, fontSize: 11 } },
    grid: { top: 30, left: 44, right: 16, bottom: 24 },
    xAxis: { type: 'category', data: regime.styleData.dates, boundaryGap: false, axisLabel: { color: p.muted, fontSize: 10 } },
    yAxis: { type: 'value', scale: true, axisLabel: { color: p.muted }, splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } } },
    series: [
      { name: '成长 / 价值', type: 'line', data: regime.styleData.growthVsValue, lineStyle: { color: p.accent, width: 2 }, showSymbol: false },
      { name: '大盘 / 小盘', type: 'line', data: regime.styleData.largeVsSmall, lineStyle: { color: p.green, width: 2 }, showSymbol: false },
      { name: '周期 / 防守', type: 'line', data: regime.styleData.cyclicalVsDefensive, lineStyle: { color: p.warn, width: 1.8, type: 'dashed' }, showSymbol: false },
    ],
  }), [regime, p]);

  const financingRows = useMemo(
    () => (market === 'ALL' ? regime.creditFinancingList : regime.creditFinancingList.filter((r) => r.market === market)),
    [regime.creditFinancingList, market],
  );

  return (
    <div className="p-3 lg:p-4 space-y-3 max-w-[1680px] mx-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[19px] font-semibold text-[var(--text-primary)] tracking-tight">市场环境 Market Regime</h1>
          <span className="text-[12px] text-[var(--text-muted)]">决定当前整体风险预算与资产风格</span>
        </div>
        <DataFreshness updatedAt={regime.updatedAt} />
      </div>

      {/* Top Conclusion Summary Strip */}
      <section aria-label="当前市场结论" className="terminal-panel px-4 py-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-2 pb-2.5 border-b border-[var(--border-subtle)]">
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">所处周期</div>
            <div className="text-[16px] font-semibold text-[var(--text-primary)] mt-0.5">
              {regime.cyclePhase}
              <span className="ml-1.5 text-[11px] font-normal text-[var(--text-muted)]">上期 {regime.prevCyclePhase}</span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">风险状态</div>
            <div className="text-[16px] font-semibold text-[var(--sig-green)] mt-0.5">{regime.riskState}</div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">适合持仓风格</div>
            <div className="text-[16px] font-semibold text-[var(--accent)] mt-0.5">{regime.recommendedStyle}</div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">建议股票预算</div>
            <div className="font-mono-num text-[16px] font-semibold text-[var(--text-primary)] mt-0.5">
              {regime.equityBudgetPct}%
              <span className="ml-1.5 text-[11px] font-normal text-[var(--sig-green)]">
                {fmtPp(regime.equityBudgetPct - regime.prevEquityBudgetPct, 0)}
              </span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">建议防守预算</div>
            <div className="font-mono-num text-[16px] font-semibold text-[var(--text-primary)] mt-0.5">
              {regime.defenseBudgetPct}%
              <span className="ml-1.5 text-[11px] font-normal text-[var(--text-muted)]">
                原 {regime.prevDefenseBudgetPct}%
              </span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">持仓风格匹配度</div>
            <div className="font-mono-num text-[16px] font-semibold text-[var(--text-primary)] mt-0.5">
              {regime.styleData.portfolioStyleMatchPct}%
            </div>
          </div>
        </div>
        <p className="text-[12px] text-[var(--text-secondary)] mt-2">{regime.changeSummary}</p>
      </section>

      {/* Tabs Container */}
      <section className="terminal-panel overflow-hidden">
        <div className="px-3 pt-1 border-b border-[var(--border-subtle)]">
          <TabBar tabs={TABS} active={tab} onChange={setTab} ariaLabel="市场环境分析维度" />
        </div>

        <div className="p-3.5">
          {tab === 'cycle' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7">
                <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-1">美林时钟四象限与12个月轨迹</h2>
                <p className="text-[11px] text-[var(--text-muted)] mb-2">横轴为经济增长动量变化，纵轴为通胀变化；黄点为当前所处阶段</p>
                <EChartBox option={merrillOption} height={340} />
              </div>
              <div className="lg:col-span-5">
                <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-1">各周期历史资产年化表现</h2>
                <p className="text-[11px] text-[var(--text-muted)] mb-2">用于交叉验证复苏期股票与防守资产的风险收益比</p>
                <EChartBox option={phasePerfOption} height={340} />
              </div>
            </div>
          )}

          {tab === 'liquidity' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-1">国债收益率与期限利差 (10Y / 2Y)</h2>
                  <EChartBox option={yieldsOption} height={270} />
                </div>
                <div>
                  <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-1">企业信用利差与 CDS 趋势</h2>
                  <EChartBox option={creditOption} height={270} />
                </div>
              </div>
              <div>
                <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-2">重点企业融资成本与基准利差变化</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-[12.5px] border-collapse">
                    <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                      <tr>
                        <th className="py-1.5 text-left font-medium">企业</th>
                        <th className="py-1.5 text-left font-medium">市场</th>
                        <th className="py-1.5 text-left font-medium">信用评级</th>
                        <th className="py-1.5 text-left font-medium">对标国债基准</th>
                        <th className="py-1.5 text-right font-medium">债券收益率</th>
                        <th className="py-1.5 text-right font-medium">当前利差</th>
                        <th className="py-1.5 text-right font-medium">90日变化</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                      {financingRows.map((row) => (
                        <tr
                          key={row.symbol}
                          onClick={() => openStockDetail(row.symbol)}
                          className="hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <td className="py-2 font-sans">
                            <span className="font-medium text-[var(--text-primary)]">{row.name}</span>
                            <span className="ml-2 font-mono-num text-[11px] text-[var(--accent)]">{row.symbol}</span>
                          </td>
                          <td className="py-2 font-sans text-[var(--text-secondary)]">{row.market === 'US' ? '美股' : 'A股'}</td>
                          <td className="py-2 text-[var(--text-primary)]">{row.rating}</td>
                          <td className="py-2 text-[var(--text-secondary)]">{row.refBenchmark}</td>
                          <td className="py-2 text-right text-[var(--text-primary)]">{fmtPct(row.yieldPct, 2)}</td>
                          <td className="py-2 text-right text-[var(--text-primary)]">{row.spreadBps}bp</td>
                          <td className={`py-2 text-right font-medium ${row.spreadDelta90DBps > 10 ? 'text-[var(--sig-red)]' : 'text-[var(--sig-green)]'}`}>
                            {row.spreadDelta90DBps > 0 ? '+' : ''}{row.spreadDelta90DBps}bp
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'valuation' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-3 border-b border-[var(--border-subtle)]">
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">市场 Forward PE</div>
                  <div className="font-mono-num text-[18px] font-semibold text-[var(--text-primary)]">
                    {regime.valuationData.currentPE.toFixed(1)}x
                    <span className="ml-2 text-[11px] text-[var(--sig-warn)]">分位 {regime.valuationData.pePercentile}%</span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">股票风险溢价 (ERP)</div>
                  <div className="font-mono-num text-[18px] font-semibold text-[var(--text-primary)]">
                    {fmtPct(regime.valuationData.currentERP, 2)}
                    <span className="ml-2 text-[11px] text-[var(--sig-warn)]">分位 {regime.valuationData.erpPercentile}%</span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">黄金市值 / M2</div>
                  <div className="font-mono-num text-[18px] font-semibold text-[var(--text-primary)]">
                    {regime.valuationData.currentGoldM2.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">市场估值结论</div>
                  <div className="text-[18px] font-semibold text-[var(--sig-warn)]">偏高但未极端</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-1">市场 PE 与股票风险溢价历史轨迹</h2>
                  <EChartBox option={valuationOption} height={290} />
                </div>
                <div>
                  <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-1">股债收益比与黄金市值 / M2</h2>
                  <EChartBox option={goldRatioOption} height={290} />
                </div>
              </div>
            </div>
          )}

          {tab === 'sentiment' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-1">市场广度、集中度与 ETF 成交占比</h2>
                <p className="text-[11px] text-[var(--text-muted)] mb-2">观察内部结构是否健康，警惕龙头独涨与集中度过热</p>
                <EChartBox option={breadthOption} height={310} />
              </div>
              <div>
                <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-1">指数与市场广度背离监测</h2>
                <p className="text-[11px] text-[var(--text-muted)] mb-2">近期指数继续上行而广度回落，显示短线分化加剧</p>
                <EChartBox option={divergenceOption} height={310} />
              </div>
            </div>
          )}

          {tab === 'style' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-6">
                  <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-1">风格相对强弱走势 (基期=100)</h2>
                  <EChartBox option={styleOption} height={290} />
                </div>
                <div className="lg:col-span-6">
                  <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-1">核心行业相关性矩阵</h2>
                  <CorrelationHeatmap
                    labels={regime.styleData.sectorCorrLabels}
                    matrix={regime.styleData.sectorCorrMatrix}
                    height={290}
                  />
                </div>
              </div>

              <div>
                <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-2">行业30日资金流向与拥挤度变化</h2>
                <table className="w-full text-[12.5px] border-collapse">
                  <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-1.5 text-left font-medium">行业</th>
                      <th className="py-1.5 text-right font-medium">30日净流向 ($B)</th>
                      <th className="py-1.5 text-right font-medium">环比变动</th>
                      <th className="py-1.5 text-right font-medium">交易拥挤度分位</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                    {regime.styleData.sectorFlows.map((sf) => (
                      <tr key={sf.sector} className="hover:bg-[var(--bg-hover)]/60">
                        <td className="py-2 font-sans text-[var(--text-primary)]">{sf.sector}</td>
                        <td className={`py-2 text-right font-medium ${getDirectionColorClass(sf.flow30DB, conv)}`}>
                          {sf.flow30DB > 0 ? '+' : ''}{sf.flow30DB.toFixed(1)}B
                        </td>
                        <td className={`py-2 text-right ${getDirectionColorClass(sf.flowDeltaPct, conv)}`}>
                          {fmtPct(sf.flowDeltaPct, 1, true)}
                        </td>
                        <td className="py-2 text-right">
                          <span className={sf.crowding >= 75 ? 'text-[var(--sig-warn)] font-semibold' : 'text-[var(--text-secondary)]'}>
                            {sf.crowding}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
