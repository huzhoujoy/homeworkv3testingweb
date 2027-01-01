import { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { getMerrillClockSnapshot } from '../../data/mockMerrillClock';
import { computeStyleAllocation } from '../../services/clusterService';
import { getSeasonMeta, getSolarTermAtSeasonProgress } from '../../utils/merrillClock';
import { STYLE_META, computeStyleGapRows } from '../../utils/styleAllocation';
import { fmtPp } from '../../utils/calculations';

/**
 * 表格视图 · 当前周期风格目标 vs 当前持仓：只看当前节气，四类风格主线一行一类。
 */
export function CurrentStyleTargets() {
  const market = useAppStore((s) => s.market);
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
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-2">
        <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
          风格目标 vs 持仓
          <span className="ml-1.5 text-[11.5px] font-normal text-[var(--text-secondary)]">
            {getSeasonMeta(snapshot.season).label} · {currentTerm.name}
          </span>
        </h2>
        <span className="text-[10.5px] text-[var(--text-muted)] font-mono-num">目标 = 当前节气标准 · 持仓 = 实盘归一化</span>
      </div>

      <div className="grid grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] items-center gap-x-3 text-[11px] text-[var(--text-muted)] pb-1.5 border-b border-[var(--border-subtle)]">
        <span>风格主线</span>
        <span className="text-right">目标</span>
        <span className="text-right">持仓</span>
        <span className="text-right">差额</span>
      </div>

      <div className="divide-y divide-[var(--border-subtle)]">
        {rows.map((row) => {
          const meta = STYLE_META[row.key];
          const statusText =
            row.status === 'aligned' ? '均衡' : row.status === 'over' ? '超配' : '低配';
          const statusCls =
            row.status === 'aligned'
              ? 'text-[var(--sig-green)]'
              : row.status === 'over'
                ? 'text-[var(--sig-red)]'
                : 'text-[var(--sig-warn)]';
          return (
            <div
              key={row.key}
              className="grid grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] items-center gap-x-3 py-2 text-[12px] font-mono-num"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: `var(${meta.colorVar})` }}
                />
                <span className="font-sans text-[var(--text-primary)] truncate">{meta.label}</span>
              </span>
              <span className="text-right text-[var(--text-secondary)]">{row.standardPct.toFixed(1)}%</span>
              <span className="text-right text-[var(--text-primary)] font-medium">{row.minePct.toFixed(1)}%</span>
              <span className={`text-right font-semibold ${statusCls}`} title={statusText}>
                {row.status === 'aligned' ? '0.0pp' : fmtPp(row.gapPp, 1)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
