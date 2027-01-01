import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type {
  PulseAreaWeight,
  PulseFilterType,
  PulseHierarchy,
  PulseSnapshot,
  StockRecord,
} from '../../types/investment';
import {
  classifyOpportunityQuadrant,
  getFreshnessAgeDays,
} from '../../utils/pulse';
import { DualPulseTreemap, type TreemapDatum } from '../../components/pulse/DualPulseTreemap';
import { PulseVisualLegend } from '../../components/pulse/PulseVisualLegend';

interface PulseOverviewViewProps {
  snapshot: PulseSnapshot;
  onHoverStock: (symbol: string | null, e?: React.MouseEvent) => void;
}

const SCOPES = [
  { key: 'ALL', label: '全部市场' },
  { key: 'CN', label: 'A股' },
  { key: 'US', label: '美股' },
  { key: 'holding', label: '我的持仓' },
] as const;

const HIERARCHIES: { key: PulseHierarchy; label: string }[] = [
  { key: 'sector', label: '行业' },
  { key: 'theme', label: '概念板块' },
  { key: 'stock', label: '个股' },
];

const WEIGHTS: { key: PulseAreaWeight; label: string }[] = [
  { key: 'marketCap', label: '市值' },
  { key: 'equal', label: '等权' },
  { key: 'turnover', label: '成交金额' },
  { key: 'deltaAmount', label: '变化金额' },
];

const FILTERS: { key: PulseFilterType; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'new_only', label: '仅新增' },
  { key: 'major', label: '仅重大变化' },
  { key: 'positive', label: '仅利好' },
  { key: 'negative', label: '仅利空' },
  { key: 'divergence', label: '仅预期背离' },
];

