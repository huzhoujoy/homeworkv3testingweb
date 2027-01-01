import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';
import { useAppStore } from '../../store/useAppStore';

interface EChartBoxProps {
  option: EChartsOption;
  height?: number | string;
  className?: string;
  onChartClick?: (params: unknown) => void;
  testId?: string;
}

export function getChartPalette(theme: 'dark' | 'light') {
  const isDark = theme === 'dark';
  return {
    isDark,
    text: isDark ? '#E5E9F0' : '#111827',
    secondary: isDark ? '#8C96A5' : '#5B6472',
    muted: isDark ? '#5F6A7A' : '#8A94A3',
    border: isDark ? 'rgba(230,237,243,0.08)' : 'rgba(15,23,42,0.08)',
    splitLine: isDark ? 'rgba(230, 237, 243, 0.06)' : 'rgba(15, 23, 42, 0.055)',
    panel: isDark ? '#13171D' : '#FFFFFF',
    elevated: isDark ? '#1A1F27' : '#F0F2F5',
    accent: isDark ? '#579DFF' : '#1D63DC',
    green: isDark ? '#32B890' : '#0F936C',
    red: isDark ? '#E36B72' : '#D1434B',
    warn: isDark ? '#D7A54A' : '#B87A14',
    purple: isDark ? '#9A86F5' : '#6A53D6',
    cyan: isDark ? '#42BFD4' : '#0D8FA6',
  };
}

export function EChartBox({ option, height = 260, className = '', onChartClick, testId }: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const theme = useAppStore((s) => s.theme);
  const clickHandlerRef = useRef(onChartClick);
  clickHandlerRef.current = onChartClick;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el, undefined, { renderer: 'canvas' });
    chartRef.current = chart;

    chart.on('click', (params: unknown) => {
      clickHandlerRef.current?.(params);
    });

    const ro = new ResizeObserver(() => {
      if (chartRef.current && !chartRef.current.isDisposed()) {
        chartRef.current.resize();
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      if (chartRef.current && !chartRef.current.isDisposed()) {
        chartRef.current.dispose();
      }
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chart.isDisposed()) return;
    chart.setOption(
      {
        backgroundColor: 'transparent',
        // Render immediately without enter scaling/fade animation: dense dashboards
        // switch tabs frequently, and rAF throttling can otherwise leave series at 0 opacity.
        animation: false,
        animationDuration: 0,
        animationDurationUpdate: 0,
        textStyle: {
          fontFamily: '"IBM Plex Mono", "Plus Jakarta Sans", "PingFang SC", system-ui, sans-serif',
          color: theme === 'dark' ? '#8B98A9' : '#526071',
        },
        ...option,
      },
      { notMerge: true, lazyUpdate: false },
    );
  }, [option, theme]);

  return (
    <div
      ref={containerRef}
      data-testid={testId}
      style={{ height: typeof height === 'number' ? `${height}px` : height, width: '100%' }}
      className={className}
    />
  );
}
