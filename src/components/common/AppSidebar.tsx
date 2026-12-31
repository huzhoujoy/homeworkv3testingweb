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
  isActive: (activeRoute: NavRoute, highlightRoute: NavRoute, viewMode: 'data' | 'pulse', pulseTab: PulseTab) => boolean;
  onSelect: (actions: {
    navigate: (r: NavRoute) => void;
    setViewMode: (m: 'data' | 'pulse') => void;
    setPulseTab: (t: PulseTab) => void;
  }) => void;
}

const UNIFIED_NAV: UnifiedItem[] = [
  {
    id: 'today',
    label: '今日 Today',
    icon: Clock3,
    isActive: (_a, h) => h === 'today',
    onSelect: ({ navigate }) => navigate('today'),
  },
  {
    id: 'panorama',
    label: '全景地图',
    icon: Map,
    isActive: (_a, h, vm, pt) =>
      (vm === 'pulse' && h !== 'today' && h !== 'portfolio' && h !== 'settings' && pt === 'overview') ||
      (vm === 'data' && h === 'overview'),
    onSelect: ({ navigate, setViewMode, setPulseTab }) => {
      setPulseTab('overview');
      setViewMode('pulse');
      navigate('overview');
    },
  },
  {
    id: 'fundamental',
    label: '经营变化',
    icon: TrendingUp,
    isActive: (_a, h, vm, pt) =>
      (vm === 'pulse' && h !== 'today' && h !== 'portfolio' && h !== 'settings' && pt === 'fundamental') ||
      (vm === 'data' && h === 'growth'),
    onSelect: ({ navigate, setViewMode, setPulseTab }) => {
      setPulseTab('fundamental');
      setViewMode('pulse');
      navigate('growth');
    },
  },
  {
    id: 'sentiment',
    label: '市场情绪',
    icon: Radar,
    isActive: (_a, h, vm, pt) =>
      (vm === 'pulse' && h !== 'today' && h !== 'portfolio' && h !== 'settings' && pt === 'sentiment') ||
      (vm === 'data' && h === 'market-pricing'),
    onSelect: ({ navigate, setViewMode, setPulseTab }) => {
      setPulseTab('sentiment');
      setViewMode('pulse');
      navigate('market-pricing');
    },
  },
  {
    id: 'flow',
    label: '资金流向',
    icon: ArrowLeftRight,
    isActive: (_a, h, vm, pt) =>
      vm === 'pulse' && h !== 'today' && h !== 'portfolio' && h !== 'settings' && pt === 'flow',
    onSelect: ({ navigate, setViewMode, setPulseTab }) => {
      setPulseTab('flow');
      setViewMode('pulse');
      navigate('market-pricing');
    },
  },
  {
    id: 'opportunity',
    label: '投资机会',
    icon: Compass,
    isActive: (_a, h, vm, pt) =>
      (vm === 'pulse' && h !== 'today' && h !== 'portfolio' && h !== 'settings' && pt === 'opportunity') ||
      (vm === 'data' && h === 'expected-irr'),
    onSelect: ({ navigate, setViewMode, setPulseTab }) => {
      setPulseTab('opportunity');
      setViewMode('pulse');
      navigate('expected-irr');
    },
  },
  {
    id: 'portfolio',
    label: '我的组合',
    icon: Wallet,
    isActive: (_a, h) => h === 'portfolio',
    onSelect: ({ navigate }) => navigate('portfolio'),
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
  const setViewMode = useAppStore((s) => s.setViewMode);
  const pulseTab = useAppStore((s) => s.pulseTab);
  const setPulseTab = useAppStore((s) => s.setPulseTab);
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const navigate = useAppStore((s) => s.navigate);

  const highlightRoute = activeRoute === 'stock-detail' ? previousRoute : activeRoute;

  return (
    <aside
      aria-label="主导航菜单"
      className={`hidden md:flex flex-col shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] transition-all duration-150 ${
        collapsed ? 'w-[58px]' : 'w-[208px]'
      }`}
    >
      {/* Brand mark */}
      <div className="h-[48px] flex items-center justify-between px-3 border-b border-[var(--border-subtle)] shrink-0">
        {!collapsed ? (
          <button
            type="button"
            onClick={() => navigate('today')}
            className="flex items-baseline gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="text-[15px] font-bold tracking-tight text-[var(--text-primary)]">HomeworkV2</span>
            {viewMode === 'pulse' && activeRoute !== 'today' && (
              <span className="text-[10px] font-medium text-[var(--accent)]">热点</span>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('today')}
            className="mx-auto text-[14px] font-bold text-[var(--accent)] cursor-pointer"
            aria-label="HomeworkV2 今日首页"
          >
            HV
          </button>
        )}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? '展开侧边栏' : '折叠侧边栏'}
          className={`p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer ${
            collapsed ? 'hidden' : ''
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Unified 7+1 Primary Nav */}
      <nav className="flex-1 py-2.5 px-2 flex flex-col gap-0.5 overflow-y-auto">
        {UNIFIED_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = item.isActive(activeRoute, highlightRoute, viewMode, pulseTab);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => item.onSelect({ navigate, setViewMode, setPulseTab })}
              title={collapsed ? item.label : undefined}
              className={`group flex items-center gap-2.5 rounded px-2.5 py-2 text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-[16px] h-[16px] shrink-0" />
              {!collapsed && <span className="text-[13px] truncate">{item.label}</span>}
            </button>
          );
        })}

        {/* Compact secondary access to full Data View research tables */}
        {!collapsed && (
          <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] space-y-0.5">
            <div className="px-2.5 pb-1 text-[10px] font-medium text-[var(--text-muted)] tracking-wider">
              深度研究表（数据模式）
            </div>
            {DATA_RESEARCH_LINKS.map((link) => {
              const Icon = link.icon;
              const isActive = viewMode === 'data' && highlightRoute === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => {
                    setViewMode('data');
                    navigate(link.id);
                  }}
                  className={`w-full flex items-center gap-2 rounded px-2.5 py-1.5 text-left text-[12px] transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[var(--accent-subtle)]/70 text-[var(--accent)] font-medium'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-[13.5px] h-[13.5px] shrink-0" />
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
            className="w-full flex items-center justify-center p-2 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Bottom Settings (8th primary nav item) */}
      <div className="p-2 border-t border-[var(--border-subtle)] shrink-0">
        <button
          type="button"
          onClick={() => navigate('settings')}
          title={collapsed ? '系统管理' : undefined}
          className={`w-full flex items-center gap-2.5 rounded px-2.5 py-2 text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            highlightRoute === 'settings'
              ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Settings className="w-[16px] h-[16px] shrink-0" />
          {!collapsed && <span className="text-[13px]">系统管理</span>}
        </button>
      </div>
    </aside>
  );
}
