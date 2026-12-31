import { useEffect, useMemo, useState } from 'react';
import { CheckCheck, RefreshCw } from 'lucide-react';
import { MOCK_TODAY_EVENTS, TODAY_DATA_SOURCES } from '../../data/mockToday';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { TodayCategoryTab, TodaySourceType, TodayWindow } from '../../types/investment';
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
];

const COMPACT_WINDOWS: { key: TodayWindow; label: string }[] = [
  { key: '4h', label: '4H' },
  { key: '12h', label: '12H' },
  { key: '24h', label: '24H' },
  { key: '48h', label: '48H' },
  { key: '7d', label: '7D' },
];

export function TodayPage() {
  const viewMode = useAppStore((s) => s.viewMode); // 'pulse' = ▦ 热力图, 'data' = ☰ 表格
  const market = useAppStore((s) => s.market);
  const setMarket = useAppStore((s) => s.setMarket);
  const categoryTab = useAppStore((s) => s.todayCategoryTab);
  const setCategoryTab = useAppStore((s) => s.setTodayCategoryTab);
  const todayWindow = useAppStore((s) => s.todayWindow);
  const setTodayWindow = useAppStore((s) => s.setTodayWindow);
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
  const markEventsRead = useAppStore((s) => s.markEventsRead);
  const lastRefresh = useAppStore((s) => s.todayLastRefreshLabel);
  const setLastRefresh = useAppStore((s) => s.setTodayLastRefreshLabel);
  const watchlist = useAppStore((s) => s.watchlist);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);

  const [showSources, setShowSources] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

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

  // Sync global market filter (`全部/A股/美股`) cleanly with Today filter
  const effectiveScope: 'ALL' | 'US' | 'CN' | 'holding' | 'watchlist' = useMemo(() => {
    if (todayScope === 'holding' || todayScope === 'watchlist') return todayScope;
    return market;
  }, [todayScope, market]);

  // Base window events BEFORE category tab / sector / type filters (keeps tab badges honest)
  const baseWindowEvents = useMemo(
    () =>
      filterTodayEvents(MOCK_TODAY_EVENTS, {
        window: todayWindow,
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
    [todayWindow, lastVisitIso, readEventIds, todayOnlyUnread, todayOnlyMajor, effectiveScope, watchlist, holdingSymbols, todayEmpty13FDemo],
  );

  // Further apply global market when scope is holding/watchlist
  const marketScopedEvents = useMemo(() => {
    if (market === 'ALL') return baseWindowEvents;
    return baseWindowEvents.filter((e) => e.markets.includes(market));
  }, [baseWindowEvents, market]);

  const tabCounts = useMemo(
    () => countTodayByCategoryTab(marketScopedEvents, readEventIds),
    [marketScopedEvents, readEventIds],
  );

  const availableSectors = useMemo(
    () => extractAvailableSectors(marketScopedEvents, allStocks),
    [marketScopedEvents, allStocks],
  );

  // Shared filtered dataset used 1:1 by BOTH Heatmap View and Table View!
  const sharedFilteredEvents = useMemo(() => {
    let list = filterEventsByCategoryTab(marketScopedEvents, categoryTab);
    if (typeFilter !== 'ALL') {
      list = list.filter((e) => e.sourceType === typeFilter);
    }
    if (sectorFilter !== 'ALL') {
      list = list.filter((e) =>
        e.symbols.some((sym) => stockMap.get(sym)?.sector === sectorFilter) ||
        e.sectors.includes(sectorFilter),
      );
    }
    return list;
  }, [marketScopedEvents, categoryTab, typeFilter, sectorFilter, stockMap]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    const now = new Date();
    const label = `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}:${String(now.getUTCSeconds()).padStart(2, '0')}`;
    setTimeout(() => {
      setLastRefresh(label);
      setIsRefreshing(false);
    }, 240);
  };

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = new Date();
      setLastRefresh(
        `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}:${String(now.getUTCSeconds()).padStart(2, '0')}`,
      );
    }, 60000);
    return () => window.clearInterval(id);
  }, [setLastRefresh]);

  const lastVisitMs = Date.parse(lastVisitIso) || 0;
  const newCount = marketScopedEvents.filter((e) => Date.parse(e.effectiveTimeIso) > lastVisitMs).length;

  const isHeatmap = viewMode === 'pulse';

  return (
    <div className="px-3 py-2 space-y-2 max-w-[1680px] mx-auto">
      {/* Row 2 (Compact): Today Title + 6 Secondary Category Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-1.5">
        <div className="flex items-center gap-3 min-w-0 overflow-x-auto">
          <h1 className="text-[15px] font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 pr-1">
            Today <span className="text-[12px] font-normal text-[var(--text-muted)]">今日</span>
          </h1>
          <nav aria-label="Today 二级分类" className="flex items-center gap-1">
            {CATEGORY_TABS.map((t) => {
              const active = categoryTab === t.id;
              const stats = tabCounts[t.id];
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCategoryTab(t.id)}
                  className={`px-2.5 py-1 rounded-sm text-[12px] whitespace-nowrap shrink-0 flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--accent)] text-[var(--accent)] font-semibold bg-[var(--accent-subtle)]/35'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]/40'
                  }`}
                >
                  <span>{t.label}</span>
                  <span className="font-mono-num text-[10.5px] text-[var(--text-muted)]">{stats.total}</span>
                  {stats.unread > 0 && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" title={`${stats.unread} 条未读`} />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <span className="text-[10.5px] text-[var(--text-muted)] hidden xl:inline whitespace-nowrap">
          热力图发现 · 表格比较 · 详情解释 · IRR决策
        </span>
      </div>

      {/* Row 3 (Ultra-Compact Single Filter Bar): Window + Market/Scope + Sector + Type + Flags + Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Time Window */}
          <div
            role="group"
            aria-label="时间范围"
            className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
          >
            {COMPACT_WINDOWS.map((w) => {
              const active = todayWindow === w.key;
              return (
                <button
                  key={w.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTodayWindow(w.key)}
                  className={`px-2 py-0.5 font-mono-num rounded-sm cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-semibold border border-[var(--accent)]/40'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  {w.label}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={todayWindow === 'since_last'}
              onClick={() => setTodayWindow(todayWindow === 'since_last' ? '24h' : 'since_last')}
              className={`px-2 py-0.5 rounded-sm cursor-pointer whitespace-nowrap ${
                todayWindow === 'since_last'
                  ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-semibold border border-[var(--accent)]/40'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              上次查看以来 ({newCount})
            </button>
          </div>

          {/* Scope: 全市场 / 我的持仓 / 自选股 */}
          <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            {(
              [
                ['ALL', '全市场'],
                ['holding', '我的持仓'],
                ['watchlist', '自选股'],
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
                  className={`px-2 py-0.5 rounded-sm cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] font-medium border border-[var(--border-strong)]'
                      : 'text-[var(--text-secondary)] border border-transparent'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>

          {/* Market quick sync chip if filtered */}
          {market !== 'ALL' && (
            <button
              type="button"
              onClick={() => setMarket('ALL')}
              className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)] cursor-pointer"
            >
              {market === 'CN' ? 'A股' : '美股'} ×
            </button>
          )}

          {/* Sector Filter Dropdown */}
          <select
            aria-label="行业筛选"
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
          >
            <option value="ALL">全部行业</option>
            {availableSectors.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>

          {/* Event Type Filter Dropdown */}
          <select
            aria-label="事件类型筛选"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as TodaySourceType | 'ALL')}
            className="px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
          >
            <option value="ALL">全部类型</option>
            {(Object.keys(SOURCE_LABELS) as TodaySourceType[]).map((st) => (
              <option key={st} value={st}>
                {SOURCE_LABELS[st]}
              </option>
            ))}
          </select>

          {/* Only Major / Only Unread */}
          <button
            type="button"
            aria-pressed={todayOnlyMajor}
            onClick={() => setTodayOnlyMajor(!todayOnlyMajor)}
            className={`px-2 py-0.5 rounded border cursor-pointer whitespace-nowrap ${
              todayOnlyMajor
                ? 'bg-[var(--accent-subtle)] text-[var(--accent)] border-[var(--accent)]/50 font-medium'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
            }`}
          >
            仅重要
          </button>
          <button
            type="button"
            aria-pressed={todayOnlyUnread}
            onClick={() => setTodayOnlyUnread(!todayOnlyUnread)}
            className={`px-2 py-0.5 rounded border cursor-pointer whitespace-nowrap ${
              todayOnlyUnread
                ? 'bg-[var(--accent-subtle)] text-[var(--accent)] border-[var(--accent)]/50 font-medium'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
            }`}
          >
            仅未读
          </button>
        </div>

        {/* Right: Count + Refresh + Honest Data Status */}
        <div className="flex items-center gap-2 text-[var(--text-secondary)] shrink-0">
          {todayWindow !== '24h' && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--sig-warn)]/15 text-[var(--sig-warn)] font-mono-num text-[10px]">
              非24H窗口: {todayWindow === 'since_last' ? '上次查看以来' : todayWindow.toUpperCase()}
            </span>
          )}
          <span>
            当前 <strong className="font-mono-num text-[var(--text-primary)]">{sharedFilteredEvents.length}</strong> 条
          </span>
          <button
            type="button"
            onClick={() => markEventsRead(sharedFilteredEvents.map((e) => e.id))}
            title="将当前筛选事件标为已读"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
          >
            <CheckCheck className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer font-mono-num"
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{lastRefresh}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSources((v) => !v)}
              className="px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-[10.5px] cursor-pointer whitespace-nowrap"
            >
              数据源 · Mock
            </button>
            {showSources && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowSources(false)} />
                <div
                  role="dialog"
                  aria-label="数据源状态说明"
                  className="absolute right-0 top-7 w-[310px] terminal-elevated p-2.5 z-40 space-y-1.5"
                  style={{ boxShadow: 'var(--shadow-popover)' }}
                >
                  <div className="text-[11px] font-semibold text-[var(--text-primary)] pb-1 border-b border-[var(--border-subtle)]">
                    数据源更新与延迟状态
                  </div>
                  {TODAY_DATA_SOURCES.map((ds) => (
                    <div key={ds.id} className="flex items-start justify-between gap-2 text-[10.5px]">
                      <div className="min-w-0">
                        <span className="font-medium text-[var(--text-primary)]">{ds.label}</span>
                        <p className="text-[var(--text-muted)] truncate">{ds.detail}</p>
                      </div>
                      <span
                        className={`shrink-0 font-medium ${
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
                  <p className="text-[10px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
                    无新增时保持空白，绝不以历史旧数据充数。
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Content: Shared Data across Heatmap View (▦) & Table View (☰) */}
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
          onOpenDetail={openPulseDrawer}
        />
      )}
    </div>
  );
}
