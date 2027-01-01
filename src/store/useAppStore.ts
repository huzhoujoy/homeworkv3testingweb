import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_CONSTRAINTS } from '../data/mockPortfolio';
import { TODAY_DEFAULT_LAST_VISIT_ISO } from '../data/mockToday';
import type {
  ColorConvention,
  MarketType,
  NavRoute,
  OpportunityCategory,
  PortfolioConstraints,
  PulseAreaWeight,
  PulseFilterType,
  PulseHierarchy,
  PulseTab,
  ThemeMode,
  TimeWindow,
  TodayCategoryTab,
  TodayDirection,
  TodaySidebarFilter,
  TodaySourceType,
  TodayTab,
  TodayTableGranularity,
  TodayWindow,
  ViewMode,
} from '../types/investment';

interface TableStateMemory {
  searchQuery: string;
  sortKey: string;
  sortDir: 'asc' | 'desc';
  scrollTop: number;
}

interface AppState {
  // Persisted preferences
  theme: ThemeMode;
  colorConvention: ColorConvention;
  market: MarketType;
  timeWindow: TimeWindow;
  viewMode: ViewMode;
  sidebarCollapsed: boolean;
  watchlist: string[];
  compareList: string[];
  constraints: PortfolioConstraints;
  irrVisibleColumns: string[];

  // Navigation & view state
  activeRoute: NavRoute;
  previousRoute: NavRoute;
  viewOverride: 'data' | null;
  selectedStockSymbol: string | null;
  quickDrawerSymbol: string | null;
  pulseDrawerSymbol: string | null;
  attributionSymbol: string | null;
  compareDrawerOpen: boolean;
  searchOpen: boolean;
  notificationsOpen: boolean;

  // Shared Pulse View state
  pulseTab: PulseTab;
  pulseScope: 'ALL' | 'US' | 'CN' | 'watchlist' | 'holding';
  pulseSectorFilter: string;
  pulseHierarchy: PulseHierarchy;
  pulseAreaWeight: PulseAreaWeight;
  pulseFilter: PulseFilterType;
  pulseMaxAgeDays: number;
  pulseReplayIndex: number;
  pulseComparePrev: boolean;
  pulseHoveredSymbol: string | null;
  pulseSelectedEventId: string | null;

  // Today Pulse state (shared across Heatmap View & Table View)
  todayTab: TodayTab;
  todayCategoryTab: TodayCategoryTab;
  todayWindow: TodayWindow;
  todayOnlyNew: boolean;
  todayOnlyUnread: boolean;
  todayOnlyMajor: boolean;
  todayScope: 'ALL' | 'US' | 'CN' | 'holding' | 'watchlist';
  todaySectorFilter: string;
  todayTypeFilter: TodaySourceType | 'ALL';
  todaySelectedSymbol: string | null;
  todayTableGranularity: TodayTableGranularity;
  todaySidebarTab: TodaySidebarFilter;
  todaySidebarCollapsed: boolean;
  todayDirection: 'ALL' | TodayDirection;
  todaySourceFilter: TodaySourceType | 'ALL';
  todaySort: 'latest' | 'importance';
  todayCustomStartIso: string;
  todayCustomEndIso: string;
  todayEmpty13FDemo: boolean;
  todayLastRefreshLabel: string;
  lastVisitIso: string;
  readEventIds: string[];
  /** 已归档（删除）的今日事件 id，只在「归档」页签展示 */
  archivedEventIds: string[];

  // Sub-tabs remembered per module
  overviewTab: OpportunityCategory;
  marketRegimeTab: 'cycle' | 'liquidity' | 'valuation' | 'sentiment' | 'style';
  growthTab: 'demand' | 'supply' | 'moat' | 'forecast';
  returnTab: 'cash' | 'capital' | 'distribution';
  pricingTab: 'expectations' | 'institutional' | 'insider' | 'sentiment' | 'valuation';
  irrTab:
    | 'all'
    | 'watchlist'
    | 'holding'
    | 'highest'
    | 'fastest_up'
    | 'eps_up'
    | 'divergence'
    | 'multi_signal';
  portfolioTab: 'holdings' | 'changes';

