import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { dataService } from '../services/dataService';
import { getMerrillClockSnapshot } from '../data/mockMerrillClock';
import { BENCHMARK_VALUATION, PORTFOLIO_SPREAD_PERCENTILE, US_TREASURY_10Y_YIELD_PCT } from '../data/mockPortfolio';
import { useAppStore } from '../store/useAppStore';
import { CorrelationHeatmap } from '../components/charts/CorrelationHeatmap';
import { SolarTermDetailPanel } from '../components/common/SolarTermDetailPanel';
import { ArchivedHoldingEvents } from '../components/portfolio/ArchivedHoldingEvents';
import { CurrentStyleTargets } from '../components/portfolio/CurrentStyleTargets';
import { PortfolioHoldingsTable } from '../components/portfolio/PortfolioHoldingsTable';
import { CorrelationMatrixTable } from '../components/portfolio/CorrelationMatrixTable';
import { DataFreshness, type TabOption } from '../components/common/MetricPrimitives';
import { ViewModeSwitcher } from '../components/common/TopToolbar';
import type { TimeWindow } from '../types/investment';

type PortfolioTab = 'holdings' | 'changes';

const TABS: TabOption<PortfolioTab>[] = [
  { key: 'holdings', label: '持仓' },
  { key: 'changes', label: '归档事件' },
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

  // 主题集中度按全组合口径统计（主题上限判定与市场视角无关）
  const themeTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const h of allHoldings) {
      map.set(h.theme, Number(((map.get(h.theme) ?? 0) + h.currentWeightPct).toFixed(1)));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [allHoldings]);

  // 组合加权前瞻 PE（按持仓权重加权，缺少 forwardPE 的标的剔除）
  const weightedForwardPE = useMemo(() => {
    const peBySymbol = new Map(stocks.map((s) => [s.symbol, s.forwardPE]));
    let sumW = 0;
    let sum = 0;
    for (const h of holdings) {
      const pe = peBySymbol.get(h.symbol);
      if (pe == null || !(pe > 0)) continue;
      sumW += h.currentWeightPct;
      sum += pe * h.currentWeightPct;
    }
    return sumW > 0 ? sum / sumW : null;
  }, [holdings, stocks]);

  // 组合加权前瞻 PEG（按持仓权重加权，forwardPEG 为 null 的标的剔除）
  const weightedForwardPEG = useMemo(() => {
    const pegBySymbol = new Map(stocks.map((s) => [s.symbol, s.forwardPEG]));
    let sumW = 0;
    let sum = 0;
    for (const h of holdings) {
      const peg = pegBySymbol.get(h.symbol);
      if (peg == null) continue;
      sumW += h.currentWeightPct;
      sum += peg * h.currentWeightPct;
    }
    return sumW > 0 ? sum / sumW : null;
  }, [holdings, stocks]);

  // 组合加权 PE 水位（近 5 年 TTM PE 分位，按持仓权重加权）
  const weightedPePercentile5Y = useMemo(() => {
    const pctBySymbol = new Map(stocks.map((s) => [s.symbol, s.pePercentile5Y]));
    let sumW = 0;
    let sum = 0;
    for (const h of holdings) {
      const p = pctBySymbol.get(h.symbol);
      if (p == null) continue;
      sumW += h.currentWeightPct;
      sum += p * h.currentWeightPct;
    }
    return sumW > 0 ? sum / sumW : null;
  }, [holdings, stocks]);

  // 诊断指标
  // 股债收益比 = 盈利收益率（100 / PE）− 10 年期美债收益率；以 SPY 为主口径，QQQ 作对照
  const us10Y = US_TREASURY_10Y_YIELD_PCT;
  const portfolioErp = weightedForwardPE !== null ? 100 / weightedForwardPE - us10Y : null;

  // ── 图形视图：节气详情面板（标准配比 × 实盘持仓方块图已内嵌面板） ──────────────
  const clockSnapshot = useMemo(() => getMerrillClockSnapshot(market), [market]);

  // 估值对照（组合 vs SPY / QQQ）：图形视图放在剪刀差上方，表格视图放在页签下方顶部
  const valuationTable = (() => {
    const fmtSigned = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}%`;
    // 只用红色标风险，不做绿/红双向着色
    const spreadColor = (v: number) => (v < 0 ? 'var(--sig-red)' : 'var(--text-primary)');
    // 股债收益比水位：水位偏低代表性价比差（风险）→ 标红，其余中性
    const spreadPercentileColor = (p: number) => (p <= 30 ? 'var(--sig-red)' : 'var(--text-primary)');
    const peColor =
      weightedPePercentile5Y === null
        ? 'var(--text-primary)'
        : weightedPePercentile5Y >= 70
          ? 'var(--sig-red)'
          : 'var(--text-primary)';
    const rows: { label: string; hint?: string; port: string; portColor?: string; spy: string; spyColor?: string; qqq: string; qqqColor?: string }[] = [
      {
        label: '前瞻PE',
        port: weightedForwardPE !== null ? weightedForwardPE.toFixed(1) : '—',
        spy: BENCHMARK_VALUATION[0].forwardPE.toFixed(1),
        qqq: BENCHMARK_VALUATION[1].forwardPE.toFixed(1),
      },
      {
        label: '前瞻PEG',
        port: weightedForwardPEG !== null ? weightedForwardPEG.toFixed(2) : '—',
        spy: BENCHMARK_VALUATION[0].forwardPEG.toFixed(2),
        qqq: BENCHMARK_VALUATION[1].forwardPEG.toFixed(2),
      },
      {
        label: 'PE水位(5Y)',
        port: weightedPePercentile5Y !== null ? `${weightedPePercentile5Y.toFixed(0)}%` : '—',
        portColor: peColor,
        spy: `${BENCHMARK_VALUATION[0].pePercentile5Y}%`,
        qqq: `${BENCHMARK_VALUATION[1].pePercentile5Y}%`,
      },
      {
        label: '股债收益比',
        port: portfolioErp !== null ? fmtSigned(portfolioErp) : '—',
        portColor: portfolioErp !== null ? spreadColor(portfolioErp) : undefined,
        spy: fmtSigned(BENCHMARK_VALUATION[0].earningsYieldSpreadPct),
        spyColor: spreadColor(BENCHMARK_VALUATION[0].earningsYieldSpreadPct),
        qqq: fmtSigned(BENCHMARK_VALUATION[1].earningsYieldSpreadPct),
        qqqColor: spreadColor(BENCHMARK_VALUATION[1].earningsYieldSpreadPct),
      },
      {
        label: '└ 历史分位',
        port: `${PORTFOLIO_SPREAD_PERCENTILE}%`,
        portColor: spreadPercentileColor(PORTFOLIO_SPREAD_PERCENTILE),
        spy: `${BENCHMARK_VALUATION[0].spreadPercentile}%`,
        spyColor: spreadPercentileColor(BENCHMARK_VALUATION[0].spreadPercentile),
        qqq: `${BENCHMARK_VALUATION[1].spreadPercentile}%`,
        qqqColor: spreadPercentileColor(BENCHMARK_VALUATION[1].spreadPercentile),
      },
    ];
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-2 overflow-x-auto">
        <table className="w-full text-[12px] border-collapse min-w-[420px]">
          <thead>
            <tr className="text-[11px] text-[var(--text-muted)]">
              <th className="text-left font-normal py-1 whitespace-nowrap">
                估值参考
                <span className="ml-2 font-mono-num text-[10.5px]">10Y 美债 {us10Y.toFixed(2)}%</span>
              </th>
              <th className="text-right font-medium text-[var(--text-primary)] py-1 pr-4">我的组合</th>
              {BENCHMARK_VALUATION.map((b) => (
                <th key={b.symbol} className="text-right font-medium text-[var(--text-secondary)] py-1 pl-4">{b.symbol}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-[var(--border-subtle)]">
                <td className="py-1 text-[var(--text-secondary)] whitespace-nowrap">
                  {r.label}
                  {r.hint && (
                    <span className="ml-1.5 font-mono-num text-[10.5px] text-[var(--text-muted)]">{r.hint}</span>
                  )}
                </td>
                <td
                  className="py-1 pr-4 text-right font-mono-num text-[13px] font-bold"
                  style={{ color: r.portColor ?? 'var(--text-primary)' }}
                >
                  {r.port}
                </td>
                <td
                  className="py-1 pl-4 text-right font-mono-num text-[13px] font-medium"
                  style={{ color: r.spyColor ?? 'var(--text-primary)' }}
                >
                  {r.spy}
                </td>
                <td
                  className="py-1 pl-4 text-right font-mono-num text-[13px] font-medium"
                  style={{ color: r.qqqColor ?? 'var(--text-primary)' }}
                >
                  {r.qqq}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  })();

  return (
    <div className="p-3 lg:p-4 space-y-3 max-w-[1680px] mx-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-[19px] font-semibold text-[var(--text-primary)] tracking-tight">我的组合</h1>
        <DataFreshness
          updatedAt={`${dataService.lastSyncDate} ${dataService.lastSyncTime}`}
          isMock={false}
        />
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
                  label: '归档事件',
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
          {/* 持仓 · 图形视图：节气详情面板（含标准配比 × 实盘持仓方块图），与右上角「芒种」点开一致 */}
          {tab === 'holdings' && viewMode === 'pulse' && (
            <div className="terminal-panel">
              <SolarTermDetailPanel
                snapshot={clockSnapshot}
                valuationSlot={valuationTable}
                headerRight={<ViewModeSwitcher />}
                onGoPortfolio={() => {
                  setViewMode('data');
                  setTableTab('exposure');
                }}
              />
            </div>
          )}

          {/* 持仓 · 表格视图：风险敞口 / 相关性 / 持仓明细 三个子页签 */}
          {tab === 'holdings' && viewMode === 'data' && (
            <div className="space-y-4">
              {valuationTable}
              <div className="flex justify-end">
                <ViewModeSwitcher />
              </div>
              {tableTab === 'exposure' && (
                <div className="space-y-4">
              <CurrentStyleTargets />
              <div className="terminal-elevated p-3">
                <h2 className="text-[12.5px] font-semibold text-[var(--text-primary)] mb-1.5">风险因子敞口</h2>
                <div className="space-y-2.5">
                  {summary.riskFactors.map((rf) => {
                    const isOver = rf.status === 'over';
                    return (
                      <div key={rf.id}>
                        <div className="flex items-center justify-between text-[11.5px] mb-1">
                          <span className="flex items-center gap-1.5 text-[var(--text-primary)] font-medium">
                            {isOver && <AlertTriangle className="w-3.5 h-3.5 text-[var(--sig-red)]" />}
                            <span>{rf.label}</span>
                          </span>
                          <span className="font-mono-num">
                            <strong className={isOver ? 'text-[var(--sig-red)]' : 'text-[var(--text-primary)]'}>
                              {rf.currentExposure.toFixed(1)}%
                            </strong>
                            <span className="text-[var(--text-muted)]"> / {rf.budgetLimit.toFixed(0)}%</span>
                          </span>
                        </div>
                        <div className="relative h-2 bg-[var(--bg-panel)] rounded overflow-hidden border border-[var(--border-subtle)]">
                          <div
                            className={`h-full ${isOver ? 'bg-[var(--sig-red)]' : 'bg-[var(--text-muted)]'}`}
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
                <h2 className="text-[12.5px] font-semibold text-[var(--text-primary)] mb-1.5">主题集中度</h2>
                <div className="space-y-1.5 text-[11.5px] font-mono-num">
                  {themeTotals.map(([themeName, pct]) => {
                    const over = pct > constraints.maxSingleThemePct;
                    return (
                      <div key={themeName} className="flex items-center gap-3">
                        <span className="font-sans text-[var(--text-secondary)] w-32 shrink-0 truncate">{themeName}</span>
                        <div className="relative flex-1 h-1.5 bg-[var(--bg-panel)] rounded overflow-hidden">
                          <div
                            className={`h-full ${over ? 'bg-[var(--sig-red)]' : 'bg-[var(--text-muted)]'}`}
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

          {/* 归档事件：今日 24 小时窗口外自动归档 / 手动归档的持仓相关事件（近 24 小时事件在「今日」查看） */}
          {tab === 'changes' && (
            <div className="space-y-3">
              <div>
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">归档事件（持仓相关）</h2>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  「今日」只保留近 24 小时：超过 24 小时自动归档到这里；在「今日」手动归档的事件也会进来。
                </p>
              </div>
              <ArchivedHoldingEvents />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
