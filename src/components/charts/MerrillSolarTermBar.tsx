import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { getMerrillClockSnapshot } from '../../data/mockMerrillClock';
import { useAppStore } from '../../store/useAppStore';
import {
  MERRILL_SEASONS,
  SOLAR_TERMS,
  X_BUCKETS,
  getBucketMeta,
  getSeasonMeta,
  getSolarTermAtSeasonProgress,
  normalizeXRatios,
  type MerrillSeasonKey,
  type SolarTermMeta,
} from '../../utils/merrillClock';
import { EChartBox, getChartPalette } from '../common/EChartBox';

export function getSeasonColor(season: MerrillSeasonKey, isDark: boolean) {
  switch (season) {
    case 'recovery':
      return {
        solid: isDark ? '#2EB88A' : '#0E9F6E',
        soft: isDark ? 'rgba(46, 184, 138, 0.20)' : 'rgba(14, 159, 110, 0.14)',
        dim: isDark ? 'rgba(46, 184, 138, 0.08)' : 'rgba(14, 159, 110, 0.07)',
      };
    case 'overheat':
      return {
        solid: isDark ? '#E0636B' : '#DC3C45',
        soft: isDark ? 'rgba(224, 99, 107, 0.24)' : 'rgba(220, 60, 69, 0.16)',
        dim: isDark ? 'rgba(224, 99, 107, 0.09)' : 'rgba(220, 60, 69, 0.07)',
      };
    case 'stagflation':
      return {
        solid: isDark ? '#D9A441' : '#B7791F',
        soft: isDark ? 'rgba(217, 164, 65, 0.22)' : 'rgba(183, 121, 31, 0.15)',
        dim: isDark ? 'rgba(217, 164, 65, 0.08)' : 'rgba(183, 121, 31, 0.07)',
      };
    case 'recession':
    default:
      return {
        solid: isDark ? '#60A5FA' : '#2563EB',
        soft: isDark ? 'rgba(96, 165, 250, 0.22)' : 'rgba(37, 99, 235, 0.14)',
        dim: isDark ? 'rgba(96, 165, 250, 0.08)' : 'rgba(37, 99, 235, 0.07)',
      };
  }
}

