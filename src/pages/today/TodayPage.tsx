import { useCallback, useMemo, useState } from 'react';
import { MOCK_TODAY_EVENTS, TODAY_DATA_SOURCES } from '../../data/mockToday';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { EventItem, TodayCategoryTab, TodaySourceType } from '../../types/investment';
import {
  countTodayByCategoryTab,
  extractAvailableSectors,
  filterEventsByCategoryTab,
  filterTodayEvents,
} from '../../utils/today';
import { EventFlowSankey } from '../../components/portfolio/EventFlowSankey';
import { useVisibleSymbols } from './TodayDimensionView';
import { NewsSection, VolumeSectorTable, VolumeTreemapSection } from './TodayCoreSections';
import {
  AiDigestSection,
  MacroNewsSection,
  NewsChannelBar,
  TweetsSection,
  type NewsChannelId,
} from './TodayNewsChannels';
import { TodayTerminalTable } from './TodayTerminalTable';
import { SOURCE_LABELS } from './TodayTimeline';

const CATEGORY_TABS: { id: TodayCategoryTab; label: string }[] = [
  { id: 'all', label: '总览' },
  { id: 'opportunity', label: '资讯' },
];

function normalizeTodayTab(raw: TodayCategoryTab): TodayCategoryTab {
  if (raw === 'archived') return 'archived';
  if (raw === 'opportunity') return 'opportunity';
  return 'all';
}

function mapTodaySourceTypeToEventType(t: TodaySourceType): EventItem['type'] {
  if (t === 'estimate') return '盈利预期';
  if (t === 'volume') return '异常放量';
  if (t === '13f') return '13F机构';
  if (t === 'form4') return '内部人交易';
  if (t === 'filing') return '财报指引';
  if (t === 'news') return '公司新闻';
  return '需求变化';
}