export function PulseOverviewView({ snapshot, onHoverStock }: PulseOverviewViewProps) {
  const market = useAppStore((s) => s.market);
  const pulseScope = useAppStore((s) => s.pulseScope);
  const setPulseScope = useAppStore((s) => s.setPulseScope);
  const sectorFilter = useAppStore((s) => s.pulseSectorFilter);
  const setSectorFilter = useAppStore((s) => s.setPulseSectorFilter);
  const hierarchy = useAppStore((s) => s.pulseHierarchy);
  const setHierarchy = useAppStore((s) => s.setPulseHierarchy);
  const areaWeight = useAppStore((s) => s.pulseAreaWeight);
  const setAreaWeight = useAppStore((s) => s.setPulseAreaWeight);
  const pulseFilter = useAppStore((s) => s.pulseFilter);
  const setPulseFilter = useAppStore((s) => s.setPulseFilter);
  const maxAgeDays = useAppStore((s) => s.pulseMaxAgeDays);
  const setMaxAgeDays = useAppStore((s) => s.setPulseMaxAgeDays);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);

  const [quickSummaryFilter, setQuickSummaryFilter] = useState<string | null>(null);

  // Align initial/local market scope with the global market switch unless user overrides
  // local scope afterwards (watchlist/holding are never clobbered).
  const prevGlobalMarket = useRef(market);
  const scopeTouchedRef = useRef(false);
  useEffect(() => {
    const globalChanged = prevGlobalMarket.current !== market;
    prevGlobalMarket.current = market;
    if (pulseScope === 'watchlist') {
      setPulseScope(market === 'US' || market === 'CN' ? market : 'ALL');
      return;
    }
    if (!globalChanged && scopeTouchedRef.current) return;
    if (pulseScope === 'holding') return;
    const target = market === 'US' || market === 'CN' ? market : 'ALL';
    if (pulseScope !== target) setPulseScope(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [market, pulseScope]);

  const scopeLabel =
    pulseScope === 'US'
      ? '美股'
      : pulseScope === 'CN'
        ? 'A股'
        : pulseScope === 'holding'
          ? '持仓'
          : '全市场';
  const weightLabel = WEIGHTS.find((w) => w.key === areaWeight)?.label ?? '市值';
  const mapSubtitle = `数值为脉冲分(-100~+100) · 面积=${weightLabel}`;

  const scopedStocks: StockRecord[] = useMemo(() => {
    const all = dataService.getStocks('ALL');
    return all.filter((s) => {
      if (pulseScope === 'US' && s.market !== 'US') return false;
      if (pulseScope === 'CN' && s.market !== 'CN') return false;
      if (pulseScope === 'holding' && s.currentWeightPct <= 0) return false;
      if (sectorFilter !== 'ALL') {
        if (hierarchy === 'theme' && s.theme !== sectorFilter) return false;
        if (hierarchy !== 'theme' && s.sector !== sectorFilter && s.theme !== sectorFilter) return false;
      }
      return true;
    });
  }, [pulseScope, sectorFilter, hierarchy]);

  const enriched = useMemo(() => {
    return scopedStocks.map((stock) => {
      const pt = snapshot.points[stock.symbol];
      const fScore = pt?.fundamentalScore ?? 0;
      const mScore = pt?.marketScore ?? 0;
      const ageDays = getFreshnessAgeDays(stock);
      const quad = classifyOpportunityQuadrant(fScore, mScore);
      return { stock, fScore, mScore, ageDays, quad, pt };
    });
  }, [scopedStocks, snapshot]);

  // Summary metrics (before visual dimming filter)
  const summary = useMemo(() => {
    const n = Math.max(1, enriched.length);
    const fundUp = enriched.filter((e) => e.fScore > 10).length;
    const epsUp = enriched.filter((e) => (e.pt?.epsRevisionWindow ?? e.stock.epsRevision30D) > 1.5).length;
    const instAdd = enriched.filter((e) => (e.pt?.instDeltaQtrPp ?? 0) > 1).length;
    const volSpike = enriched.filter((e) => (e.pt?.volumeRatio ?? e.stock.volumeRatio) >= 2.0).length;
    const divergence = enriched.filter(
      (e) => e.quad === 'potential_opportunity' || e.quad === 'potential_risk',
    ).length;
    const freshMajor = enriched.filter(
      (e) => e.ageDays <= 3.5 && (Math.abs(e.fScore) >= 25 || Math.abs(e.mScore) >= 25),
    ).length;

    return {
      fundUpPct: Math.round((fundUp / n) * 100),
      epsUpPct: Math.round((epsUp / n) * 100),
      instAddPct: Math.round((instAdd / n) * 100),
      volSpike,
      divergence,
      freshMajor,
    };
  }, [enriched]);

  const isDimmed = (e: (typeof enriched)[number]): boolean => {
    if (e.ageDays > maxAgeDays && maxAgeDays < 90) return true;
    if (pulseFilter === 'new_only' && e.ageDays > 1.2) return true;
    if (pulseFilter === 'major' && Math.max(Math.abs(e.fScore), Math.abs(e.mScore)) < 32) return true;
    if (pulseFilter === 'positive' && e.fScore < 12) return true;
    if (pulseFilter === 'negative' && e.fScore > -12) return true;
    if (pulseFilter === 'divergence' && e.quad !== 'potential_opportunity' && e.quad !== 'potential_risk') return true;
    if (quickSummaryFilter === 'fundUp' && e.fScore <= 10) return true;
    if (quickSummaryFilter === 'epsUp' && (e.pt?.epsRevisionWindow ?? e.stock.epsRevision30D) <= 1.5) return true;
    if (quickSummaryFilter === 'instAdd' && (e.pt?.instDeltaQtrPp ?? 0) <= 1) return true;
    if (quickSummaryFilter === 'volSpike' && (e.pt?.volumeRatio ?? e.stock.volumeRatio) < 2.0) return true;
    if (quickSummaryFilter === 'divergence' && e.quad !== 'potential_opportunity' && e.quad !== 'potential_risk') return true;
    if (quickSummaryFilter === 'freshMajor' && !(e.ageDays <= 3.5 && (Math.abs(e.fScore) >= 25 || Math.abs(e.mScore) >= 25))) return true;
    return false;
  };

  const leftItems: TreemapDatum[] = useMemo(
    () =>
      enriched.map((e) => ({
        stock: e.stock,
        score: e.fScore,
        metricText: `${e.fScore > 0 ? '+' : ''}${e.fScore.toFixed(0)}`,
        dimmed: isDimmed(e),
      })),
    [enriched, maxAgeDays, pulseFilter, quickSummaryFilter],
  );

  const rightItems: TreemapDatum[] = useMemo(
    () =>
      enriched.map((e) => ({
        stock: e.stock,
        score: e.mScore,
        metricText: `${e.mScore > 0 ? '+' : ''}${e.mScore.toFixed(0)}`,
        dimmed: isDimmed(e),
      })),
    [enriched, maxAgeDays, pulseFilter, quickSummaryFilter],
  );

  const summaryCards = [
    { key: 'fundUp', label: '经营改善占比', value: `${summary.fundUpPct}%`, filterHint: '筛选经营改善标的' },
    { key: 'epsUp', label: '盈利上调占比', value: `${summary.epsUpPct}%`, filterHint: '筛选盈利上调标的' },
    { key: 'instAdd', label: '机构增持占比', value: `${summary.instAddPct}%`, filterHint: '筛选13F增持标的' },
    { key: 'volSpike', label: '异常放量家数', value: `${summary.volSpike}`, filterHint: '筛选异常放量标的' },
    { key: 'divergence', label: '预期背离家数', value: `${summary.divergence}`, filterHint: '筛选经营与市场背离标的' },
    { key: 'freshMajor', label: '近3日重大变化', value: `${summary.freshMajor}`, filterHint: '筛选新鲜重大变化' },
  ];

  const ageSliderLabel =
    maxAgeDays >= 90 ? '全部' : maxAgeDays >= 30 ? '≤30天' : maxAgeDays >= 7 ? '≤7天' : maxAgeDays >= 3 ? '≤3天' : '≤24h';

  return (
    <div className="space-y-4">
      {/* Quiet Borderless Control Row */}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-[12px]">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            {SCOPES.map((sc) => (
              <button
                key={sc.key}
                type="button"
                onClick={() => {
                  scopeTouchedRef.current = true;
                  setPulseScope(sc.key);
                  setSectorFilter('ALL');
                }}
                className={`cursor-pointer whitespace-nowrap transition-colors ${
                  pulseScope === sc.key
                    ? 'text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {sc.label === '全部市场' ? '全市场' : sc.label === '我的持仓' ? '持仓' : sc.label}
              </button>
            ))}
          </div>

          <select
            aria-label="观察层级"
            value={hierarchy}
            onChange={(e) => {
              setHierarchy(e.target.value as PulseHierarchy);
              setSectorFilter('ALL');
            }}
            className="bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus:outline-none cursor-pointer"
          >
            {HIERARCHIES.map((h) => (
              <option key={h.key} value={h.key}>
                {h.label}
              </option>
            ))}
          </select>

          <select
            aria-label="面积权重"
            value={areaWeight}
            onChange={(e) => setAreaWeight(e.target.value as PulseAreaWeight)}
            className="bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus:outline-none cursor-pointer"
          >
            {WEIGHTS.map((w) => (
              <option key={w.key} value={w.key}>
                {w.label}
              </option>
            ))}
          </select>

          <select
            aria-label="显示过滤"
            value={pulseFilter}
            onChange={(e) => {
              setPulseFilter(e.target.value as PulseFilterType);
              setQuickSummaryFilter(null);
            }}
            className="bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus:outline-none cursor-pointer"
          >
            {FILTERS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 text-[11.5px]">
          <label className="flex items-center gap-2 text-[var(--text-secondary)] whitespace-nowrap">
            <span>新鲜度过滤</span>
            <input
              type="range"
              min={1}
              max={90}
              value={maxAgeDays}
              onChange={(e) => {
                const v = Number(e.target.value);
                setMaxAgeDays(v <= 2 ? 1 : v <= 5 ? 3 : v <= 15 ? 7 : v <= 50 ? 30 : 90);
              }}
              className="w-[76px] h-1 accent-[var(--accent)] cursor-pointer"
            />
            <span className="font-mono-num text-[var(--text-primary)] w-[42px]">{ageSliderLabel}</span>
          </label>
        </div>
      </div>

      {/* Breadcrumb + Compact Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[12px]">
          <button
            type="button"
            onClick={() => {
              setSectorFilter('ALL');
              if (pulseScope !== 'holding') {
                setPulseScope(market === 'US' || market === 'CN' ? market : 'ALL');
                scopeTouchedRef.current = false;
              }
            }}
            title="重置行业筛选并跟随顶栏市场"
            className={`cursor-pointer ${
              sectorFilter === 'ALL'
                ? 'font-medium text-[var(--text-primary)]'
                : 'text-[var(--accent)] hover:underline'
            }`}
          >
            {scopeLabel}
          </button>
          {sectorFilter !== 'ALL' && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span className="font-medium text-[var(--text-primary)]">{sectorFilter}</span>
            </>
          )}
        </div>
        <PulseVisualLegend compact />
      </div>

      {/* Dual-Synced Borderless Treemaps */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <DualPulseTreemap
          items={leftItems}
          title="经营变化"
          subtitle={mapSubtitle}
          hierarchy={hierarchy}
          areaWeight={areaWeight}
          onSelectSector={(sec) => setSectorFilter(sectorFilter === sec ? 'ALL' : sec)}
          onSelectStock={(sym) => openPulseDrawer(sym)}
          onHoverStock={onHoverStock}
          height={440}
        />
        <DualPulseTreemap
          items={rightItems}
          title="市场情绪"
          subtitle={mapSubtitle}
          hierarchy={hierarchy}
          areaWeight={areaWeight}
          onSelectSector={(sec) => setSectorFilter(sectorFilter === sec ? 'ALL' : sec)}
          onSelectStock={(sym) => openPulseDrawer(sym)}
          onHoverStock={onHoverStock}
          height={440}
        />
      </div>

      {/* Quiet Borderless Inline Summary Strip */}
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 pt-2 border-t border-[var(--border-subtle)]">
        {summaryCards.map((card) => {
          const active = quickSummaryFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setQuickSummaryFilter(active ? null : card.key)}
              title={card.filterHint}
              className="text-left transition-opacity cursor-pointer hover:opacity-100"
            >
              <div className={`text-[11px] ${active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`}>
                {card.label}
              </div>
              <div className={`font-mono-num text-[17px] leading-tight mt-0.5 ${active ? 'text-[var(--accent)] font-medium' : 'text-[var(--text-primary)]'}`}>
                {card.value}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
