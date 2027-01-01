import { useMemo, useState } from 'react';
import { getMerrillClockSnapshot } from '../../data/mockMerrillClock';
import { useAppStore } from '../../store/useAppStore';
import {
  MERRILL_SEASONS,
  SOLAR_TERMS,
  getSeasonMeta,
  getSolarTermAtSeasonProgress,
  type MerrillSeasonKey,
} from '../../utils/merrillClock';

function getSeasonAccent(season: MerrillSeasonKey, isDark: boolean) {
  switch (season) {
    case 'recovery':
      return isDark ? '#2EB88A' : '#0E9F6E';
    case 'overheat':
      return isDark ? '#E0636B' : '#DC3C45';
    case 'stagflation':
      return isDark ? '#D9A441' : '#B7791F';
    case 'recession':
    default:
      return isDark ? '#60A5FA' : '#2563EB';
  }
}

function getSeasonArcPath(season: MerrillSeasonKey): string {
  // Mini 20×20 circle centered at (10,10), r=7
  switch (season) {
    case 'recovery': // top-left
      return 'M 3 10 A 7 7 0 0 1 10 3';
    case 'overheat': // top-right
      return 'M 10 3 A 7 7 0 0 1 17 10';
    case 'stagflation': // bottom-right
      return 'M 17 10 A 7 7 0 0 1 10 17';
    case 'recession': // bottom-left
    default:
      return 'M 10 17 A 7 7 0 0 1 3 10';
  }
}

export function SolarTermHeaderButton() {
  const market = useAppStore((s) => s.market);
  const theme = useAppStore((s) => s.theme);
  const navigate = useAppStore((s) => s.navigate);
  const setViewOverride = useAppStore((s) => s.setViewOverride);
  const isDark = theme === 'dark';

  const [open, setOpen] = useState(false);

  const snapshot = useMemo(() => getMerrillClockSnapshot(market), [market]);
  const seasonMeta = useMemo(() => getSeasonMeta(snapshot.season), [snapshot.season]);
  const seasonColor = getSeasonAccent(snapshot.season, isDark);
  const demoTerm = useMemo(
    () => getSolarTermAtSeasonProgress(snapshot.season, snapshot.pendingPreview.solarTermProgress),
    [snapshot.season, snapshot.pendingPreview.solarTermProgress],
  );
  const activeSeasonIdx = MERRILL_SEASONS.findIndex((s) => s.key === snapshot.season);
  const pointerPct = Math.max(
    0,
    Math.min(100, (activeSeasonIdx + snapshot.pendingPreview.solarTermProgress) * 25),
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`二十四节气时钟：${seasonMeta.label}，${demoTerm.name}（点击查看详情）`}
        title={`${seasonMeta.label} · ${demoTerm.name}(演示) · 置信度 ${snapshot.confidence}`}
        className="flex items-center gap-1.5 px-2 py-1 rounded text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] whitespace-nowrap shrink-0 cursor-pointer"
      >
        {/* Minimalist 4-season solar-term dial icon */}
        <svg
          width="16"
          height="16"
          viewBox="0 0 20 20"
          className="shrink-0"
          aria-hidden="true"
        >
          <circle
            cx="10"
            cy="10"
            r="7"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.28"
            strokeWidth="1.5"
          />
          <line x1="10" y1="2.5" x2="10" y2="17.5" stroke="currentColor" strokeOpacity="0.16" strokeWidth="0.9" />
          <line x1="2.5" y1="10" x2="17.5" y2="10" stroke="currentColor" strokeOpacity="0.16" strokeWidth="0.9" />
          <path
            d={getSeasonArcPath(snapshot.season)}
            fill="none"
            stroke={seasonColor}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="10" cy="10" r="1.8" fill={seasonColor} />
        </svg>
        <span className="hidden sm:inline font-medium" style={{ color: seasonColor }}>
          {demoTerm.name}
        </span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-label="美林双棘轮节气快照"
            className="absolute right-0 top-9 w-[316px] max-w-[90vw] terminal-elevated z-40 p-3.5 space-y-3"
            style={{ boxShadow: 'var(--shadow-popover)' }}
          >
            <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                  美林双棘轮
                </span>
                <span className="text-[12px] font-semibold" style={{ color: seasonColor }}>
                  {seasonMeta.label}
                </span>
              </div>
              <span className="text-[10.5px] text-[var(--text-muted)]">
                {snapshot.isRealSnapshot ? '已落库快照' : 'Mock 演示'}
              </span>
            </div>

            {/* Mini metrics row */}
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">置信度</div>
                <div className="font-mono-num text-[14px] font-semibold text-[var(--text-primary)]">
                  {snapshot.confidence}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">主导 X 桶</div>
                <div className="font-mono-num text-[14px] font-semibold text-[var(--text-primary)]">
                  桶 {snapshot.dominantBucket}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">潜在接棒</div>
                <div className="font-mono-num text-[14px] font-semibold text-[var(--text-primary)]">
                  {snapshot.nextBucket ? `桶 ${snapshot.nextBucket}` : '—'}
                </div>
              </div>
            </div>

            {/* Mini 24-solar-term horizontal bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="text-[var(--text-secondary)]">
                  节气定位：<strong style={{ color: seasonColor }}>{demoTerm.name}</strong>
                  <span className="text-[var(--text-muted)]">（演示）</span>
                </span>
                <span className="text-[var(--text-muted)]">{snapshot.snapshotDate}</span>
              </div>
              <div className="relative">
                <div className="grid grid-cols-24 h-2 rounded-sm overflow-hidden gap-[1px]">
                  {SOLAR_TERMS.map((t) => {
                    const c = getSeasonAccent(t.season, isDark);
                    const active = t.season === snapshot.season;
                    return (
                      <div
                        key={t.name}
                        style={{
                          backgroundColor: c,
                          opacity: t.name === demoTerm.name ? 0.95 : active ? 0.38 : 0.14,
                        }}
                      />
                    );
                  })}
                </div>
                <div
                  className="pointer-events-none absolute -top-0.5 -bottom-0.5 w-[2px] rounded-full"
                  style={{
                    left: `calc(${pointerPct}% - 1px)`,
                    backgroundColor: seasonColor,
                  }}
                />
              </div>
              <div className="flex justify-between text-[9.5px] text-[var(--text-muted)]">
                <span>立春</span>
                <span>立夏</span>
                <span>立秋</span>
                <span>立冬</span>
              </div>
            </div>

            <div className="text-[10.5px] font-mono-num text-[var(--text-muted)] leading-relaxed">
              x_ratios: {`{"1":${snapshot.xRatios['1']},"2":${snapshot.xRatios['2']},"3":${snapshot.xRatios['3']},"4":${snapshot.xRatios['4']}}`}
              <div className="font-sans mt-0.5">
                剪刀差 / 棘轮 / 节气进度 / holdProtection 待上游落库
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setViewOverride(null);
                navigate('portfolio');
              }}
              className="w-full py-1.5 text-[11.5px] font-medium rounded bg-[var(--bg-hover)] text-[var(--text-primary)] hover:bg-[var(--accent-subtle)] hover:text-[var(--accent)] transition-colors cursor-pointer"
            >
              前往「我的组合」查看聚类风控
            </button>
          </div>
        </>
      )}
    </div>
  );
}
