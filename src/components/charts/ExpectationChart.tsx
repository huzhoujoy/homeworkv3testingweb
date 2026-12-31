import { useMemo, useState } from 'react';
import type { EChartsOption, SeriesOption } from 'echarts';
import { EChartBox, getChartPalette } from './../common/EChartBox';
import { useAppStore } from '../../store/useAppStore';
import type { StockRecord } from '../../types/investment';

interface ExpectationChartProps {
  stock: StockRecord;
  height?: number;
  compact?: boolean;
}

export function ExpectationChart({ stock, height = 310, compact = false }: ExpectationChartProps) {
  const theme = useAppStore((s) => s.theme);
  const [range, setRange] = useState<'6M' | '1Y'>('1Y');
  const [showNI, setShowNI] = useState(false);
  const [showPE, setShowPE] = useState(!compact);
  const [showMyForecast, setShowMyForecast] = useState(true);

  const seriesData = useMemo(() => {
    const raw = range === '6M' ? stock.expectationSeries.slice(-7) : stock.expectationSeries;
    if (raw.length === 0) return [];
    const baseP = raw[0].priceIdx || 100;
    const baseE = raw[0].epsConsensusIdx || 100;
    const baseNI = raw[0].netIncomeConsensusIdx || 100;
    const baseMy = raw[0].myForecastIdx || 100;
    return raw.map((pt) => ({
      ...pt,
      priceIdx: Number(((pt.priceIdx / baseP) * 100).toFixed(1)),
      epsConsensusIdx: Number(((pt.epsConsensusIdx / baseE) * 100).toFixed(1)),
      netIncomeConsensusIdx: Number(((pt.netIncomeConsensusIdx / baseNI) * 100).toFixed(1)),
      myForecastIdx: Number(((pt.myForecastIdx / baseMy) * 100).toFixed(1)),
    }));
  }, [stock.expectationSeries, range]);

  const option: EChartsOption = useMemo(() => {
    const p = getChartPalette(theme);
    const dates = seriesData.map((d) => d.date);
    const eventPoints = seriesData
      .filter((d): d is typeof d & { eventLabel: string } => Boolean(d.eventLabel))
      .map((d) => ({
        name: d.eventLabel,
        coord: [d.date, d.priceIdx] as [string, number],
        value: d.eventLabel,
      }));

    const series: SeriesOption[] = [
      {
        name: '股价指数',
        type: 'line',
        data: seriesData.map((d) => d.priceIdx),
        smooth: 0.25,
        showSymbol: false,
        symbolSize: 6,
        lineStyle: { color: p.accent, width: 2.2 },
        itemStyle: { color: p.accent },
        markPoint: compact
          ? undefined
          : {
              symbol: 'circle',
              symbolSize: 7,
              itemStyle: { color: p.warn, borderColor: p.panel, borderWidth: 1.5 },
              label: {
                show: true,
                position: 'top',
                formatter: '{b}',
                color: p.secondary,
                fontSize: 10,
                distance: 5,
              },
              data: eventPoints,
            },
      },
      {
        name: 'FY+1 EPS一致预期',
        type: 'line',
        data: seriesData.map((d) => d.epsConsensusIdx),
        smooth: 0.2,
        showSymbol: false,
        lineStyle: { color: p.green, width: 2 },
        itemStyle: { color: p.green },
      },
    ];

    if (showMyForecast) {
      series.push({
        name: '自身盈利预测',
        type: 'line',
        data: seriesData.map((d) => d.myForecastIdx),
        smooth: 0.2,
        showSymbol: false,
        lineStyle: { color: p.purple, width: 1.8, type: 'dashed' },
        itemStyle: { color: p.purple },
      });
    }

    if (showNI) {
      series.push({
        name: 'FY+1 净利润预期',
        type: 'line',
        data: seriesData.map((d) => d.netIncomeConsensusIdx),
        smooth: 0.2,
        showSymbol: false,
        lineStyle: { color: p.cyan, width: 1.5, type: 'dotted' },
        itemStyle: { color: p.cyan },
      });
    }

    if (showPE) {
      series.push({
        name: 'Forward PE',
        type: 'line',
        yAxisIndex: 1,
        data: seriesData.map((d) => d.forwardPE),
        smooth: 0.25,
        showSymbol: false,
        lineStyle: { color: p.muted, width: 1.2, type: 'dotted' },
        itemStyle: { color: p.muted },
        areaStyle: {
          color: p.isDark ? 'rgba(139, 152, 169, 0.06)' : 'rgba(82, 96, 113, 0.05)',
        },
      });
    }

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        axisPointer: { type: 'cross', lineStyle: { color: p.muted, width: 1 } },
      },
      legend: {
        show: !compact,
        top: 0,
        left: 0,
        itemWidth: 12,
        itemHeight: 7,
        itemGap: 12,
        textStyle: { color: p.secondary, fontSize: 11 },
      },
      grid: {
        top: compact ? 14 : 46,
        left: 44,
        right: showPE ? 46 : 18,
        bottom: 24,
      },
      xAxis: {
        type: 'category',
        data: dates,
        boundaryGap: false,
        axisLine: { lineStyle: { color: p.border } },
        axisLabel: { color: p.muted, fontSize: 11 },
        axisTick: { show: false },
      },
      yAxis: [
        {
          type: 'value',
          scale: true,
          name: compact ? '' : '基期=100',
          nameGap: 10,
          nameTextStyle: { color: p.muted, fontSize: 10, align: 'left', padding: [0, 0, 0, -28] },
          axisLabel: { color: p.muted, fontSize: 11 },
          splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
        },
        ...(showPE
          ? [
              {
                type: 'value' as const,
                scale: true,
                name: 'PE(x)',
                nameGap: 10,
                nameTextStyle: { color: p.muted, fontSize: 10, align: 'right' as const, padding: [0, -22, 0, 0] },
                axisLabel: { color: p.muted, fontSize: 10, formatter: '{value}x' },
                splitLine: { show: false },
              },
            ]
          : []),
      ],
      series,
    };
  }, [seriesData, theme, showPE, showNI, showMyForecast, compact]);

  return (
    <div className="w-full">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
            <label className="flex items-center gap-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showMyForecast}
                onChange={(e) => setShowMyForecast(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>自身预测</span>
            </label>
            <label className="flex items-center gap-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showNI}
                onChange={(e) => setShowNI(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>净利润预期</span>
            </label>
            <label className="flex items-center gap-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showPE}
                onChange={(e) => setShowPE(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Forward PE</span>
            </label>
          </div>
          <div className="flex items-center gap-1 p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            {(['6M', '1Y'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-2 py-0.5 text-[11px] font-mono-num rounded-sm cursor-pointer ${
                  range === r ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      )}
      <EChartBox option={option} height={height} testId={`expectation-chart-${stock.symbol}`} />
    </div>
  );
}
