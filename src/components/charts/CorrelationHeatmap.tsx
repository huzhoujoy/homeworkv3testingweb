import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { EChartBox, getChartPalette } from '../common/EChartBox';
import { useAppStore } from '../../store/useAppStore';

interface CorrelationHeatmapProps {
  labels: string[];
  matrix: number[][];
  height?: number;
}

export function CorrelationHeatmap({ labels, matrix, height = 340 }: CorrelationHeatmapProps) {
  const theme = useAppStore((s) => s.theme);

  const option: EChartsOption = useMemo(() => {
    const p = getChartPalette(theme);
    const data: [number, number, number][] = [];
    for (let i = 0; i < matrix.length; i++) {
      for (let j = 0; j < matrix[i].length; j++) {
        data.push([j, i, matrix[i][j]]);
      }
    }

    return {
      tooltip: {
        position: 'top',
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        formatter: (params: unknown) => {
          const d = (params as { data: [number, number, number] }).data;
          return `${labels[d[1]]} ↔ ${labels[d[0]]}<br/>相关系数：<strong>${d[2].toFixed(2)}</strong>`;
        },
      },
      grid: { top: 12, left: 78, right: 20, bottom: 52 },
      xAxis: {
        type: 'category',
        data: labels,
        axisLabel: { color: p.secondary, fontSize: 10, rotate: 30 },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'category',
        data: labels,
        axisLabel: { color: p.secondary, fontSize: 10 },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      visualMap: {
        min: -0.2,
        max: 1,
        show: false,
        inRange: {
          color: p.isDark
            ? ['#1B3A4B', '#18222F', '#324861', '#6E5B32', '#9C4249']
            : ['#D6EAF8', '#F1F5F9', '#CBD5E1', '#F6D394', '#E5989B'],
        },
      },
      series: [
        {
          type: 'heatmap',
          data,
          label: {
            show: true,
            fontSize: 10,
            fontFamily: '"IBM Plex Mono", monospace',
            color: p.text,
            formatter: (params: unknown) => {
              const d = (params as { data: [number, number, number] }).data;
              return d[2].toFixed(2);
            },
          },
          itemStyle: {
            borderColor: p.panel,
            borderWidth: 1.5,
          },
        },
      ],
    };
  }, [labels, matrix, theme]);

  return <EChartBox option={option} height={height} />;
}
