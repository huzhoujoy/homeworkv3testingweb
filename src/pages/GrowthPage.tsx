import { useMemo, useState } from 'react';
import { dataService } from '../services/dataService';
import { useAppStore } from '../store/useAppStore';
import { GrowthCurveChart } from '../components/charts/GrowthCurveChart';
import { DataFreshness, TabBar, type TabOption } from '../components/common/MetricPrimitives';
import type { SupplyDemandQuadrant } from '../types/investment';
import { fmtPct, fmtPp, getDirectionColorClass } from '../utils/calculations';

type GrowthTab = 'demand' | 'supply' | 'moat' | 'forecast';

const TABS: TabOption<GrowthTab>[] = [
  { key: 'demand', label: '需求变化' },
  { key: 'supply', label: '供给变化' },
  { key: 'moat', label: '竞争优势' },
  { key: 'forecast', label: '盈利预测' },
];

const QUADRANTS: {
  key: SupplyDemandQuadrant;
  title: string;
  subtitle: string;
  tone: string;
}[] = [
  { key: 'focus', title: '需求增长 · 供给收紧', subtitle: '重点研究（量价齐升/壁垒稳固）', tone: 'text-[var(--sig-green)]' },
  { key: 'gap_watch', title: '需求增长 · 供给扩张', subtitle: '关注供需增速差', tone: 'text-[var(--accent)]' },
  { key: 'clearing', title: '需求下降 · 供给收紧', subtitle: '可能进入出清阶段', tone: 'text-[var(--sig-warn)]' },
  { key: 'oversupply', title: '需求下降 · 供给扩张', subtitle: '供给过剩风险', tone: 'text-[var(--sig-red)]' },
];

