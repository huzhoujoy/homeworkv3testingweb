import { useMemo, useState } from 'react';
import { CheckCheck } from 'lucide-react';
import { MOCK_TODAY_EVENTS, TODAY_DATA_SOURCES } from '../../data/mockToday';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { TodayCategoryTab, TodaySourceType } from '../../types/investment';
import {
  countTodayByCategoryTab,
  extractAvailableSectors,
  filterEventsByCategoryTab,
  filterTodayEvents,
} from '../../utils/today';
import { TodaySectorHeatmap } from './TodaySectorHeatmap';
import { TodayTerminalTable } from './TodayTerminalTable';
import { SOURCE_LABELS } from './TodayTimeline';

const CATEGORY_TABS: { id: TodayCategoryTab; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'trade', label: '交易异动' },
  { id: 'business', label: '经营情报' },
  { id: 'expectation', label: '预期变化' },
  { id: 'chips', label: '筹码变化' },
  { id: 'opinion', label: '投资观点' },
  { id: 'archived', label: '归档' },
];

export function TodayPage() {
  const viewMode = useAppStore((s) => s.viewMode); // 'pulse' = 热力图, 'data' = 表格
  const market = useAppStore((s) => s.market);
  const categoryTab = useAppStore((s) => s.todayCategoryTab);
  const setCategoryTab = useAppStore((s) => s.setTodayCategoryTab);
  const todayOnlyUnread = useAppStore((s) => s.todayOnlyUnread);
  const setTodayOnlyUnread = useAppStore((s) => s.setTodayOnlyUnread);
  const todayOnlyMajor = useAppStore((s) => s.todayOnlyMajor);
  const setTodayOnlyMajor = useAppStore((s) => s.setTodayOnlyMajor);
  const todayScope = useAppStore((s) => s.todayScope);
  const setTodayScope = useAppStore((s) => s.setTodayScope);
  const sectorFilter = useAppStore((s) => s.todaySectorFilter);
  const setSectorFilter = useAppStore((s) => s.setTodaySectorFilter);
  const typeFilter = useAppStore((s) => s.todayTypeFilter);
  const setTypeFilter = useAppStore((s) => s.setTodayTypeFilter);
  const todayEmpty13FDemo = useAppStore((s) => s.todayEmpty13FDemo);
  const lastVisitIso = useAppStore((s) => s.lastVisitIso);
  const readEventIds = useAppStore((s) => s.readEventIds);
  const archivedEventIds = useAppStore((s) => s.archivedEventIds);
  const restoreEvent = useAppStore((s) => s.restoreEvent);
  const clearArchivedEvents = useAppStore((s) => s.clearArchivedEvents);
  const markEventsRead = useAppStore((s) => s.markEventsRead);
  const watchlist = useAppStore((s) => s.watchlist);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);

  const [showSources, setShowSources] = useState(false);

  const allStocks = useMemo(() => dataService.getStocks('ALL'), []);
  const stockMap = useMemo(() => {
    const m = new Map<string, (typeof allStocks)[number]>();
    for (const s of allStocks) m.set(s.symbol, s);
    return m;
  }, [allStocks]);
  const holdingSymbols = useMemo(
    () => new Set(allStocks.filter((s) => s.currentWeightPct > 0).map((s) => s.symbol)),
    [allStocks],
  );

  const effectiveScope: 'ALL' | 'US' | 'CN' | 'holding' | 'watchlist' = useMemo(() => {
    if (todayScope === 'holding' || todayScope === 'watchlist') return todayScope;
    return market;
  }, [todayScope, market]);

  const baseWindowEvents = useMemo(
    () =>
      filterTodayEvents(MOCK_TODAY_EVENTS, {
        window: '24h',
        lastVisitIso,
        readIds: readEventIds,
        onlyNew: false,
        onlyUnread: todayOnlyUnread,
        onlyMajor: todayOnlyMajor,
        scope: effectiveScope,
        direction: 'ALL',
        watchlist,
        holdingSymbols,
        sourceFilter: 'ALL',
        empty13F: todayEmpty13FDemo,
      }),
    [lastVisitIso, readEventIds, todayOnlyUnread, todayOnlyMajor, effectiveScope, watchlist, holdingSymbols, todayEmpty13FDemo],
  );

  const marketScopedEvents = useMemo(() => {
    if (market === 'ALL') return baseWindowEvents;
    return baseWindowEvents.filter((e) => e.markets.includes(market));
  }, [baseWindowEvents, market]);

  const archivedSet = useMemo(() => new Set(archivedEventIds), [archivedEventIds]);

  // 正常页签：排除已归档事件
  const activeEvents = useMemo(
    () => marketScopedEvents.filter((e) => !archivedSet.has(e.id)),
    [marketScopedEvents, archivedSet],
  );

  // 归档页签：忽略未读/重要筛选，按当前范围与市场取 24h 事件中的已归档项
  const archivedEvents = useMemo(() => {
    if (archivedSet.size === 0) return [];
    const scoped = filterTodayEvents(MOCK_TODAY_EVENTS, {
      window: '24h',
      lastVisitIso,
      readIds: readEventIds,
      onlyNew: false,
      onlyUnread: false,
      onlyMajor: false,
      scope: effectiveScope,
      direction: 'ALL',
      watchlist,
      holdingSymbols,
      sourceFilter: 'ALL',
      empty13F: false,
    }).filter((e) => (market === 'ALL' ? true : e.markets.includes(market)));
    return scoped.filter((e) => archivedSet.has(e.id));
  }, [archivedSet, effectiveScope, lastVisitIso, readEventIds, watchlist, holdingSymbols, market]);

  const tabCounts = useMemo(
    () => countTodayByCategoryTab(activeEvents, readEventIds),
    [activeEvents, readEventIds],
  );

  const availableSectors = useMemo(
    () => extractAvailableSectors(activeEvents, allStocks),
    [activeEvents, allStocks],
  );

  const sharedFilteredEvents = useMemo(() => {
    const source = categoryTab === 'archived' ? archivedEvents : activeEvents;
    let list = filterEventsByCategoryTab(source, categoryTab);
    if (typeFilter !== 'ALL') {
      list = list.filter((e) => e.sourceType === typeFilter);
    }
    if (sectorFilter !== 'ALL') {
      list = list.filter(
        (e) =>
          e.symbols.some((sym) => stockMap.get(sym)?.sector === sectorFilter) ||
          e.sectors.includes(sectorFilter),
      );
    }
    return list;
  }, [activeEvents, archivedEvents, categoryTab, typeFilter, sectorFilter, stockMap]);

  const isHeatmap = viewMode === 'pulse';

  return (
    <div className="px-4 py-3 space-y-3 max-w-[1680px] mx-auto">
      {/* Row 1: Quiet Title + Minimal Underline Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-6 min-w-0 overflow-x-auto">
          <h1 className="text-[19px] font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 pb-2">
            今日
          </h1>
          <nav aria-label="今日分类" className="flex items-center gap-5">
            {CATEGORY_TABS.map((t) => {
              const active = categoryTab === t.id;
              const stats = tabCounts[t.id];
              const archivedCount = t.id === 'archived' ? archivedEvents.length : 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCategoryTab(t.id)}
                  className={`relative pb-2.5 text-[12.5px] whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{t.label}</span>
                  {t.id === 'archived' && archivedCount > 0 && (
                    <span className="font-mono-num text-[11px] text-[var(--text-muted)]">{archivedCount}</span>
                  )}
                  {stats.unread > 0 && (
                    <span className="w-1 h-1 rounded-full bg-[var(--accent)] opacity-80" title={`${stats.unread} 条未读`} />
                  )}
                  {active && (
                    <span className="absolute left-0 right-0 bottom-0 h-[1.5px] bg-[var(--text-primary)]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <span className="text-[11px] text-[var(--text-muted)] pb-2 whitespace-nowrap hidden sm:inline">
          近24小时
        </span>
      </div>

      {/* Row 2: Borderless Quiet Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-[12px]">
        <div className="flex flex-wrap items-center gap-4">
          {/* Scope */}
          <div className="flex items-center gap-3">
            {(
              [
                ['ALL', '全市场'],
                ['holding', '持仓'],
                ['watchlist', '自选'],
              ] as const
            ).map(([k, lbl]) => {
              const active =
                k === 'ALL'
                  ? todayScope !== 'holding' && todayScope !== 'watchlist'
                  : todayScope === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTodayScope(k === 'ALL' ? market : k)}
                  className={`cursor-pointer whitespace-nowrap transition-colors ${
                    active
                      ? 'text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>

          {/* Sector lightweight select */}
          <select
            aria-label="行业筛选"
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus:outline-none cursor-pointer max-w-[96px] truncate"
          >
            <option value="ALL">全部行业</option>
            {availableSectors.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>

          {/* Event Type lightweight select */}
          <select
            aria-label="事件类型筛选"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as TodaySourceType | 'ALL')}
            className="bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus:outline-none cursor-pointer pr-1"
          >
            <option value="ALL">全部类型</option>
            {(Object.keys(SOURCE_LABELS) as TodaySourceType[]).map((st) => (
              <option key={st} value={st}>
                {SOURCE_LABELS[st]}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-pressed={todayOnlyMajor}
            onClick={() => setTodayOnlyMajor(!todayOnlyMajor)}
            className={`cursor-pointer whitespace-nowrap transition-colors ${
              todayOnlyMajor
                ? 'text-[var(--accent)] font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            重要
          </button>
          <button
            type="button"
            aria-pressed={todayOnlyUnread}
            onClick={() => setTodayOnlyUnread(!todayOnlyUnread)}
            className={`cursor-pointer whitespace-nowrap transition-colors ${
              todayOnlyUnread
                ? 'text-[var(--accent)] font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            未读
          </button>
        </div>

        {/* Right: Quiet Actions & Honest Mock Status */}
        <div className="flex items-center gap-3 text-[11.5px] text-[var(--text-muted)] shrink-0">
          <button
            type="button"
            onClick={() => markEventsRead(sharedFilteredEvents.map((e) => e.id))}
            title="全部标为已读"
            aria-label="全部标为已读"
            className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            <CheckCheck className="w-3.5 h-3.5" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSources((v) => !v)}
              className="hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap transition-colors"
            >
              Mock
            </button>
            {showSources && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowSources(false)} />
                <div
                  role="dialog"
                  aria-label="数据源状态"
                  className="absolute right-0 top-7 w-[290px] terminal-elevated p-3 z-40 space-y-2"
                  style={{ boxShadow: 'var(--shadow-popover)' }}
                >
                  <div className="text-[11.5px] font-medium text-[var(--text-primary)]">
                    数据源状态
                  </div>
                  <div className="space-y-1.5">
                    {TODAY_DATA_SOURCES.map((ds) => (
                      <div key={ds.id} className="flex items-start justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <span className="text-[var(--text-primary)]">{ds.label}</span>
                          <p className="text-[10.5px] text-[var(--text-muted)] truncate">{ds.detail}</p>
                        </div>
                        <span
                          className={`shrink-0 ${
                            ds.status === 'ok_mock'
                              ? 'text-[var(--sig-green)]'
                              : ds.status === 'delayed'
                                ? 'text-[var(--sig-warn)]'
                                : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {ds.statusText}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {categoryTab === 'archived' && archivedEvents.length > 0 && (
        <div className="flex items-center justify-between text-[11.5px] text-[var(--text-muted)]">
          <span>已删除（归档）{archivedEvents.length} 条，仅保留在此处</span>
          <button
            type="button"
            onClick={clearArchivedEvents}
            className="hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            清空归档
          </button>
        </div>
      )}

      {/* Main Content */}
      {isHeatmap ? (
        <TodaySectorHeatmap
          events={sharedFilteredEvents}
          categoryTab={categoryTab}
          onOpenDetail={openPulseDrawer}
        />
      ) : (
        <TodayTerminalTable
          events={sharedFilteredEvents}
          categoryTab={categoryTab}
          archivedMode={categoryTab === 'archived'}
          onRestoreEvent={restoreEvent}
          onOpenDetail={openPulseDrawer}
        />
      )}
    </div>
  );
}
