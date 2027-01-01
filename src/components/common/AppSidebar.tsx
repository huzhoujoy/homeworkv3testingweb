import {
  Activity,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Coins,
  Compass,
  Globe,
  LayoutDashboard,
  Map,
  Radar,
  Settings,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import type { NavRoute, PulseTab } from '../../types/investment';

interface UnifiedItem {
  id: string;
  label: string;
  icon: typeof Map;
  isActive: (
    highlightRoute: NavRoute,
    viewMode: 'data' | 'pulse',
    viewOverride: 'data' | null,
    pulseTab: PulseTab,
    pricingTab: string,
  ) => boolean;
  onSelect: (actions: {
    navigate: (r: NavRoute) => void;
    setViewOverride: (v: 'data' | null) => void;
    setPulseTab: (t: PulseTab) => void;
    setPricingTab: (t: 'expectations' | 'institutional' | 'insider' | 'sentiment' | 'valuation') => void;
  }) => void;
}

const isStandaloneRoute = (r: NavRoute) =>
  r === 'today' || r === 'portfolio' || r === 'settings' || r === 'market-regime' || r === 'shareholder-return';

const UNIFIED_NAV: UnifiedItem[] = [
  {
    id: 'today',
    label: '今日',
    icon: Clock3,
    isActive: (h) => h === 'today',
    onSelect: ({ navigate, setViewOverride }) => {
      setViewOverride(null);
      navigate('today');
    },
  },
  {
    id: 'panorama',
    label: '全景地图',
    icon: Map,
    isActive: (h, vm, vo, pt) =>
      vo !== 'data' &&
      ((vm === 'pulse' && !isStandaloneRoute(h) && pt === 'overview') ||
        (vm === 'data' && h === 'overview')),
    onSelect: ({ navigate, setViewOverride, setPulseTab }) => {
      setViewOverride(null);
      setPulseTab('overview');
      navigate('overview');
    },
  },
  {
    id: 'fundamental',
    label: '经营变化',
    icon: TrendingUp,
    isActive: (h, vm, vo, pt) =>
      vo !== 'data' &&
      ((vm === 'pulse' && !isStandaloneRoute(h) && pt === 'fundamental') ||
        (vm === 'data' && h === 'growth')),
    onSelect: ({ navigate, setViewOverride, setPulseTab }) => {
      setViewOverride(null);
      setPulseTab('fundamental');
      navigate('growth');
    },
  },
  {
    id: 'sentiment',
    label: '市场情绪',
    icon: Radar,
    isActive: (h, vm, vo, pt, prt) =>
      vo !== 'data' &&
      ((vm === 'pulse' && !isStandaloneRoute(h) && pt === 'sentiment') ||
        (vm === 'data' && h === 'market-pricing' && prt !== 'institutional')),
    onSelect: ({ navigate, setViewOverride, setPulseTab, setPricingTab }) => {
      setViewOverride(null);
      setPulseTab('sentiment');
      setPricingTab('sentiment');
      navigate('market-pricing');
    },
  },
  {
    id: 'flow',
    label: '资金流向',
    icon: ArrowLeftRight,
    isActive: (h, vm, vo, pt, prt) =>
      vo !== 'data' &&
      ((vm === 'pulse' && !isStandaloneRoute(h) && pt === 'flow') ||
        (vm === 'data' && h === 'market-pricing' && prt === 'institutional')),
    onSelect: ({ navigate, setViewOverride, setPulseTab, setPricingTab }) => {
      setViewOverride(null);
      setPulseTab('flow');
      setPricingTab('institutional');
      navigate('market-pricing');
    },
  },
  {
    id: 'opportunity',
    label: '投资机会',
    icon: Compass,
    isActive: (h, vm, vo, pt) =>
      vo !== 'data' &&
      ((vm === 'pulse' && !isStandaloneRoute(h) && pt === 'opportunity') ||
        (vm === 'data' && h === 'expected-irr')),
    onSelect: ({ navigate, setViewOverride, setPulseTab }) => {
      setViewOverride(null);
      setPulseTab('opportunity');
      navigate('expected-irr');
    },
  },
  {
    id: 'portfolio',
    label: '我的组合',
    icon: Wallet,
    isActive: (h) => h === 'portfolio',
    onSelect: ({ navigate, setViewOverride }) => {
      setViewOverride(null);
      navigate('portfolio');
    },
  },
];

const DATA_RESEARCH_LINKS: { id: NavRoute; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: '投资观察', icon: LayoutDashboard },
  { id: 'market-regime', label: '市场环境', icon: Globe },
  { id: 'growth', label: '经营增长', icon: TrendingUp },
  { id: 'shareholder-return', label: '股东回报', icon: Coins },
  { id: 'market-pricing', label: '市场定价', icon: Activity },
  { id: 'expected-irr', label: '投资回报', icon: Target },
];