export function TodayPage() {
  const viewMode = useAppStore((s) => s.viewMode); // 'pulse' = 热力图, 'data' = 表格
  const market = useAppStore((s) => s.market);
  const setCategoryTab = useAppStore((s) => s.setTodayCategoryTab);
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
  const watchlist = useAppStore((s) => s.watchlist);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);

  const [showSources, setShowSources] = useState(false);
  const [newsChannel, setNewsChannel] = useState<NewsChannelId>('pick');
  const visibleSymbols = useVisibleSymbols();
  // 资讯页不按持仓/行业过滤，只用当前市场口径（持仓相关用「持仓」标记提示）
  const newsVisibleSymbols = useVisibleSymbols({ ignoreHoldingScope: true });
  const rawCategoryTab = useAppStore((s) => s.todayCategoryTab);
  const categoryTab = normalizeTodayTab(rawCategoryTab);
  const setViewMode = useAppStore((s) => s.setViewMode);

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
    if (todayScope === 'holding') return todayScope;
    return market;
  }, [todayScope, market]);

  const baseWindowEvents = useMemo(
    () =>
      filterTodayEvents(MOCK_TODAY_EVENTS, {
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
        empty13F: todayEmpty13FDemo,
      }),
    [lastVisitIso, readEventIds, effectiveScope, watchlist, holdingSymbols, todayEmpty13FDemo],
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

  // 归档页签：展示全部已归档事件（不受 24h 窗口和市场范围限制，随时可恢复）
  const archivedEvents = useMemo(
    () => MOCK_TODAY_EVENTS.filter((e) => archivedSet.has(e.id)),
    [archivedSet],
  );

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

  // 统一收敛当前市场/范围可见标的，避免美股视图下混进 A 股代码（如 300308.SZ）
  const scopedEvents = useMemo(
    () =>
      sharedFilteredEvents
        .map((ev) => ({ ...ev, symbols: visibleSymbols(ev) }))
        .filter((ev) => ev.symbols.length > 0),
    [sharedFilteredEvents, visibleSymbols],
  );

  const isGraphMode = viewMode === 'pulse';

  // 「资讯」独立资讯池：全市场 + 当前市场口径，不受总览的「持仓 / 行业 / 事件类型」筛选影响
  const newsEvents = useMemo(() => {
    const base = filterTodayEvents(MOCK_TODAY_EVENTS, {
      window: '24h',
      lastVisitIso,
      readIds: readEventIds,
      onlyNew: false,
      onlyUnread: false,
      onlyMajor: false,
      scope: market,
      direction: 'ALL',
      watchlist,
      holdingSymbols,
      sourceFilter: 'ALL',
      empty13F: todayEmpty13FDemo,
    });
    const marketScoped = market === 'ALL' ? base : base.filter((e) => e.markets.includes(market));
    return marketScoped
      .filter((e) => !archivedSet.has(e.id) && e.sourceType !== 'volume')
      .map((ev) => ({ ...ev, symbols: newsVisibleSymbols(ev) }))
      .filter((ev) => ev.symbols.length > 0);
  }, [
    market,
    lastVisitIso,
    readEventIds,
    watchlist,
    holdingSymbols,
    todayEmpty13FDemo,
    archivedSet,
    newsVisibleSymbols,
  ]);

  const sectorBySymbol = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of allStocks) m.set(s.symbol, s.sector);
    return m;
  }, [allStocks]);

  const nameBySymbol = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of allStocks) m.set(s.symbol, s.name);
    return m;
  }, [allStocks]);

  const nameOfSymbol = useCallback(
    (sym: string) => nameBySymbol.get(sym) ?? sym,
    [nameBySymbol],
  );

  const sankeyEvents = useMemo<EventItem[]>(() => {
    const out: EventItem[] = [];
    for (const ev of scopedEvents) {
      const impact: EventItem['impact'] =
        ev.direction === 'positive'
          ? 'positive'
          : ev.direction === 'negative'
            ? 'negative'
            : 'neutral';
      for (const sym of ev.symbols) {
        const st = stockMap.get(sym);
        if (!st) continue;
        const symMarket = effectiveScope === 'US' || effectiveScope === 'CN' || effectiveScope === 'ALL' ? effectiveScope : market;
        if (symMarket !== 'ALL' && st.market !== symMarket) continue;
        if (effectiveScope === 'holding' && !holdingSymbols.has(sym)) continue;
        out.push({
          id: `${ev.id}-${sym}`,
          symbol: sym,
          stockName: st?.name ?? sym,
          market: st?.market ?? ev.markets[0] ?? 'US',
          timestamp: ev.effectiveTimeIso,
          type: mapTodaySourceTypeToEventType(ev.sourceType),
          title: ev.title,
          fact: ev.title,
          deltaText: ev.deltaHighlight || '',
          impact,
          affectedMetric: ev.categoryTag || '',
        });
      }
    }
    return out;
  }, [scopedEvents, stockMap, effectiveScope, market, holdingSymbols, watchlist]);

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
                  {active && (
                    <span className="absolute left-0 right-0 bottom-0 h-[1.5px] bg-[var(--text-primary)]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3 pb-2 shrink-0">
          <button
            type="button"
            onClick={() => setCategoryTab('archived')}
            className={`text-[11.5px] cursor-pointer whitespace-nowrap transition-colors ${
              categoryTab === 'archived'
                ? 'text-[var(--text-primary)] font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            归档{archivedEvents.length > 0 ? ` (${archivedEvents.length})` : ''}
          </button>
          <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap hidden sm:inline">近24小时</span>
        </div>
      </div>

      {/* Row 2: Borderless Quiet Filters（「资讯」页不展示 全市场/持仓、行业、类型 筛选） */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-[12px]">
        <div className="flex flex-wrap items-center gap-4">
          {categoryTab !== 'opportunity' && (
            <>
              {/* Scope */}
              <div className="flex items-center gap-3">
                {(
                  [
                    ['ALL', '全市场'],
                    ['holding', '持仓'],
                  ] as const
                ).map(([k, lbl]) => {
                  const active = k === 'ALL' ? todayScope !== 'holding' : todayScope === k;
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

              {/* Event Type lightweight select — 仅在「全部 / 归档」下展示，维度页签使用各自专属口径 */}
              {(categoryTab === 'all' || categoryTab === 'archived') && (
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
              )}
            </>
          )}
        </div>

        {/* Right: Quiet Actions & Honest Mock Status */}
        <div className="flex items-center gap-3 text-[11.5px] text-[var(--text-muted)] shrink-0">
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
          <span>已归档 {archivedEvents.length} 条消息（点击左侧恢复图标即可还原）</span>
          <button
            type="button"
            onClick={clearArchivedEvents}
            className="hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            全部恢复
          </button>
        </div>
      )}

      {/* Main Content —— 一级 6 Tab 与两组 图形/表格 保持不动，内部只保留：传导桑基、放量信息、新闻相关 */}
      {categoryTab === 'archived' ? (
        <TodayTerminalTable
          events={sharedFilteredEvents}
          categoryTab="archived"
          archivedMode
          onRestoreEvent={restoreEvent}
          onOpenDetail={openPulseDrawer}
        />
      ) : categoryTab === 'opportunity' ? (
        <div className="space-y-3">
          <NewsChannelBar value={newsChannel} onChange={setNewsChannel} />
          {newsChannel === 'pick' && (
            <AiDigestSection
              events={newsEvents}
              market={market}
              nameOf={nameOfSymbol}
              holdingSymbols={holdingSymbols}
              onOpenStock={openPulseDrawer}
            />
          )}
          {newsChannel === 'finance' &&
            (isGraphMode ? (
              <NewsSection
                events={newsEvents}
                title="财经"
                holdingSymbols={holdingSymbols}
                onOpenStock={openPulseDrawer}
              />
            ) : (
              <TodayTerminalTable
                events={newsEvents}
                categoryTab="opportunity"
                holdingMark
                ignoreScope
                onOpenDetail={openPulseDrawer}
              />
            ))}
          {newsChannel === 'macro' && <MacroNewsSection market={market} />}
          {newsChannel === 'x' && (
            <TweetsSection holdingSymbols={holdingSymbols} onOpenStock={openPulseDrawer} />
          )}
        </div>
      ) : !isGraphMode ? (
        <div className="space-y-4">
          {categoryTab === 'all' && (
            <VolumeSectorTable events={scopedEvents} onOpenStock={openPulseDrawer} />
          )}
          <TodayTerminalTable
            events={scopedEvents}
            categoryTab={categoryTab}
            onOpenDetail={openPulseDrawer}
          />
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. 板块放量大方块图 */}
          <VolumeTreemapSection events={scopedEvents} onOpenStock={openPulseDrawer} />

          {/* 2. 市场事件传导桑基 */}
          <section className="space-y-2">
            <h2
              className="text-[14px] font-semibold text-[var(--text-primary)] cursor-default"
              title="近24小时：事件类型 → 板块（主线）→ 个股。绿为利多、红为利空、灰色虚线为中性/待确认；悬停整图或连线查看详情。"
            >
              市场事件传导桑基
            </h2>
            <EventFlowSankey
              events={sankeyEvents}
              sectorBySymbol={sectorBySymbol}
              nameBySymbol={nameBySymbol}
              onOpenDetail={() => setViewMode('data')}
              height={450}
              minimal
            />
          </section>
        </div>
      )}
    </div>
  );
}