export function GrowthPage() {
  const market = useAppStore((s) => s.market);
  const tab = useAppStore((s) => s.growthTab);
  const setTab = useAppStore((s) => s.setGrowthTab);
  const openQuickDrawer = useAppStore((s) => s.openQuickDrawer);
  const openStockDetail = useAppStore((s) => s.openStockDetail);
  const conv = useAppStore((s) => s.colorConvention);

  const [activeQuad, setActiveQuad] = useState<SupplyDemandQuadrant | 'ALL'>('ALL');
  const [selectedSymbol, setSelectedSymbol] = useState<string>('NVDA');

  const stocks = useMemo(() => dataService.getStocks(market), [market]);
  const chartStock = useMemo(
    () => stocks.find((s) => s.symbol === selectedSymbol) ?? stocks[0],
    [stocks, selectedSymbol],
  );

  const supplyFiltered = useMemo(
    () => (activeQuad === 'ALL' ? stocks : stocks.filter((s) => s.supplyDemandQuadrant === activeQuad)),
    [stocks, activeQuad],
  );

  return (
    <div className="p-3 lg:p-4 space-y-3 max-w-[1680px] mx-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[19px] font-semibold text-[var(--text-primary)] tracking-tight">经营增长 Growth</h1>
          <span className="text-[12px] text-[var(--text-muted)]">判断未来利润增长正在改善还是恶化</span>
        </div>
        <DataFreshness updatedAt={`${dataService.lastSyncDate} ${dataService.lastSyncTime}`} />
      </div>

      <section className="terminal-panel overflow-hidden">
        <div className="px-3 pt-1 border-b border-[var(--border-subtle)]">
          <TabBar tabs={TABS} active={tab} onChange={setTab} ariaLabel="经营增长分析维度" />
        </div>

        <div className="p-3.5">
          {tab === 'demand' && (
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px] border-collapse min-w-[920px]">
                <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 text-left font-medium">股票</th>
                    <th className="py-2 text-left font-medium">行业</th>
                    <th className="py-2 text-right font-medium">需求景气变动</th>
                    <th className="py-2 text-right font-medium">订单/RPO变动</th>
                    <th className="py-2 text-right font-medium">客户CapEx变化</th>
                    <th className="py-2 text-right font-medium">明年前瞻营收</th>
                    <th className="py-2 text-left font-medium pl-3">下游需求变化证据</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {[...stocks]
                    .sort((a, b) => b.demandGrowthDelta - a.demandGrowthDelta)
                    .map((s) => (
                      <tr
                        key={s.symbol}
                        onClick={() => openQuickDrawer(s.symbol)}
                        className="hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        <td className="py-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openStockDetail(s.symbol);
                            }}
                            className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            {s.name}
                          </button>
                          <div className="font-mono-num text-[10.5px] text-[var(--accent)]">{s.symbol}</div>
                        </td>
                        <td className="py-2 text-[var(--text-secondary)]">{s.sector}</td>
                        <td className={`py-2 text-right font-mono-num font-semibold ${getDirectionColorClass(s.demandGrowthDelta, conv)}`}>
                          {s.demandGrowthDelta > 0 ? '+' : ''}{s.demandGrowthDelta}
                        </td>
                        <td className={`py-2 text-right font-mono-num ${getDirectionColorClass(s.backlogChangePct, conv)}`}>
                          {fmtPct(s.backlogChangePct, 1, true)}
                        </td>
                        <td className="py-2 text-right font-mono-num text-[var(--text-secondary)]">
                          {fmtPct(s.capexChangePct, 1, true)}
                        </td>
                        <td className="py-2 text-right font-mono-num text-[var(--text-primary)]">
                          {fmtPct(s.nextYrRevGrowth, 1)}
                        </td>
                        <td className="py-2 pl-3 text-[12px] text-[var(--text-secondary)] max-w-[320px]">{s.demandNote}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'supply' && (
            <div className="space-y-4">
              {/* Interactive 4-Quadrant Supply/Demand Filter */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">供需四象限（点击象限筛选对应公司）</h2>
                  {activeQuad !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setActiveQuad('ALL')}
                      className="text-[11.5px] text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      显示全部象限
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {QUADRANTS.map((q) => {
                    const count = stocks.filter((s) => s.supplyDemandQuadrant === q.key).length;
                    const selected = activeQuad === q.key;
                    return (
                      <button
                        key={q.key}
                        type="button"
                        onClick={() => setActiveQuad(selected ? 'ALL' : q.key)}
                        className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-subtle)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`text-[13px] font-semibold ${q.tone}`}>{q.title}</span>
                          <span className="font-mono-num text-[12px] text-[var(--text-primary)]">{count} 只标的</span>
                        </div>
                        <p className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">{q.subtitle}</p>
                        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                          {stocks
                            .filter((s) => s.supplyDemandQuadrant === q.key)
                            .slice(0, 6)
                            .map((s) => (
                              <span key={s.symbol} className="text-[var(--text-primary)]">
                                {s.name}
                              </span>
                            ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[12.5px] border-collapse min-w-[880px]">
                  <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 text-left font-medium">股票</th>
                      <th className="py-2 text-left font-medium">供需象限</th>
                      <th className="py-2 text-right font-medium">产能利用率</th>
                      <th className="py-2 text-right font-medium">供给增速差</th>
                      <th className="py-2 text-left font-medium pl-3">库存变化</th>
                      <th className="py-2 text-left font-medium pl-3">供给侧核心约束</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {supplyFiltered.map((s) => {
                      const qLabel = QUADRANTS.find((q) => q.key === s.supplyDemandQuadrant)?.subtitle ?? '—';
                      return (
                        <tr key={s.symbol} onClick={() => openQuickDrawer(s.symbol)} className="hover:bg-[var(--bg-hover)] cursor-pointer">
                          <td className="py-2">
                            <span className="font-medium text-[var(--text-primary)]">{s.name}</span>
                            <div className="font-mono-num text-[10.5px] text-[var(--accent)]">{s.symbol}</div>
                          </td>
                          <td className="py-2 text-[12px] text-[var(--text-secondary)]">{qLabel}</td>
                          <td className="py-2 text-right font-mono-num text-[var(--text-primary)]">{fmtPct(s.capacityUtilPct, 1)}</td>
                          <td className={`py-2 text-right font-mono-num ${s.supplyGrowthDelta < 0 ? 'text-[var(--sig-green)]' : 'text-[var(--sig-warn)]'}`}>
                            {s.supplyGrowthDelta > 0 ? '+' : ''}{s.supplyGrowthDelta}
                          </td>
                          <td className="py-2 pl-3 text-[12px] text-[var(--text-secondary)]">{s.inventoryTrend}</td>
                          <td className="py-2 pl-3 text-[12px] text-[var(--text-secondary)] max-w-[280px]">{s.supplyNote}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'moat' && (
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px] border-collapse min-w-[920px]">
                <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 text-left font-medium">股票</th>
                    <th className="py-2 text-right font-medium">行业排位</th>
                    <th className="py-2 text-right font-medium">毛利率 (变动)</th>
                    <th className="py-2 text-right font-medium">净利率 (变动)</th>
                    <th className="py-2 text-right font-medium">ROE (前期)</th>
                    <th className="py-2 text-right font-medium">ROIC (变动)</th>
                    <th className="py-2 text-right font-medium">增量ROIC</th>
                    <th className="py-2 text-center font-medium">护城河趋势</th>
                    <th className="py-2 text-center font-medium">替代风险</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                  {[...stocks]
                    .sort((a, b) => b.roic - a.roic)
                    .map((s) => (
                      <tr key={s.symbol} onClick={() => openQuickDrawer(s.symbol)} className="hover:bg-[var(--bg-hover)] cursor-pointer">
                        <td className="py-2 font-sans">
                          <span className="font-medium text-[var(--text-primary)]">{s.name}</span>
                          <div className="font-mono-num text-[10.5px] text-[var(--accent)]">{s.symbol}</div>
                        </td>
                        <td className="py-2 text-right text-[var(--text-primary)]">前 {100 - s.industryRankPct}%</td>
                        <td className="py-2 text-right">
                          <span className="text-[var(--text-primary)]">{fmtPct(s.grossMargin, 1)}</span>
                          <span className={`ml-1.5 text-[11px] ${getDirectionColorClass(s.grossMargin - s.grossMarginPrev, conv)}`}>
                            {fmtPp(s.grossMargin - s.grossMarginPrev, 1)}
                          </span>
                        </td>
                        <td className="py-2 text-right">
                          <span className="text-[var(--text-primary)]">{fmtPct(s.netMargin, 1)}</span>
                          <span className={`ml-1.5 text-[11px] ${getDirectionColorClass(s.netMargin - s.netMarginPrev, conv)}`}>
                            {fmtPp(s.netMargin - s.netMarginPrev, 1)}
                          </span>
                        </td>
                        <td className="py-2 text-right text-[var(--text-secondary)]">
                          {fmtPct(s.roe, 1)} ({fmtPct(s.roePrev, 0)})
                        </td>
                        <td className="py-2 text-right">
                          <span className="text-[var(--text-primary)] font-semibold">{fmtPct(s.roic, 1)}</span>
                          <span className={`ml-1.5 text-[11px] ${getDirectionColorClass(s.roic - s.roicPrev, conv)}`}>
                            {fmtPp(s.roic - s.roicPrev, 1)}
                          </span>
                        </td>
                        <td className="py-2 text-right text-[var(--accent)]">{fmtPct(s.incrementalRoic, 1)}</td>
                        <td className={`py-2 text-center font-sans ${s.moatTrend === '强化' ? 'text-[var(--sig-green)]' : s.moatTrend === '收窄' ? 'text-[var(--sig-red)]' : 'text-[var(--text-secondary)]'}`}>
                          {s.moatTrend}
                        </td>
                        <td className={`py-2 text-center font-sans ${s.techDisruptionRisk === '高' ? 'text-[var(--sig-red)]' : s.techDisruptionRisk === '中' ? 'text-[var(--sig-warn)]' : 'text-[var(--text-muted)]'}`}>
                          {s.techDisruptionRisk}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'forecast' && chartStock && (
            <div className="space-y-4">
              <div className="terminal-elevated p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div>
                    <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {chartStock.name} ({chartStock.symbol}) · 历史与未来连续增长曲线
                    </h2>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      实线为历史实际值，虚线与淡底区间为预测值；管理层指引：{chartStock.mgmtGuidance}
                    </p>
                  </div>
                  <select
                    aria-label="选择盈利预测曲线标的"
                    value={chartStock.symbol}
                    onChange={(e) => setSelectedSymbol(e.target.value)}
                    className="px-2 py-1 text-[12px] rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] cursor-pointer"
                  >
                    {stocks.map((s) => (
                      <option key={s.symbol} value={s.symbol}>
                        {s.symbol} · {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <GrowthCurveChart stock={chartStock} height={240} />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[12px] border-collapse min-w-[1040px]">
                  <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 text-left font-medium">股票</th>
                      <th className="py-2 text-right font-medium">当年营收</th>
                      <th className="py-2 text-right font-medium">当年利润</th>
                      <th className="py-2 text-right font-medium">明年营收</th>
                      <th className="py-2 text-right font-medium">自身利润预测</th>
                      <th className="py-2 text-right font-medium">一致预期</th>
                      <th className="py-2 text-right font-medium">预测差异</th>
                      <th className="py-2 text-right font-medium">2028E利润</th>
                      <th className="py-2 text-right font-medium">3Y CAGR</th>
                      <th className="py-2 text-right font-medium">净利率变化</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                    {stocks.map((s) => (
                      <tr
                        key={s.symbol}
                        onClick={() => setSelectedSymbol(s.symbol)}
                        className={`cursor-pointer ${chartStock.symbol === s.symbol ? 'bg-[var(--accent-subtle)]' : 'hover:bg-[var(--bg-hover)]'}`}
                      >
                        <td className="py-2 font-sans">
                          <span className="font-medium text-[var(--text-primary)]">{s.name}</span>
                          <span className="ml-1.5 font-mono-num text-[10.5px] text-[var(--accent)]">{s.symbol}</span>
                        </td>
                        <td className="py-2 text-right text-[var(--text-secondary)]">{fmtPct(s.revGrowthCurr, 1)}</td>
                        <td className="py-2 text-right text-[var(--text-primary)]">{fmtPct(s.niGrowthCurr, 1)}</td>
                        <td className="py-2 text-right text-[var(--text-secondary)]">{fmtPct(s.nextYrRevGrowth, 1)}</td>
                        <td className="py-2 text-right font-semibold text-[var(--text-primary)]">{fmtPct(s.nextYrNiGrowth, 1)}</td>
                        <td className="py-2 text-right text-[var(--text-secondary)]">{fmtPct(s.consensusNiGrowth, 1)}</td>
                        <td className={`py-2 text-right font-semibold ${getDirectionColorClass(s.forecastDiffPp, conv)}`}>
                          {fmtPp(s.forecastDiffPp, 1)}
                        </td>
                        <td className="py-2 text-right text-[var(--text-secondary)]">{fmtPct(s.yr2NiGrowth, 1)}</td>
                        <td className="py-2 text-right font-medium text-[var(--accent)]">{fmtPct(s.cagr3Y, 1)}</td>
                        <td className={`py-2 text-right ${getDirectionColorClass(s.netMargin - s.netMarginPrev, conv)}`}>
                          {fmtPp(s.netMargin - s.netMarginPrev, 1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