  // Table filter/sort/scroll preservation
  tableMemory: Record<string, TableStateMemory>;

  // Actions
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setColorConvention: (conv: ColorConvention) => void;
  setMarket: (market: MarketType) => void;
  setTimeWindow: (window: TimeWindow) => void;
  setViewMode: (mode: ViewMode) => void;
  setViewOverride: (v: 'data' | null) => void;
  toggleSidebar: () => void;
  navigate: (route: NavRoute) => void;
  openQuickDrawer: (symbol: string | null) => void;
  openPulseDrawer: (symbol: string | null) => void;
  openStockDetail: (symbol: string) => void;
  goBackFromDetail: () => void;
  openAttribution: (symbol: string | null) => void;
  setCompareDrawerOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;
  toggleWatchlist: (symbol: string) => void;
  toggleCompare: (symbol: string) => void;
  clearCompare: () => void;
  setPulseTab: (tab: PulseTab) => void;
  setPulseScope: (scope: AppState['pulseScope']) => void;
  setPulseSectorFilter: (sector: string) => void;
  setPulseHierarchy: (h: PulseHierarchy) => void;
  setPulseAreaWeight: (w: PulseAreaWeight) => void;
  setPulseFilter: (f: PulseFilterType) => void;
  setPulseMaxAgeDays: (days: number) => void;
  setPulseReplayIndex: (idx: number) => void;
  setPulseComparePrev: (v: boolean) => void;
  setPulseHoveredSymbol: (sym: string | null) => void;
  setPulseSelectedEventId: (id: string | null) => void;
  setOverviewTab: (tab: OpportunityCategory) => void;
  setMarketRegimeTab: (tab: AppState['marketRegimeTab']) => void;
  setGrowthTab: (tab: AppState['growthTab']) => void;
  setReturnTab: (tab: AppState['returnTab']) => void;
  setPricingTab: (tab: AppState['pricingTab']) => void;
  setIrrTab: (tab: AppState['irrTab']) => void;
  setPortfolioTab: (tab: AppState['portfolioTab']) => void;
  setIrrVisibleColumns: (cols: string[]) => void;
  updateConstraints: (next: Partial<PortfolioConstraints>) => void;
  updateTableMemory: (key: string, partial: Partial<TableStateMemory>) => void;
  setTodayTab: (tab: TodayTab) => void;
  setTodayCategoryTab: (tab: TodayCategoryTab) => void;
  setTodayWindow: (w: TodayWindow) => void;
  setTodayOnlyNew: (v: boolean) => void;
  setTodayOnlyUnread: (v: boolean) => void;
  setTodayOnlyMajor: (v: boolean) => void;
  setTodayScope: (scope: AppState['todayScope']) => void;
  setTodaySectorFilter: (sector: string) => void;
  setTodayTypeFilter: (t: TodaySourceType | 'ALL') => void;
  setTodaySelectedSymbol: (sym: string | null) => void;
  setTodayTableGranularity: (g: TodayTableGranularity) => void;
  setTodaySidebarTab: (t: TodaySidebarFilter) => void;
  setTodaySidebarCollapsed: (v: boolean) => void;
  setTodayDirection: (dir: AppState['todayDirection']) => void;
  setTodaySourceFilter: (src: TodaySourceType | 'ALL') => void;
  setTodaySort: (sort: 'latest' | 'importance') => void;
  setTodayCustomRange: (startIso: string, endIso: string) => void;
  setTodayEmpty13FDemo: (v: boolean) => void;
  setTodayLastRefreshLabel: (label: string) => void;
  markEventRead: (id: string) => void;
  markEventsRead: (ids: string[]) => void;
  archiveEvent: (id: string) => void;
  restoreEvent: (id: string) => void;
  clearArchivedEvents: () => void;
  updateLastVisitIso: (iso: string) => void;
}

