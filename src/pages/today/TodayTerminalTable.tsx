import { Fragment, useMemo, useState } from 'react';
import { Archive, ArrowDown, ArrowUp, ChevronDown, ChevronRight, Columns3, RotateCcw, Search } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { StockRecord, TodayCategoryTab, TodayEvent } from '../../types/investment';
import { fmtRelativeTime } from '../../utils/today';
import { SOURCE_LABELS } from './TodayTimeline';

interface TodayTerminalTableProps {
  events: TodayEvent[];
  categoryTab: TodayCategoryTab;
  /** 归档页签：事件均为已删除项，操作为「恢复」 */
  archivedMode?: boolean;
  /** 在事件行打「持仓」标记（命中当前持仓标的时） */
  holdingMark?: boolean;
  /** 忽略总览的「持仓」范围筛选（资讯页独立口径） */
  ignoreScope?: boolean;
  onRestoreEvent?: (id: string) => void;
  onOpenDetail: (symbol: string) => void;
}

type SortKey = 'importance' | 'time' | 'symbol' | 'irrDelta' | 'volumeRatio';

function dirTone(dir: TodayEvent['direction']): string {
  if (dir === 'positive') return 'text-[var(--sig-green)]';
  if (dir === 'negative') return 'text-[var(--sig-red)]';
  if (dir === 'pending') return 'text-[var(--sig-warn)]';
  return 'text-[var(--text-muted)]';
}

function dirText(dir: TodayEvent['direction']): string {
  if (dir === 'positive') return '正向';
  if (dir === 'negative') return '负向';
  if (dir === 'pending') return '待确认';
  return '中性';
}

const DEFAULT_COLS = {
  time: true,
  sector: true,
  type: true,
  beforeAfter: false,
  direction: true,
  irrDelta: true,
  source: false,
};