export function AppSidebar() {
  const activeRoute = useAppStore((s) => s.activeRoute);
  const previousRoute = useAppStore((s) => s.previousRoute);
  const viewMode = useAppStore((s) => s.viewMode);
  const viewOverride = useAppStore((s) => s.viewOverride);
  const setViewOverride = useAppStore((s) => s.setViewOverride);
  const pulseTab = useAppStore((s) => s.pulseTab);
  const setPulseTab = useAppStore((s) => s.setPulseTab);
  const pricingTab = useAppStore((s) => s.pricingTab);
  const setPricingTab = useAppStore((s) => s.setPricingTab);
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const navigate = useAppStore((s) => s.navigate);

  const highlightRoute = activeRoute === 'stock-detail' ? previousRoute : activeRoute;

  return (
    <aside
      aria-label="主导航菜单"
      className={`hidden md:flex flex-col shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-canvas)] transition-all duration-150 ${
        collapsed ? 'w-[54px]' : 'w-[184px]'
      }`}
    >
      {/* Brand mark */}
      <div className="h-[46px] flex items-center justify-between px-3 shrink-0">
        {!collapsed ? (
          <button
            type="button"
            onClick={() => navigate('today')}
            className="flex items-baseline gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="text-[14px] font-semibold tracking-tight text-[var(--text-primary)]">HomeworkV2</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('today')}
            className="mx-auto text-[13px] font-semibold text-[var(--text-primary)] cursor-pointer"
            aria-label="HomeworkV2 今日"
          >
            HV
          </button>
        )}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? '展开侧边栏' : '折叠侧边栏'}
          className={`p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]/70 cursor-pointer ${
            collapsed ? 'hidden' : ''
          }`}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Unified Primary Nav */}
      <nav className="flex-1 py-2 px-2 flex flex-col gap-0.5 overflow-y-auto">
        {UNIFIED_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = item.isActive(highlightRoute, viewMode, viewOverride, pulseTab, pricingTab);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => item.onSelect({ navigate, setViewOverride, setPulseTab, setPricingTab })}
              title={collapsed ? item.label : undefined}
              className={`group flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]/60 hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className={`w-[15px] h-[15px] shrink-0 ${isActive ? 'text-[var(--accent)]' : 'opacity-75'}`} />
              {!collapsed && <span className="text-[13px] truncate">{item.label}</span>}
            </button>
          );
        })}

        {/* Quiet secondary access to full research tables */}
        {!collapsed && (
          <div className="mt-6 space-y-0.5">
            <div className="px-2.5 pb-1 text-[10.5px] text-[var(--text-muted)]">
              深度研究
            </div>
            {DATA_RESEARCH_LINKS.map((link) => {
              const Icon = link.icon;
              const isStandalone = link.id === 'market-regime' || link.id === 'shareholder-return';
              const isActive =
                highlightRoute === link.id && (isStandalone || viewOverride === 'data');
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => {
                    setViewOverride(isStandalone ? null : 'data');
                    navigate(link.id);
                  }}
                  className={`w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[12px] transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)]/60 hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-[13px] h-[13px] shrink-0 opacity-70" />
                  <span className="truncate">{link.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </nav>

      {/* Expand button when collapsed */}
      {collapsed && (
        <div className="px-2 pb-1">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="展开侧边栏"
            className="w-full flex items-center justify-center p-2 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]/60 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Settings */}
      <div className="p-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            setViewOverride(null);
            navigate('settings');
          }}
          title={collapsed ? '设置' : undefined}
          className={`w-full flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            highlightRoute === 'settings'
              ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium'
              : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)]/60 hover:text-[var(--text-primary)]'
          }`}
        >
          <Settings className="w-[15px] h-[15px] shrink-0 opacity-75" />
          {!collapsed && <span className="text-[12.5px]">设置</span>}
        </button>
      </div>
    </aside>
  );
}
