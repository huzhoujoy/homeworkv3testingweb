import { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { StockMarket } from '../../types/investment';
import { useAppStore } from '../../store/useAppStore';
import { getMerrillClockSnapshot } from '../../data/mockMerrillClock';
import { computeStyleAllocation } from '../../services/clusterService';
import { getSeasonMeta, getSolarTermAtSeasonProgress } from '../../utils/merrillClock';
import {
  STYLE_META,
  buildTermStyleNote,
  computeStyleGapRows,
  getPreviousTermName,
  getTermStyleAllocation,
  resolveStyleScaleMax,
  summarizeStyleGaps,
  type StyleGapRow,
} from '../../utils/styleAllocation';
import { fmtPct, fmtPp } from '../../utils/calculations';

const HATCH_BG: Record<'over' | 'under', string> = {
  over: 'repeating-linear-gradient(135deg, var(--sig-red) 0px, var(--sig-red) 2px, transparent 2px, transparent 6px)',
  under: 'repeating-linear-gradient(135deg, var(--sig-warn) 0px, var(--sig-warn) 2px, transparent 2px, transparent 6px)',
};

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, value));
}

interface StyleRowProps {
  row: StyleGapRow;
  scaleMax: number;
  prevTermName: string;
}

function StyleRow({ row, scaleMax, prevTermName }: StyleRowProps) {
  const meta = STYLE_META[row.key];
  const color = `var(${meta.colorVar})`;
  const mineW = clampPct((row.minePct / scaleMax) * 100);
  const stdW = clampPct((row.standardPct / scaleMax) * 100);
  const gapW = Math.abs(stdW - mineW);
  const gapLeft = Math.min(mineW, stdW);

  const isAligned = row.status === 'aligned';
  const statusColorClass = isAligned
    ? 'text-[var(--sig-green)]'
    : row.status === 'over'
      ? 'text-[var(--sig-red)]'
      : 'text-[var(--sig-warn)]';
  const statusText = isAligned
    ? '均衡'
    : row.status === 'over'
      ? `超配 ${fmtPp(row.gapPp, 1)}`
      : `低配 ${fmtPp(row.gapPp, 1)}`;

  const deltaColorClass =
    row.deltaPp > 0
      ? 'text-[var(--accent)]'
      : row.deltaPp < 0
        ? 'text-[var(--sig-warn)]'
        : 'text-[var(--text-muted)]';
  const prevPct = getTermStyleAllocation(prevTermName)[row.key];

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: color }}
            aria-hidden="true"
          />
          <span className="text-[12.5px] font-medium text-[var(--text-primary)] whitespace-nowrap">
            {meta.label}
          </span>
          <span className="text-[10.5px] px-1 py-[1px] rounded bg-[var(--bg-panel)] text-[var(--text-muted)] whitespace-nowrap">
            {meta.seasonLabel}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 font-mono-num">
          <span className="text-[12px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
            {row.standardPct.toFixed(1)}%
          </span>
          <span
            className={`text-[11px] font-medium ${deltaColorClass}`}
            title={`相对上一节气（${prevTermName} ${prevPct.toFixed(1)}%）${fmtPp(row.deltaPp, 1)}`}
          >
            {row.deltaPp === 0 ? '—' : fmtPct(row.deltaPp, 1, true)}
          </span>
        </div>
      </div>

      {/* 轨道：实盘条 + 标准刻度 + 超配/低配斜纹 */}
      <div
        role="img"
        aria-label={`${meta.label}：标准 ${row.standardPct.toFixed(1)}%，实盘 ${row.minePct.toFixed(1)}%，${statusText}`}
        className="relative h-4 rounded-[3px] bg-[var(--bg-panel)] border border-[var(--border-subtle)]"
      >
        <div
          className="absolute left-0 top-0 bottom-0 rounded-l-[2px]"
          style={{
            width: `${mineW}%`,
            backgroundColor: color,
            opacity: row.status === 'over' ? 0.5 : 0.82,
          }}
        />

        {!isAligned && gapW > 0.2 && (
          <div
            className="absolute top-0 bottom-0 rounded-[2px]"
            style={{
              left: `${gapLeft}%`,
              width: `${gapW}%`,
              backgroundColor: row.status === 'over' ? 'var(--sig-red-bg)' : 'var(--sig-warn-bg)',
              backgroundImage: HATCH_BG[row.status === 'over' ? 'over' : 'under'],
              border: `1px dashed ${row.status === 'over' ? 'var(--sig-red)' : 'var(--sig-warn)'}`,
            }}
          />
        )}

        <div
          className="absolute -top-[5px] -bottom-[5px] -translate-x-1/2 pointer-events-none flex flex-col items-center"
          style={{ left: `${stdW}%` }}
        >
          <span className="block w-1.5 h-1.5 rotate-45 bg-[var(--text-primary)] shrink-0" />
          <span className="block w-[2px] flex-1 bg-[var(--text-primary)]" />
        </div>
      </div>

      <div className="flex items-center justify-between mt-1 font-mono-num text-[10.5px]">
        <span className="text-[var(--text-muted)]">
          实盘 <strong className="text-[var(--text-secondary)]">{row.minePct.toFixed(1)}%</strong>
        </span>
        <span className={`font-semibold ${statusColorClass}`}>{statusText}</span>
      </div>
    </div>
  );
}

