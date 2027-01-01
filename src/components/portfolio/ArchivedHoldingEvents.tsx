import { useMemo } from 'react';
import { Archive } from 'lucide-react';
import { MOCK_TODAY_EVENTS } from '../../data/mockToday';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { TodayEvent, TodaySourceType } from '../../types/investment';
import { fmtRelativeTime, TODAY_AS_OF_MS } from '../../utils/today';

const SOURCE_LABELS: Record<TodaySourceType, string> = {
  volume: '交易异动',
  news: '新闻',
  estimate: '盈利预期',
  '13f': '13F披露',
  form4: 'Form 4',
  research: '研报',
  investor: '投资人观点',
  filing: '财报公告',
};

function dirBadge(d: TodayEvent['direction']): { label: string; cls: string } {
  if (d === 'positive') return { label: '利多', cls: 'text-[var(--sig-green)]' };
  if (d === 'negative') return { label: '利空', cls: 'text-[var(--sig-red)]' };
  if (d === 'pending') return { label: '待确认', cls: 'text-[var(--sig-warn)]' };
  return { label: '中性', cls: 'text-[var(--text-muted)]' };
}

/** 「今日」24 小时窗口的起点：早于该时间的事件自动归档 */
const WINDOW_START_MS = TODAY_AS_OF_MS - 24 * 3600 * 1000;

interface ArchivedRow {
  ev: TodayEvent;
  kind: 'auto' | 'manual';
}

/**
 * 归档事件（持仓相关）：
 * - 自动归档：今日 24 小时窗口之外（超过 24 小时）的事件
 * - 手动归档：在今日点过「归档」的事件
 * 仅保留与当前持仓相关的部分；随市场切换（美股 / A股 / 全部）过滤。
 */
export function ArchivedHoldingEvents() {
  const market = useAppStore((s) => s.market);
  const archivedEventIds = useAppStore((s) => s.archivedEventIds);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);

  const holdingSymbols = useMemo(
    () =>
      new Set(
        dataService
          .getStocks('ALL')
          .filter((s) => s.currentWeightPct > 0)
          .map((s) => s.symbol),
      ),
    [],
  );
  const archivedSet = useMemo(() => new Set(archivedEventIds), [archivedEventIds]);

  const rows = useMemo<ArchivedRow[]>(() => {
    const list: ArchivedRow[] = [];
    for (const ev of MOCK_TODAY_EVENTS) {
      const ts = Date.parse(ev.effectiveTimeIso);
      const expired = Number.isFinite(ts) && ts <= WINDOW_START_MS;
      const manual = archivedSet.has(ev.id);
      if (!expired && !manual) continue;
      if (market !== 'ALL' && !ev.markets.includes(market)) continue;
      if (!ev.symbols.some((sym) => holdingSymbols.has(sym))) continue;
      // 同时满足时按「手动归档」算（用户主动移入的）
      list.push({ ev, kind: manual ? 'manual' : 'auto' });
    }
    return list.sort((a, b) => Date.parse(b.ev.effectiveTimeIso) - Date.parse(a.ev.effectiveTimeIso));
  }, [market, archivedSet, holdingSymbols]);

  if (rows.length === 0) {
    return (
      <div className="terminal-panel py-10 text-center space-y-1">
        <Archive className="w-5 h-5 mx-auto text-[var(--text-muted)]" />
        <div className="text-[12px] text-[var(--text-secondary)]">暂无持仓相关的已删除事件</div>
        <div className="text-[11px] text-[var(--text-muted)]">
          「今日」中超过 24 小时的事件会自动删除到这里，手动删除的事件也会出现在这里。
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span>共 {rows.length} 条</span>
        <span className="inline-flex items-center gap-1">
          <Archive className="w-3 h-3" />
          自动删除 {rows.filter((r) => r.kind === 'auto').length} · 手动删除{' '}
          {rows.filter((r) => r.kind === 'manual').length}
        </span>
      </div>
      {rows.map(({ ev, kind }) => {
        const dt = dirBadge(ev.direction);
        return (
          <article key={ev.id} className="terminal-panel px-3.5 py-2.5 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span
                  className={`px-1 py-0 rounded text-[10px] font-medium shrink-0 ${
                    kind === 'auto'
                      ? 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
                      : 'bg-[var(--accent-subtle)] text-[var(--accent)]'
                  }`}
                  title={
                    kind === 'auto'
                      ? '超过 24 小时窗口，今日已自动删除'
                      : '在今日手动删除'
                  }
                >
                  {kind === 'auto' ? '自动删除' : '手动删除'}
                </span>
                <span className="px-1 py-0 rounded bg-[var(--bg-panel)] text-[10px] text-[var(--text-muted)] shrink-0">
                  {SOURCE_LABELS[ev.sourceType]}
                </span>
                <span className={`text-[10.5px] font-medium shrink-0 ${dt.cls}`}>{dt.label}</span>
                <span className="text-[12.5px] font-medium text-[var(--text-primary)]">
                  {ev.title}
                </span>
              </div>
              <span className="text-[10.5px] font-mono-num text-[var(--text-muted)] whitespace-nowrap shrink-0">
                {fmtRelativeTime(ev.effectiveTimeIso)}
              </span>
            </div>
            {ev.summary && (
              <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">{ev.summary}</p>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              {ev.symbols
                .filter((sym) => holdingSymbols.has(sym))
                .map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => openPulseDrawer(sym)}
                    className="px-1.5 py-0.5 rounded bg-[var(--bg-panel)] font-mono-num text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    {sym}
                  </button>
                ))}
            </div>
          </article>
        );
      })}
    </div>
  );
}
