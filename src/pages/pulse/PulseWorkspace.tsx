import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Compass,
  Map,
  Radar,
  TrendingUp,
} from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { PulseTab } from '../../types/investment';
import { buildPulseReplaySnapshots } from '../../utils/pulse';
import { PulseHoverCard } from '../../components/pulse/PulseHoverCard';
import { PulseTimeReplayBar } from '../../components/pulse/PulseTimeReplayBar';
import { PulseOverviewView } from './PulseOverviewView';
import { PulseFundamentalView } from './PulseFundamentalView';
import { PulseMarketView } from './PulseMarketView';
import { PulseFlowView } from './PulseFlowView';
import { PulseOpportunityView } from './PulseOpportunityView';

const PULSE_TABS: {
  id: PulseTab;
  label: string;
  question: string;
  icon: typeof Map;
}[] = [
  { id: 'overview', label: '全景地图', question: '整个市场正在发生什么？', icon: Map },
  { id: 'fundamental', label: '经营变化', question: '哪些行业与企业的经营正在改善？', icon: TrendingUp },
  { id: 'sentiment', label: '市场情绪', question: '资金、筹码和预期正在向哪里变化？', icon: Radar },
  { id: 'flow', label: '资金流向', question: '谁在买入、谁在卖出、资金流向哪里？', icon: ArrowLeftRight },
  { id: 'opportunity', label: '机会地图', question: '经营面与市场面的交叉区域在哪里？', icon: Compass },
];

export function PulseWorkspace() {
  const pulseTab = useAppStore((s) => s.pulseTab);
  const setPulseTab = useAppStore((s) => s.setPulseTab);
  const pulseReplayIndex = useAppStore((s) => s.pulseReplayIndex);
  const hoveredSymbol = useAppStore((s) => s.pulseHoveredSymbol);
  const setHoveredSymbol = useAppStore((s) => s.setPulseHoveredSymbol);
  const setViewMode = useAppStore((s) => s.setViewMode);

  const [isPlaying, setIsPlaying] = useState(false);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [pinnedHover, setPinnedHover] = useState(false);

  const snapshots = useMemo(
    () => buildPulseReplaySnapshots(dataService.getStocks('ALL')),
    [],
  );

  const safeIdx = Math.min(snapshots.length - 1, Math.max(0, pulseReplayIndex));
  const snapshot = snapshots[safeIdx];
  const prevSnapshot = snapshots[Math.max(0, safeIdx - 1)];

  const activeTabMeta = PULSE_TABS.find((t) => t.id === pulseTab) ?? PULSE_TABS[0];

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const handleHoverStock = useCallback(
    (symbol: string | null, e?: React.MouseEvent) => {
      if (pinnedHover) return;
      setHoveredSymbol(symbol);
      if (symbol && e) {
        setHoverPos({ x: e.clientX, y: e.clientY });
      } else if (!symbol) {
        setHoverPos(null);
      }
    },
    [pinnedHover, setHoveredSymbol],
  );

  const handleUnpin = useCallback(() => {
    setPinnedHover(false);
    setHoveredSymbol(null);
    setHoverPos(null);
  }, [setHoveredSymbol]);

  useEffect(() => {
    setPinnedHover(false);
    setHoveredSymbol(null);
    setHoverPos(null);
  }, [pulseTab, setHoveredSymbol]);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && (pinnedHover || hoveredSymbol)) {
        handleUnpin();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pinnedHover, hoveredSymbol, handleUnpin]);

  const isHistorical = safeIdx < snapshots.length - 1;

  return (
    <div className="p-3 lg:p-4 pb-0 lg:pb-0 flex flex-col gap-3 max-w-[1680px] mx-auto min-h-full">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
        <div className="flex flex-wrap items-baseline gap-2.5 min-w-0">
          <h1 className="text-[16px] font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
            {activeTabMeta.label}
          </h1>
          <span className="text-[12px] text-[var(--text-secondary)] truncate">
            {activeTabMeta.question}
          </span>
          {isHistorical && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono-num bg-[var(--sig-warn-subtle)] text-[var(--sig-warn)] border border-[var(--sig-warn)]/40 whitespace-nowrap">
              历史回放 · {snapshot.label}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden xl:inline text-[11px] text-[var(--text-muted)] whitespace-nowrap">
            {dataService.lastSyncDate} · 演示数据(Mock)
          </span>
          <button
            type="button"
            onClick={() => setViewMode('data')}
            className="hidden sm:inline-flex items-center px-2.5 py-1 text-[11px] rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            切回表格模式
          </button>
        </div>
      </div>

      {/* Active Pulse View */}
      <div className="min-w-0 flex-1 pb-2">
        {pulseTab === 'overview' && (
          <PulseOverviewView snapshot={snapshot} onHoverStock={handleHoverStock} />
        )}
        {pulseTab === 'fundamental' && (
          <PulseFundamentalView
            snapshot={snapshot}
            prevSnapshot={prevSnapshot}
            onHoverStock={handleHoverStock}
          />
        )}
        {pulseTab === 'sentiment' && (
          <PulseMarketView snapshot={snapshot} onHoverStock={handleHoverStock} />
        )}
        {pulseTab === 'flow' && <PulseFlowView snapshot={snapshot} />}
        {pulseTab === 'opportunity' && (
          <PulseOpportunityView
            snapshot={snapshot}
            prevSnapshot={prevSnapshot}
            onHoverStock={handleHoverStock}
          />
        )}
      </div>

      {/* Flush Bottom Replay Timeline */}
      <div className="mt-auto -mx-3 lg:-mx-4 pt-2 pb-2 px-3 lg:px-4 bg-[var(--bg-canvas)] border-t border-[var(--border-subtle)]">
        <PulseTimeReplayBar
          snapshots={snapshots}
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
        />
      </div>

      {/* Unified Floating Hover Card */}
      <PulseHoverCard
        symbol={hoveredSymbol}
        position={hoverPos}
        pinned={pinnedHover}
        onPin={() => setPinnedHover(true)}
        onUnpin={handleUnpin}
      />
    </div>
  );
}
