import { useMemo, useState } from 'react';
import { dataService } from '../services/dataService';
import { useAppStore } from '../store/useAppStore';
import { ShareholderYieldWaterfall } from '../components/charts/ShareholderYieldWaterfall';
import { DataFreshness, TabBar, type TabOption } from '../components/common/MetricPrimitives';
import { fmtMultiple, fmtPct, fmtPp, getDirectionColorClass } from '../utils/calculations';

type ReturnTab = 'cash' | 'capital' | 'distribution';

const TABS: TabOption<ReturnTab>[] = [
  { key: 'cash', label: '现金创造' },
  { key: 'capital', label: '资本配置' },
  { key: 'distribution', label: '股东分配' },
];

export function ShareholderReturnPage() {
  const market = useAppStore((s) => s.market);
  const tab = useAppStore((s) => s.returnTab);
  const setTab = useAppStore((s) => s.setReturnTab);
  const openQuickDrawer = useAppStore((s) => s.openQuickDrawer);
  const conv = useAppStore((s) => s.colorConvention);

  const stocks = useMemo(() => dataService.getStocks(market), [market]);
  const [selectedSymbol, setSelectedSymbol] = useState<string>('BKNG');

  const activeStock = useMemo(
    () => stocks.find((s) => s.symbol === selectedSymbol) ?? [...stocks].sort((a, b) => b.shareholderYieldPct - a.shareholderYieldPct)[0],
    [stocks, selectedSymbol],
  );

  return (
    <div className="p-3 lg:p-4 space-y-3 max-w-[1680px] mx-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[19px] font-semibold text-[var(--text-primary)] tracking-tight">股东回报 Shareholder Return</h1>
          <span className="text-[12px] text-[var(--text-muted)]">检验利润能否转化为股东真实自由现金流与净回报</span>
        </div>
        <DataFreshness updatedAt={`${dataService.lastSyncDate} ${dataService.lastSyncTime}`} />
      </div>

      <section className="terminal-panel overflow-hidden">
        <div className="px-3 pt-1 border-b border-[var(--border-subtle)]">
          <TabBar tabs={TABS} active={tab} onChange={setTab} ariaLabel="股东回报分析维度" />
        </div>

        <div className="p-3.5">
          {tab === 'cash' && (
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px] border-collapse min-w-[880px]">
                <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 text-left font-medium">股票</th>
                    <th className="py-2 text-right font-medium">经营现金流</th>
                    <th className="py-2 text-right font-medium">自由现金流</th>
                    <th className="py-2 text-right font-medium">资本开支</th>
                    <th className="py-2 text-right font-medium">FCF Yield (变动)</th>
                    <th className="py-2 text-right font-medium">OCF / 净利润</th>
                    <th className="py-2 text-right font-medium">FCF增速</th>
                    <th className="py-2 text-left font-medium pl-3">现金流质量标记</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                  {[...stocks]
                    .sort((a, b) => b.fcfYieldPct - a.fcfYieldPct)
                    .map((s) => (
                      <tr
                        key={s.symbol}
                        onClick={() => openQuickDrawer(s.symbol)}
                        className={`hover:bg-[var(--bg-hover)] cursor-pointer ${s.cashDivergenceFlag ? 'bg-[var(--sig-warn-bg)]/25' : ''}`}
                      >
                        <td className="py-2 font-sans">
                          <span className="font-medium text-[var(--text-primary)]">{s.name}</span>
                          <div className="font-mono-num text-[10.5px] text-[var(--accent)]">{s.symbol}</div>
                        </td>
                        <td className="py-2 text-right text-[var(--text-secondary)]">
                          {s.currency === 'USD' ? '$' : '¥'}{s.ocfB.toFixed(1)}B
                        </td>
                        <td className={`py-2 text-right font-medium ${s.fcfB < 0 ? 'text-[var(--sig-red)]' : 'text-[var(--text-primary)]'}`}>
                          {s.currency === 'USD' ? '$' : '¥'}{s.fcfB.toFixed(1)}B
                        </td>
                        <td className="py-2 text-right text-[var(--text-secondary)]">
                          {s.currency === 'USD' ? '$' : '¥'}{s.capexB.toFixed(1)}B
                        </td>
                        <td className="py-2 text-right">
                          <span className="font-semibold text-[var(--text-primary)]">{fmtPct(s.fcfYieldPct, 1)}</span>
                          <span className={`ml-1.5 text-[11px] ${getDirectionColorClass(s.fcfYieldPct - s.fcfYieldPrevPct, conv)}`}>
                            {fmtPp(s.fcfYieldPct - s.fcfYieldPrevPct, 1)}
                          </span>
                        </td>
                        <td className={`py-2 text-right ${s.ocfToNi < 0.85 ? 'text-[var(--sig-warn)] font-semibold' : 'text-[var(--text-primary)]'}`}>
                          {fmtMultiple(s.ocfToNi, 2)}
                        </td>
                        <td className={`py-2 text-right ${getDirectionColorClass(s.fcfGrowthPct, conv)}`}>
                          {fmtPct(s.fcfGrowthPct, 1, true)}
                        </td>
                        <td className="py-2 pl-3 font-sans text-[12px]">
                          {s.cashDivergenceFlag ? (
                            <span className="text-[var(--sig-warn)] font-medium">盈利与现金流背离</span>
                          ) : (
                            <span className="text-[var(--text-muted)]">转化健康</span>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'capital' && (
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px] border-collapse min-w-[860px]">
                <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 text-left font-medium">股票</th>
                    <th className="py-2 text-right font-medium">ROIC (前期)</th>
                    <th className="py-2 text-right font-medium">增量ROIC</th>
                    <th className="py-2 text-right font-medium">利润再投资率</th>
                    <th className="py-2 text-right font-medium">CapEx同比变化</th>
                    <th className="py-2 text-right font-medium">净债务 / EBITDA</th>
                    <th className="py-2 text-right font-medium">债务变化</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                  {[...stocks]
                    .sort((a, b) => (b.incrementalRoic ?? -99) - (a.incrementalRoic ?? -99))
                    .map((s) => (
                      <tr key={s.symbol} onClick={() => openQuickDrawer(s.symbol)} className="hover:bg-[var(--bg-hover)] cursor-pointer">
                        <td className="py-2 font-sans">
                          <span className="font-medium text-[var(--text-primary)]">{s.name}</span>
                          <div className="font-mono-num text-[10.5px] text-[var(--accent)]">{s.symbol}</div>
                        </td>
                        <td className="py-2 text-right">
                          <span className="font-semibold text-[var(--text-primary)]">{fmtPct(s.roic, 1)}</span>
                          <span className="ml-1.5 text-[11px] text-[var(--text-muted)]">({fmtPct(s.roicPrev, 1)})</span>
                        </td>
                        <td className="py-2 text-right text-[var(--accent)] font-medium">{fmtPct(s.incrementalRoic, 1)}</td>
                        <td className="py-2 text-right text-[var(--text-secondary)]">{fmtPct(s.reinvestmentRatePct, 1)}</td>
                        <td className="py-2 text-right text-[var(--text-secondary)]">{fmtPct(s.capexChangePct, 1, true)}</td>
                        <td className="py-2 text-right text-[var(--text-primary)]">{fmtMultiple(s.debtToEbitda, 1)}</td>
                        <td className={`py-2 text-right ${s.debtChangePct < 0 ? 'text-[var(--sig-green)]' : s.debtChangePct > 10 ? 'text-[var(--sig-warn)]' : 'text-[var(--text-secondary)]'}`}>
                          {fmtPct(s.debtChangePct, 1, true)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'distribution' && activeStock && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-5 space-y-3">
                <div className="terminal-elevated p-3">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div>
                      <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                        {activeStock.name} · 广义股东收益率分解
                      </h2>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        公式：(现金分红 + 股票回购 - 股权发行稀释) / 市值
                      </p>
                    </div>
                  </div>
                  <ShareholderYieldWaterfall stock={activeStock} height={220} />
                  <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] text-[11.5px] text-[var(--text-secondary)] space-y-1 font-mono-num">
                    <div className="flex justify-between">
                      <span>实际股份注销贡献</span>
                      <span className="text-[var(--text-primary)]">{fmtPct(activeStock.shareCancellationPct, 2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>净股本变动率</span>
                      <span className={activeStock.netShareCountChangePct < 0 ? 'text-[var(--sig-green)]' : 'text-[var(--sig-warn)]'}>
                        {fmtPct(activeStock.netShareCountChangePct, 2, true)}
                      </span>
                    </div>
                    <p className="font-sans text-[11px] text-[var(--text-muted)] pt-1">
                      注：回购额与实际注销额不重复计入广义股东收益率，避免高估净回报。
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 overflow-x-auto">
                <table className="w-full text-[12px] border-collapse">
                  <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 text-left font-medium">股票</th>
                      <th className="py-2 text-right font-medium">现金分红</th>
                      <th className="py-2 text-right font-medium">股票回购</th>
                      <th className="py-2 text-right font-medium">股权稀释</th>
                      <th className="py-2 text-right font-medium">净股本变化</th>
                      <th className="py-2 text-right font-medium">广义股东回报</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                    {[...stocks]
                      .sort((a, b) => b.shareholderYieldPct - a.shareholderYieldPct)
                      .map((s) => (
                        <tr
                          key={s.symbol}
                          onClick={() => setSelectedSymbol(s.symbol)}
                          className={`cursor-pointer ${activeStock.symbol === s.symbol ? 'bg-[var(--accent-subtle)]' : 'hover:bg-[var(--bg-hover)]'}`}
                        >
                          <td className="py-2 font-sans">
                            <span className="font-medium text-[var(--text-primary)]">{s.name}</span>
                            <span className="ml-1.5 font-mono-num text-[10.5px] text-[var(--accent)]">{s.symbol}</span>
                          </td>
                          <td className="py-2 text-right text-[var(--sig-green)]">+{fmtPct(s.dividendYieldPct, 2)}</td>
                          <td className="py-2 text-right text-[var(--text-primary)]">+{fmtPct(s.buybackYieldPct, 2)}</td>
                          <td className="py-2 text-right text-[var(--sig-red)]">-{fmtPct(s.dilutionYieldPct, 2)}</td>
                          <td className={`py-2 text-right ${s.netShareCountChangePct < 0 ? 'text-[var(--sig-green)]' : 'text-[var(--text-secondary)]'}`}>
                            {fmtPct(s.netShareCountChangePct, 2, true)}
                          </td>
                          <td className={`py-2 text-right font-semibold ${getDirectionColorClass(s.shareholderYieldPct, conv)}`}>
                            {fmtPct(s.shareholderYieldPct, 2, true)}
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
