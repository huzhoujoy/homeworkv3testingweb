import { useAppStore } from '../../store/useAppStore';
import type {
  TodayAggregatedEvent,
  TodayEvent,
  TodaySourceType,
  TodayTab,
} from '../../types/investment';
import { fmtRelativeTime, getTodayFreshnessTier } from '../../utils/today';
import { TodayMap } from './TodayMap';
import { SOURCE_LABELS, TodayTimeline } from './TodayTimeline';

interface StatConfig {
  source: TodaySourceType;
  label: string;
  targetTab: TodayTab;
}

const STATS_STRIP: StatConfig[] = [
  { source: 'volume', label: '异常放量', targetTab: 'volume' },
  { source: 'news', label: '重大新闻', targetTab: 'news' },
  { source: 'estimate', label: '盈利修正', targetTab: 'earnings_est' },
  { source: '13f', label: '13F披露', targetTab: 'inst_13f' },
  { source: 'form4', label: '内部人交易', targetTab: 'insider_f4' },
  { source: 'research', label: '新研报', targetTab: 'research' },
  { source: 'investor', label: '投资人观点', targetTab: 'investor' },
];

interface TodayOverviewTabProps {
  filteredEvents: TodayEvent[];
  allWindowEvents: TodayEvent[];
  clusters: TodayAggregatedEvent[];
  topFive: TodayAggregatedEvent[];
  sourceCounts: Record<TodaySourceType, { total: number; unread: number }>;
  onJumpTab: (tab: TodayTab) => void;
  onSelectSymbol: (symbol: string) => void;
}

export function TodayOverviewTab({
  filteredEvents,
  allWindowEvents,
  clusters,
  topFive,
  sourceCounts,
  onJumpTab,
  onSelectSymbol,
}: TodayOverviewTabProps) {
  const sourceFilter = useAppStore((s) => s.todaySourceFilter);
  const setSourceFilter = useAppStore((s) => s.setTodaySourceFilter);
  const markEventsRead = useAppStore((s) => s.markEventsRead);

  return (
    <div className="space-y-3">
      {/* 4.1 Clickable 7-item Horizontal Stats Strip */}
      <div
        role="region"
        aria-label="今日事件分类统计条"
        className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2"
      >
        {STATS_STRIP.map((st) => {
          const counts = sourceCounts[st.source];
          const active = sourceFilter === st.source;
          return (
            <div
              key={st.source}
              className={`terminal-panel px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${
                active ? 'border-[var(--accent)] bg-[var(--accent-subtle)]/40' : ''
              }`}
            >
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setSourceFilter(active ? 'ALL' : st.source)}
                className="flex flex-col items-start min-w-0 flex-1 text-left cursor-pointer"
                title={`点击按「${st.label}」筛选下方全景地图与时间流`}
              >
                <span className="text-[11px] text-[var(--text-secondary)] truncate">{st.label}</span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="font-mono-num text-[17px] font-semibold leading-tight text-[var(--text-primary)]">
                    {counts.total}
                  </span>
                  {counts.unread > 0 && (
                    <span className="text-[10px] font-mono-num text-[var(--accent)]">
                      {counts.unread}未读
                    </span>
                  )}
                </div>
              </button>
              <button
                type="button"
                onClick={() => onJumpTab(st.targetTab)}
                className="text-[10px] text-[var(--text-muted)] hover:text-[var(--accent)] shrink-0 cursor-pointer px-1 py-0.5 rounded hover:bg-[var(--bg-hover)]"
                aria-label={`进入${st.label}专题`}
              >
                进入
              </button>
            </div>
          );
        })}
      </div>

      {/* Main Split: Left TodayMap (8 cols) + Right Top 5 (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        <div className="lg:col-span-8 min-w-0">
          <TodayMap events={filteredEvents} onSelectSymbol={onSelectSymbol} />
        </div>

        <aside className="lg:col-span-4 terminal-panel p-3 flex flex-col min-w-0">
          <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
              今日最重要的五件事
            </h2>
            <span className="text-[10.5px] text-[var(--text-muted)]">
              已跨来源去重
            </span>
          </div>

          {topFive.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-[12px] text-[var(--text-muted)] text-center">
              当前窗口内无重要事件
            </div>
          ) : (
            <ol className="divide-y divide-[var(--border-subtle)] flex-1">
              {topFive.map((cl, idx) => {
                const p = cl.primary;
                const tier = getTodayFreshnessTier(cl.latestTimeIso);
                const dirColor =
                  p.direction === 'positive'
                    ? 'text-[var(--sig-green)]'
                    : p.direction === 'negative'
                      ? 'text-[var(--sig-red)]'
                      : p.direction === 'pending'
                        ? 'text-[var(--sig-warn)]'
                        : 'text-[var(--text-secondary)]';
                const dirLabel =
                  p.direction === 'positive'
                    ? '利好'
                    : p.direction === 'negative'
                      ? '利空'
                      : p.direction === 'pending'
                        ? '待确认'
                        : '中性';

                return (
                  <li key={cl.clusterId} className="py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        markEventsRead(cl.items.map((i) => i.id));
                        if (cl.symbols[0]) {
                          onSelectSymbol(cl.symbols[0]);
                        }
                      }}
                      className="w-full text-left flex items-start gap-2.5 hover:bg-[var(--bg-hover)]/45 -mx-1.5 px-1.5 py-1 rounded cursor-pointer transition-colors"
                    >
                      <span className="font-mono-num text-[14px] font-bold text-[var(--accent)] leading-tight shrink-0 w-5">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[10.5px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {tier === 'new_15m' && (
                              <span className="px-1 rounded-sm bg-[var(--accent)] text-white text-[8px] font-mono-num font-bold">
                                NEW
                              </span>
                            )}
                            <span className="text-[var(--text-muted)] truncate">
                              {SOURCE_LABELS[p.sourceType]}
                              {cl.independentSignalCount > 1 ? ` +${cl.independentSignalCount - 1}类` : ''}
                            </span>
                          </div>
                          <span className="font-mono-num text-[var(--text-muted)] shrink-0">
                            {fmtRelativeTime(cl.latestTimeIso)}
                          </span>
                        </div>
                        <p className="text-[12.5px] font-medium text-[var(--text-primary)] leading-snug line-clamp-2">
                          {p.title}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10.5px]">
                          <span className="text-[var(--text-secondary)] truncate max-w-[65%]">
                            {cl.sectors.slice(0, 2).join(' / ')}
                            {cl.symbols.length > 0 ? ` · ${cl.symbols.slice(0, 2).join(',')}` : ''}
                          </span>
                          <span className={`font-mono-num font-semibold shrink-0 ${dirColor}`}>
                            {dirLabel} · {p.deltaHighlight}
                          </span>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}

          {sourceFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSourceFilter('ALL')}
              className="mt-2 pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--accent)] hover:underline text-left cursor-pointer"
            >
              当前仅显示「{SOURCE_LABELS[sourceFilter]}」，点击恢复全部 {allWindowEvents.length} 条事件
            </button>
          )}
        </aside>
      </div>

      {/* Expandable Reverse-Chronological / Importance Timeline */}
      <TodayTimeline clusters={clusters} />
    </div>
  );
}
