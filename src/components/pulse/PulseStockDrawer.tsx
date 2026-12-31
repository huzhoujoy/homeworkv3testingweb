import { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, GitCompare, Star, X } from 'lucide-react';
import { MOCK_TODAY_EVENTS } from '../../data/mockToday';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { TodayLogicBucket } from '../../types/investment';
import {
  fmtPct,
  fmtPp,
  fmtPrice,
  getDirectionColorClass,
} from '../../utils/calculations';
import { getFourTimestamps } from '../../utils/pulse';
import {
  filterTodayEvents,
  fmtRelativeTime,
  groupEventsByInvestmentLogic,
} from '../../utils/today';
import { ExpectationChart } from '../charts/ExpectationChart';
import { ScenarioValuation } from '../charts/ScenarioValuation';
import { SOURCE_LABELS } from '../../pages/today/TodayTimeline';

const LOGIC_BUCKETS: { key: TodayLogicBucket; label: string; hint: string }[] = [
  { key: 'growth', label: '经营增长', hint: '需求/供给/订单/财报/产能' },
  { key: 'return', label: '股东回报', hint: '分红/回购/稀释/自由现金流' },
  { key: 'expectation', label: '市场预期', hint: '盈利预测/研报/目标价/评级' },
  { key: 'chips_sentiment', label: '筹码与情绪', hint: '13F/Form 4/异常成交/观点' },
];

/**
 * Unified Stock Detail Drawer shared by ALL Today tabs, Heatmap nodes, Table rows, and Pulse views.
 */
