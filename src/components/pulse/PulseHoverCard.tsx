import { ExternalLink, GitCompare, Pin, Star, X } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import {
  fmtMultiple,
  fmtNum,
  fmtPct,
  fmtPp,
  getDirectionColorClass,
} from '../../utils/calculations';
import {
  computeFundamentalPulseScore,
  computeMarketPulseScore,
  getFourTimestamps,
  getFreshnessLabel,
  getFreshnessTier,
} from '../../utils/pulse';

interface PulseHoverCardProps {
  symbol: string | null;
  position: { x: number; y: number } | null;
  pinned?: boolean;
  onUnpin?: () => void;
  onPin?: () => void;
}

export function PulseHoverCard({
  symbol,
  position,
  pinned = false,
  onUnpin,
  onPin,
}: PulseHoverCardProps) {
  const timeWindow = useAppStore((s) => s.timeWindow);
  const conv = useAppStore((s) => s.colorConvention);
  const watchlist = useAppStore((s) => s.watchlist);
  const toggleWatchlist = useAppStore((s) => s.toggleWatchlist);
  const compareList = useAppStore((s) => s.compareList);
  const toggleCompare = useAppStore((s) => s.toggleCompare);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);
  const openStockDetail = useAppStore((s) => s.openStockDetail);

  if (!symbol || !position) return null;
  const stock = dataService.getStockBySymbol(symbol);
  if (!stock) return null;

  const fundScore = computeFundamentalPulseScore(stock);
  const mktScore = computeMarketPulseScore(stock, timeWindow);
  const delta30D = stock.expectedIRR - stock.prevIRR30D;
  const tier = getFreshnessTier(stock);
  const fourTs = getFourTimestamps(stock);
  const isWatched = watchlist.includes(stock.symbol);
  const isCompared = compareList.includes(stock.symbol);

  // Edge-avoiding placement
  const cardW = 296;
  const cardH = 320;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const left = position.x + 18 + cardW > vw - 16 ? Math.max(12, position.x - cardW - 14) : position.x + 18;
  const top = Math.max(58, Math.min(vh - cardH - 16, position.y - 24));

  return (
    <div
      role="tooltip"
      onClick={(e) => e.stopPropagation()}
      style={{
        left: `${left}px`,
        top: `${top}px`,
        width: `${cardW}px`,
        boxShadow: 'var(--shadow-popover)',
      }}
      className={`fixed z-50 terminal-elevated p-3 border border-[var(--border-strong)] ${
        pinned ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-mono-num text-[12px] font-semibold text-[var(--accent)]">{stock.symbol}</span>
            <span className="text-[13px] font-bold text-[var(--text-primary)] truncate">{stock.name}</span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
            {stock.theme} · {stock.sector}
          </div>
        </div>
        {pinned && (
          <button
            type="button"
            onClick={onUnpin}
            aria-label="取消固定悬浮卡"
            className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Key Metrics */}
      <div className="py-2 space-y-1 text-[11.5px] font-mono-num border-b border-[var(--border-subtle)]">
        <div className="flex justify-between">
          <span className="font-sans text-[var(--text-muted)]">Expected IRR</span>
          <span>
            <strong className="text-[var(--accent)]">{fmtPct(stock.expectedIRR, 1)}</strong>
            <span className={`ml-1.5 ${getDirectionColorClass(delta30D, conv)}`}>{fmtPp(delta30D, 1)}</span>
          </span>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-[var(--text-muted)]">未来利润增速</span>
          <span className="text-[var(--text-primary)]">{fmtPct(stock.nextYrNiGrowth, 1)}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-[var(--text-muted)]">30日盈利预期</span>
          <span className={getDirectionColorClass(stock.epsRevision30D, conv)}>{fmtPct(stock.epsRevision30D, 1, true)}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-[var(--text-muted)]">Forward PEG</span>
          <span className="text-[var(--text-primary)]">
            {fmtNum(stock.forwardPEG, 2)}
            {stock.forwardPEGPrev !== null && (
              <span className="text-[var(--text-muted)] ml-1">(自 {stock.forwardPEGPrev.toFixed(2)})</span>
            )}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-[var(--text-muted)]">成交量倍数</span>
          <span className={stock.volumeRatio >= 2 ? 'text-[var(--sig-warn)] font-medium' : 'text-[var(--text-primary)]'}>
            {fmtMultiple(stock.volumeRatio, 1)} {stock.volumeRatio >= 2 ? '· 放量' : ''}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-[var(--text-muted)]">机构持股变动</span>
          <span className={getDirectionColorClass(stock.instDeltaQtrPp, conv)}>
            {stock.instDeltaQtrPp > 0 ? '+' : ''}
            {stock.instDeltaQtrPp.toFixed(1)}pp · {stock.instConsensus}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-[var(--text-muted)]">经营面 / 市场面</span>
          <span>
            <span className={getDirectionColorClass(fundScore, conv)}>{fundScore >= 0 ? '改善' : '承压'}</span>
            <span className="text-[var(--text-muted)]"> / </span>
            <span className={getDirectionColorClass(mktScore, conv)}>{mktScore >= 0 ? '升温' : '降温'}</span>
          </span>
        </div>
      </div>

      {/* Latest Change & Freshness */}
      <div className="py-2 space-y-1 text-[11px]">
        <p className="text-[var(--text-primary)] font-medium leading-snug">{stock.coreChangeHeadline}</p>
        <div className="flex items-center justify-between text-[var(--text-muted)] font-mono-num text-[10.5px]">
          <span className={tier === 'fresh_24h' ? 'text-[var(--sig-warn)]' : ''}>{getFreshnessLabel(tier)}</span>
          <span>13F: {fourTs.reportPeriod}</span>
        </div>
      </div>

      {/* Quick Actions when pinned */}
      {pinned && (
        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => toggleWatchlist(stock.symbol)}
            className={`px-2 py-1 rounded border flex items-center gap-1 cursor-pointer ${
              isWatched ? 'border-[var(--sig-warn)] text-[var(--sig-warn)]' : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <Star className="w-3 h-3" fill={isWatched ? 'currentColor' : 'none'} />
            <span>{isWatched ? '已自选' : '自选'}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(stock.symbol)}
            className={`px-2 py-1 rounded border flex items-center gap-1 cursor-pointer ${
              isCompared ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <GitCompare className="w-3 h-3" />
            <span>对比</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onUnpin?.();
              openPulseDrawer(stock.symbol);
            }}
            className="ml-auto px-2 py-1 rounded bg-[var(--accent)] text-white cursor-pointer"
          >
            穿透
          </button>
          <button
            type="button"
            onClick={() => {
              onUnpin?.();
              openStockDetail(stock.symbol);
            }}
            aria-label="在数据模式打开详情"
            className="p-1 rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      )}
      {!pinned && onPin && (
        <div className="text-[10px] text-[var(--text-muted)] flex items-center gap-1 pt-0.5">
          <Pin className="w-2.5 h-2.5" />
          <span>点击节点穿透分析</span>
        </div>
      )}
    </div>
  );
}