export function TodayTerminalTable({
  events,
  categoryTab,
  archivedMode = false,
  holdingMark = false,
  ignoreScope = false,
  onRestoreEvent,
  onOpenDetail,
}: TodayTerminalTableProps) {
  const granularity = useAppStore((s) => s.todayTableGranularity);
  const archiveEvent = useAppStore((s) => s.archiveEvent);
  const restoreEvent = useAppStore((s) => s.restoreEvent);
  const setGranularity = useAppStore((s) => s.setTodayTableGranularity);
  const readIds = useAppStore((s) => s.readEventIds);
  const markEventRead = useAppStore((s) => s.markEventRead);
  const sectorFilter = useAppStore((s) => s.todaySectorFilter);
  const setSectorFilter = useAppStore((s) => s.setTodaySectorFilter);
  const market = useAppStore((s) => s.market);
  const todayScope = useAppStore((s) => s.todayScope);
  const watchlist = useAppStore((s) => s.watchlist);

  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('importance');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [showCols, setShowCols] = useState(false);
  const [cols, setCols] = useState(DEFAULT_COLS);

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const stockMap = useMemo(() => {
    const m = new Map<string, StockRecord>();
    for (const s of dataService.getStocks('ALL')) m.set(s.symbol, s);
    return m;
  }, []);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowDown className="w-3 h-3 inline ml-0.5 opacity-0 group-hover:opacity-40 transition-opacity" />;
    }
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 inline ml-0.5 text-[var(--accent)]" />
    ) : (
      <ArrowUp className="w-3 h-3 inline ml-0.5 text-[var(--accent)]" />
    );
  };

  const searchedEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? events.filter(
          (e) =>
            e.title.toLowerCase().includes(q) ||
            e.summary.toLowerCase().includes(q) ||
            e.sourceName.toLowerCase().includes(q) ||
            e.symbols.some((s) => s.toLowerCase().includes(q) || (stockMap.get(s)?.name ?? '').toLowerCase().includes(q)),
        )
      : events;

    const dir = sortDir === 'desc' ? -1 : 1;
    return [...list].sort((a, b) => {
      if (sortKey === 'time') return a.effectiveTimeIso.localeCompare(b.effectiveTimeIso) * dir;
      if (sortKey === 'symbol') return (a.symbols[0] ?? '').localeCompare(b.symbols[0] ?? '') * dir;
      if (sortKey === 'irrDelta') return ((a.irrDeltaPp ?? -99) - (b.irrDeltaPp ?? -99)) * dir;
      if (sortKey === 'volumeRatio') return ((a.volumeRatio ?? 0) - (b.volumeRatio ?? 0)) * dir;
      return (a.importance - b.importance) * dir;
    });
  }, [events, query, sortKey, sortDir, stockMap]);

  const holdingSet = useMemo(
    () => new Set(dataService.getStocks('ALL').filter((s) => s.currentWeightPct > 0).map((s) => s.symbol)),
    [],
  );

  const stockRows = useMemo(() => {
    const scope = ignoreScope ? 'ALL' : todayScope;
    const holdSet = holdingSet;
    const mktFilter = scope === 'US' || scope === 'CN' ? scope : market;
    const map = new Map<string, TodayEvent[]>();
    for (const ev of searchedEvents) {
      for (const sym of ev.symbols) {
        const st = stockMap.get(sym);
        if (!st) continue;
        if (mktFilter !== 'ALL' && st.market !== mktFilter) continue;
        if (scope === 'holding' && !holdSet.has(sym)) continue;
        const arr = map.get(sym) ?? [];
        arr.push(ev);
        map.set(sym, arr);
      }
    }
    const rows = Array.from(map.entries()).map(([symbol, evs]) => {
      const stock = stockMap.get(symbol)!;
      const sorted = [...evs].sort((a, b) => b.importance - a.importance);
      const primary = sorted[0];
      const latestIso = evs.reduce((m, e) => (e.effectiveTimeIso > m ? e.effectiveTimeIso : m), evs[0].effectiveTimeIso);
      const irrEv = evs.find((e) => typeof e.irrDeltaPp === 'number');
      return {
        symbol,
        stock,
        events: sorted,
        primary,
        eventCount: evs.length,
        latestIso,
        maxImportance: primary.importance,
        irrDeltaPp: irrEv?.irrDeltaPp ?? null,
        maxVolRatio: Math.max(...evs.map((e) => e.volumeRatio ?? stock.volumeRatio)),
        isUnread: evs.some((e) => !readSet.has(e.id)),
      };
    });

    const dir = sortDir === 'desc' ? -1 : 1;
    return rows.sort((a, b) => {
      if (sortKey === 'time') return a.latestIso.localeCompare(b.latestIso) * dir;
      if (sortKey === 'symbol') return a.symbol.localeCompare(b.symbol) * dir;
      if (sortKey === 'irrDelta') return ((a.irrDeltaPp ?? -99) - (b.irrDeltaPp ?? -99)) * dir;
      if (sortKey === 'volumeRatio') return (a.maxVolRatio - b.maxVolRatio) * dir;
      return (a.maxImportance - b.maxImportance) * dir;
    });
  }, [searchedEvents, stockMap, readSet, sortKey, sortDir, market, todayScope, watchlist, holdingSet, ignoreScope]);

  const thCls = 'group py-2.5 px-2.5 font-normal whitespace-nowrap cursor-pointer hover:text-[var(--text-primary)] select-none';

  return (
    <section className="flex flex-col">
      {/* Quiet Borderless Toolbar */}
      <div className="pb-2.5 flex flex-wrap items-center justify-between gap-3 text-[12px]">
        <div className="flex items-center gap-4">
          <div className={`flex items-center gap-3 ${archivedMode ? 'hidden' : ''}`}>
            <button
              type="button"
              aria-pressed={granularity === 'stock'}
              onClick={() => setGranularity('stock')}
              className={`cursor-pointer ${
                granularity === 'stock'
                  ? 'text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              按股票 <span className="font-mono-num text-[11px] opacity-60">{stockRows.length}</span>
            </button>
            <button
              type="button"
              aria-pressed={granularity === 'event'}
              onClick={() => setGranularity('event')}
              className={`cursor-pointer ${
                granularity === 'event'
                  ? 'text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              按事件 <span className="font-mono-num text-[11px] opacity-60">{searchedEvents.length}</span>
            </button>
          </div>

          {sectorFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSectorFilter('ALL')}
              className="text-[var(--accent)] text-[11.5px] cursor-pointer hover:underline"
            >
              {sectorFilter} ×
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2 opacity-70" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="筛选"
              aria-label="表格搜索"
              className="pl-7 pr-2 py-1 text-[12px] rounded-md bg-[var(--bg-elevated)]/70 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none w-[160px]"
            />
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCols((v) => !v)}
              className="inline-flex items-center gap-1 text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>列</span>
            </button>
            {showCols && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowCols(false)} />
                <div
                  className="absolute right-0 top-7 w-32 terminal-elevated p-2.5 z-40 space-y-1.5 text-[11.5px]"
                  style={{ boxShadow: 'var(--shadow-popover)' }}
                >
                  {(
                    [
                      ['time', '时间'],
                      ['sector', '行业'],
                      ['type', '类型'],
                      ['direction', '方向'],
                      ['irrDelta', 'IRR变化'],
                      ['source', '来源'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <label key={k} className="flex items-center gap-2 cursor-pointer text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={cols[k]}
                        onChange={() => setCols((c) => ({ ...c, [k]: !c[k] }))}
                      />
                      <span>{lbl}</span>
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Borderless Terminal Table — No vertical rules, whisper-quiet row dividers */}
      <div className="overflow-x-auto max-h-[calc(100vh-205px)]">
        {granularity === 'stock' && !archivedMode ? (
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead className="sticky top-0 z-10 bg-[var(--bg-canvas)] text-[11px] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
              <tr>
                <th className="w-6 px-1.5" />
                <th className={thCls} onClick={() => toggleSort('symbol')}>
                  股票 {renderSortIcon('symbol')}
                </th>
                {cols.sector && <th className="py-2.5 px-2.5 font-normal whitespace-nowrap">行业</th>}
                <th className={thCls} onClick={() => toggleSort('importance')}>
                  核心变化 {renderSortIcon('importance')}
                </th>
                {categoryTab === 'trade' && (
                  <>
                    <th className={`${thCls} text-right`} onClick={() => toggleSort('volumeRatio')}>
                      放量 {renderSortIcon('volumeRatio')}
                    </th>
                    <th className="py-2.5 px-2.5 font-normal text-right whitespace-nowrap">MA20</th>
                  </>
                )}
                {cols.direction && <th className="py-2.5 px-2.5 font-normal whitespace-nowrap">方向</th>}
                {cols.irrDelta && (
                  <th className={`${thCls} text-right`} onClick={() => toggleSort('irrDelta')}>
                    IRR变化 {renderSortIcon('irrDelta')}
                  </th>
                )}
                <th className="py-2.5 px-2.5 font-normal text-right whitespace-nowrap">事件</th>
                {cols.time && (
                  <th className={`${thCls} text-right`} onClick={() => toggleSort('time')}>
                    时间 {renderSortIcon('time')}
                  </th>
                )}
                {cols.source && <th className="py-2.5 px-2.5 font-normal whitespace-nowrap">来源</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {stockRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-[var(--text-muted)]">
                    暂无数据
                  </td>
                </tr>
              ) : (
                stockRows.map((row) => {
                  const exp = expandedKey === row.symbol;
                  return (
                    <Fragment key={row.symbol}>
                      <tr
                        onClick={() => setExpandedKey(exp ? null : row.symbol)}
                        className={`hover:bg-[var(--bg-hover)]/40 transition-colors cursor-pointer ${row.isUnread ? '' : 'opacity-65'}`}
                      >
                        <td className="px-1.5 text-[var(--text-muted)]">
                          {exp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5 opacity-60" />}
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenDetail(row.symbol);
                            }}
                            className="text-left group cursor-pointer"
                          >
                            <span className="font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                              {row.stock.name}
                            </span>
                            <span className="ml-2 font-mono-num text-[11px] text-[var(--text-muted)]">
                              {row.symbol}
                            </span>
                            {holdingMark && holdingSet.has(row.symbol) && (
                              <span
                                title="与当前持仓相关"
                                className="ml-1.5 px-1 py-0 rounded bg-[var(--accent)]/10 text-[var(--accent)] text-[10px] font-medium align-middle"
                              >
                                持仓
                              </span>
                            )}
                          </button>
                        </td>
                        {cols.sector && (
                          <td className="py-3 px-2.5 text-[12px] text-[var(--text-muted)] whitespace-nowrap">
                            {row.stock.sector}
                          </td>
                        )}
                        <td className="py-3 px-2.5 max-w-[380px]">
                          <div className="truncate text-[var(--text-primary)]">{row.primary.title}</div>
                        </td>
                        {categoryTab === 'trade' && (
                          <>
                            <td className="py-3 px-2.5 font-mono-num text-[12px] text-right text-[var(--text-primary)]">
                              {row.maxVolRatio.toFixed(1)}x
                            </td>
                            <td className="py-3 px-2.5 font-mono-num text-[11.5px] text-right text-[var(--text-muted)] whitespace-nowrap">
                              {row.stock.ma20DiffPct >= 0 ? '+' : ''}{row.stock.ma20DiffPct.toFixed(1)}%
                            </td>
                          </>
                        )}
                        {cols.direction && (
                          <td className={`py-3 px-2.5 whitespace-nowrap text-[11.5px] ${dirTone(row.primary.direction)}`}>
                            {dirText(row.primary.direction)}
                          </td>
                        )}
                        {cols.irrDelta && (
                          <td className="py-3 px-2.5 font-mono-num text-[12px] text-right whitespace-nowrap">
                            {row.irrDeltaPp !== null ? (
                              <span className={row.irrDeltaPp >= 0 ? 'text-[var(--sig-green)]' : 'text-[var(--sig-red)]'}>
                                {row.irrDeltaPp >= 0 ? '+' : ''}{row.irrDeltaPp.toFixed(1)}pp
                              </span>
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                        )}
                        <td className="py-3 px-2.5 font-mono-num text-[11.5px] text-right text-[var(--text-muted)]">
                          {row.eventCount}
                        </td>
                        {cols.time && (
                          <td className="py-3 px-2.5 font-mono-num text-[11.5px] text-right text-[var(--text-muted)] whitespace-nowrap">
                            {fmtRelativeTime(row.latestIso)}
                          </td>
                        )}
                        {cols.source && (
                          <td className="py-3 px-2.5 text-[11.5px] text-[var(--text-muted)] truncate max-w-[140px]">
                            {row.primary.sourceName}
                          </td>
                        )}
                      </tr>

                      {exp && (
                        <tr className="bg-[var(--bg-elevated)]/35">
                          <td colSpan={11} className="px-9 py-3">
                            <div className="space-y-2">
                              {row.events.map((ev) => (
                                <div key={ev.id} className="flex items-baseline justify-between gap-4 text-[12px]">
                                  <div className="min-w-0 flex-1 flex items-center gap-1.5 text-left">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        archiveEvent(ev.id);
                                      }}
                                      title="归档"
                                      aria-label={`归档 ${ev.title}`}
                                      className="p-0.5 -ml-1 rounded text-[var(--text-muted)] opacity-55 hover:opacity-100 hover:text-[var(--sig-red)] cursor-pointer shrink-0"
                                    >
                                      <Archive className="w-3 h-3" />
                                    </button>
                                    <span className="text-[11px] text-[var(--text-muted)] mr-2 shrink-0">
                                      {SOURCE_LABELS[ev.sourceType]}
                                    </span>
                                    <span className="text-[var(--text-primary)] truncate">{ev.title}</span>
                                  </div>
                                  <div className="flex items-center gap-3 shrink-0 font-mono-num text-[11.5px]">
                                    <span className={dirTone(ev.direction)}>{ev.deltaHighlight}</span>
                                    <span className="text-[var(--text-muted)]">{fmtRelativeTime(ev.effectiveTimeIso)}</span>
                                  </div>
                                </div>
                              ))}
                              <button
                                type="button"
                                onClick={() => onOpenDetail(row.symbol)}
                                className="pt-1 text-[11.5px] text-[var(--accent)] hover:underline cursor-pointer"
                              >
                                详情 →
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead className="sticky top-0 z-10 bg-[var(--bg-canvas)] text-[11px] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
              <tr>
                <th className="w-6 px-1.5 py-2.5 font-normal text-right" aria-label={archivedMode ? '恢复' : '归档'} />
                <th className={thCls} onClick={() => toggleSort('symbol')}>
                  股票 {renderSortIcon('symbol')}
                </th>
                {cols.sector && <th className="py-2.5 px-2.5 font-normal whitespace-nowrap">行业</th>}
                {cols.type && <th className="py-2.5 px-2.5 font-normal whitespace-nowrap">类型</th>}
                <th className={thCls} onClick={() => toggleSort('importance')}>
                  核心变化 {renderSortIcon('importance')}
                </th>
                {categoryTab === 'chips' && <th className="py-2.5 px-2.5 font-normal whitespace-nowrap">日期</th>}
                {categoryTab === 'opinion' && <th className="py-2.5 px-2.5 font-normal whitespace-nowrap">声明</th>}
                {cols.direction && <th className="py-2.5 px-2.5 font-normal whitespace-nowrap">方向</th>}
                {cols.irrDelta && (
                  <th className={`${thCls} text-right`} onClick={() => toggleSort('irrDelta')}>
                    IRR变化 {renderSortIcon('irrDelta')}
                  </th>
                )}
                {cols.time && (
                  <th className={`${thCls} text-right`} onClick={() => toggleSort('time')}>
                    时间 {renderSortIcon('time')}
                  </th>
                )}
                {cols.source && <th className="py-2.5 px-2.5 font-normal whitespace-nowrap">来源</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {searchedEvents.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-16 text-center text-[var(--text-muted)]">
                    {archivedMode ? '归档中暂无事件' : '暂无数据'}
                  </td>
                </tr>
              ) : (
                searchedEvents.map((ev) => {
                  const isUnread = !readSet.has(ev.id);
                  return (
                    <tr
                      key={ev.id}
                      onClick={() => {
                        markEventRead(ev.id);
                        if (ev.symbols[0]) onOpenDetail(ev.symbols[0]);
                      }}
                      className="group/row hover:bg-[var(--bg-hover)]/40 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-1.5 text-right whitespace-nowrap">
                        {archivedMode ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              (onRestoreEvent ?? restoreEvent)(ev.id);
                            }}
                            title="恢复到原分类"
                            aria-label={`恢复 ${ev.title}`}
                            className="inline-flex items-center justify-center p-1 rounded text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              archiveEvent(ev.id);
                            }}
                            title="归档"
                            aria-label={`归档 ${ev.title}`}
                            className="inline-flex items-center justify-center p-1 rounded text-[var(--text-muted)] opacity-55 group-hover/row:opacity-100 hover:text-[var(--sig-red)] hover:bg-[var(--bg-hover)] focus:opacity-100 cursor-pointer transition-opacity"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-2.5 whitespace-nowrap font-mono-num text-[11.5px] text-[var(--text-primary)]">
                        {ev.symbols.slice(0, 2).join(', ') || '宏观'}
                        {holdingMark && ev.symbols.some((sym) => holdingSet.has(sym)) && (
                          <span
                            title="与当前持仓相关"
                            className="ml-1.5 px-1 py-0 rounded bg-[var(--accent)]/10 text-[var(--accent)] text-[10px] font-medium font-sans"
                          >
                            持仓
                          </span>
                        )}
                      </td>
                      {cols.sector && (
                        <td className="py-3 px-2.5 text-[12px] text-[var(--text-muted)] whitespace-nowrap">
                          {ev.sectors[0] ?? '—'}
                        </td>
                      )}
                      {cols.type && (
                        <td className="py-3 px-2.5 text-[11.5px] text-[var(--text-muted)] whitespace-nowrap">
                          {SOURCE_LABELS[ev.sourceType]}
                        </td>
                      )}
                      <td className="py-3 px-2.5 max-w-[280px]" title={ev.title}>
                        <div className="truncate text-[var(--text-primary)]">{ev.title}</div>
                      </td>
                      {categoryTab === 'chips' && (
                        <td className="py-3 px-2.5 font-mono-num text-[11px] text-[var(--sig-warn)] whitespace-nowrap">
                          {ev.txOrReportDate ?? (ev.isRoutinePlan ? '10b5-1' : '披露日')}
                        </td>
                      )}
                      {categoryTab === 'opinion' && (
                        <td className="py-3 px-2.5 text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                          {ev.claimType === 'filed_buy' ? '证实买入' : ev.claimType === 'self_reported_buy' ? '自述买入' : '观点'}
                        </td>
                      )}
                      {cols.direction && (
                        <td className={`py-3 px-2.5 text-[11.5px] whitespace-nowrap ${dirTone(ev.direction)}`}>
                          {dirText(ev.direction)}
                        </td>
                      )}
                      {cols.irrDelta && (
                        <td className="py-3 px-2.5 font-mono-num text-[12px] text-right whitespace-nowrap">
                          {typeof ev.irrDeltaPp === 'number' ? (
                            <span className={ev.irrDeltaPp >= 0 ? 'text-[var(--sig-green)]' : 'text-[var(--sig-red)]'}>
                              {ev.irrDeltaPp >= 0 ? '+' : ''}{ev.irrDeltaPp.toFixed(1)}pp
                            </span>
                          ) : (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                      )}
                      {cols.time && (
                        <td className="py-3 px-2.5 font-mono-num text-[11.5px] text-right text-[var(--text-muted)] whitespace-nowrap">
                          {fmtRelativeTime(ev.effectiveTimeIso)}
                        </td>
                      )}
                      {cols.source && (
                        <td className="py-3 px-2.5 text-[11.5px] text-[var(--text-muted)] truncate max-w-[140px]" title={ev.sourceName}>
                          {ev.sourceName}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
