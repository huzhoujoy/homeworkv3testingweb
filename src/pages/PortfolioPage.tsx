import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { dataService } from '../services/dataService';
import { buildDerivedClustersBundle } from '../services/clusterService';
import { computeEffectiveBets, evaluateAndSortClusterRows } from '../utils/clusterQuant';
import { SEASON_MAIN_STYLE } from '../utils/styleAllocation';
import { getMerrillClockSnapshot } from '../data/mockMerrillClock';
import { useAppStore } from '../store/useAppStore';
import { CorrelationHeatmap } from '../components/charts/CorrelationHeatmap';
import { StyleClockAllocation } from '../components/portfolio/StyleClockAllocation';
import { EventFlowSankey } from '../components/portfolio/EventFlowSankey';
import { CurrentStyleTargets } from '../components/portfolio/CurrentStyleTargets';
import { PortfolioHoldingsTable } from '../components/portfolio/PortfolioHoldingsTable';
import { CorrelationMatrixTable } from '../components/portfolio/CorrelationMatrixTable';
import { MerrillClockBubbleMap, type ClockBubbleNode, type ClockClusterInput } from '../components/portfolio/MerrillClockBubbleMap';
import { EventTimeline } from '../components/common/EventTimeline';
import { DataFreshness, type TabOption } from '../components/common/MetricPrimitives';
import type { SeasonCategory } from '../types/clusters';
import type { StockMarket, TimeWindow } from '../types/investment';
import { fmtPp } from '../utils/calculations';

type PortfolioTab = 'holdings' | 'changes';

const TABS: TabOption<PortfolioTab>[] = [
  { key: 'holdings', label: '持仓' },
  { key: 'changes', label: '事件' },
];

