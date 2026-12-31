import { useAppStore } from '../../store/useAppStore';

interface PulseVisualLegendProps {
  mode?: 'direction' | 'irr' | 'anomaly';
  compact?: boolean;
}

export function PulseVisualLegend({ mode = 'direction', compact = false }: PulseVisualLegendProps) {
  const conv = useAppStore((s) => s.colorConvention);
  const posColor = conv === 'green_up' ? 'bg-[#157A5E]' : 'bg-[#9E323A]';
  const posLight = conv === 'green_up' ? 'bg-[#21473E]' : 'bg-[#4E262B]';
  const negLight = conv === 'green_up' ? 'bg-[#4E262B]' : 'bg-[#21473E]';
  const negColor = conv === 'green_up' ? 'bg-[#9E323A]' : 'bg-[#157A5E]';

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[var(--text-secondary)]">
      {mode === 'direction' && (
        <div className="flex items-center gap-1.5">
          <span className="text-[var(--text-muted)]">变化方向/强度</span>
          <span className={`inline-block w-3 h-3 rounded-[2px] ${negColor}`} title="显著恶化" />
          <span className={`inline-block w-3 h-3 rounded-[2px] ${negLight}`} title="轻微恶化" />
          <span className="inline-block w-3 h-3 rounded-[2px] bg-[#28313D] border border-[var(--border-subtle)]" title="中性" />
          <span className={`inline-block w-3 h-3 rounded-[2px] ${posLight}`} title="轻微改善" />
          <span className={`inline-block w-3 h-3 rounded-[2px] ${posColor}`} title="显著改善" />
          <span className="text-[var(--text-muted)]">恶化 → 改善</span>
        </div>
      )}

      {mode === 'irr' && (
        <div className="flex items-center gap-1.5">
          <span className="text-[var(--text-muted)]">Expected IRR</span>
          <span className="inline-block w-3 h-3 rounded-[2px] bg-[#2A313C]" />
          <span className="inline-block w-3 h-3 rounded-[2px] bg-[#32445C]" />
          <span className="inline-block w-3 h-3 rounded-[2px] bg-[#2A5598]" />
          <span className="inline-block w-3 h-3 rounded-[2px] bg-[#1F6FEB]" />
          <span className="text-[var(--text-muted)]">低 → 高</span>
        </div>
      )}

      {mode === 'anomaly' && (
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 rounded-[2px] bg-[var(--sig-warn)]/70" />
          <span>中性放量异动</span>
          <span className="inline-block w-3 h-3 rounded-[2px] border border-dashed border-[var(--sig-warn)]" />
          <span>原因待确认</span>
        </div>
      )}

      {!compact && (
        <>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-[2px] border-2 border-[#E6EDF3]" />
            <span>24h内新变化</span>
            <span className="inline-block w-3 h-3 rounded-[2px] border border-[#657283] opacity-65" />
            <span>&gt;7天旧信息</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-[var(--accent)]" />
            <span>持仓</span>
            <span className="inline-block w-2 h-2 rounded-full bg-[var(--sig-warn)]" />
            <span>自选</span>
          </div>
        </>
      )}
    </div>
  );
}
