import {
  Bell,
  GitCompare,
  Moon,
  Search,
  Star,
  Sun,
  Wallet,
} from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { MarketType, TimeWindow } from '../../types/investment';

const MARKETS: { key: MarketType; label: string }[] = [
  { key: 'ALL', label: '全部' },
  { key: 'US', label: '美股' },
  { key: 'CN', label: 'A股' },
];

const WINDOWS: TimeWindow[] = ['1D', '7D', '30D', '90D', '180D', '1Y'];

export function MarketSwitcher() {
  const market = useAppStore((s) => s.market);
  const setMarket = useAppStore((s) => s.setMarket);

  return (
    <div
      role="group"
      aria-label="市场切换"
      className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shrink-0"
    >
      {MARKETS.map((m) => {
        const active = market === m.key;
        return (
          <button
            key={m.key}
            type="button"
            aria-pressed={active}
            onClick={() => setMarket(m.key)}
            className={`px-2.5 py-1 text-[12px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            {m.label}
          </button>
        );
      })}
    </div>
  );
}

export function ViewModeSwitcher() {
  const viewMode = useAppStore((s) => s.viewMode);
  const setViewMode = useAppStore((s) => s.setViewMode);

  return (
    <div
      role="group"
      aria-label="视图模式切换"
      className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shrink-0"
    >
      <button
        type="button"
        aria-pressed={viewMode === 'pulse'}
        onClick={() => setViewMode('pulse')}
        className={`px-2.5 py-1 text-[11.5px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
          viewMode === 'pulse'
            ? 'bg-[var(--accent-subtle)] text-[var(--accent)] border border-[var(--accent)]/40'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
        }`}
      >
        <span aria-hidden="true" className="text-[11px] leading-none">▦</span>
        <span>热力图</span>
      </button>
      <button
        type="button"
        aria-pressed={viewMode === 'data'}
        onClick={() => setViewMode('data')}
        className={`px-2.5 py-1 text-[11.5px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
          viewMode === 'data'
            ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] border border-[var(--border-strong)]'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
        }`}
      >
        <span aria-hidden="true" className="text-[11px] leading-none">☰</span>
        <span>表格</span>
      </button>
    </div>
  );
}

export function TopToolbar() {
  const timeWindow = useAppStore((s) => s.timeWindow);
  const setTimeWindow = useAppStore((s) => s.setTimeWindow);
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);
  const notificationsOpen = useAppStore((s) => s.notificationsOpen);
  const setNotificationsOpen = useAppStore((s) => s.setNotificationsOpen);
  const watchlist = useAppStore((s) => s.watchlist);
  const compareList = useAppStore((s) => s.compareList);
  const setCompareDrawerOpen = useAppStore((s) => s.setCompareDrawerOpen);
  const navigate = useAppStore((s) => s.navigate);
  const setIrrTab = useAppStore((s) => s.setIrrTab);
  const openStockDetail = useAppStore((s) => s.openStockDetail);
  const market = useAppStore((s) => s.market);

  const alerts = dataService.getPortfolioAlerts(market);
  const highAlertCount = alerts.filter((a) => a.severity === 'high').length;

  return (
    <header className="h-[48px] px-3 lg:px-4 flex items-center justify-between gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] shrink-0 z-20">
      {/* Left group: view mode + market switch + search + date */}
      <div className="flex items-center gap-2 min-w-0">
        <ViewModeSwitcher />
        <MarketSwitcher />

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="搜索股票代码或名称"
          className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors text-[12px] w-[140px] lg:w-[200px] shrink-0 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">搜索代码 / 名称</span>
          <span className="ml-auto hidden lg:inline font-mono-num text-[10px] text-[var(--text-muted)]">⌘K</span>
        </button>

        <div className="hidden xl:flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] whitespace-nowrap shrink-0 pl-1">
          <span className="font-mono-num">{dataService.lastSyncDate}</span>
          <span aria-hidden="true">·</span>
          <span>演示数据</span>
        </div>
      </div>

      {/* Right group: window switch + quick entries + alerts + theme */}
      <div className="flex items-center gap-2 shrink-0">
        <div
          role="group"
          aria-label="时间窗口"
          className="hidden sm:flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
        >
          {WINDOWS.map((w) => {
            const active = timeWindow === w;
            return (
              <button
                key={w}
                type="button"
                aria-pressed={active}
                onClick={() => setTimeWindow(w)}
                className={`px-2 py-0.5 font-mono-num text-[11px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-subtle)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {w}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setIrrTab('watchlist');
            navigate('expected-irr');
          }}
          title="查看自选股"
          aria-label={`自选股 ${watchlist.length} 只`}
          className="hidden lg:flex items-center gap-1 px-2 py-1 rounded text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Star className="w-3.5 h-3.5" />
          <span className="font-mono-num">{watchlist.length}</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('portfolio')}
          title="查看持仓组合"
          aria-label="我的持仓"
          className="hidden lg:flex items-center gap-1 px-2 py-1 rounded text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Wallet className="w-3.5 h-3.5" />
          <span>持仓</span>
        </button>

        <button
          type="button"
          onClick={() => setCompareDrawerOpen(true)}
          title="对比列表"
          aria-label={`对比列表 ${compareList.length} 只`}
          className="flex items-center gap-1 px-2 py-1 rounded text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <GitCompare className="w-3.5 h-3.5" />
          <span className="font-mono-num">{compareList.length}</span>
        </button>

        {/* Notifications popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            aria-label={`重要变化通知 ${alerts.length} 条`}
            className="flex items-center gap-1 p-1.5 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {highAlertCount > 0 && (
              <span className="font-mono-num text-[10px] font-semibold text-[var(--sig-warn)]">
                {highAlertCount}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setNotificationsOpen(false)}
              />
              <div
                role="dialog"
                aria-label="重要变化通知"
                className="absolute right-0 top-9 w-[340px] max-w-[90vw] terminal-elevated z-40 overflow-hidden"
                style={{ boxShadow: 'var(--shadow-popover)' }}
              >
                <div className="px-3 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[var(--text-primary)]">重要变化通知</span>
                  <span className="text-[11px] text-[var(--text-muted)] font-mono-num">{alerts.length} 条</span>
                </div>
                <div className="max-h-[320px] overflow-y-auto divide-y divide-[var(--border-subtle)]">
                  {alerts.map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => {
                        setNotificationsOpen(false);
                        openStockDetail(al.symbol);
                      }}
                      className="w-full text-left px-3 py-2.5 hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-medium text-[var(--text-primary)]">
                          {al.stockName} · <span className="font-mono-num text-[var(--text-muted)]">{al.symbol}</span>
                        </span>
                        <span
                          className={`font-mono-num ${
                            al.severity === 'high'
                              ? 'text-[var(--sig-red)]'
                              : al.severity === 'medium'
                                ? 'text-[var(--sig-warn)]'
                                : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {al.metricChange}
                        </span>
                      </div>
                      <p className="text-[12px] text-[var(--text-primary)] mt-1">{al.title}</p>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">{al.detail}</p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? '切换为浅色模式' : '切换为深色模式'}
          className="p-1.5 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
