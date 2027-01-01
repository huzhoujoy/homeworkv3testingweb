import { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { getMerrillClockSnapshot } from '../../data/mockMerrillClock';
import { computeStyleAllocation } from '../../services/clusterService';
import { getSeasonMeta, getSolarTermAtSeasonProgress } from '../../utils/merrillClock';
import { STYLE_META, computeStyleGapRows } from '../../utils/styleAllocation';
import { getSeasonColor } from '../charts/MerrillSolarTermBar';

/**
 * 四季主线展示名与固定排版顺序：成长（夏·红）→ 资源（秋·金）→ 消费（冬·蓝）→ 防御（春·绿）。
 */
const STYLE_DISPLAY: { key: string; label: string }[] = [
  { key: 'OFFENSIVE', label: '成长' },
  { key: 'COMMODITY', label: '资源' },
  { key: 'ADVANCED', label: '消费' },
  { key: 'DEFENSIVE', label: '防御' },
];

/**
 * 表格视图 · 当前周期风格目标 vs 当前持仓：只看当前节气，四类风格主线一行一类。
 * 固定按 红（成长）→ 金（资源）→ 蓝（消费）→ 绿（防御）排序。
 */
export function CurrentStyleTargets() {
  const market = useAppStore((s) => s.market);
  const theme = useAppStore((s) => s.theme);
  const isDark = theme === 'dark';
  const snapshot = useMemo(() => getMerrillClockSnapshot(market), [market]);
  const clusterMarket = market === 'CN' ? 'CN' : 'US';
  const styleSnapshot = useMemo(() => computeStyleAllocation(clusterMarket), [clusterMarket]);

  const currentTerm = useMemo(
    () => getSolarTermAtSeasonProgress(snapshot.season, snapshot.pendingPreview.solarTermProgress),
    [snapshot],
  );
  const rows = useMemo(
    () => computeStyleGapRows(currentTerm.name, styleSnapshot.normalizedPct),
    [currentTerm.name, styleSnapshot],
  );

  return (
    <div className="terminal-elevated p-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-1.5">
        <h2 className="text-[12.5px] font-semibold text-[var(--text-primary)]">
          风格目标 vs 持仓
          <span className="ml-1.5 text-[11px] font-normal text-[var(--text-secondary)]">
            {getSeasonMeta(snapshot.season).label} · {currentTerm.name}
          </span>
        </h2>
      </div>

      <div className="grid grid-cols-[minmax(0,1.3fr)_repeat(2,minmax(0,1fr))] items-center gap-x-3 text-[10.5px] text-[var(--text-muted)] pb-1 border-b border-[var(--border-subtle)]">
        <span>风格主线</span>
        <span className="text-right">目标</span>
        <span className="text-right">持仓</span>
      </div>

      <div className="divide-y divide-[var(--border-subtle)]">
        {STYLE_DISPLAY.map(({ key, label }) => {
          const row = rows.find((r) => r.key === key);
          if (!row) return null;
          const meta = STYLE_META[row.key];
          const seasonColor = getSeasonColor(meta.seasonKey, isDark).solid;
          const isOver = row.status === 'over';
          return (
            <div
              key={row.key}
              className="grid grid-cols-[minmax(0,1.3fr)_repeat(2,minmax(0,1fr))] items-center gap-x-3 py-1.5 text-[11.5px] font-mono-num"
              title={row.status === 'aligned' ? '均衡' : row.status === 'over' ? '超配' : '低配'}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: seasonColor }}
                />
                <span className="font-sans font-medium truncate" style={{ color: seasonColor }}>
                  {label}
                </span>
              </span>
              <span className="text-right text-[var(--text-secondary)]">{row.standardPct.toFixed(1)}%</span>
              <span className={`text-right font-semibold ${isOver ? 'text-[var(--sig-red)]' : 'text-[var(--text-primary)]'}`}>
                {row.minePct.toFixed(1)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
