import { Fragment, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Columns3, Search } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { StockRecord, TodayCategoryTab, TodayEvent } from '../../types/investment';
import { fmtRelativeTime } from '../../utils/today';
import { SOURCE_LABELS } from './TodayTimeline';

interface TodayTerminalTableProps {
  events: TodayEvent[];
  categoryTab: TodayCategoryTab;
  onOpenDetail: (symbol: string) => void;
}

type SortKey = 'importance' | 'time' | 'symbol' | 'irrDelta' | 'volumeRatio';

function dirTone(dir: TodayEvent['direction']): string {
  if (dir === 'positive') return 'text-[var(--sig-green)]';
  if (dir === 'negative') return 'text-[var(--sig-red)]';
  if (dir === 'pending') return 'text-[var(--sig-warn)]';
  return 'text-[var(--text-secondary)]';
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
  beforeAfter: true,
  direction: true,
  irrDelta: true,
  source: true,
};

export function TodayTerminalTable({ events, categoryTab, onOpenDetail }: TodayTerminalTableProps) {
  const granularity = useAppStore((s) => s.todayTableGranularity);
  const setGranularity = useAppStore((s) => s.setTodayTableGranularity);
  const readIds = useAppStore((s) => s.readEventIds);
  const markEventRead = useAppStore((s) => s.markEventRead);
  const sectorFilter = useAppStore((s) => s.todaySectorFilter);
  const setSectorFilter = useAppStore((s) => s.setTodaySectorFilter);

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
    if (sortKey !== key) return null;
    return sortDir === 'desc' ? <ArrowDown className="w-3 h-3 inline ml-0.5" /> : <ArrowUp className="w-3 h-3 inline ml-0.5" />;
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

  // Stock-aggregated rows
  const stockRows = useMemo(() => {
    const map = new Map<string, TodayEvent[]>();
    for (const ev of searchedEvents) {
      for (const sym of ev.symbols) {
        if (!stockMap.has(sym)) continue;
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
  }, [searchedEvents, stockMap, readSet, sortKey, sortDir]);

  const thCls = 'py-2 px-2 font-medium whitespace-nowrap cursor-pointer hover:text-[var(--text-primary)] select-none';

  return (
    <section className="terminal-panel overflow-hidden flex flex-col">
      {/* Compact Table Toolbar */}
      <div className="px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Granularity toggle */}
          <div className="flex items-center p-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[11px]">
            <button
              type="button"
              aria-pressed={granularity === 'stock'}
              onClick={() => setGranularity('stock')}
              className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                granularity === 'stock'
                  ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              按股票聚合 ({stockRows.length})
            </button>
            <button
              type="button"
              aria-pressed={granularity === 'event'}
              onClick={() => setGranularity('event')}
              className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                granularity === 'event'
                  ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              按事件展开 ({searchedEvents.length})
            </button>
          </div>

          {sectorFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSectorFilter('ALL')}
              className="px-2 py-0.5 rounded bg-[var(--accent-subtle)] text-[var(--accent)] text-[11px] cursor-pointer"
            >
              行业：{sectorFilter} ×
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="筛选代码 / 标题 / 来源"
              aria-label="表格搜索"
              className="pl-7 pr-2 py-1 text-[11px] rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-primary)] w-[180px]"
            />
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCols((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>列设置</span>
            </button>
            {showCols && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowCols(false)} />
                <div className="absolute right-0 top-8 w-36 terminal-elevated p-2 z-40 space-y-1 text-[11px]">
                  {(
                    [
                      ['time', '发布时间'],
                      ['sector', '所属行业'],
                      ['type', '事件类型'],
                      ['beforeAfter', '变化前后'],
                      ['direction', '影响方向'],
                      ['irrDelta', 'IRR变化'],
                      ['source', '原始来源'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <label key={k} className="flex items-center gap-1.5 cursor-pointer text-[var(--text-primary)]">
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

      {/* High-density Terminal Table */}
      <div className="overflow-x-auto max-h-[600px]">
        {granularity === 'stock' ? (
          <table className="w-full text-left border-collapse text-[12px]">
            <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] text-[11px] text-[var(--text-muted)] border-b border-[var(--border-strong)]">
              <tr>
                <th className="w-6 px-2" />
                <th className={thCls} onClick={() => toggleSort('symbol')}>
                  股票 {renderSortIcon('symbol')}
                </th>
                {cols.sector && <th className="py-2 px-2 font-medium whitespace-nowrap">行业</th>}
                {cols.time && (
                  <th className={thCls} onClick={() => toggleSort('time')}>
                    最新时间 {renderSortIcon('time')}
                  </th>
                )}
                <th className="py-2 px-2 font-medium whitespace-nowrap">事件数</th>
                <th className={thCls} onClick={() => toggleSort('importance')}>
                  核心新变化 {renderSortIcon('importance')}
                </th>
                {categoryTab === 'trade' && (
                  <>
                    <th className={thCls} onClick={() => toggleSort('volumeRatio')}>
                      放量倍数 {renderSortIcon('volumeRatio')}
                    </th>
                    <th className="py-2 px-2 font-medium whitespace-nowrap">均线/状态</th>
                  </>
                )}
                {cols.direction && <th className="py-2 px-2 font-medium whitespace-nowrap">影响方向</th>}
                {cols.irrDelta && (
                  <th className={`${thCls} text-right`} onClick={() => toggleSort('irrDelta')}>
                    IRR变化 {renderSortIcon('irrDelta')}
                  </th>
                )}
                {cols.source && <th className="py-2 px-3 font-medium whitespace-nowrap">来源</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {stockRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-[var(--text-muted)]">
                    当前筛选范围内暂无新增事件（不会以历史旧数据填充）
                  </td>
                </tr>
              ) : (
                stockRows.map((row) => {
                  const exp = expandedKey === row.symbol;
                  return (
                    <Fragment key={row.symbol}>
                      <tr
                        onClick={() => setExpandedKey(exp ? null : row.symbol)}
                        className={`hover:bg-[var(--bg-hover)]/50 cursor-pointer ${row.isUnread ? '' : 'opacity-70'}`}
                      >
                        <td className="px-2 text-[var(--text-muted)]">
                          {exp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap">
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
                            </span>{' '}
                            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">{row.symbol}</span>
                          </button>
                        </td>
                        {cols.sector && (
                          <td className="py-2 px-2 text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                            {row.stock.sector}
                          </td>
                        )}
                        {cols.time && (
                          <td className="py-2 px-2 font-mono-num text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                            {fmtRelativeTime(row.latestIso)}
                          </td>
                        )}
                        <td className="py-2 px-2 font-mono-num text-[11.5px] font-semibold text-[var(--accent)]">
                          {row.eventCount}
                        </td>
                        <td className="py-2 px-2 max-w-[380px]">
                          <div className="truncate text-[var(--text-primary)] font-medium">{row.primary.title}</div>
                          <div className="text-[10.5px] text-[var(--text-muted)] truncate">{row.primary.deltaHighlight}</div>
                        </td>
                        {categoryTab === 'trade' && (
                          <>
                            <td className="py-2 px-2 font-mono-num text-[11.5px] text-[var(--text-primary)]">
                              {row.maxVolRatio.toFixed(1)}x
                            </td>
                            <td className="py-2 px-2 text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                              MA20 {row.stock.ma20DiffPct >= 0 ? '+' : ''}{row.stock.ma20DiffPct.toFixed(1)}% · 盘中对比
                            </td>
                          </>
                        )}
                        {cols.direction && (
                          <td className={`py-2 px-2 whitespace-nowrap text-[11px] font-medium ${dirTone(row.primary.direction)}`}>
                            {dirText(row.primary.direction)}
                          </td>
                        )}
                        {cols.irrDelta && (
                          <td className="py-2 px-2 font-mono-num text-[11.5px] text-right whitespace-nowrap">
                            {row.irrDeltaPp !== null ? (
                              <span className={row.irrDeltaPp >= 0 ? 'text-[var(--sig-green)]' : 'text-[var(--sig-red)]'}>
                                {row.irrDeltaPp >= 0 ? '+' : ''}{row.irrDeltaPp.toFixed(1)}pp
                              </span>
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                        )}
                        {cols.source && (
                          <td className="py-2 px-3 text-[11px] text-[var(--text-muted)] truncate max-w-[160px]">
                            {row.primary.sourceName}
                          </td>
                        )}
                      </tr>

                      {exp && (
                        <tr className="bg-[var(--bg-elevated)]/70">
                          <td colSpan={11} className="px-6 py-2.5">
                            <div className="space-y-1.5">
                              {row.events.map((ev) => (
                                <div key={ev.id} className="flex flex-wrap items-start justify-between gap-2 text-[11.5px] py-1 border-b border-[var(--border-subtle)] last:border-b-0">
                                  <div className="min-w-0 flex-1">
                                    <span className="text-[10.5px] text-[var(--text-muted)] mr-1.5">
                                      [{SOURCE_LABELS[ev.sourceType]}]
                                    </span>
                                    <span className="font-medium text-[var(--text-primary)]">{ev.title}</span>
                                    {ev.txOrReportDate && (
                                      <span className="ml-2 text-[10.5px] text-[var(--sig-warn)] font-mono-num">
                                        {ev.txOrReportDate}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0 font-mono-num text-[11px]">
                                    <span className={dirTone(ev.direction)}>{ev.deltaHighlight}</span>
                                    <span className="text-[var(--text-muted)]">{fmtRelativeTime(ev.effectiveTimeIso)}</span>
                                  </div>
                                </div>
                              ))}
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={() => onOpenDetail(row.symbol)}
                                  className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                                >
                                  打开 {row.stock.name} 统一详情抽屉（含逻辑分组与预期曲线）→
                                </button>
                              </div>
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
          <table className="w-full text-left border-collapse text-[12px]">
            <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] text-[11px] text-[var(--text-muted)] border-b border-[var(--border-strong)]">
              <tr>
                {cols.time && (
                  <th className={thCls} onClick={() => toggleSort('time')}>
                    时间 {renderSortIcon('time')}
                  </th>
                )}
                <th className={thCls} onClick={() => toggleSort('symbol')}>
                  股票 {renderSortIcon('symbol')}
                </th>
                {cols.sector && <th className="py-2 px-2 font-medium whitespace-nowrap">行业</th>}
                {cols.type && <th className="py-2 px-2 font-medium whitespace-nowrap">类型</th>}
                <th className={thCls} onClick={() => toggleSort('importance')}>
                  核心变化 {renderSortIcon('importance')}
                </th>
                {cols.beforeAfter && (
                  <>
                    <th className="py-2 px-2 font-medium whitespace-nowrap">变化前</th>
                    <th className="py-2 px-2 font-medium whitespace-nowrap">变化后</th>
                  </>
                )}
                {categoryTab === 'chips' && <th className="py-2 px-2 font-medium whitespace-nowrap">交易日/报告期</th>}
                {categoryTab === 'opinion' && <th className="py-2 px-2 font-medium whitespace-nowrap">声明类型</th>}
                {cols.direction && <th className="py-2 px-2 font-medium whitespace-nowrap">影响方向</th>}
                {cols.irrDelta && (
                  <th className={`${thCls} text-right`} onClick={() => toggleSort('irrDelta')}>
                    IRR变化 {renderSortIcon('irrDelta')}
                  </th>
                )}
                {cols.source && <th className="py-2 px-3 font-medium whitespace-nowrap">来源</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {searchedEvents.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-[var(--text-muted)]">
                    当前筛选范围内暂无新增事件
                  </td>
                </tr>
              ) : (
                searchedEvents.map((ev) => {
                  const ba = ev.beforeAfter?.[0];
                  const isUnread = !readSet.has(ev.id);
                  return (
                    <tr
                      key={ev.id}
                      onClick={() => {
                        markEventRead(ev.id);
                        if (ev.symbols[0]) onOpenDetail(ev.symbols[0]);
                      }}
                      className={`hover:bg-[var(--bg-hover)]/50 cursor-pointer ${isUnread ? '' : 'opacity-65'}`}
                    >
                      {cols.time && (
                        <td className="py-2 px-2 font-mono-num text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                          {fmtRelativeTime(ev.effectiveTimeIso)}
                        </td>
                      )}
                      <td className="py-2 px-2 whitespace-nowrap font-mono-num text-[11px] font-semibold text-[var(--accent)]">
                        {ev.symbols.slice(0, 2).join(', ') || '宏观'}
                      </td>
                      {cols.sector && (
                        <td className="py-2 px-2 text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                          {ev.sectors[0] ?? '—'}
                        </td>
                      )}
                      {cols.type && (
                        <td className="py-2 px-2 text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                          {SOURCE_LABELS[ev.sourceType]}
                        </td>
                      )}
                      <td className="py-2 px-2 max-w-[230px]" title={ev.title}>
                        <div className="truncate font-medium text-[var(--text-primary)]">{ev.title}</div>
                      </td>
                      {cols.beforeAfter && (
                        <>
                          <td
                            className="py-2 px-2 font-mono-num text-[11px] text-[var(--text-muted)] max-w-[110px] truncate"
                            title={ba?.before ?? undefined}
                          >
                            {ba?.before ?? '—'}
                          </td>
                          <td
                            className="py-2 px-2 font-mono-num text-[11px] text-[var(--text-primary)] max-w-[165px] truncate"
                            title={ba ? `${ba.after} (${ba.delta})` : ev.deltaHighlight}
                          >
                            {ba ? `${ba.after} (${ba.delta})` : ev.deltaHighlight}
                          </td>
                        </>
                      )}
                      {categoryTab === 'chips' && (
                        <td className="py-2 px-2 font-mono-num text-[10.5px] text-[var(--sig-warn)] whitespace-nowrap">
                          {ev.txOrReportDate ?? (ev.isRoutinePlan ? '10b5-1计划' : '披露当日')}
                        </td>
                      )}
                      {categoryTab === 'opinion' && (
                        <td className="py-2 px-2 text-[10.5px] text-[var(--accent)] whitespace-nowrap">
                          {ev.claimType === 'filed_buy'
                            ? '文件证实买入'
                            : ev.claimType === 'self_reported_buy'
                              ? '自述买入'
                              : '公开观点'}
                        </td>
                      )}
                      {cols.direction && (
                        <td className={`py-2 px-2 text-[11px] font-medium whitespace-nowrap ${dirTone(ev.direction)}`}>
                          {dirText(ev.direction)}
                        </td>
                      )}
                      {cols.irrDelta && (
                        <td className="py-2 px-2 font-mono-num text-[11px] text-right whitespace-nowrap">
                          {typeof ev.irrDeltaPp === 'number' ? (
                            <span className={ev.irrDeltaPp >= 0 ? 'text-[var(--sig-green)]' : 'text-[var(--sig-red)]'}>
                              {ev.irrDeltaPp >= 0 ? '+' : ''}{ev.irrDeltaPp.toFixed(1)}pp
                            </span>
                          ) : (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                      )}
                      {cols.source && (
                        <td
                          className="py-2 px-3 text-[11px] text-[var(--text-muted)] truncate max-w-[140px]"
                          title={ev.sourceName}
                        >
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
