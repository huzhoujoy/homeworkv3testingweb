import { useState } from 'react';
import { CheckCheck, Clock, RefreshCw } from 'lucide-react';
import { TODAY_DATA_SOURCES } from '../../data/mockToday';
import { useAppStore } from '../../store/useAppStore';
import type { TodayDirection, TodayWindow } from '../../types/investment';
import { getWindowBoundsMs } from '../../utils/today';

const WINDOW_BTNS: { key: TodayWindow; label: string }[] = [
  { key: '1h', label: '1小时' },
  { key: '4h', label: '4小时' },
  { key: '12h', label: '12小时' },
  { key: '24h', label: '24小时' },
  { key: '48h', label: '48小时' },
  { key: '7d', label: '7天' },
  { key: 'today_cal', label: '今日' },
  { key: 'since_last', label: '上次查看以来' },
  { key: 'unread', label: '未读' },
  { key: 'custom', label: '自定义' },
];

const DIRECTIONS: { key: 'ALL' | TodayDirection; label: string }[] = [
  { key: 'ALL', label: '全部方向' },
  { key: 'positive', label: '利好' },
  { key: 'negative', label: '利空' },
  { key: 'neutral', label: '中性' },
  { key: 'pending', label: '待确认' },
];

interface TodayControlBarProps {
  visibleCount: number;
  newCount: number;
  unreadImportantCount: number;
  onMarkAllRead: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export function TodayControlBar({
  visibleCount,
  newCount,
  unreadImportantCount,
  onMarkAllRead,
  onRefresh,
  isRefreshing,
}: TodayControlBarProps) {
  const todayWindow = useAppStore((s) => s.todayWindow);
  const setTodayWindow = useAppStore((s) => s.setTodayWindow);
  const todayOnlyNew = useAppStore((s) => s.todayOnlyNew);
  const setTodayOnlyNew = useAppStore((s) => s.setTodayOnlyNew);
  const todayOnlyUnread = useAppStore((s) => s.todayOnlyUnread);
  const setTodayOnlyUnread = useAppStore((s) => s.setTodayOnlyUnread);
  const todayOnlyMajor = useAppStore((s) => s.todayOnlyMajor);
  const setTodayOnlyMajor = useAppStore((s) => s.setTodayOnlyMajor);
  const todayScope = useAppStore((s) => s.todayScope);
  const setTodayScope = useAppStore((s) => s.setTodayScope);
  const todayDirection = useAppStore((s) => s.todayDirection);
  const setTodayDirection = useAppStore((s) => s.setTodayDirection);
  const todayCustomStartIso = useAppStore((s) => s.todayCustomStartIso);
  const todayCustomEndIso = useAppStore((s) => s.todayCustomEndIso);
  const setTodayCustomRange = useAppStore((s) => s.setTodayCustomRange);
  const lastRefresh = useAppStore((s) => s.todayLastRefreshLabel);
  const lastVisitIso = useAppStore((s) => s.lastVisitIso);

  const [showSources, setShowSources] = useState(false);

  const bounds = getWindowBoundsMs(todayWindow, lastVisitIso, todayCustomStartIso, todayCustomEndIso);
  const fmtIsoShort = (ms: number) => {
    const d = new Date(ms);
    return `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  };

  return (
    <div className="terminal-panel p-2.5 space-y-2">
      {/* Row 1: Time windows + quick status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="今日时间窗口"
          className="flex flex-wrap items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] gap-0.5"
        >
          {WINDOW_BTNS.map((w) => {
            const active = todayWindow === w.key;
            const isQuickKey = w.key === 'since_last' || w.key === '24h';
            return (
              <button
                key={w.key}
                type="button"
                aria-pressed={active}
                onClick={() => setTodayWindow(w.key)}
                className={`px-2 py-1 text-[11px] rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-semibold border border-[var(--accent)]/40'
                    : isQuickKey
                      ? 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-transparent'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {w.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)] shrink-0">
          <span className="inline-flex items-center gap-1 font-mono-num">
            <Clock className="w-3 h-3 text-[var(--text-muted)]" />
            {todayWindow === 'unread' ? '全部未读历史' : `${fmtIsoShort(bounds.startMs)} → ${fmtIsoShort(bounds.endMs)}`}
          </span>
          <span className="text-[var(--text-muted)]">|</span>
          <span>
            命中 <strong className="font-mono-num text-[var(--text-primary)]">{visibleCount}</strong>
          </span>
          <span>
            新增 <strong className="font-mono-num text-[var(--accent)]">{newCount}</strong>
          </span>
          <span>
            未读重要 <strong className="font-mono-num text-[var(--sig-warn)]">{unreadImportantCount}</strong>
          </span>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSources((v) => !v)}
              className="px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-[10.5px] text-[var(--text-secondary)] cursor-pointer whitespace-nowrap"
            >
              数据源状态 · Mock
            </button>
            {showSources && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowSources(false)} />
                <div
                  role="dialog"
                  aria-label="数据源更新状态"
                  className="absolute right-0 top-7 w-[310px] terminal-elevated p-2.5 z-40 space-y-1.5"
                  style={{ boxShadow: 'var(--shadow-popover)' }}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-primary)] pb-1 border-b border-[var(--border-subtle)]">
                    <span>数据源状态与延迟说明</span>
                    <span className="font-mono-num text-[10px] text-[var(--text-muted)]">刷新 {lastRefresh}</span>
                  </div>
                  {TODAY_DATA_SOURCES.map((ds) => {
                    const color =
                      ds.status === 'ok_mock'
                        ? 'text-[var(--sig-green)]'
                        : ds.status === 'delayed'
                          ? 'text-[var(--sig-warn)]'
                          : 'text-[var(--text-muted)]';
                    return (
                      <div key={ds.id} className="flex items-start justify-between gap-2 text-[10.5px]">
                        <div className="min-w-0">
                          <span className="font-medium text-[var(--text-primary)]">{ds.label}</span>
                          <p className="text-[var(--text-muted)] truncate">{ds.detail}</p>
                        </div>
                        <span className={`shrink-0 font-medium ${color}`}>{ds.statusText}</span>
                      </div>
                    );
                  })}
                  <p className="text-[10px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
                    未接入源不会伪装成「今日无新闻」，刷新不会打断阅读位置。
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Custom datetime picker when selected */}
      {todayWindow === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 text-[11px] bg-[var(--bg-elevated)] px-2.5 py-1.5 rounded border border-[var(--border-subtle)]">
          <span className="text-[var(--text-secondary)]">自定义范围（UTC）：</span>
          <input
            type="datetime-local"
            aria-label="开始时间"
            value={todayCustomStartIso.slice(0, 16)}
            onChange={(e) => e.target.value && setTodayCustomRange(`${e.target.value}:00Z`, todayCustomEndIso)}
            className="px-1.5 py-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono-num"
          />
          <span className="text-[var(--text-muted)]">至</span>
          <input
            type="datetime-local"
            aria-label="结束时间"
            value={todayCustomEndIso.slice(0, 16)}
            onChange={(e) => e.target.value && setTodayCustomRange(todayCustomStartIso, `${e.target.value}:00Z`)}
            className="px-1.5 py-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono-num"
          />
        </div>
      )}

      {/* Row 2: Facet chips + actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Scope segmented */}
          <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            {(
              [
                ['ALL', '全市场'],
                ['CN', 'A股'],
                ['US', '美股'],
                ['holding', '我的持仓'],
                ['watchlist', '自选股'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                aria-pressed={todayScope === k}
                onClick={() => setTodayScope(k)}
                className={`px-2 py-0.5 text-[11px] rounded-sm cursor-pointer whitespace-nowrap ${
                  todayScope === k
                    ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] font-medium border border-[var(--border-strong)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {/* Toggle chips */}
          {(
            [
              ['仅新增', todayOnlyNew, () => setTodayOnlyNew(!todayOnlyNew)],
              ['仅未读', todayOnlyUnread, () => setTodayOnlyUnread(!todayOnlyUnread)],
              ['仅重大', todayOnlyMajor, () => setTodayOnlyMajor(!todayOnlyMajor)],
            ] as const
          ).map(([lbl, active, onClick]) => (
            <button
              key={lbl}
              type="button"
              aria-pressed={active}
              onClick={onClick}
              className={`px-2 py-0.5 text-[11px] rounded border cursor-pointer whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[var(--accent-subtle)] text-[var(--accent)] border-[var(--accent)]/50 font-medium'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              {lbl}
            </button>
          ))}

          <select
            aria-label="事件方向过滤"
            value={todayDirection}
            onChange={(e) => setTodayDirection(e.target.value as 'ALL' | TodayDirection)}
            className="px-2 py-0.5 text-[11px] rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
          >
            {DIRECTIONS.map((d) => (
              <option key={d.key} value={d.key}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer whitespace-nowrap"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>全部已读</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            title={`上次刷新 ${lastRefresh}（不跳动当前阅读位置）`}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="font-mono-num">{lastRefresh}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
