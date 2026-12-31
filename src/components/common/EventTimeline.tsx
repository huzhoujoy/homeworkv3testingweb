import { useMemo, useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import type { EventItem } from '../../types/investment';

interface EventTimelineProps {
  events: EventItem[];
  maxItems?: number;
  showFilter?: boolean;
  hideStockLink?: boolean;
}

const IMPACT_TEXT = {
  positive: { label: '正向', cls: 'text-[var(--sig-green)]' },
  negative: { label: '负向', cls: 'text-[var(--sig-red)]' },
  warning: { label: '风险', cls: 'text-[var(--sig-warn)]' },
  neutral: { label: '中性', cls: 'text-[var(--text-secondary)]' },
};

export function EventTimeline({ events, maxItems = 16, showFilter = true, hideStockLink = false }: EventTimelineProps) {
  const openQuickDrawer = useAppStore((s) => s.openQuickDrawer);
  const [selectedType, setSelectedType] = useState<string>('全部');

  const types = useMemo(() => {
    const uniq = Array.from(new Set(events.map((e) => e.type)));
    return ['全部', ...uniq];
  }, [events]);

  const filtered = useMemo(() => {
    const list = selectedType === '全部' ? events : events.filter((e) => e.type === selectedType);
    return list.slice(0, maxItems);
  }, [events, selectedType, maxItems]);

  return (
    <div className="flex flex-col h-full min-h-0">
      {showFilter && types.length > 2 && (
        <div className="flex items-center gap-1 overflow-x-auto pb-2 mb-1 border-b border-[var(--border-subtle)] shrink-0">
          {types.map((t) => {
            const active = selectedType === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedType(t)}
                className={`px-2 py-0.5 text-[11px] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>
      )}

      <div className="overflow-y-auto divide-y divide-[var(--border-subtle)] pr-1">
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-[12px] text-[var(--text-muted)]">暂无此类增量事件</div>
        ) : (
          filtered.map((ev) => {
            const imp = IMPACT_TEXT[ev.impact];
            const isFuture = ev.timestamp > '2026-12-30 23:59';
            const timeLabel = isFuture ? `待发生 ${ev.timestamp.slice(0, 10)}` : ev.timestamp.slice(5, 16);
            return (
              <div key={ev.id} className="py-2.5 px-1 hover:bg-[var(--bg-hover)]/60 transition-colors rounded-sm">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                    {!hideStockLink && (
                      <>
                        <button
                          type="button"
                          onClick={() => openQuickDrawer(ev.symbol)}
                          className="font-mono-num font-semibold text-[var(--accent)] hover:underline shrink-0 cursor-pointer"
                        >
                          {ev.symbol}
                        </button>
                        <span className="text-[var(--text-primary)] font-medium shrink-0">{ev.stockName}</span>
                        <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="text-[var(--text-secondary)] shrink-0">{ev.type}</span>
                    <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                    <span className={`font-medium shrink-0 ${imp.cls}`}>{imp.label}</span>
                  </div>
                  <span className={`font-mono-num shrink-0 ${isFuture ? 'text-[var(--sig-warn)]' : 'text-[var(--text-muted)]'}`}>
                    {timeLabel}
                  </span>
                </div>
                <p className="text-[12.5px] font-medium text-[var(--text-primary)] mt-1 leading-snug">
                  {ev.title}
                </p>
                <p className="text-[12px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                  {ev.fact}
                </p>
                <div className="flex items-center gap-2 mt-1 text-[11px] font-mono-num text-[var(--text-muted)]">
                  <span className="text-[var(--text-primary)]">{ev.deltaText}</span>
                  <span aria-hidden="true">·</span>
                  <span>影响：{ev.affectedMetric}</span>
                  {ev.sourceStatus === 'unconfirmed' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[var(--sig-warn)]">原因待确认</span>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
