import { useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  GitCompare,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import type { PulseSnapshot } from '../../types/investment';

interface PulseTimeReplayBarProps {
  snapshots: PulseSnapshot[];
  isPlaying: boolean;
  onTogglePlay: () => void;
}

export function PulseTimeReplayBar({
  snapshots,
  isPlaying,
  onTogglePlay,
}: PulseTimeReplayBarProps) {
  const replayIndex = useAppStore((s) => s.pulseReplayIndex);
  const setReplayIndex = useAppStore((s) => s.setPulseReplayIndex);
  const comparePrev = useAppStore((s) => s.pulseComparePrev);
  const setComparePrev = useAppStore((s) => s.setPulseComparePrev);

  const maxIdx = Math.max(0, snapshots.length - 1);
  const safeIdx = Math.min(maxIdx, Math.max(0, replayIndex));
  const current = snapshots[safeIdx];

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      const curr = useAppStore.getState().pulseReplayIndex;
      if (curr >= maxIdx) {
        onTogglePlay();
      } else {
        setReplayIndex(curr + 1);
      }
    }, 1100);
    return () => window.clearInterval(timer);
  }, [isPlaying, maxIdx, onTogglePlay, setReplayIndex]);

  return (
    <div
      role="region"
      aria-label="历史时间回放"
      className="terminal-panel px-3 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0"
    >
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setReplayIndex(Math.max(0, safeIdx - 1))}
          disabled={safeIdx <= 0}
          aria-label="上一时间快照"
          className="p-1 rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            if (!isPlaying && safeIdx >= maxIdx) {
              setReplayIndex(0);
            }
            onTogglePlay();
          }}
          aria-label={isPlaying ? '暂停回放' : '自动播放时间回放'}
          className="flex items-center gap-1 px-2.5 py-1 rounded text-[11.5px] font-medium bg-[var(--accent-subtle)] text-[var(--accent)] hover:opacity-90 cursor-pointer"
        >
          {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          <span>{isPlaying ? '暂停' : '回放'}</span>
        </button>

        <button
          type="button"
          onClick={() => setReplayIndex(Math.min(maxIdx, safeIdx + 1))}
          disabled={safeIdx >= maxIdx}
          aria-label="下一时间快照"
          className="p-1 rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setReplayIndex(maxIdx)}
          disabled={safeIdx >= maxIdx}
          aria-label="恢复最新"
          className="p-1 rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
          title="恢复最新披露快照"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scrub Slider & Markers */}
      <div className="flex-1 min-w-[220px] flex items-center gap-3">
        <div className="flex-1 flex flex-col">
          <input
            type="range"
            min={0}
            max={maxIdx}
            step={1}
            value={safeIdx}
            onChange={(e) => setReplayIndex(Number(e.target.value))}
            aria-label="市场回放时间滑块"
            className="w-full h-1.5 accent-[var(--accent)] cursor-pointer"
          />
          <div className="flex justify-between mt-1 text-[10px] font-mono-num text-[var(--text-muted)]">
            {snapshots.map((sn, i) => (
              <button
                key={sn.id}
                type="button"
                onClick={() => setReplayIndex(i)}
                className={`cursor-pointer ${
                  i === safeIdx ? 'text-[var(--accent)] font-semibold' : 'hover:text-[var(--text-primary)]'
                }`}
              >
                {sn.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Current snapshot note + Compare toggle */}
      <div className="flex items-center gap-2.5 shrink-0 text-[11px]">
        <div className="text-right hidden sm:block">
          <div className="font-mono-num font-medium text-[var(--text-primary)]">
            {current?.date} · {current?.label}
          </div>
          <div className="text-[10px] text-[var(--text-muted)] max-w-[220px] truncate" title={current?.note}>
            {current?.note}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setComparePrev(!comparePrev)}
          aria-pressed={comparePrev}
          className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] whitespace-nowrap cursor-pointer ${
            comparePrev
              ? 'border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
              : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
          }`}
        >
          <GitCompare className="w-3 h-3" />
          <span>迁移轨迹</span>
        </button>
      </div>
    </div>
  );
}
