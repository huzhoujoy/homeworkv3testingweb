import { useEffect } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Clock3,
  Compass,
  Map,
  Radar,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAppStore } from './store/useAppStore';
import { AppSidebar } from './components/common/AppSidebar';
import { TopToolbar } from './components/common/TopToolbar';
import { GlobalStockSearch } from './components/common/GlobalStockSearch';
import { StockQuickDrawer } from './components/common/StockQuickDrawer';
import { PulseStockDrawer } from './components/pulse/PulseStockDrawer';
import { IRRAttributionDrawer } from './components/common/IRRAttributionDrawer';
import { CompareDrawer } from './components/common/CompareDrawer';
import { OverviewPage } from './pages/OverviewPage';
import { MarketRegimePage } from './pages/MarketRegimePage';
import { GrowthPage } from './pages/GrowthPage';
import { ShareholderReturnPage } from './pages/ShareholderReturnPage';
import { MarketPricingPage } from './pages/MarketPricingPage';
import { ExpectedIRRPage } from './pages/ExpectedIRRPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { StockDetailPage } from './pages/StockDetailPage';
import { SettingsPage } from './pages/SettingsPage';
import { PulseWorkspace } from './pages/pulse/PulseWorkspace';
import { TodayPage } from './pages/today/TodayPage';
import type { NavRoute, PulseTab } from './types/investment';

const MOBILE_NAV: { id: NavRoute; label: string; icon: typeof Clock3 }[] = [
  { id: 'today', label: '今日', icon: Clock3 },
  { id: 'overview', label: '观察', icon: Map },
  { id: 'growth', label: '增长', icon: TrendingUp },
  { id: 'market-pricing', label: '定价', icon: Activity },
  { id: 'expected-irr', label: 'IRR', icon: Target },
  { id: 'portfolio', label: '组合', icon: Wallet },
];

const MOBILE_PULSE_NAV: { id: PulseTab | 'today'; label: string; icon: typeof Map }[] = [
  { id: 'today', label: '今日', icon: Clock3 },
  { id: 'overview', label: '全景', icon: Map },
  { id: 'fundamental', label: '经营', icon: TrendingUp },
  { id: 'sentiment', label: '情绪', icon: Radar },
  { id: 'flow', label: '资金', icon: ArrowLeftRight },
  { id: 'opportunity', label: '机会', icon: Compass },
];

export default function App() {
  const theme = useAppStore((s) => s.theme);
  const viewMode = useAppStore((s) => s.viewMode);
  const viewOverride = useAppStore((s) => s.viewOverride);
  const setViewOverride = useAppStore((s) => s.setViewOverride);
  const pulseTab = useAppStore((s) => s.pulseTab);
  const setPulseTab = useAppStore((s) => s.setPulseTab);
  const activeRoute = useAppStore((s) => s.activeRoute);
  const navigate = useAppStore((s) => s.navigate);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const renderPage = () => {
    // Today Pulse is always the standalone default briefing regardless of global mode toggle
    if (activeRoute === 'today') {
      return <TodayPage />;
    }
    if (activeRoute === 'portfolio') {
      return <PortfolioPage />;
    }
    if (activeRoute === 'settings') {
      return <SettingsPage />;
    }
    if (activeRoute === 'stock-detail') {
      return <StockDetailPage />;
    }
    if (activeRoute === 'market-regime') {
      return <MarketRegimePage />;
    }
    if (activeRoute === 'shareholder-return') {
      return <ShareholderReturnPage />;
    }
    if (viewMode === 'pulse' && viewOverride !== 'data') {
      return <PulseWorkspace />;
    }
    switch (activeRoute) {
      case 'overview':
        return <OverviewPage />;
      case 'growth':
        return <GrowthPage />;
      case 'market-pricing':
        return <MarketPricingPage />;
      case 'expected-irr':
        return <ExpectedIRRPage />;
      default:
        return <TodayPage />;
    }
  };

  return (
    <div className="min-h-screen h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden">
      <AppSidebar />

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <TopToolbar />
        <main className="flex-1 overflow-y-auto overflow-x-hidden pb-16 md:pb-4">
          {renderPage()}
        </main>
      </div>

      {/* Compact Mobile Bottom Nav */}
      <nav
        aria-label="移动端主导航"
        className="md:hidden fixed bottom-0 left-0 right-0 h-[52px] bg-[var(--bg-panel)] border-t border-[var(--border-subtle)] flex items-center justify-around z-30"
      >
        {viewMode === 'pulse'
          ? MOBILE_PULSE_NAV.map((item) => {
              const Icon = item.icon;
              const active =
                item.id === 'today' ? activeRoute === 'today' : activeRoute !== 'today' && pulseTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'today') {
                      setViewOverride(null);
                      navigate('today');
                    } else {
                      setViewOverride(null);
                      setPulseTab(item.id);
                      navigate('overview');
                    }
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[10px] cursor-pointer ${
                    active ? 'text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })
          : MOBILE_NAV.map((item) => {
              const Icon = item.icon;
              const active = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[10px] cursor-pointer ${
                    active ? 'text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
      </nav>

      {/* Global Overlays & Drawers */}
      <GlobalStockSearch />
      <StockQuickDrawer />
      <PulseStockDrawer />
      <IRRAttributionDrawer />
      <CompareDrawer />
    </div>
  );
}
