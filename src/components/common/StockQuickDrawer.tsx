import { ArrowRight, GitCompare, Star, X } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import {
  fmtMarketCap,
  fmtMultiple,
  fmtPct,
  fmtPp,
  fmtPrice,
  getDirectionColorClass,
  getIRRDeltaByWindow,
} from '../../utils/calculations';
import { ExpectationChart } from '../charts/ExpectationChart';
import { DataFreshness } from './MetricPrimitives';

export function StockQuickDrawer() {
  const symbol = useAppStore((s) => s.quickDrawerSymbol);
  const openQuickDrawer = useAppStore((s) => s.openQuickDrawer);
  const openStockDetail = useAppStore((s) => s.openStockDetail);
  const openAttribution = useAppStore((s) => s.openAttribution);
  const watchlist = useAppStore((s) => s.watchlist);
  const toggleWatchlist = useAppStore((s) => s.toggleWatchlist);
  const compareList = useAppStore((s) => s.compareList);
  const toggleCompare = useAppStore((s) => s.toggleCompare);
  const timeWindow = useAppStore((s) => s.timeWindow);
  const conv = useAppStore((s) => s.colorConvention);

  if (!symbol) return null;
  const stock = dataService.getStockBySymbol(symbol);
  if (!stock) return null;

  const isWatched = watchlist.includes(stock.symbol);
  const isCompared = compareList.includes(stock.symbol);
  const deltaIRR = getIRRDeltaByWindow(stock, timeWindow);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/45" onClick={() => openQuickDrawer(null)}>
      <aside
        role="dialog"
        aria-label={`${stock.name} 快速查看`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] h-full bg-[var(--bg-panel)] border-l border-[var(--border-subtle)] flex flex-col overflow-hidden"
        style={{ boxShadow: 'var(--shadow-popover)' }}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-[12px] font-semibold text-[var(--accent)]">{stock.symbol}</span>
              <h2 className="text-[16px] font-bold text-[var(--text-primary)] truncate">{stock.name}</h2>
              <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                {stock.market === 'US' ? '美股' : 'A股'} · {stock.sector}
              </span>
            </div>
            <div className="mt-1">
              <DataFreshness updatedAt={stock.valuationUpdatedAt} lagNote={stock.dataLagNote} status={stock.status} />
            </div>
          </div>
          <button
            type="button"
            onClick={() => openQuickDrawer(null)}
            aria-label="关闭快速查看"
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Core Price & IRR Conclusion */}
          <div className="grid grid-cols-3 gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">当前价格 / 市值</div>
              <div className="font-mono-num text-[17px] font-semibold text-[var(--text-primary)] mt-0.5">
                {fmtPrice(stock.price, stock.currency)}
              </div>
              <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                {fmtMarketCap(stock.marketCapB, stock.currency)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Expected IRR</div>
              <div className="font-mono-num text-[17px] font-semibold text-[var(--accent)] mt-0.5">
                {fmtPct(stock.expectedIRR, 1)}
              </div>
              <button
                type="button"
                onClick={() => openAttribution(stock.symbol)}
                className={`font-mono-num text-[11px] hover:underline cursor-pointer ${getDirectionColorClass(deltaIRR, conv)}`}
              >
                {timeWindow} {fmtPp(deltaIRR, 1)} · 归因
              </button>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-[var(--text-muted)]">建议 / 当前仓位</div>
              <div className="font-mono-num text-[17px] font-semibold text-[var(--text-primary)] mt-0.5">
                {fmtPct(stock.suggestedWeightPct, 1)}
              </div>
              <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                当前 {fmtPct(stock.currentWeightPct, 1)}
              </div>
            </div>
          </div>

          {/* Core Change Thesis */}
          <div className="terminal-elevated p-3">
            <div className="text-[11px] text-[var(--text-muted)] mb-1">核心增量变化</div>
            <p className="text-[13px] font-medium text-[var(--text-primary)]">{stock.coreChangeHeadline}</p>
            <p className="text-[12px] text-[var(--text-secondary)] mt-1 leading-relaxed">{stock.coreChangeDetail}</p>
          </div>

          {/* Compact Expectation Chart */}
          <div>
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-1">
              <span>股价 vs 盈利预期（基期=100）</span>
              <span className="font-mono-num">
                30日EPS修正 <strong className={getDirectionColorClass(stock.epsRevision30D, conv)}>{fmtPct(stock.epsRevision30D, 1, true)}</strong>
              </span>
            </div>
            <div className="terminal-elevated p-2">
              <ExpectationChart stock={stock} height={175} compact />
            </div>
          </div>

          {/* 4-Dimension Snapshot */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[12px]">
            <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-muted)]">ROIC (前期)</span>
              <span className="font-mono-num text-[var(--text-primary)]">{fmtPct(stock.roic, 1)} ({fmtPct(stock.roicPrev, 1)})</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-muted)]">3Y利润CAGR</span>
              <span className="font-mono-num text-[var(--text-primary)]">{fmtPct(stock.cagr3Y, 1)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-muted)]">Forward PE</span>
              <span className="font-mono-num text-[var(--text-primary)]">{fmtMultiple(stock.forwardPE, 1)} ({stock.pePercentile5Y}%)</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-muted)]">Forward PEG</span>
              <span className="font-mono-num text-[var(--text-primary)]">{fmtNum(stock.forwardPEG, 2)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-muted)]">净股东收益率</span>
              <span className="font-mono-num text-[var(--text-primary)]">{fmtPct(stock.shareholderYieldPct, 2)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-muted)]">FCF Yield</span>
              <span className="font-mono-num text-[var(--text-primary)]">{fmtPct(stock.fcfYieldPct, 1)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-muted)]">Bear / Base / Bull</span>
              <span className="font-mono-num text-[var(--text-primary)]">
                {fmtPct(stock.bearIRR, 0)}/{fmtPct(stock.baseIRR, 0)}/{fmtPct(stock.bullIRR, 0)}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-muted)]">放量倍数</span>
              <span className="font-mono-num text-[var(--text-primary)]">{fmtMultiple(stock.volumeRatio, 1)}</span>
            </div>
          </div>

          <div className="text-[12px]">
            <span className="text-[var(--text-muted)]">核心证伪风险：</span>
            <span className="text-[var(--sig-warn)]">{stock.keyRisk}</span>
          </div>
        </div>

        {/* Action Footer */}
        <div className="px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => toggleWatchlist(stock.symbol)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-[12px] font-medium border transition-colors cursor-pointer ${
              isWatched
                ? 'border-[var(--sig-warn)] text-[var(--sig-warn)] bg-[var(--sig-warn-bg)]'
                : 'border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Star className="w-3.5 h-3.5" fill={isWatched ? 'currentColor' : 'none'} />
            <span>{isWatched ? '已自选' : '加自选'}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleCompare(stock.symbol)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-[12px] font-medium border transition-colors cursor-pointer ${
              isCompared
                ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-subtle)]'
                : 'border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>{isCompared ? '已在对比' : '加入对比'}</span>
          </button>

          <button
            type="button"
            onClick={() => openStockDetail(stock.symbol)}
            className="ml-auto flex items-center gap-1.5 px-3.5 py-1.5 rounded text-[12px] font-medium bg-[var(--accent)] text-white hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span>进入完整详情</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </div>
  );
}

function fmtNum(v: number | null, digits = 2) {
  return v === null || !Number.isFinite(v) ? '—' : v.toFixed(digits);
}