export const DEFAULT_IRR_VISIBLE_COLUMNS = [
  'stock',
  'sector',
  'price',
  'marketCap',
  'roic',
  'cagr3Y',
  'shareholderYield',
  'forwardPE',
  'forwardPEG',
  'epsRevision',
  'expectedIRR',
  'deltaIRR',
  'irrTrend',
  'suggestedWeight',
];

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      colorConvention: 'green_up',
      market: 'US',
      timeWindow: '30D',
      viewMode: 'pulse',
      sidebarCollapsed: false,
      watchlist: ['NVDA', 'TSM', 'ASML', '300308.SZ', '300750.SZ', '002475.SZ'],
      compareList: ['NVDA', 'TSM', '300308.SZ'],
      constraints: DEFAULT_CONSTRAINTS,
      irrVisibleColumns: DEFAULT_IRR_VISIBLE_COLUMNS,

      activeRoute: 'today',
      previousRoute: 'today',
      viewOverride: null,
      selectedStockSymbol: 'NVDA',
      quickDrawerSymbol: null,
      pulseDrawerSymbol: null,
      attributionSymbol: null,
      compareDrawerOpen: false,
      searchOpen: false,
      notificationsOpen: false,

      pulseTab: 'overview',
      pulseScope: 'ALL',
      pulseSectorFilter: 'ALL',
      pulseHierarchy: 'sector',
      pulseAreaWeight: 'marketCap',
      pulseFilter: 'all',
      pulseMaxAgeDays: 90,
      pulseReplayIndex: 6,
      pulseComparePrev: true,
      pulseHoveredSymbol: null,
      pulseSelectedEventId: 'ev-ai-capex',

      todayTab: 'overview',
      todayCategoryTab: 'all',
      todayWindow: '24h',
      todayOnlyNew: false,
      todayOnlyUnread: false,
      todayOnlyMajor: false,
      todayScope: 'ALL',
      todaySectorFilter: 'ALL',
      todayTypeFilter: 'ALL',
      todaySelectedSymbol: null,
      todayTableGranularity: 'stock',
      todaySidebarTab: 'latest',
      todaySidebarCollapsed: false,
      todayDirection: 'ALL',
      todaySourceFilter: 'ALL',
      todaySort: 'importance',
      todayCustomStartIso: '2026-12-29T09:00:00Z',
      todayCustomEndIso: '2026-12-30T09:00:00Z',
      todayEmpty13FDemo: false,
      todayLastRefreshLabel: '09:00:00',
      lastVisitIso: TODAY_DEFAULT_LAST_VISIT_ISO,
      readEventIds: [],
      archivedEventIds: [],

      overviewTab: 'today_new',
      marketRegimeTab: 'cycle',
      growthTab: 'demand',
      returnTab: 'distribution',
      pricingTab: 'expectations',
      irrTab: 'all',
      portfolioTab: 'holdings',

      tableMemory: {},

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set({ theme: get().theme === 'dark' ? 'light' : 'dark' }),
      setColorConvention: (colorConvention) => set({ colorConvention }),
      setMarket: (market) =>
        set({
          market,
          todayScope: get().todayScope === 'holding' ? 'holding' : 'ALL',
        }),
      setTimeWindow: (timeWindow) => set({ timeWindow }),
      setViewMode: (viewMode) => set({ viewMode, viewOverride: null, pulseDrawerSymbol: null }),
      setViewOverride: (viewOverride) => set({ viewOverride }),
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
      navigate: (route) =>
        set((state) => ({
          previousRoute: state.activeRoute !== 'stock-detail' ? state.activeRoute : state.previousRoute,
          activeRoute: route,
          notificationsOpen: false,
        })),
      openQuickDrawer: (symbol) => set({ quickDrawerSymbol: symbol }),
      openPulseDrawer: (symbol) => set({ pulseDrawerSymbol: symbol }),
      openStockDetail: (symbol) =>
        set((state) => ({
          previousRoute: state.activeRoute !== 'stock-detail' ? state.activeRoute : state.previousRoute,
          selectedStockSymbol: symbol,
          quickDrawerSymbol: null,
          pulseDrawerSymbol: null,
          searchOpen: false,
          activeRoute: 'stock-detail',
        })),
      goBackFromDetail: () =>
        set((state) => ({
          activeRoute: state.previousRoute === 'stock-detail' ? 'overview' : state.previousRoute,
        })),
      openAttribution: (symbol) => set({ attributionSymbol: symbol }),
      setCompareDrawerOpen: (compareDrawerOpen) => set({ compareDrawerOpen }),
      setSearchOpen: (searchOpen) => set({ searchOpen }),
      setNotificationsOpen: (notificationsOpen) => set({ notificationsOpen }),
      toggleWatchlist: (symbol) =>
        set((state) => ({
          watchlist: state.watchlist.includes(symbol)
            ? state.watchlist.filter((s) => s !== symbol)
            : [...state.watchlist, symbol],
        })),
      toggleCompare: (symbol) =>
        set((state) => {
          if (state.compareList.includes(symbol)) {
            return { compareList: state.compareList.filter((s) => s !== symbol) };
          }
          if (state.compareList.length >= 4) {
            return { compareList: [...state.compareList.slice(1), symbol] };
          }
          return { compareList: [...state.compareList, symbol] };
        }),
      clearCompare: () => set({ compareList: [] }),
      setPulseTab: (pulseTab) => set({ pulseTab }),
      setPulseScope: (pulseScope) => {
        const next = pulseScope === 'watchlist' ? 'ALL' : pulseScope;
        return set({
          pulseScope: next,
          market: next === 'US' || next === 'CN' ? next : get().market,
        });
      },
      setPulseSectorFilter: (pulseSectorFilter) => set({ pulseSectorFilter }),
      setPulseHierarchy: (pulseHierarchy) => set({ pulseHierarchy }),
      setPulseAreaWeight: (pulseAreaWeight) => set({ pulseAreaWeight }),
      setPulseFilter: (pulseFilter) => set({ pulseFilter }),
      setPulseMaxAgeDays: (pulseMaxAgeDays) => set({ pulseMaxAgeDays }),
      setPulseReplayIndex: (pulseReplayIndex) => set({ pulseReplayIndex }),
      setPulseComparePrev: (pulseComparePrev) => set({ pulseComparePrev }),
      setPulseHoveredSymbol: (pulseHoveredSymbol) => set({ pulseHoveredSymbol }),
      setPulseSelectedEventId: (pulseSelectedEventId) => set({ pulseSelectedEventId }),
      setOverviewTab: (overviewTab) => set({ overviewTab }),
      setMarketRegimeTab: (marketRegimeTab) => set({ marketRegimeTab }),
      setGrowthTab: (growthTab) => set({ growthTab }),
      setReturnTab: (returnTab) => set({ returnTab }),
      setPricingTab: (pricingTab) => set({ pricingTab }),
      setIrrTab: (irrTab) => set({ irrTab: irrTab === 'watchlist' ? 'all' : irrTab }),
      setPortfolioTab: (portfolioTab) => set({ portfolioTab }),
      setIrrVisibleColumns: (irrVisibleColumns) => set({ irrVisibleColumns }),
      updateConstraints: (next) =>
        set((state) => ({ constraints: { ...state.constraints, ...next } })),
      updateTableMemory: (key, partial) =>
        set((state) => {
          const prev = state.tableMemory[key] ?? {
            searchQuery: '',
            sortKey: 'deltaIRR',
            sortDir: 'desc' as const,
            scrollTop: 0,
          };
          return {
            tableMemory: {
              ...state.tableMemory,
              [key]: { ...prev, ...partial },
            },
          };
        }),
      setTodayTab: (todayTab) => set({ todayTab }),
      setTodayCategoryTab: (todayCategoryTab) =>
        set({ todayCategoryTab, todayTypeFilter: 'ALL', todaySelectedSymbol: null }),
      setTodayWindow: (todayWindow) => set({ todayWindow }),
      setTodayOnlyNew: (todayOnlyNew) => set({ todayOnlyNew }),
      setTodayOnlyUnread: () => set({ todayOnlyUnread: false }),
      setTodayOnlyMajor: () => set({ todayOnlyMajor: false }),
      setTodayScope: (todayScope) => {
        const next = todayScope === 'watchlist' ? 'ALL' : todayScope;
        return set({
          todayScope: next,
          market: next === 'US' || next === 'CN' ? next : get().market,
        });
      },
      setTodaySectorFilter: (todaySectorFilter) => set({ todaySectorFilter }),
      setTodayTypeFilter: (todayTypeFilter) => set({ todayTypeFilter }),
      setTodaySelectedSymbol: (todaySelectedSymbol) => set({ todaySelectedSymbol }),
      setTodayTableGranularity: (todayTableGranularity) => set({ todayTableGranularity }),
      setTodaySidebarTab: (todaySidebarTab) => set({ todaySidebarTab }),
      setTodaySidebarCollapsed: (todaySidebarCollapsed) => set({ todaySidebarCollapsed }),
      setTodayDirection: (todayDirection) => set({ todayDirection }),
      setTodaySourceFilter: (todaySourceFilter) => set({ todaySourceFilter }),
      setTodaySort: (todaySort) => set({ todaySort }),
      setTodayCustomRange: (todayCustomStartIso, todayCustomEndIso) =>
        set({ todayCustomStartIso, todayCustomEndIso, todayWindow: 'custom' }),
      setTodayEmpty13FDemo: (todayEmpty13FDemo) => set({ todayEmpty13FDemo }),
      setTodayLastRefreshLabel: (todayLastRefreshLabel) => set({ todayLastRefreshLabel }),
      markEventRead: (id) =>
        set((state) =>
          state.readEventIds.includes(id)
            ? state
            : { readEventIds: [...state.readEventIds, id] },
        ),
      markEventsRead: (ids) =>
        set((state) => {
          const merged = new Set([...state.readEventIds, ...ids]);
          return { readEventIds: Array.from(merged) };
        }),
      archiveEvent: (id) =>
        set((state) =>
          state.archivedEventIds.includes(id)
            ? state
            : { archivedEventIds: [...state.archivedEventIds, id] },
        ),
      restoreEvent: (id) =>
        set((state) => ({
          archivedEventIds: state.archivedEventIds.filter((x) => x !== id),
        })),
      clearArchivedEvents: () => set({ archivedEventIds: [] }),
      updateLastVisitIso: (lastVisitIso) => set({ lastVisitIso }),
    }),
    {
      name: 'homework-v2-prefs',
      partialize: (state) => ({
        theme: state.theme,
        colorConvention: state.colorConvention,
        market: state.market,
        timeWindow: state.timeWindow,
        viewMode: state.viewMode,
        sidebarCollapsed: state.sidebarCollapsed,
        watchlist: state.watchlist,
        compareList: state.compareList,
        constraints: state.constraints,
        irrVisibleColumns: state.irrVisibleColumns,
        lastVisitIso: state.lastVisitIso,
        readEventIds: state.readEventIds,
        archivedEventIds: state.archivedEventIds,
        todayTableGranularity: state.todayTableGranularity,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<AppState>;
        const safeMarket: MarketType =
          persisted.market === 'CN' || persisted.market === 'US' ? persisted.market : 'US';
        return {
          ...currentState,
          ...persisted,
          market: safeMarket,
        };
      },
    },
  ),
);
