import { useMemo } from 'react';
import { getMerrillClockSnapshot } from '../../data/mockMerrillClock';
import { useAppStore } from '../../store/useAppStore';
import {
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
  const setViewMode = useAppStore((s) => s.setViewMode);
  const setPortfolioTab = useAppStore((s) => s.setPortfolioTab);
  const isDark = theme === 'dark';

  const snapshot = useMemo(() => getMerrillClockSnapshot(market), [market]);
  const seasonMeta = useMemo(() => getSeasonMeta(snapshot.season), [snapshot.season]);
  const seasonColor = getSeasonAccent(snapshot.season, isDark);
  const demoTerm = useMemo(
    () => getSolarTermAtSeasonProgress(snapshot.season, snapshot.pendingPreview.solarTermProgress),
    [snapshot.season, snapshot.pendingPreview.solarTermProgress],
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          // 直接跳转到「我的组合 · 持仓（图形）」的节气详情位置，不再弹出浮层
          setViewMode('pulse');
          setPortfolioTab('holdings');
          navigate('portfolio');
        }}
        aria-label={`二十四节气时钟：${seasonMeta.label}，${demoTerm.name}（点击前往我的组合查看详情）`}
        title={`${seasonMeta.label} · ${demoTerm.name}(演示) · 置信度 ${snapshot.confidence} · 点击前往我的组合`}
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
    </div>
  );
}
