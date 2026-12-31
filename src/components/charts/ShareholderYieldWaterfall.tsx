import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { EChartBox, getChartPalette } from '../common/EChartBox';
import { useAppStore } from '../../store/useAppStore';
import type { StockRecord } from '../../types/investment';

export function ShareholderYieldWaterfall({ stock, height = 210 }: { stock: StockRecord; height?: number }) {
  const theme = useAppStore((s) => s.theme);

  const option: EChartsOption = useMemo(() => {
    const p = getChartPalette(theme);
    const items = [
      { name: '现金分红', val: stock.dividendYieldPct, color: p.green },
      { name: '股票回购', val: stock.buybackYieldPct, color: p.cyan },
      { name: '股权稀释/增发', val: -Math.abs(stock.dilutionYieldPct), color: p.red },
      { name: '净股东收益率', val: stock.shareholderYieldPct, color: p.accent },
    ];

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        valueFormatter: (v) => `${Number(v) > 0 ? '+' : ''}${Number(v).toFixed(2)}%`,
      },
      grid: { top: 16, left: 94, right: 48, bottom: 24 },
      xAxis: {
        type: 'value',
        axisLabel: { color: p.muted, fontSize: 11, formatter: '{value}%' },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: items.map((i) => i.name),
        axisLine: { lineStyle: { color: p.border } },
        axisLabel: { color: p.secondary, fontSize: 12 },
        axisTick: { show: false },
      },
      series: [
        {
          type: 'bar',
          barWidth: 16,
          data: items.map((i) => ({
            value: Number(i.val.toFixed(2)),
            itemStyle: { color: i.color, borderRadius: 2 },
          })),
          label: {
            show: true,
            position: 'right',
            color: p.text,
            fontSize: 11,
            fontFamily: '"IBM Plex Mono", monospace',
            formatter: (params) => {
              const v = Number(params.value);
              return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
            },
          },
        },
      ],
    };
  }, [stock, theme]);

  return <EChartBox option={option} height={height} />;
}
