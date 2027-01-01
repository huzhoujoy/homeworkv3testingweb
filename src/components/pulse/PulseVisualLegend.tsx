import { useAppStore } from '../../store/useAppStore';
import { getIRRHeatmapColor, getTreemapHeatColor } from '../../utils/pulse';

interface PulseVisualLegendProps {
  mode?: 'direction' | 'irr' | 'anomaly';
  compact?: boolean;
}

export function PulseVisualLegend({ mode = 'direction', compact = false }: PulseVisualLegendProps) {
  const conv = useAppStore((s) => s.colorConvention);
  const theme = useAppStore((s) => s.theme);
  const isDark = theme === 'dark';

  const dirSamples: { score: number; t: number; title: string }[] = [
    { score: -65, t: 0.95, title: '显著负向' },
    { score: -35, t: 0.52, title: '轻度负向' },
    { score: 0, t: 0, title: '中性' },
    { score: 35, t: 0.52, title: '轻度正向' },
    { score: 65, t: 0.95, title: '显著正向' },
  ];

  const irrSamples = [
    { irr: 8, title: 'IRR 较低 (<12%)' },
    { irr: 15, title: 'IRR 中等 (~15%)' },
    { irr: 20, title: 'IRR 较高 (~20%)' },
    { irr: 28, title: 'IRR 高 (≥25%)' },
  ];

  const volSamples = [
    { vr: 1.2, score: (1.2 - 1) * 38, label: '<1.3x' },
    { vr: 1.7, score: (1.7 - 1) * 38, label: '~1.7x' },
    { vr: 2.5, score: (2.5 - 1) * 38, label: '~2.5x' },
    { vr: 3.5, score: (3.5 - 1) * 38, label: '≥3x' },
  ];

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[var(--text-secondary)]">
      {mode === 'direction' && (
        <div className="flex items-center gap-1.5">
          <span className="text-[var(--text-muted)]">强度</span>
          {dirSamples.map((d, i) => (
            <span
              key={i}
              className="inline-block w-3.5 h-3 rounded-[2px] border border-black/5"
              style={{ backgroundColor: getTreemapHeatColor(d.score, d.t, conv, isDark) }}
              title={d.title}
            />
          ))}
          <span className="text-[var(--text-muted)]">负向 → 正向</span>
        </div>
      )}

      {mode === 'irr' && (
        <div className="flex items-center gap-1.5">
          <span className="text-[var(--text-muted)]">Expected IRR</span>
          {irrSamples.map((s) => (
            <span
              key={s.irr}
              className="inline-block w-3.5 h-3 rounded-[2px] border border-black/5"
              style={{ backgroundColor: getIRRHeatmapColor(s.irr, isDark) }}
              title={s.title}
            />
          ))}
          <span className="text-[var(--text-muted)]">低 (&lt;10%) → 高 (&gt;25%)</span>
        </div>
      )}

      {mode === 'anomaly' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[var(--text-muted)]">放量倍数</span>
          {volSamples.map((s) => (
            <span
              key={s.vr}
              className="inline-flex items-center gap-1"
              title={`放量 ${s.label}`}
            >
              <span
                className="inline-block w-3.5 h-3 rounded-[2px] border border-black/5"
                style={{ backgroundColor: getTreemapHeatColor(s.score, undefined, conv, isDark, true) }}
              />
              <span className="font-mono-num text-[10px] text-[var(--text-muted)]">{s.label}</span>
            </span>
          ))}
        </div>
      )}

      {!compact && (
        <>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-[2px] border-2 border-[var(--accent)]" />
            <span>24h内新变化</span>
            <span className="inline-block w-3 h-3 rounded-[2px] border border-[var(--border-strong)] opacity-65" />
            <span>&gt;7天旧信息</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-[var(--accent)]" />
            <span>持仓</span>
          </div>
        </>
      )}
    </div>
  );
}
