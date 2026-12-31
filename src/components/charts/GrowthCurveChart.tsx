import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { EChartBox, getChartPalette } from '../common/EChartBox';
import { useAppStore } from '../../store/useAppStore';
import type { StockRecord } from '../../types/investment';

export function GrowthCurveChart({ stock, height = 240 }: { stock: StockRecord; height?: number }) {
  const theme = useAppStore((s) => s.theme);

  const option: EChartsOption = useMemo(() => {
    const p = getChartPalette(theme);
    const pts = stock.growthSeries;
    const periods = pts.map((d) => d.period);

    const histRev = pts.map((d) => (!d.isForecast || d.period === '2026E' ? d.revGrowth : null));
    const futRev = pts.map((d) => (d.isForecast ? d.revGrowth : null));
    const histNi = pts.map((d) => (!d.isForecast || d.period === '2026E' ? d.niGrowth : null));
    const futMyNi = pts.map((d) => (d.isForecast ? d.myNiGrowth : null));
    const futConsNi = pts.map((d) => (d.isForecast ? d.consensusNiGrowth : null));

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        valueFormatter: (v) => (v === null || v === undefined ? '—' : `${Number(v).toFixed(1)}%`),
      },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 12,
        itemHeight: 7,
        itemGap: 10,
        textStyle: { color: p.secondary, fontSize: 10.5 },
      },
      grid: { top: 48, left: 42, right: 16, bottom: 24 },
      xAxis: {
        type: 'category',
        data: periods,
        axisLine: { lineStyle: { color: p.border } },
        axisLabel: { color: p.muted, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: p.muted, fontSize: 11, formatter: '{value}%' },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      series: [
        {
          name: '历史营收增速',
          type: 'line',
          data: histRev,
          smooth: 0.2,
          lineStyle: { color: p.accent, width: 2 },
          itemStyle: { color: p.accent },
          markArea: {
            silent: true,
            itemStyle: { color: p.isDark ? 'rgba(87,157,255,0.05)' : 'rgba(29,99,220,0.04)' },
            data: [[{ xAxis: '2026E' }, { xAxis: '2028E' }]],
          },
        },
        {
          name: '预测营收增速',
          type: 'line',
          data: futRev,
          smooth: 0.2,
          lineStyle: { color: p.accent, width: 2, type: 'dashed' },
          itemStyle: { color: p.accent },
        },
        {
          name: '历史利润增速',
          type: 'line',
          data: histNi,
          smooth: 0.2,
          lineStyle: { color: p.green, width: 2 },
          itemStyle: { color: p.green },
        },
        {
          name: '自身利润预测',
          type: 'line',
          data: futMyNi,
          smooth: 0.2,
          lineStyle: { color: p.green, width: 2, type: 'dashed' },
          itemStyle: { color: p.green },
        },
        {
          name: '一致预期利润',
          type: 'line',
          data: futConsNi,
          smooth: 0.2,
          lineStyle: { color: p.warn, width: 1.6, type: 'dotted' },
          itemStyle: { color: p.warn },
        },
      ],
    };
  }, [stock.growthSeries, theme]);

  return <EChartBox option={option} height={height} />;
}