export function PortfolioPage() {
  const market = useAppStore((s) => s.market);
  const tab = useAppStore((s) => s.portfolioTab);
  const setTab = useAppStore((s) => s.setPortfolioTab);
  const constraints = useAppStore((s) => s.constraints);
  const viewMode = useAppStore((s) => s.viewMode);
  const setViewMode = useAppStore((s) => s.setViewMode);

  const [corrWindow, setCorrWindow] = useState<TimeWindow>('90D');
  const [tableTab, setTableTab] = useState<'exposure' | 'correlation' | 'holdings'>('exposure');

  const holdings = useMemo(() => dataService.getPortfolioHoldings(market), [market]);
  const allHoldings = useMemo(() => dataService.getPortfolioHoldings('ALL'), []);
  const summary = dataService.getPortfolioSummary();
  const corrMatrix = useMemo(() => dataService.getCorrelationMatrix(corrWindow), [corrWindow]);
  const stocks = useMemo(() => dataService.getStocks('ALL'), []);
  const alerts = useMemo(() => dataService.getPortfolioAlerts(market), [market]);

  const holdingSymbols = useMemo(() => new Set(holdings.map((h) => h.symbol)), [holdings]);
  const holdingEvents = useMemo(
    () => dataService.getEvents(market).filter((e) => holdingSymbols.has(e.symbol)),
    [market, holdingSymbols],
  );
  const themeBySymbol = useMemo(() => {
    const m = new Map<string, string>();
    for (const h of holdings) m.set(h.symbol, h.theme);
    return m;
  }, [holdings]);
  const nameBySymbol = useMemo(() => {
    const m = new Map<string, string>();
    for (const st of stocks) m.set(st.symbol, st.name);
    return m;
  }, [stocks]);

  // 主题集中度按全组合口径统计（主题上限判定与市场视角无关）
  const themeTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const h of allHoldings) {
      map.set(h.theme, Number(((map.get(h.theme) ?? 0) + h.currentWeightPct).toFixed(1)));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [allHoldings]);

  const weightedIRR = useMemo(() => {
    const sumW = holdings.reduce((acc, h) => acc + h.currentWeightPct, 0);
    if (sumW <= 0) return 0;
    return holdings.reduce((acc, h) => acc + h.currentIRR * (h.currentWeightPct / sumW), 0);
  }, [holdings]);

  const alloc = summary.allocation;

  // ── 诊断指标全部由数据推导，不写死 ──────────────────────────────────────
  const equityBudgetDelta = Number((alloc.recommendedEquityBudgetPct - alloc.currentEquityBudgetPct).toFixed(1));
  const heaviestHolding = holdings.length
    ? holdings.reduce((a, b) => (b.currentWeightPct > a.currentWeightPct ? b : a))
    : null;
  const singleOverPp = heaviestHolding
    ? Number((heaviestHolding.currentWeightPct - constraints.maxSingleStockPct).toFixed(1))
    : 0;
  // 当前视角下的主题合计（与上方个股口径一致）
  const viewThemeTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const h of holdings) {
      map.set(h.theme, Number(((map.get(h.theme) ?? 0) + h.currentWeightPct).toFixed(1)));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [holdings]);
  const topTheme = viewThemeTotals[0];
  const topThemeOverPp = topTheme ? Number((topTheme[1] - constraints.maxSingleThemePct).toFixed(1)) : 0;

  // ── 图形视图：相关性聚类 / 气泡 / 集中度 ────────────────────────────────
  const clusterMarket: StockMarket = market === 'CN' ? 'CN' : 'US';
  const clusterBundle = useMemo(() => {
    try {
      return buildDerivedClustersBundle(clusterMarket, 'hybrid');
    } catch {
      return null;
    }
  }, [clusterMarket]);
  const clusterRows = useMemo(
    () =>
      clusterBundle
        ? evaluateAndSortClusterRows(
            clusterBundle.response.clusters,
            clusterBundle.hierarchy,
            clusterBundle.response.driftItems,
          )
        : [],
    [clusterBundle],
  );
  const clockSeason = useMemo(() => getMerrillClockSnapshot(market).season, [market]);
  const clockCurrentCategory = useMemo(() => SEASON_MAIN_STYLE[clockSeason], [clockSeason]);
  const clockNodes = useMemo<ClockBubbleNode[]>(() => {
    if (!clusterBundle) return [];
    const catByCluster = new Map<string, SeasonCategory>();
    for (const c of clusterBundle.response.clusters) catByCluster.set(c.clusterId, c.dominantCategory);
    const pointByTicker = new Map(clusterBundle.response.points.map((pt) => [pt.ticker, pt]));
    const nameByTicker = new Map(stocks.map((st) => [st.symbol, st.name]));
    return holdings.map((h) => {
      const pt = pointByTicker.get(h.symbol);
      return {
        ticker: h.symbol,
        name: nameByTicker.get(h.symbol) ?? h.symbol,
        weightPct: h.currentWeightPct,
        clusterName: pt?.clusterName,
        category: (pt && catByCluster.get(pt.clusterId)) || 'OFFENSIVE',
      };
    });
  }, [clusterBundle, holdings, stocks]);
  const clockClusters = useMemo<ClockClusterInput[]>(() => {
    if (!clusterBundle) return [];
    const points = clusterBundle.response.points;
    return clusterRows.map((r) => {
      const hbMembers = r.hbox?.members ?? [];
      const members = hbMembers.length
        ? hbMembers.map((m) => ({ ticker: m.ticker, weightPct: m.weightPct }))
        : points
            .filter((pt) => pt.clusterId === r.cluster.clusterId)
            .map((pt) => ({ ticker: pt.ticker, weightPct: pt.weightPct }));
      return {
        id: r.cluster.clusterId,
        name: r.cluster.name,
        category: r.cluster.dominantCategory,
        weightPct: r.weightPct,
        crowded: r.isCrowded || r.isOverCap,
        drift: r.hasStyleDrift,
        feature: r.cluster.featureSummary,
        capPct: r.maxClusterCapPct,
        members,
      };
    });
  }, [clusterBundle, clusterRows]);
  const clusterMaxCap = clusterRows[0]?.maxClusterCapPct ?? 35;
  const effectiveBets = useMemo(
    () =>
      clusterBundle
        ? computeEffectiveBets(
            clusterBundle.response.clusters,
            clusterBundle.hierarchy,
            clusterBundle.response.effectiveBets,
          )
        : 0,
    [clusterBundle],
  );
  const driftCount = clusterBundle?.response.driftItems.length ?? 0;
  const crowdedClusterCount = clusterRows.filter((r) => r.isCrowded).length;


  return (
    <div className="p-3 lg:p-4 space-y-3 max-w-[1680px] mx-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-[19px] font-semibold text-[var(--text-primary)] tracking-tight">我的组合</h1>
        <DataFreshness updatedAt={`${dataService.lastSyncDate} ${dataService.lastSyncTime}`} />
      </div>

      {/* 当前状态一行流 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-1.5 px-3.5 py-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[12px]">
        <span>
          <span className="text-[var(--text-muted)] mr-1.5">加权 IRR</span>
          <span className="font-mono-num text-[15px] font-bold text-[var(--accent)]">{weightedIRR.toFixed(1)}%</span>
        </span>
        <span>
          <span className="text-[var(--text-muted)] mr-1.5">股票预算</span>
          <span className="font-mono-num text-[13.5px] font-semibold text-[var(--text-primary)]">
            {alloc.currentEquityBudgetPct}% <span className="text-[var(--text-muted)]">→</span>{' '}
            <span className="text-[var(--accent)]">{alloc.recommendedEquityBudgetPct}%</span>
          </span>
          <span className={`ml-1.5 font-mono-num text-[11px] ${equityBudgetDelta < 0 ? 'text-[var(--sig-warn)]' : 'text-[var(--sig-green)]'}`}>
            {fmtPp(equityBudgetDelta, 1)}
          </span>
        </span>
        <span>
          <span className="text-[var(--text-muted)] mr-1.5">最大个股</span>
          <span className={`font-mono-num text-[13.5px] font-semibold ${singleOverPp > 0 ? 'text-[var(--sig-red)]' : 'text-[var(--text-primary)]'}`}>
            {heaviestHolding ? `${heaviestHolding.symbol} ${heaviestHolding.currentWeightPct.toFixed(1)}%` : '—'}
          </span>
          <span className={`ml-1 font-mono-num text-[11px] ${singleOverPp > 0 ? 'text-[var(--sig-red)]' : 'text-[var(--text-muted)]'}`}>
            {singleOverPp > 0 ? `超限 +${singleOverPp.toFixed(1)}pp` : `上限 ${constraints.maxSingleStockPct}%`}
          </span>
        </span>
        <span>
          <span className="text-[var(--text-muted)] mr-1.5">最大主题</span>
          <span className="text-[13px] font-medium text-[var(--text-primary)]">{topTheme ? topTheme[0] : '—'}</span>
          <span className={`ml-1.5 font-mono-num text-[13.5px] font-semibold ${topThemeOverPp > 0 ? 'text-[var(--sig-red)]' : 'text-[var(--text-primary)]'}`}>
            {topTheme ? `${topTheme[1].toFixed(1)}%` : '—'}
          </span>
          <span className={`ml-1 font-mono-num text-[11px] ${topThemeOverPp > 0 ? 'text-[var(--sig-warn)]' : 'text-[var(--text-muted)]'}`}>
            {topThemeOverPp > 0 ? `超限 +${topThemeOverPp.toFixed(1)}pp` : `上限 ${constraints.maxSingleThemePct}%`}
          </span>
        </span>
      </div>

      {/* 主工作区 */}
      <section className="terminal-panel overflow-hidden">
        <div
          role="tablist"
          aria-label="组合维度"
          className="px-3 pt-1 border-b border-[var(--border-subtle)] flex items-center gap-1 overflow-x-auto"
        >
          {viewMode === 'data' ? (
            (() => {
              const DATA_TABS: { key: string; label: string; active: boolean; onClick: () => void }[] = [
                {
                  key: 'exposure',
                  label: '风险敞口',
                  active: tab === 'holdings' && tableTab === 'exposure',
                  onClick: () => {
                    setTab('holdings');
                    setTableTab('exposure');
                  },
                },
                {
                  key: 'holdings',
                  label: '持仓明细',
                  active: tab === 'holdings' && tableTab === 'holdings',
                  onClick: () => {
                    setTab('holdings');
                    setTableTab('holdings');
                  },
                },
                {
                  key: 'changes',
                  label: '事件',
                  active: tab === 'changes',
                  onClick: () => setTab('changes'),
                },
                {
                  key: 'correlation',
                  label: '相关性',
                  active: tab === 'holdings' && tableTab === 'correlation',
                  onClick: () => {
                    setTab('holdings');
                    setTableTab('correlation');
                  },
                },
              ];
              return DATA_TABS.map((t) => (
                <button
                  key={t.key}
                  role="tab"
                  type="button"
                  aria-selected={t.active}
                  onClick={t.onClick}
                  className={`relative whitespace-nowrap shrink-0 px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                    t.active ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{t.label}</span>
                  {t.active && <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[var(--accent)] rounded-t" />}
                </button>
              ));
            })()
          ) : (
            TABS.map((t) => {
              const isActive = t.key === tab;
              return (
                <button
                  key={t.key}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => setTab(t.key)}
                  className={`relative whitespace-nowrap shrink-0 px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                    isActive ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{t.label}</span>
                  {isActive && <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[var(--accent)] rounded-t" />}
                </button>
              );
            })
          )}
        </div>

        <div className="p-3.5">
          {/* 持仓 · 图形视图：一张美林时钟全景图（象限 + 簇圈 + 持仓圆圈 + 标准配额 + 超额/缺额） */}
          {tab === 'holdings' && viewMode === 'pulse' && (
            <div className="space-y-4">
              <StyleClockAllocation onCheckHoldings={() => setViewMode('data')} />
              <div className="terminal-elevated p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">美林时钟 · 持仓风险全景</h2>
                <div className="flex items-center gap-1 p-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)]">
                  {(['30D', '90D', '180D', '1Y'] as TimeWindow[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setCorrWindow(w)}
                      aria-pressed={corrWindow === w}
                      className={`px-2 py-0.5 text-[11px] font-mono-num rounded-sm cursor-pointer ${
                        corrWindow === w
                          ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>
              <MerrillClockBubbleMap
                labels={summary.corrLabels}
                matrix={corrMatrix}
                nodes={clockNodes}
                clusters={clockClusters}
                currentCategory={clockCurrentCategory}
                height={560}
              />
              </div>
            </div>
          )}

          {/* 持仓 · 表格视图：风险敞口 / 相关性 / 持仓明细 三个子页签 */}
          {tab === 'holdings' && viewMode === 'data' && (
            <div className="space-y-4">
              {tableTab === 'exposure' && (
                <div className="space-y-4">
              <CurrentStyleTargets />
              <div className="terminal-elevated p-3">
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)] mb-2">风险因子敞口 / 预算</h2>
                <div className="space-y-3">
                  {summary.riskFactors.map((rf) => {
                    const isOver = rf.status === 'over';
                    return (
                      <div key={rf.id}>
                        <div className="flex items-center justify-between text-[12px] mb-1">
                          <span className="flex items-center gap-1.5 text-[var(--text-primary)] font-medium">
                            {isOver && <AlertTriangle className="w-3.5 h-3.5 text-[var(--sig-red)]" />}
                            <span>{rf.label}</span>
                          </span>
                          <span className="font-mono-num">
                            <strong className={isOver ? 'text-[var(--sig-red)]' : 'text-[var(--text-primary)]'}>
                              {rf.currentExposure.toFixed(1)}%
                            </strong>
                            <span className="text-[var(--text-muted)]"> / {rf.budgetLimit.toFixed(0)}%</span>
                            <span className={`ml-1.5 text-[10.5px] ${rf.delta30D > 0 ? 'text-[var(--sig-warn)]' : 'text-[var(--sig-green)]'}`}>
                              ({fmtPp(rf.delta30D, 1)})
                            </span>
                          </span>
                        </div>
                        <div className="relative h-2 bg-[var(--bg-panel)] rounded overflow-hidden border border-[var(--border-subtle)]">
                          <div
                            className={`h-full ${isOver ? 'bg-[var(--sig-red)]' : 'bg-[var(--accent)]'}`}
                            style={{ width: `${Math.min(100, rf.currentExposure)}%` }}
                          />
                          <div
                            className="absolute top-0 bottom-0 w-[2px] bg-[var(--text-primary)]"
                            style={{ left: `${rf.budgetLimit}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="terminal-elevated p-3">
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)] mb-2">主题集中度</h2>
                <div className="space-y-2 text-[12px] font-mono-num">
                  {themeTotals.map(([themeName, pct]) => {
                    const over = pct > constraints.maxSingleThemePct;
                    return (
                      <div key={themeName} className="flex items-center gap-3">
                        <span className="font-sans text-[var(--text-secondary)] w-32 shrink-0 truncate">{themeName}</span>
                        <div className="relative flex-1 h-1.5 bg-[var(--bg-panel)] rounded overflow-hidden">
                          <div
                            className={`h-full ${over ? 'bg-[var(--sig-red)]' : 'bg-[var(--accent)]'}`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                          <div
                            className="absolute top-0 bottom-0 w-[2px] bg-[var(--text-primary)]"
                            style={{ left: `${constraints.maxSingleThemePct}%` }}
                          />
                        </div>
                        <span className={`w-24 text-right shrink-0 ${over ? 'text-[var(--sig-red)] font-semibold' : 'text-[var(--text-primary)]'}`}>
                          {pct.toFixed(1)}% / {constraints.maxSingleThemePct}%
                        </span>
                      </div>
                    );
                  })}
                  <div className="flex items-center justify-between pt-1.5 border-t border-[var(--border-subtle)] text-[11.5px]">
                    <span className="font-sans text-[var(--text-muted)]">前两主题合计 / {constraints.maxTopTwoThemesPct}%</span>
                    <span className={((themeTotals[0]?.[1] ?? 0) + (themeTotals[1]?.[1] ?? 0)) > constraints.maxTopTwoThemesPct ? 'text-[var(--sig-red)] font-semibold' : 'text-[var(--text-primary)]'}>
                      {((themeTotals[0]?.[1] ?? 0) + (themeTotals[1]?.[1] ?? 0)).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>


                </div>
              )}

              {tableTab === 'correlation' && (
              <div className="terminal-elevated p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">相关性</h2>
                  <div className="flex items-center gap-1 p-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)]">
                    {(['30D', '90D', '180D', '1Y'] as TimeWindow[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setCorrWindow(w)}
                        aria-pressed={corrWindow === w}
                        className={`px-2 py-0.5 text-[11px] font-mono-num rounded-sm cursor-pointer ${
                          corrWindow === w
                            ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
                <CorrelationMatrixTable labels={summary.corrLabels} matrix={corrMatrix} />
              </div>

              )}

              {tableTab === 'holdings' && (
              <PortfolioHoldingsTable
                holdings={holdings}
                allHoldings={allHoldings}
                stocks={stocks}
                constraints={constraints}
              />
              )}
            </div>
          )}

          {/* 事件 · 图形视图：事件传导桑基 */}
          {tab === 'changes' && viewMode === 'pulse' && (
            <div className="terminal-elevated p-3">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">事件传导 · 持仓</h2>
                <button
                  type="button"
                  onClick={() => setViewMode('data')}
                  className="text-[11.5px] text-[var(--accent)] hover:underline cursor-pointer inline-flex items-center gap-0.5"
                >
                  查看明细 ↗
                </button>
              </div>
              <EventFlowSankey
                events={holdingEvents}
                sectorBySymbol={themeBySymbol}
                nameBySymbol={nameBySymbol}
                onOpenDetail={() => setViewMode('data')}
              />
            </div>
          )}

          {/* 事件 · 表格视图：明细 */}
          {tab === 'changes' && viewMode === 'data' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7">
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)] mb-2">持仓相关增量事件</h2>
                <EventTimeline events={holdingEvents} maxItems={20} />
              </div>
              <div className="lg:col-span-5">
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)] mb-2">风控与仓位异动</h2>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {alerts.map((al) => (
                    <div key={al.id} className="py-2.5">
                      <div className="flex justify-between text-[11px]">
                        <span className="font-medium text-[var(--text-primary)]">{al.stockName} · {al.category}</span>
                        <span className={al.severity === 'high' ? 'text-[var(--sig-red)] font-mono-num' : 'text-[var(--sig-warn)] font-mono-num'}>
                          {al.metricChange}
                        </span>
                      </div>
                      <p className="text-[12.5px] font-medium text-[var(--text-primary)] mt-1">{al.title}</p>
                      <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">{al.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
