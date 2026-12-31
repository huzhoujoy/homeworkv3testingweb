import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { dataService } from '../services/dataService';
import { useAppStore } from '../store/useAppStore';
import { CorrelationHeatmap } from '../components/charts/CorrelationHeatmap';
import { EventTimeline } from '../components/common/EventTimeline';
import { DataFreshness, TabBar, type TabOption } from '../components/common/MetricPrimitives';
import type { TimeWindow } from '../types/investment';
import {
  fmtAbsUSD,
  fmtPct,
  fmtPp,
  fmtPrice,
  fmtUSD,
  getDirectionColorClass,
} from '../utils/calculations';

type PortfolioTab = 'holdings' | 'correlation' | 'allocation' | 'changes';

const TABS: TabOption<PortfolioTab>[] = [
  { key: 'holdings', label: '持仓回报' },
  { key: 'correlation', label: '相关性与风险敞口' },
  { key: 'allocation', label: '资产配置' },
  { key: 'changes', label: '持仓变化' },
];

export function PortfolioPage() {
  const market = useAppStore((s) => s.market);
  const tab = useAppStore((s) => s.portfolioTab);
  const setTab = useAppStore((s) => s.setPortfolioTab);
  const constraints = useAppStore((s) => s.constraints);
  const openQuickDrawer = useAppStore((s) => s.openQuickDrawer);
  const openStockDetail = useAppStore((s) => s.openStockDetail);
  const conv = useAppStore((s) => s.colorConvention);

  const [corrWindow, setCorrWindow] = useState<TimeWindow>('90D');

  const holdings = useMemo(() => dataService.getPortfolioHoldings(market), [market]);
  const summary = dataService.getPortfolioSummary();
  const corrMatrix = useMemo(() => dataService.getCorrelationMatrix(corrWindow), [corrWindow]);
  const allStocks = useMemo(() => dataService.getStocks('ALL'), []);
  const alerts = useMemo(() => dataService.getPortfolioAlerts(market), [market]);

  const holdingSymbols = useMemo(() => new Set(holdings.map((h) => h.symbol)), [holdings]);
  const holdingEvents = useMemo(
    () => dataService.getEvents(market).filter((e) => holdingSymbols.has(e.symbol)),
    [market, holdingSymbols],
  );

  // Theme concentration calculation
  const themeTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const h of dataService.getPortfolioHoldings('ALL')) {
      map.set(h.theme, Number(((map.get(h.theme) ?? 0) + h.currentWeightPct).toFixed(1)));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, []);

  const weightedIRR = useMemo(() => {
    const sumW = holdings.reduce((acc, h) => acc + h.currentWeightPct, 0);
    if (sumW <= 0) return 0;
    return holdings.reduce((acc, h) => acc + h.currentIRR * (h.currentWeightPct / sumW), 0);
  }, [holdings]);

  const alloc = summary.allocation;
  const allocBars = [
    { label: '主动个股组合', current: alloc.activeCurrentPct, target: alloc.activeRecommendedPct, tone: 'bg-[var(--accent)]' },
    { label: 'QQQM 指数核心', current: alloc.qqqmCurrentPct, target: alloc.qqqmRecommendedPct, tone: 'bg-[var(--sig-green)]' },
    { label: '美国国债 / 防守现金', current: alloc.treasuryCurrentPct, target: alloc.treasuryRecommendedPct, tone: 'bg-[var(--text-muted)]' },
  ];

  return (
    <div className="p-3 lg:p-4 space-y-3 max-w-[1680px] mx-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[19px] font-semibold text-[var(--text-primary)] tracking-tight">我的组合 Portfolio</h1>
          <span className="text-[12px] text-[var(--text-muted)]">聚焦仓位约束、风险因子敞口与可执行再平衡行动</span>
        </div>
        <DataFreshness updatedAt={`${dataService.lastSyncDate} ${dataService.lastSyncTime}`} />
      </div>

      {/* Compact Portfolio Summary Strip */}
      <section className="terminal-panel px-4 py-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">总资产规模</div>
          <div className="font-mono-num text-[18px] font-bold text-[var(--text-primary)]">{fmtAbsUSD(alloc.totalCapitalUSD)}</div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono-num">主动仓 {fmtAbsUSD(summary.totalEquityUSD)}</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">主动组合加权 IRR</div>
          <div className="font-mono-num text-[18px] font-bold text-[var(--accent)]">{fmtPct(weightedIRR, 1)}</div>
          <div className="text-[11px] text-[var(--text-muted)]">当前视角 {holdings.length} 只</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">股票预算 (当前/建议)</div>
          <div className="font-mono-num text-[18px] font-semibold text-[var(--text-primary)]">
            {alloc.currentEquityBudgetPct}% / <span className="text-[var(--accent)]">{alloc.recommendedEquityBudgetPct}%</span>
          </div>
          <div className="text-[11px] text-[var(--sig-warn)] font-mono-num">建议降仓 4.0pp</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">单股最高上限</div>
          <div className="font-mono-num text-[18px] font-semibold text-[var(--sig-red)]">
            15.6% <span className="text-[12px] text-[var(--text-muted)]">/ {constraints.maxSingleStockPct}%</span>
          </div>
          <div className="text-[11px] text-[var(--sig-red)]">NVDA 超限 +0.6pp</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">第一大主题占比</div>
          <div className="font-mono-num text-[18px] font-semibold text-[var(--sig-red)]">
            {themeTotals[0]?.[1] ?? 0}% <span className="text-[12px] text-[var(--text-muted)]">/ {constraints.maxSingleThemePct}%</span>
          </div>
          <div className="text-[11px] text-[var(--sig-warn)] truncate">{themeTotals[0]?.[0]} 超限</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--text-muted)]">目标最大回撤</div>
          <div className="font-mono-num text-[18px] font-semibold text-[var(--text-primary)]">
            ≤ {constraints.targetMaxDrawdownPct}%
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono-num">持股上限 {constraints.maxActiveHoldings} 只</div>
        </div>
      </section>

      <section className="terminal-panel overflow-hidden">
        <div className="px-3 pt-1 border-b border-[var(--border-subtle)]">
          <TabBar tabs={TABS} active={tab} onChange={setTab} ariaLabel="组合决策维度" />
        </div>

        <div className="p-3.5">
          {tab === 'holdings' && (
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px] border-collapse min-w-[1040px]">
                <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 text-left font-medium">股票名称</th>
                    <th className="py-2 text-right font-medium">持仓市值</th>
                    <th className="py-2 text-right font-medium">当前权重</th>
                    <th className="py-2 text-right font-medium">建议权重</th>
                    <th className="py-2 text-right font-medium">仓位偏差</th>
                    <th className="py-2 text-right font-medium">持仓成本</th>
                    <th className="py-2 text-right font-medium">买入IRR → 当前IRR</th>
                    <th className="py-2 text-right font-medium">Bear风险</th>
                    <th className="py-2 text-right font-medium">vs QQQM超额</th>
                    <th className="py-2 text-left font-medium pl-3">调仓建议</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                  {holdings.map((h) => {
                    const st = allStocks.find((s) => s.symbol === h.symbol);
                    const deviation = h.currentWeightPct - h.targetWeightPct;
                    const overCap = h.currentWeightPct > constraints.maxSingleStockPct;
                    return (
                      <tr
                        key={h.symbol}
                        onClick={() => openQuickDrawer(h.symbol)}
                        className={`hover:bg-[var(--bg-hover)] cursor-pointer ${overCap ? 'bg-[var(--sig-red-bg)]/25' : ''}`}
                      >
                        <td className="py-2 font-sans">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openStockDetail(h.symbol);
                            }}
                            className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            {st?.name ?? h.symbol}
                          </button>
                          <div className="font-mono-num text-[10.5px] text-[var(--accent)]">
                            {h.symbol} · {h.market === 'US' ? '美股' : 'A股'}
                          </div>
                        </td>
                        <td className="py-2 text-right text-[var(--text-primary)]">{fmtAbsUSD(h.positionValueUSD)}</td>
                        <td className={`py-2 text-right font-semibold ${overCap ? 'text-[var(--sig-red)]' : 'text-[var(--text-primary)]'}`}>
                          {fmtPct(h.currentWeightPct, 1)}
                        </td>
                        <td className="py-2 text-right text-[var(--accent)] font-medium">{fmtPct(h.targetWeightPct, 1)}</td>
                        <td className={`py-2 text-right ${Math.abs(deviation) >= 1 ? 'text-[var(--sig-warn)] font-semibold' : 'text-[var(--text-secondary)]'}`}>
                          {fmtPp(deviation, 1)}
                        </td>
                        <td className="py-2 text-right text-[var(--text-secondary)]">
                          {fmtPrice(h.costBasis, h.market === 'US' ? 'USD' : 'CNY')}
                        </td>
                        <td className="py-2 text-right">
                          <span className="text-[var(--text-muted)]">{fmtPct(h.buyTimeIRR, 1)} → </span>
                          <span className="font-semibold text-[var(--text-primary)]">{fmtPct(h.currentIRR, 1)}</span>
                          <span className={`ml-1 text-[10.5px] ${getDirectionColorClass(h.irrChangePp, conv)}`}>
                            ({fmtPp(h.irrChangePp, 1)})
                          </span>
                        </td>
                        <td className={`py-2 text-right ${getDirectionColorClass(h.bearRiskPct, conv)}`}>
                          {fmtPct(h.bearRiskPct, 1, true)}
                        </td>
                        <td className={`py-2 text-right font-medium ${getDirectionColorClass(h.excessReturnVsQQQM, conv)}`}>
                          {fmtPp(h.excessReturnVsQQQM, 1)}
                        </td>
                        <td className="py-2 pl-3 font-sans text-[12px] text-[var(--text-secondary)] max-w-[230px]">
                          {h.actionNote}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'correlation' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <div className="xl:col-span-7 terminal-elevated p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div>
                    <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">跨市场持仓相关性热力图（A股 + 美股）</h2>
                    <p className="text-[11px] text-[var(--text-muted)]">观察AI算力高相关性簇群及白酒/伯克希尔的低相关缓冲效果</p>
                  </div>
                  <div className="flex items-center gap-1 p-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)]">
                    {(['30D', '90D', '180D', '1Y'] as TimeWindow[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setCorrWindow(w)}
                        className={`px-2 py-0.5 text-[11px] font-mono-num rounded-sm cursor-pointer ${
                          corrWindow === w ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
                <CorrelationHeatmap labels={summary.corrLabels} matrix={corrMatrix} height={360} />
              </div>

              <div className="xl:col-span-5 space-y-3">
                <div className="terminal-elevated p-3">
                  <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-2">共同风险因子敞口 vs 预算上限</h2>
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
                              <span className="text-[var(--text-muted)]"> / 预算 {rf.budgetLimit.toFixed(0)}%</span>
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
                              title={`预算上限 ${rf.budgetLimit}%`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="terminal-elevated p-3">
                  <h2 className="text-[13px] font-semibold text-[var(--text-primary)] mb-2">主题集中度检查</h2>
                  <div className="space-y-1.5 text-[12px] font-mono-num">
                    {themeTotals.map(([themeName, pct]) => (
                      <div key={themeName} className="flex justify-between py-1 border-b border-[var(--border-subtle)] last:border-b-0">
                        <span className="font-sans text-[var(--text-secondary)]">{themeName}</span>
                        <span className={pct > constraints.maxSingleThemePct ? 'text-[var(--sig-red)] font-semibold' : 'text-[var(--text-primary)]'}>
                          {pct.toFixed(1)}% / {constraints.maxSingleThemePct}%
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between pt-2 text-[11.5px]">
                      <span className="font-sans text-[var(--text-muted)]">前两主题合计 (上限 {constraints.maxTopTwoThemesPct}%)</span>
                      <span className={((themeTotals[0]?.[1] ?? 0) + (themeTotals[1]?.[1] ?? 0)) > constraints.maxTopTwoThemesPct ? 'text-[var(--sig-red)] font-semibold' : 'text-[var(--text-primary)]'}>
                        {((themeTotals[0]?.[1] ?? 0) + (themeTotals[1]?.[1] ?? 0)).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'allocation' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 terminal-elevated p-3.5 space-y-3">
                  <div>
                    <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">三类资产配置对比（当前 vs 建议）</h2>
                    <p className="text-[11px] text-[var(--text-muted)]">主动个股 + QQQM指数核心 + 美国国债防守</p>
                  </div>
                  <div className="space-y-3.5">
                    {allocBars.map((b) => (
                      <div key={b.label} className="space-y-1">
                        <div className="flex justify-between text-[12px]">
                          <span className="font-medium text-[var(--text-primary)]">{b.label}</span>
                          <span className="font-mono-num text-[var(--text-secondary)]">
                            当前 <strong className="text-[var(--text-primary)]">{b.current.toFixed(1)}%</strong> · 建议 <strong className="text-[var(--accent)]">{b.target.toFixed(1)}%</strong> ({fmtPp(b.target - b.current, 1)})
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="h-2.5 w-full bg-[var(--bg-panel)] rounded overflow-hidden">
                            <div className={`h-full ${b.tone} opacity-60`} style={{ width: `${b.current}%` }} />
                          </div>
                          <div className="h-2.5 w-full bg-[var(--bg-panel)] rounded overflow-hidden">
                            <div className={`h-full ${b.tone}`} style={{ width: `${b.target}%` }} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 terminal-elevated p-3.5">
                  <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-2">组合风险约束参数（后台配置）</h2>
                  <div className="divide-y divide-[var(--border-subtle)] text-[12.5px]">
                    <div className="py-1.5 flex justify-between"><span className="text-[var(--text-secondary)]">主动持股数量上限</span><span className="font-mono-num text-[var(--text-primary)]">{constraints.maxActiveHoldings} 只</span></div>
                    <div className="py-1.5 flex justify-between"><span className="text-[var(--text-secondary)]">单股最高仓位</span><span className="font-mono-num text-[var(--text-primary)]">{constraints.maxSingleStockPct}%</span></div>
                    <div className="py-1.5 flex justify-between"><span className="text-[var(--text-secondary)]">单一主题上限</span><span className="font-mono-num text-[var(--text-primary)]">{constraints.maxSingleThemePct}%</span></div>
                    <div className="py-1.5 flex justify-between"><span className="text-[var(--text-secondary)]">前两主题合计上限</span><span className="font-mono-num text-[var(--text-primary)]">{constraints.maxTopTwoThemesPct}%</span></div>
                    <div className="py-1.5 flex justify-between"><span className="text-[var(--text-secondary)]">前三主题合计上限</span><span className="font-mono-num text-[var(--text-primary)]">{constraints.maxTopThreeThemesPct}%</span></div>
                    <div className="py-1.5 flex justify-between"><span className="text-[var(--text-secondary)]">目标最大回撤</span><span className="font-mono-num text-[var(--text-primary)]">{constraints.targetMaxDrawdownPct}%</span></div>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-2">
                    注：Full Kelly 仅作为理论参考上限，实际执行以 Half/Quarter Kelly 及相关性惩罚后结果为准。
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[12.5px] border-collapse min-w-[880px]">
                  <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 text-left font-medium">股票</th>
                      <th className="py-2 text-right font-medium">Full Kelly (参考)</th>
                      <th className="py-2 text-right font-medium">Half Kelly</th>
                      <th className="py-2 text-right font-medium">Quarter Kelly</th>
                      <th className="py-2 text-right font-medium">相关性调整后</th>
                      <th className="py-2 text-right font-medium">当前权重</th>
                      <th className="py-2 text-right font-medium">应调整金额</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                    {holdings.map((h) => {
                      const st = allStocks.find((s) => s.symbol === h.symbol);
                      return (
                        <tr key={h.symbol} onClick={() => openQuickDrawer(h.symbol)} className="hover:bg-[var(--bg-hover)] cursor-pointer">
                          <td className="py-2 font-sans">
                            <span className="font-medium text-[var(--text-primary)]">{st?.name ?? h.symbol}</span>
                            <span className="ml-1.5 font-mono-num text-[10.5px] text-[var(--accent)]">{h.symbol}</span>
                          </td>
                          <td className="py-2 text-right text-[var(--text-muted)]">{fmtPct(h.kellyFullPct, 1)}</td>
                          <td className="py-2 text-right text-[var(--text-secondary)]">{fmtPct(h.kellyHalfPct, 1)}</td>
                          <td className="py-2 text-right text-[var(--text-secondary)]">{fmtPct(h.kellyQuarterPct, 1)}</td>
                          <td className="py-2 text-right font-semibold text-[var(--accent)]">{fmtPct(h.corrAdjustedPct, 1)}</td>
                          <td className="py-2 text-right text-[var(--text-primary)]">{fmtPct(h.currentWeightPct, 1)}</td>
                          <td className={`py-2 text-right font-medium ${h.rebalanceDeltaUSD < 0 ? 'text-[var(--sig-red)]' : 'text-[var(--sig-green)]'}`}>
                            {fmtUSD(h.rebalanceDeltaUSD)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'changes' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7">
                <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-2">持仓相关增量事件</h2>
                <EventTimeline events={holdingEvents} maxItems={20} />
              </div>
              <div className="lg:col-span-5">
                <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-2">风控与仓位异动提醒</h2>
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