export function MerrillSolarTermBar() {
  const market = useAppStore((s) => s.market);
  const theme = useAppStore((s) => s.theme);
  const isDark = theme === 'dark';
  const p = getChartPalette(theme);

  const snapshot = useMemo(() => getMerrillClockSnapshot(market), [market]);
  const activeSeasonMeta = useMemo(() => getSeasonMeta(snapshot.season), [snapshot.season]);
  const activeSeasonIdx = MERRILL_SEASONS.findIndex((s) => s.key === snapshot.season);
  const activeColor = getSeasonColor(snapshot.season, isDark);
  const normalizedRatios = useMemo(() => normalizeXRatios(snapshot.xRatios), [snapshot.xRatios]);

  const demoTerm = useMemo(
    () => getSolarTermAtSeasonProgress(snapshot.season, snapshot.pendingPreview.solarTermProgress),
    [snapshot.season, snapshot.pendingPreview.solarTermProgress],
  );

  const [expanded, setExpanded] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [hoveredTerm, setHoveredTerm] = useState<SolarTermMeta | null>(null);

  // Horizontal marker position across 0..100% (4 seasons × 25% each)
  const pointerPct = Math.max(
    0,
    Math.min(100, (activeSeasonIdx + snapshot.pendingPreview.solarTermProgress) * 25),
  );

  const ratioSummary = `{"1":${snapshot.xRatios['1']},"2":${snapshot.xRatios['2']},"3":${snapshot.xRatios['3']},"4":${snapshot.xRatios['4']}}`;

  const scissorsOption: EChartsOption = useMemo(() => {
    const seriesData = snapshot.pendingPreview.scissorsSeries;
    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 11 },
      },
      legend: {
        top: 0,
        right: 2,
        itemWidth: 10,
        itemHeight: 2,
        textStyle: { color: p.muted, fontSize: 10 },
      },
      grid: { top: 22, left: 38, right: 12, bottom: 20 },
      xAxis: {
        type: 'category',
        data: seriesData.map((d) => d.date),
        axisLine: { lineStyle: { color: p.splitLine } },
        axisTick: { show: false },
        axisLabel: { color: p.muted, fontSize: 9.5 },
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: p.muted, fontSize: 9.5 },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      series: [
        {
          name: '剪刀差(演示)',
          type: 'line',
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 1.6, color: activeColor.solid },
          data: seriesData.map((d) => d.spread),
        },
        {
          name: '快棘轮(演示)',
          type: 'line',
          step: 'end',
          showSymbol: false,
          lineStyle: { width: 1.2, color: p.text, opacity: 0.72 },
          data: seriesData.map((d) => d.fastRatchet),
        },
        {
          name: '慢棘轮(演示)',
          type: 'line',
          step: 'end',
          showSymbol: false,
          lineStyle: { width: 1.1, type: 'dashed', color: p.muted },
          data: seriesData.map((d) => d.slowRatchet),
        },
      ],
    };
  }, [snapshot.pendingPreview.scissorsSeries, p, activeColor.solid]);

  return (
    <section
      aria-label="美林双棘轮二十四节气进度条"
      className="terminal-panel px-4 py-3 space-y-2.5"
    >
      {/* Compact single-line header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <span className="font-semibold text-[var(--text-primary)] whitespace-nowrap">
            美林双棘轮
          </span>
          <span
            className="font-semibold whitespace-nowrap"
            style={{ color: activeColor.solid }}
          >
            {activeSeasonMeta.label}
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="font-mono-num text-[var(--text-secondary)] whitespace-nowrap">
            置信度 <strong className="text-[var(--text-primary)]">{snapshot.confidence}</strong>
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="font-mono-num text-[var(--text-secondary)] whitespace-nowrap">
            主导桶 <strong className="text-[var(--text-primary)]">{snapshot.dominantBucket}</strong>
            {snapshot.nextBucket ? (
              <>
                <span className="mx-1 text-[var(--text-muted)]">→</span>
                接棒 <strong className="text-[var(--text-primary)]">{snapshot.nextBucket}</strong>
              </>
            ) : null}
          </span>
          <span className="hidden xl:inline text-[var(--text-muted)]">·</span>
          <span className="hidden xl:inline font-mono-num text-[11px] text-[var(--text-muted)] whitespace-nowrap">
            x_ratios {ratioSummary}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap">
            {snapshot.isRealSnapshot ? '已落库快照' : 'Mock 演示'}
            {showPreview ? ` · ${demoTerm.name}(演示)` : ''}
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="flex items-center gap-0.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
          >
            <span>{expanded ? '收起' : '明细'}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Sleek Horizontal 24-Solar-Term Progress Track */}
      <div className="space-y-1.5">
        <div className="relative">
          {/* 4 seasonal blocks × 6 solar term segments = 24 segments */}
          <div className="grid grid-cols-24 h-3 rounded-sm overflow-hidden gap-[1px]">
            {SOLAR_TERMS.map((term) => {
              const isActiveSeason = term.season === snapshot.season;
              const isHovered = hoveredTerm?.name === term.name;
              const isDemoPointer = showPreview && term.name === demoTerm.name;
              const c = getSeasonColor(term.season, isDark);

              return (
                <button
                  key={term.name}
                  type="button"
                  title={`${term.name}（${getSeasonMeta(term.season).label} · 约 ${term.approxDate}）`}
                  aria-label={`${term.name}，${getSeasonMeta(term.season).label}，${term.macroNote}`}
                  onMouseEnter={() => setHoveredTerm(term)}
                  onMouseLeave={() => setHoveredTerm(null)}
                  onFocus={() => setHoveredTerm(term)}
                  onBlur={() => setHoveredTerm(null)}
                  className="h-full cursor-pointer transition-opacity focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
                  style={{
                    backgroundColor: isHovered || isDemoPointer
                      ? c.solid
                      : isActiveSeason
                        ? c.soft
                        : c.dim,
                    opacity: isHovered || isDemoPointer ? 0.95 : isActiveSeason ? 1 : 0.8,
                  }}
                />
              );
            })}
          </div>

          {/* Active season progress needle (preview mode only) */}
          {showPreview && (
            <div
              className="pointer-events-none absolute -top-1 -bottom-1 w-[2px] rounded-full"
              style={{
                left: `calc(${pointerPct}% - 1px)`,
                backgroundColor: activeColor.solid,
              }}
            />
          )}
        </div>

        {/* Clean 24-term ruler: 4 seasons + key solar terms (立春/春分/立夏/夏至/立秋/秋分/立冬/冬至) */}
        <div className="relative h-4 flex items-center text-[10.5px] select-none">
          {SOLAR_TERMS.filter((t) => t.isMajor).map((term) => {
            const leftPct = (term.index / 24) * 100 + 100 / 48;
            const isActiveSeason = term.season === snapshot.season;
            const isStart = term.kind === 'start';
            return (
              <span
                key={term.name}
                className="absolute -translate-x-1/2 whitespace-nowrap cursor-pointer transition-colors"
                style={{
                  left: `${leftPct}%`,
                  color: isActiveSeason
                    ? activeColor.solid
                    : isStart
                      ? 'var(--text-secondary)'
                      : 'var(--text-muted)',
                  fontWeight: isStart ? 600 : 400,
                }}
                onMouseEnter={() => setHoveredTerm(term)}
                onMouseLeave={() => setHoveredTerm(null)}
              >
                {term.name}
              </span>
            );
          })}
        </div>

        {/* Inline quiet hover readout (only takes 1 line when hovering a solar term) */}
        {hoveredTerm && (
          <div className="flex flex-wrap items-baseline gap-2 pt-0.5 text-[11px] text-[var(--text-secondary)]">
            <span
              className="font-semibold"
              style={{ color: getSeasonColor(hoveredTerm.season, isDark).solid }}
            >
              {hoveredTerm.name}
            </span>
            <span className="text-[var(--text-muted)]">
              {getSeasonMeta(hoveredTerm.season).label} · 约 {hoveredTerm.approxDate}
            </span>
            <span>{hoveredTerm.macroNote}</span>
            <span className="text-[var(--text-muted)]">· {hoveredTerm.styleTilt}</span>
          </div>
        )}
      </div>

      {/* Expandable Detail Drawer (x_ratios + P-CLOCK upstream status + optional scissors curve) */}
      {expanded && (
        <div className="border-t border-[var(--border-subtle)] pt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--text-muted)]">
              {snapshot.upstreamStatusText}
            </span>
            <div
              role="group"
              aria-label="进度条图层切换"
              className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] text-[10.5px]"
            >
              <button
                type="button"
                aria-pressed={showPreview}
                onClick={() => setShowPreview(true)}
                className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                  showPreview
                    ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                含待落库演示
              </button>
              <button
                type="button"
                aria-pressed={!showPreview}
                onClick={() => setShowPreview(false)}
                className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                  !showPreview
                    ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                仅看已落库快照
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* x_ratios breakdown */}
            <div className="lg:col-span-5 space-y-1.5">
              <div className="flex items-baseline justify-between text-[11px] text-[var(--text-muted)]">
                <span>x_ratios 桶分布</span>
                <span className="font-mono-num">{ratioSummary}</span>
              </div>
              {X_BUCKETS.map((b) => {
                const ratio = normalizedRatios[b.key];
                const pct = Math.round(snapshot.xRatios[b.key] * 100);
                const isDom = b.key === snapshot.dominantBucket;
                const isNext = b.key === snapshot.nextBucket;
                const bColor = getSeasonColor(b.season, isDark).solid;
                return (
                  <div key={b.key} className="grid grid-cols-[44px_1fr_36px] items-center gap-2 text-[11px]">
                    <span className={isDom ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}>
                      {b.label}
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="text-[var(--text-muted)] truncate">
                          {getSeasonMeta(b.season).shortLabel} · {b.shortDesc}
                        </span>
                        {(isDom || isNext) && (
                          <span style={{ color: isDom ? bColor : 'var(--text-muted)' }}>
                            {isDom ? '主导' : '接棒'}
                          </span>
                        )}
                      </div>
                      <div className="h-1.5 rounded bg-[var(--bg-elevated)] overflow-hidden">
                        <div
                          className="h-full rounded"
                          style={{
                            width: `${Math.max(0, Math.min(100, ratio * 100))}%`,
                            backgroundColor: bColor,
                            opacity: isDom ? 0.9 : isNext ? 0.7 : 0.45,
                          }}
                        />
                      </div>
                    </div>
                    <span className="text-right font-mono-num text-[var(--text-primary)]">{pct}%</span>
                  </div>
                );
              })}

              <div className="pt-1.5 text-[10.5px] text-[var(--text-muted)] flex flex-wrap gap-x-3 gap-y-0.5">
                <span>主导：{getBucketMeta(snapshot.dominantBucket).shortDesc}</span>
                {snapshot.nextBucket && (
                  <span>接棒候选：{getBucketMeta(snapshot.nextBucket).shortDesc}</span>
                )}
              </div>
            </div>

            {/* Scissors preview or pending fields list */}
            <div className="lg:col-span-7 space-y-1.5">
              {showPreview ? (
                <>
                  <div className="flex items-baseline justify-between text-[11px] text-[var(--text-muted)]">
                    <span>剪刀差与双棘轮序列（演示预览）</span>
                    <span className="font-mono-num">{snapshot.upstreamTable} · P-CLOCK</span>
                  </div>
                  <EChartBox option={scissorsOption} height={132} />
                </>
              ) : (
                <div className="space-y-1.5 text-[11.5px] py-1">
                  <div className="text-[11px] text-[var(--text-muted)]">
                    待上游落库字段（{snapshot.upstreamTable} · P-CLOCK）
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">剪刀差序列</span>
                      <span className="text-[var(--text-muted)]">无表 · 待落库</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">棘轮状态</span>
                      <span className="text-[var(--text-muted)]">无表 · 待落库</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">节气进度</span>
                      <span className="text-[var(--text-muted)]">无表 · 待落库</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">holdProtection</span>
                      <span className="text-[var(--text-muted)]">无表 · 未启用</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
