import { useState } from 'react';
import { Archive, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import type { TodayAggregatedEvent, TodaySourceType } from '../../types/investment';
import { fmtRelativeTime, getTodayFreshnessTier } from '../../utils/today';

export const SOURCE_LABELS: Record<TodaySourceType, string> = {
  volume: '交易异动',
  news: '新闻',
  estimate: '盈利预期',
  '13f': '13F披露',
  form4: 'Form 4',
  research: '研报',
  investor: '投资人观点',
  filing: '财报公告',
};

interface TodayTimelineProps {
  clusters: TodayAggregatedEvent[];
  title?: string;
}

export function TodayTimeline({ clusters, title = '今日事件时间流（跨来源已去重）' }: TodayTimelineProps) {
  const sort = useAppStore((s) => s.todaySort);
  const setSort = useAppStore((s) => s.setTodaySort);
  const readIds = useAppStore((s) => s.readEventIds);
  const markEventsRead = useAppStore((s) => s.markEventsRead);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);
  const archiveEvent = useAppStore((s) => s.archiveEvent);

  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleExpand = (cluster: TodayAggregatedEvent) => {
    const next = expandedId === cluster.clusterId ? null : cluster.clusterId;
    setExpandedId(next);
    if (next) {
      markEventsRead(cluster.items.map((i) => i.id));
    }
  };

  return (
    <section className="terminal-panel p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
        <div className="flex items-baseline gap-2">
          <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">{title}</h2>
          <span className="text-[11px] text-[var(--text-muted)] font-mono-num">{clusters.length} 组独立事件</span>
        </div>
        <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]">
          <button
            type="button"
            onClick={() => setSort('latest')}
            className={`px-2 py-0.5 rounded-sm cursor-pointer ${
              sort === 'latest'
                ? 'bg-[var(--bg-panel)] text-[var(--accent)] font-medium border border-[var(--border-strong)]'
                : 'text-[var(--text-secondary)] border border-transparent'
            }`}
          >
            最新发生
          </button>
          <button
            type="button"
            onClick={() => setSort('importance')}
            className={`px-2 py-0.5 rounded-sm cursor-pointer ${
              sort === 'importance'
                ? 'bg-[var(--bg-panel)] text-[var(--accent)] font-medium border border-[var(--border-strong)]'
                : 'text-[var(--text-secondary)] border border-transparent'
            }`}
          >
            重要程度
          </button>
        </div>
      </div>

      {clusters.length === 0 ? (
        <div className="py-8 text-center text-[12px] text-[var(--text-muted)]">
          当前筛选范围内暂无事件（系统不会以旧数据充数）
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-subtle)]">
          {clusters.map((cl) => {
            const p = cl.primary;
            const expanded = expandedId === cl.clusterId;
            const tier = getTodayFreshnessTier(cl.latestTimeIso);
            const dirClass =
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
              <div key={cl.clusterId} className="py-2.5 transition-opacity">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleExpand(cl)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleExpand(cl);
                    }
                  }}
                  className="w-full text-left flex items-start justify-between gap-3 cursor-pointer hover:bg-[var(--bg-hover)]/40 rounded px-1.5 py-1 -mx-1.5"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {tier === 'new_15m' && (
                        <span className="px-1 rounded-sm bg-[var(--accent)] text-white text-[9px] font-mono-num font-bold">
                          NEW
                        </span>
                      )}
                      <span className="font-mono-num text-[var(--text-muted)]">
                        {fmtRelativeTime(cl.latestTimeIso)}
                      </span>
                      <span className="px-1.5 py-0 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] text-[10px]">
                        {SOURCE_LABELS[p.sourceType]}
                      </span>
                      {cl.independentSignalCount > 1 && (
                        <span className="text-[10px] font-mono-num text-[var(--accent)]">
                          {cl.independentSignalCount}类信号聚合
                        </span>
                      )}
                      {cl.totalReposts > 2 && (
                        <span className="text-[10px] text-[var(--text-muted)]">
                          已合并 {cl.totalReposts} 篇转载
                        </span>
                      )}
                      <span className={`font-medium ${dirClass}`}>{dirLabel}</span>
                      <span className="font-mono-num text-[11px] font-semibold text-[var(--text-primary)]">
                        {p.deltaHighlight}
                      </span>
                    </div>
                    <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                      {p.title}
                    </p>
                    <p className="text-[11.5px] text-[var(--text-secondary)] line-clamp-1">
                      {p.summary}
                      {cl.symbols.length > 0 ? ` · 涉及：${cl.symbols.slice(0, 4).join('、')}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0 flex items-center gap-2 text-[var(--text-muted)] pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        for (const it of cl.items) archiveEvent(it.id);
                      }}
                      title={cl.items.length > 1 ? `归档这组聚合消息（共 ${cl.items.length} 条来源）` : '归档这条消息'}
                      aria-label={`归档 ${p.title}`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer transition-colors"
                    >
                      <Archive className="w-3 h-3" />
                      <span>归档</span>
                    </button>
                    {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </div>

                {expanded && (
                  <div className="mt-2 ml-1.5 p-2.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2.5">
                    {/* All linked evidence inside cluster */}
                    <div className="space-y-1.5">
                      <div className="text-[10.5px] text-[var(--text-muted)] font-medium">
                        聚合证据与原始来源（共 {cl.items.length} 条）
                      </div>
                      {cl.items.map((item) => (
                        <div
                          key={item.id}
                          className="p-2 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[11.5px] flex flex-col gap-0.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-[var(--text-primary)]">
                              [{SOURCE_LABELS[item.sourceType]}] {item.title}
                            </span>
                            <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                              {item.effectiveTimeIso.replace('T', ' ').slice(0, 16)} UTC
                            </span>
                          </div>
                          {item.txOrReportDate && (
                            <div className="text-[10.5px] text-[var(--sig-warn)]">{item.txOrReportDate}</div>
                          )}
                          <p className="text-[11px] text-[var(--text-secondary)]">{item.rawSnippet}</p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[10.5px] text-[var(--text-muted)]">
                            <span>来源：{item.sourceName}</span>
                            <div className="flex items-center gap-3">
                              {item.sourceUrl && (
                                <span className="inline-flex items-center gap-0.5 text-[var(--accent)]">
                                  示例出处 <ExternalLink className="w-2.5 h-2.5" />
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => archiveEvent(item.id)}
                                title="归档这一条消息（可只归档这一篇来源）"
                                aria-label={`归档来源 ${item.title}`}
                                className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
                              >
                                <Archive className="w-3 h-3" />
                                <span>归档此条</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Linked Stock Buttons */}
                    {cl.symbols.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[10.5px] text-[var(--text-muted)]">穿透标的：</span>
                        {cl.symbols.map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onClick={() => openPulseDrawer(sym)}
                            className="px-2 py-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[11px] font-mono-num text-[var(--text-primary)] cursor-pointer"
                          >
                            {sym}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
