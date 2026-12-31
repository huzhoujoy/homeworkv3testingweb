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
    text: isDark ? '#E6EDF3' : '#0F172A',
    secondary: isDark ? '#8B98A9' : '#526071',
    muted: isDark ? '#657283' : '#768496',
    border: isDark ? '#252D38' : '#E2E7EE',
    splitLine: isDark ? 'rgba(37, 45, 56, 0.7)' : 'rgba(203, 212, 223, 0.65)',
    panel: isDark ? '#11161D' : '#FFFFFF',
    elevated: isDark ? '#171D26' : '#F8FAFC',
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
        textStyle: {
          fontFamily: '"IBM Plex Mono", "Plus Jakarta Sans", "PingFang SC", system-ui, sans-serif',
          color: theme === 'dark' ? '#8B98A9' : '#526071',
        },
        animationDuration: 260,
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