export function PulseStockDrawer() {
  const symbol = useAppStore((s) => s.pulseDrawerSymbol);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);
  const openStockDetail = useAppStore((s) => s.openStockDetail);
  const openAttribution = useAppStore((s) => s.openAttribution);
  const watchlist = useAppStore((s) => s.watchlist);
  const toggleWatchlist = useAppStore((s) => s.toggleWatchlist);
  const compareList = useAppStore((s) => s.compareList);
  const toggleCompare = useAppStore((s) => s.toggleCompare);
  const todayWindow = useAppStore((s) => s.todayWindow);
  const lastVisitIso = useAppStore((s) => s.lastVisitIso);
  const conv = useAppStore((s) => s.colorConvention);

  const [openSection, setOpenSection] = useState<'curve' | 'scenario' | 'irr' | 'history' | null>(null);

  const stock = symbol ? dataService.getStockBySymbol(symbol) : null;

  const activeEvents = useMemo(() => {
    if (!symbol) return [];
    const holdingSet = new Set(
      dataService.getStocks('ALL').filter((s) => s.currentWeightPct > 0).map((s) => s.symbol),
    );
    return filterTodayEvents(MOCK_TODAY_EVENTS, {
      window: todayWindow,
      lastVisitIso,
      readIds: [],
      onlyNew: false,
      onlyUnread: false,
      onlyMajor: false,
      scope: 'ALL',
      direction: 'ALL',
      watchlist: [],
      holdingSymbols: holdingSet,
    }).filter((e) => e.symbols.includes(symbol));
  }, [symbol, todayWindow, lastVisitIso]);

  const logicBuckets = useMemo(() => groupEventsByInvestmentLogic(activeEvents), [activeEvents]);

  if (!symbol || !stock) return null;

  const fourTs = getFourTimestamps(stock);
  const isWatched = watchlist.includes(stock.symbol);
  const isCompared = compareList.includes(stock.symbol);
  const isHolding = stock.currentWeightPct > 0;
  const irrDeltaEv = activeEvents.find((e) => typeof e.irrDeltaPp === 'number');
  const todayIrrDelta = irrDeltaEv?.irrDeltaPp ?? stock.expectedIRR - stock.prevIRR7D;
  const delta30D = stock.expectedIRR - stock.prevIRR30D;

  const toggleSec = (k: 'curve' | 'scenario' | 'irr' | 'history') =>
    setOpenSection((prev) => (prev === k ? null : k));

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/50" onClick={() => openPulseDrawer(null)}>
      <aside
        role="dialog"
        aria-label={`${stock.name} 统一详情抽屉`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[560px] h-full bg-[var(--bg-panel)] border-l border-[var(--border-strong)] flex flex-col overflow-hidden"
        style={{ boxShadow: 'var(--shadow-popover)' }}
      >
        {/* Top Header: Name/Code, Price, Expected IRR, Today IRR Delta, Holding */}
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 shrink-0 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[16px] font-bold text-[var(--text-primary)]">{stock.name}</h2>
                <span className="font-mono-num text-[12px] font-semibold text-[var(--accent)]">{stock.symbol}</span>
                <span className="text-[11px] text-[var(--text-muted)]">{stock.sector}</span>
                {isHolding && (
                  <span className="px-1.5 py-0.5 rounded-sm bg-[var(--accent-subtle)] text-[var(--accent)] text-[10px] font-medium font-mono-num">
                    持仓 {stock.currentWeightPct.toFixed(1)}%
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-1 font-mono-num text-[12px]">
                <span className="font-semibold text-[var(--text-primary)]">{fmtPrice(stock.price, stock.currency)}</span>
                <span className={getDirectionColorClass(stock.priceChange1D, conv)}>
                  {stock.priceChange1D >= 0 ? '+' : ''}{stock.priceChange1D.toFixed(1)}%
                </span>
                <span className="text-[var(--text-muted)]">|</span>
                <span className="text-[var(--text-secondary)]">
                  IRR <strong className="text-[var(--accent)]">{fmtPct(stock.expectedIRR, 1)}</strong>
                </span>
                <span className={getDirectionColorClass(todayIrrDelta, conv)}>
                  今日 {fmtPp(todayIrrDelta, 1)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openPulseDrawer(null)}
              aria-label="关闭详情抽屉"
              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Compact 1-2 line core financials strip */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-mono-num pt-1 border-t border-[var(--border-subtle)] text-[var(--text-secondary)]">
            <span>ROE <strong className="text-[var(--text-primary)]">{fmtPct(stock.roe, 1)}</strong></span>
            <span>ROIC <strong className="text-[var(--text-primary)]">{fmtPct(stock.roic, 1)}</strong></span>
            <span>毛利率 <strong className="text-[var(--text-primary)]">{fmtPct(stock.grossMargin, 1)}</strong></span>
            <span>净利率 <strong className="text-[var(--text-primary)]">{fmtPct(stock.netMargin, 1)}</strong></span>
            <span>FCF Yld <strong className="text-[var(--text-primary)]">{fmtPct(stock.fcfYieldPct, 1)}</strong></span>
            <span>股东回报 <strong className="text-[var(--text-primary)]">{fmtPct(stock.shareholderYieldPct, 1)}</strong></span>
            <span>前瞻PEG <strong className="text-[var(--text-primary)]">{stock.forwardPEG !== null ? stock.forwardPEG.toFixed(2) : '—'}</strong></span>
            <span>前瞻增速 <strong className="text-[var(--text-primary)]">{fmtPct(stock.cagr3Y, 1)}</strong></span>
          </div>
        </div>

        {/* Scrollable Body: Default 4-Bucket Active-Window Events + Expandable Deep Modules */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Primary Section: Events grouped by 4 Investment Logic Buckets */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                当前窗口新增事件（按投资逻辑分类 · 共 {activeEvents.length} 条）
              </h3>
              <span className="text-[10.5px] text-[var(--text-muted)] font-mono-num">
                {todayWindow === '24h' ? '最近24H' : todayWindow.toUpperCase()}
              </span>
            </div>

            {activeEvents.length === 0 ? (
              <div className="terminal-elevated p-3 text-[11.5px] text-[var(--text-muted)] text-center">
                该标的在当前时间窗口内暂无新增事件（历史数据见下方折叠项）
              </div>
            ) : (
              LOGIC_BUCKETS.map((b) => {
                const items = logicBuckets[b.key];
                if (items.length === 0) return null;
                return (
                  <div key={b.key} className="terminal-elevated p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[var(--accent)]">{b.label}</span>
                      <span className="text-[10px] text-[var(--text-muted)]">{b.hint} · {items.length} 条</span>
                    </div>
                    <div className="divide-y divide-[var(--border-subtle)]">
                      {items.map((ev) => (
                        <div key={ev.id} className="py-1.5 space-y-0.5 text-[11.5px]">
                          <div className="flex items-center justify-between gap-2 text-[10.5px]">
                            <span className="text-[var(--text-secondary)]">
                              [{SOURCE_LABELS[ev.sourceType]}] {ev.categoryTag}
                            </span>
                            <span className="font-mono-num text-[var(--text-muted)]">
                              {fmtRelativeTime(ev.effectiveTimeIso)}
                            </span>
                          </div>
                          <p className="font-medium text-[var(--text-primary)]">{ev.title}</p>
                          <p className="text-[11px] text-[var(--text-secondary)]">{ev.summary}</p>
                          {ev.txOrReportDate && (
                            <div className="text-[10px] text-[var(--sig-warn)] font-mono-num">{ev.txOrReportDate}</div>
                          )}
                          <div className="flex items-center justify-between pt-0.5 text-[10px] text-[var(--text-muted)]">
                            <span>来源：{ev.sourceName}</span>
                            <span className="font-mono-num font-semibold text-[var(--text-primary)]">{ev.deltaHighlight}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* On-Demand Expandable Modules */}
          <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
            <div className="text-[11px] text-[var(--text-muted)] font-medium">按需展开辅助解释</div>

            {/* 1. Price vs Earnings Expectations Curve */}
            <div className="terminal-panel overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSec('curve')}
                className="w-full px-3 py-2 flex items-center justify-between text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]/40 cursor-pointer"
              >
                <span>股价与盈利预期交叉曲线</span>
                {openSection === 'curve' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {openSection === 'curve' && (
                <div className="p-3 border-t border-[var(--border-subtle)]">
                  <ExpectationChart stock={stock} height={220} compact />
                </div>
              )}
            </div>

            {/* 2. Scenario Valuation */}
            <div className="terminal-panel overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSec('scenario')}
                className="w-full px-3 py-2 flex items-center justify-between text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]/40 cursor-pointer"
              >
                <span>三情景估值（Bear / Base / Bull）</span>
                {openSection === 'scenario' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {openSection === 'scenario' && (
                <div className="p-3 border-t border-[var(--border-subtle)]">
                  <ScenarioValuation stock={stock} compact />
                </div>
              )}
            </div>

            {/* 3. Expected IRR Attribution */}
            <div className="terminal-panel overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSec('irr')}
                className="w-full px-3 py-2 flex items-center justify-between text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]/40 cursor-pointer"
              >
                <span>Expected IRR 变化与归因（30D {fmtPp(delta30D, 1)}）</span>
                {openSection === 'irr' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {openSection === 'irr' && (
                <div className="p-3 border-t border-[var(--border-subtle)] space-y-2 text-[11.5px]">
                  {stock.irrAttribution30D.map((item) => (
                    <div key={item.label} className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[var(--text-primary)] font-medium">{item.label}</div>
                        <div className="text-[10.5px] text-[var(--text-muted)]">{item.detail}</div>
                      </div>
                      <span className={`font-mono-num shrink-0 ${getDirectionColorClass(item.contributionPp, conv)}`}>
                        {fmtPp(item.contributionPp, 1)}
                      </span>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => openAttribution(stock.symbol)}
                    className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    打开完整 IRR 瀑布归因抽屉 →
                  </button>
                </div>
              )}
            </div>

            {/* 4. Historical context & Four Timestamps */}
            <div className="terminal-panel overflow-hidden">
              <button
                type="button"
                onClick={() => toggleSec('history')}
                className="w-full px-3 py-2 flex items-center justify-between text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]/40 cursor-pointer"
              >
                <span>相关历史记录与四类时间戳</span>
                {openSection === 'history' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {openSection === 'history' && (
                <div className="p-3 border-t border-[var(--border-subtle)] space-y-2 text-[11px]">
                  <div className="font-mono-num space-y-1 text-[var(--text-secondary)]">
                    <div className="flex justify-between"><span>事件发生</span><span>{fourTs.occurredAt}</span></div>
                    <div className="flex justify-between"><span>公开披露</span><span>{fourTs.disclosedAt}</span></div>
                    <div className="flex justify-between"><span>系统采集</span><span>{fourTs.ingestedAt}</span></div>
                    <div className="flex justify-between"><span>报告期</span><span className="text-[var(--sig-warn)]">{fourTs.reportPeriod}</span></div>
                  </div>
                  <div className="divide-y divide-[var(--border-subtle)] pt-1">
                    {stock.events.map((ev) => (
                      <div key={ev.id} className="py-1.5">
                        <div className="flex justify-between text-[10px] text-[var(--text-muted)]">
                          <span>{ev.type}</span>
                          <span className="font-mono-num">{ev.timestamp}</span>
                        </div>
                        <div className="text-[var(--text-primary)] font-medium">{ev.title}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => toggleWatchlist(stock.symbol)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[11.5px] font-medium border cursor-pointer ${
              isWatched
                ? 'border-[var(--sig-warn)] text-[var(--sig-warn)] bg-[var(--sig-warn-bg)]'
                : 'border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Star className="w-3.5 h-3.5" fill={isWatched ? 'currentColor' : 'none'} />
            <span>{isWatched ? '已自选' : '自选'}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleCompare(stock.symbol)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[11.5px] font-medium border cursor-pointer ${
              isCompared
                ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-subtle)]'
                : 'border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>{isCompared ? '对比中' : '对比'}</span>
          </button>

          <button
            type="button"
            onClick={() => openStockDetail(stock.symbol)}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded text-[11.5px] font-medium bg-[var(--accent)] text-white hover:opacity-90 cursor-pointer"
          >
            <span>进入完整深度研究页</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </div>
  );
}