interface StyleClockAllocationProps {
  onCheckHoldings?: () => void;
}

/**
 * 当前周期 · 风格配比：只看当前节气，四类风格主线标准配比 vs 实盘。
 */
export function StyleClockAllocation({ onCheckHoldings }: StyleClockAllocationProps) {
  const market = useAppStore((s) => s.market);
  const snapshot = useMemo(() => getMerrillClockSnapshot(market), [market]);
  const clusterMarket: StockMarket = market === 'CN' ? 'CN' : 'US';
  const styleSnapshot = useMemo(() => computeStyleAllocation(clusterMarket), [clusterMarket]);

  const currentTerm = useMemo(
    () => getSolarTermAtSeasonProgress(snapshot.season, snapshot.pendingPreview.solarTermProgress),
    [snapshot],
  );
  const termName = currentTerm.name;

  const rows = useMemo(
    () => computeStyleGapRows(termName, styleSnapshot.normalizedPct),
    [termName, styleSnapshot],
  );
  const summary = useMemo(() => summarizeStyleGaps(rows), [rows]);
  const scaleMax = useMemo(() => resolveStyleScaleMax(rows), [rows]);
  const note = useMemo(() => buildTermStyleNote(termName), [termName]);
  const prevTermName = useMemo(() => getPreviousTermName(termName), [termName]);
  const largestMeta = summary.largestGap ? STYLE_META[summary.largestGap.key] : null;

  return (
    <div className="terminal-elevated p-3.5 space-y-3">
      {/* 当前周期 */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[10.5px] text-[var(--text-muted)] px-1.5 py-[1px] rounded bg-[var(--bg-panel)] whitespace-nowrap">
            当前周期
          </span>
          <span className="text-[13.5px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
            {getSeasonMeta(snapshot.season).label} · {termName}
          </span>
        </div>
        {onCheckHoldings && (
          <button
            type="button"
            onClick={onCheckHoldings}
            className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap"
          >
            去总盘核对实盘缺口
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">{note}</p>

      {/* 四类风格主线：标准 vs 实盘 */}
      <div className="space-y-3">
        {rows.map((row) => (
          <StyleRow key={row.key} row={row} scaleMax={scaleMax} prevTermName={prevTermName} />
        ))}
      </div>

      {/* 汇总 */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[10.5px] text-[var(--text-muted)] font-mono-num">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[var(--sig-red)]">超配 {summary.overCount}</span>
          <span className="text-[var(--sig-warn)]">低配 {summary.underCount}</span>
          <span className="text-[var(--sig-green)]">均衡 {summary.alignedCount}</span>
          {summary.largestGap && largestMeta && (
            <span className="text-[var(--text-secondary)]">
              最大错配 {largestMeta.label} {fmtPp(summary.largestGap.gapPp, 1)}
            </span>
          )}
        </div>
        <span>｜{scaleMax}%</span>
      </div>
    </div>
  );
}
