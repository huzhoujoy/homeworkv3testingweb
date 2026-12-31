import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { dataService } from '../services/dataService';
import { useAppStore } from '../store/useAppStore';
import { EChartBox, getChartPalette } from '../components/common/EChartBox';
import { ExpectationChart } from '../components/charts/ExpectationChart';
import { ScenarioValuation } from '../components/charts/ScenarioValuation';
import { DataFreshness, TabBar, type TabOption } from '../components/common/MetricPrimitives';
import {
  fmtMarketCap,
  fmtMultiple,
  fmtNum,
  fmtPct,
  fmtPp,
  getDirectionColorClass,
} from '../utils/calculations';

type PricingTab = 'expectations' | 'institutional' | 'insider' | 'sentiment' | 'valuation';

const TABS: TabOption<PricingTab>[] = [
  { key: 'expectations', label: '市场预期' },
  { key: 'institutional', label: '机构筹码' },
  { key: 'insider', label: '内部筹码' },
  { key: 'sentiment', label: '交易情绪' },
  { key: 'valuation', label: '估值与预期差' },
];

const PRICING_STATE_META = {
  expectation_gap: { label: '潜在预期差', desc: '股价下跌 + 盈利上调', cls: 'text-[var(--sig-green)] font-semibold' },
  digest_val: { label: '盈利消化估值', desc: '股价横盘 + 盈利上调', cls: 'text-[var(--accent)] font-medium' },
  positive_res: { label: '正向共振', desc: '股价上涨 + 盈利上调', cls: 'text-[var(--text-primary)]' },
  val_risk: { label: '估值风险', desc: '股价上涨 + 盈利下调', cls: 'text-[var(--sig-warn)] font-semibold' },
  negative_res: { label: '负向共振', desc: '股价下跌 + 盈利下调', cls: 'text-[var(--sig-red)] font-semibold' },
};

export function MarketPricingPage() {
  const market = useAppStore((s) => s.market);
  const tab = useAppStore((s) => s.pricingTab);
  const setTab = useAppStore((s) => s.setPricingTab);
  const theme = useAppStore((s) => s.theme);
  const conv = useAppStore((s) => s.colorConvention);
  const openQuickDrawer = useAppStore((s) => s.openQuickDrawer);
  const openStockDetail = useAppStore((s) => s.openStockDetail);

  const stocks = useMemo(() => dataService.getStocks(market), [market]);
  const insiders = useMemo(() => dataService.getInsiderTransactions(market), [market]);

  const [focusSymbol, setFocusSymbol] = useState<string>('NVDA');
  const [instView, setInstView] = useState<'stock' | 'institution'>('stock');
  const [showRoutineInsider, setShowRoutineInsider] = useState(false);

  const focusStock = useMemo(
    () => stocks.find((s) => s.symbol === focusSymbol) ?? stocks[0],
    [stocks, focusSymbol],
  );

  // Price vs EPS Revision 4-quadrant scatter
  const scatterOption: EChartsOption = useMemo(() => {
    const p = getChartPalette(theme);
    return {
      tooltip: {
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        formatter: (params: unknown) => {
          const item = (params as { data: { name: string; symbol: string; value: [number, number]; state: string } }).data;
          return `<strong>${item.name} (${item.symbol})</strong><br/>30日EPS修正：${item.value[0] > 0 ? '+' : ''}${item.value[0].toFixed(1)}%<br/>30日股价变化：${item.value[1] > 0 ? '+' : ''}${item.value[1].toFixed(1)}%<br/>状态：${item.state}`;
        },
      },
      grid: { top: 28, left: 48, right: 24, bottom: 38 },
      xAxis: {
        type: 'value',
        name: '30日EPS修正 (%) →',
        nameLocation: 'middle',
        nameGap: 24,
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: '30日股价 (%) ↑',
        axisLine: { lineStyle: { color: p.muted } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: 11,
          data: stocks.map((s) => ({
            name: s.name,
            symbol: s.symbol,
            value: [s.epsRevision30D, s.priceChange30D],
            state: PRICING_STATE_META[s.pricingState].label,
            itemStyle: {
              color:
                s.pricingState === 'expectation_gap'
                  ? p.green
                  : s.pricingState === 'negative_res'
                    ? p.red
                    : s.pricingState === 'val_risk'
                      ? p.warn
                      : p.accent,
              opacity: s.symbol === focusStock?.symbol ? 1 : 0.82,
              borderColor: s.symbol === focusStock?.symbol ? p.text : 'transparent',
              borderWidth: s.symbol === focusStock?.symbol ? 2 : 0,
            },
            label: {
              show: s.pricingState === 'expectation_gap' || Math.abs(s.epsRevision30D) >= 7 || s.symbol === focusStock?.symbol,
              position: 'top',
              formatter: s.name,
              color: p.secondary,
              fontSize: 10,
            },
          })),
          markArea: {
            silent: true,
            label: { color: p.muted, fontSize: 11 },
            data: [
              [{ xAxis: 0, yAxis: -20, itemStyle: { color: 'rgba(50,184,144,0.06)' }, name: '潜在预期差' }, { xAxis: 14, yAxis: 0 }],
              [{ xAxis: -18, yAxis: 0, itemStyle: { color: 'rgba(215,165,74,0.05)' }, name: '估值风险' }, { xAxis: 0, yAxis: 20 }],
            ],
          },
        },
      ],
    };
  }, [stocks, theme, focusStock]);

  const institutionalFlat = useMemo(() => {
    const list: {
      institution: string;
      stockName: string;
      symbol: string;
      period: string;
      disclosedAt: string;
      lagDays: number;
      action: string;
      ownershipPct: number;
      changePct: number;
      styleTag: string;
    }[] = [];
    for (const s of stocks) {
      for (const h of s.institutionalHoldings) {
        list.push({
          institution: h.institution,
          stockName: s.name,
          symbol: s.symbol,
          period: h.period,
          disclosedAt: h.disclosedAt,
          lagDays: h.lagDays,
          action: h.action,
          ownershipPct: h.ownershipPct,
          changePct: h.changePct,
          styleTag: h.styleTag,
        });
      }
    }
    return list.sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
  }, [stocks]);

  const filteredInsiders = useMemo(
    () => (showRoutineInsider ? insiders : insiders.filter((tx) => !tx.isRoutinePlan)),
    [insiders, showRoutineInsider],
  );

  return (
    <div className="p-3 lg:p-4 space-y-3 max-w-[1680px] mx-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[19px] font-semibold text-[var(--text-primary)] tracking-tight">市场定价 Market Pricing</h1>
          <span className="text-[12px] text-[var(--text-muted)]">增量信息最密集模块 · 识别预期差、机构与内部筹码异动</span>
        </div>
        <DataFreshness updatedAt={`${dataService.lastSyncDate} ${dataService.lastSyncTime}`} />
      </div>

      <section className="terminal-panel overflow-hidden">
        <div className="px-3 pt-1 border-b border-[var(--border-subtle)]">
          <TabBar tabs={TABS} active={tab} onChange={setTab} ariaLabel="市场定价分析维度" />
        </div>

        <div className="p-3.5">
          {tab === 'expectations' && focusStock && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-7 terminal-elevated p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div>
                      <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                        {focusStock.name} ({focusStock.symbol}) · 股价与盈利预期交叉曲线
                      </h2>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        统一FY+1目标财年 · 剔除财年滚动扰动 · 起点标准化100
                      </p>
                    </div>
                    <select
                      aria-label="选择交叉曲线标的"
                      value={focusStock.symbol}
                      onChange={(e) => setFocusSymbol(e.target.value)}
                      className="px-2 py-1 text-[12px] rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] cursor-pointer"
                    >
                      {stocks.map((s) => (
                        <option key={s.symbol} value={s.symbol}>
                          {s.symbol} · {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <ExpectationChart stock={focusStock} height={295} />
                </div>

                <div className="xl:col-span-5 terminal-elevated p-3">
                  <div className="mb-1">
                    <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">价格 vs 盈利修正四象限</h2>
                    <p className="text-[11px] text-[var(--text-muted)]">点击散点可切换左侧交叉曲线（右下象限为潜在预期差）</p>
                  </div>
                  <EChartBox
                    option={scatterOption}
                    height={310}
                    onChartClick={(params) => {
                      const sym = (params as { data?: { symbol?: string } })?.data?.symbol;
                      if (sym) setFocusSymbol(sym);
                    }}
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[12.5px] border-collapse min-w-[920px]">
                  <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 text-left font-medium">股票</th>
                      <th className="py-2 text-left font-medium">状态判定</th>
                      <th className="py-2 text-right font-medium">30日股价</th>
                      <th className="py-2 text-right font-medium">30日EPS修正</th>
                      <th className="py-2 text-right font-medium">90日EPS修正</th>
                      <th className="py-2 text-right font-medium">上调比例</th>
                      <th className="py-2 text-right font-medium">分析师分歧</th>
                      <th className="py-2 text-left font-medium pl-3">管理层指引</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                    {[...stocks]
                      .sort((a, b) => b.epsRevision30D - b.priceChange30D - (a.epsRevision30D - a.priceChange30D))
                      .map((s) => {
                        const st = PRICING_STATE_META[s.pricingState];
                        return (
                          <tr
                            key={s.symbol}
                            onClick={() => setFocusSymbol(s.symbol)}
                            className={`cursor-pointer ${focusStock.symbol === s.symbol ? 'bg-[var(--accent-subtle)]' : 'hover:bg-[var(--bg-hover)]'}`}
                          >
                            <td className="py-2 font-sans">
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
                            <td className={`py-2 font-sans text-[12px] ${st.cls}`}>{st.label}</td>
                            <td className={`py-2 text-right ${getDirectionColorClass(s.priceChange30D, conv)}`}>{fmtPct(s.priceChange30D, 1, true)}</td>
                            <td className={`py-2 text-right font-semibold ${getDirectionColorClass(s.epsRevision30D, conv)}`}>{fmtPct(s.epsRevision30D, 1, true)}</td>
                            <td className={`py-2 text-right ${getDirectionColorClass(s.epsRevision90D, conv)}`}>{fmtPct(s.epsRevision90D, 1, true)}</td>
                            <td className="py-2 text-right text-[var(--text-primary)]">{s.upgradeRatioPct}%</td>
                            <td className="py-2 text-right text-[var(--text-secondary)]">{s.analystDispersionPct.toFixed(1)}%</td>
                            <td className="py-2 pl-3 font-sans text-[12px] text-[var(--text-secondary)] max-w-[260px] truncate">{s.mgmtGuidance}</td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'institutional' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-1 p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setInstView('stock')}
                    className={`px-3 py-1 text-[12px] rounded-sm cursor-pointer ${instView === 'stock' ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'}`}
                  >
                    按股票视角
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstView('institution')}
                    className={`px-3 py-1 text-[12px] rounded-sm cursor-pointer ${instView === 'institution' ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'}`}
                  >
                    按机构变动视角
                  </button>
                </div>
                <span className="text-[11.5px] text-[var(--sig-warn)]">
                  注：13F 与基金季报固定以报告期比较，美股滞后约46天、A股滞后约61天（不受1D/7D全局窗口影响）
                </span>
              </div>

              {instView === 'stock' ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-[12.5px] border-collapse">
                    <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 text-left font-medium">股票</th>
                        <th className="py-2 text-left font-medium">报告期</th>
                        <th className="py-2 text-right font-medium">当前机构持股</th>
                        <th className="py-2 text-right font-medium">上季持股</th>
                        <th className="py-2 text-right font-medium">季度变动</th>
                        <th className="py-2 text-left font-medium pl-3">机构共识</th>
                        <th className="py-2 text-left font-medium">披露滞后</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                      {[...stocks]
                        .sort((a, b) => Math.abs(b.instDeltaQtrPp) - Math.abs(a.instDeltaQtrPp))
                        .map((s) => (
                          <tr key={s.symbol} onClick={() => openQuickDrawer(s.symbol)} className="hover:bg-[var(--bg-hover)] cursor-pointer">
                            <td className="py-2 font-sans">
                              <span className="font-medium text-[var(--text-primary)]">{s.name}</span>
                              <span className="ml-1.5 font-mono-num text-[11px] text-[var(--accent)]">{s.symbol}</span>
                            </td>
                            <td className="py-2 text-[var(--text-secondary)]">2026Q3</td>
                            <td className="py-2 text-right text-[var(--text-primary)]">{fmtPct(s.instOwnershipPct, 1)}</td>
                            <td className="py-2 text-right text-[var(--text-secondary)]">{fmtPct(s.instOwnershipPrevPct, 1)}</td>
                            <td className={`py-2 text-right font-semibold ${getDirectionColorClass(s.instDeltaQtrPp, conv)}`}>
                              {fmtPp(s.instDeltaQtrPp, 1)}
                            </td>
                            <td className={`py-2 pl-3 font-sans ${s.instConsensus === '一致增持' ? 'text-[var(--sig-green)]' : s.instConsensus === '一致减持' ? 'text-[var(--sig-red)]' : 'text-[var(--text-secondary)]'}`}>
                              {s.instConsensus}
                            </td>
                            <td className="py-2 font-sans text-[11.5px] text-[var(--text-muted)]">{s.dataLagNote}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[12.5px] border-collapse">
                    <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 text-left font-medium">重点机构</th>
                        <th className="py-2 text-left font-medium">标的</th>
                        <th className="py-2 text-left font-medium">变动动作</th>
                        <th className="py-2 text-right font-medium">持股比例</th>
                        <th className="py-2 text-right font-medium">季度变化</th>
                        <th className="py-2 text-left font-medium pl-3">披露时间 (滞后)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                      {institutionalFlat.slice(0, 28).map((row, idx) => (
                        <tr key={`${row.symbol}-${row.institution}-${idx}`} onClick={() => openQuickDrawer(row.symbol)} className="hover:bg-[var(--bg-hover)] cursor-pointer">
                          <td className="py-2 font-sans text-[var(--text-primary)]">{row.institution}</td>
                          <td className="py-2 font-sans">
                            <span className="font-medium text-[var(--text-primary)]">{row.stockName}</span>
                            <span className="ml-1.5 font-mono-num text-[10.5px] text-[var(--accent)]">{row.symbol}</span>
                          </td>
                          <td className={`py-2 font-sans ${row.action === '新建仓' || row.action === '增持' ? 'text-[var(--sig-green)]' : row.action === '清仓' || row.action === '减持' ? 'text-[var(--sig-red)]' : 'text-[var(--text-secondary)]'}`}>
                            {row.action}
                          </td>
                          <td className="py-2 text-right text-[var(--text-primary)]">{row.ownershipPct.toFixed(2)}%</td>
                          <td className={`py-2 text-right font-medium ${getDirectionColorClass(row.changePct, conv)}`}>{fmtPp(row.changePct, 2)}</td>
                          <td className="py-2 pl-3 text-[11.5px] text-[var(--text-muted)]">{row.disclosedAt} (滞后{row.lagDays}天)</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'insider' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] text-[var(--text-secondary)]">
                  默认隐藏常规 10b5-1 计划交易，突出具有信息价值的主动增减持、回购与限售解禁。
                </span>
                <label className="flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showRoutineInsider}
                    onChange={(e) => setShowRoutineInsider(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>显示常规计划性交易</span>
                </label>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[12.5px] border-collapse">
                  <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 text-left font-medium">日期</th>
                      <th className="py-2 text-left font-medium">股票</th>
                      <th className="py-2 text-left font-medium">主体 / 职务</th>
                      <th className="py-2 text-left font-medium">交易类型</th>
                      <th className="py-2 text-right font-medium">规模 ($M/¥M)</th>
                      <th className="py-2 text-left font-medium pl-3">信号说明</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filteredInsiders.map((tx) => (
                      <tr
                        key={tx.id}
                        onClick={() => openQuickDrawer(tx.symbol)}
                        className={`hover:bg-[var(--bg-hover)] cursor-pointer ${tx.isAbnormal ? 'bg-[var(--sig-warn-bg)]/30' : ''} ${tx.isRoutinePlan ? 'opacity-60' : ''}`}
                      >
                        <td className="py-2 font-mono-num text-[var(--text-muted)]">{tx.date}</td>
                        <td className="py-2">
                          <span className="font-medium text-[var(--text-primary)]">{tx.stockName}</span>
                          <span className="ml-1.5 font-mono-num text-[10.5px] text-[var(--accent)]">{tx.symbol}</span>
                        </td>
                        <td className="py-2 text-[var(--text-secondary)]">{tx.role}</td>
                        <td
                          className={`py-2 font-medium ${
                            tx.txType === '主动买入' || tx.txType === '公司回购'
                              ? 'text-[var(--sig-green)]'
                              : tx.txType === '主动减持' || tx.txType === '解禁'
                                ? 'text-[var(--sig-warn)]'
                                : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {tx.txType}
                        </td>
                        <td className="py-2 text-right font-mono-num text-[var(--text-primary)]">
                          {tx.market === 'US' ? '$' : '¥'}{tx.amountM.toFixed(1)}M
                        </td>
                        <td className="py-2 pl-3 text-[12px] text-[var(--text-secondary)]">{tx.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'sentiment' && (
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px] border-collapse min-w-[920px]">
                <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 text-left font-medium">股票</th>
                    <th className="py-2 text-right font-medium">成交额倍数</th>
                    <th className="py-2 text-right font-medium">连续放量</th>
                    <th className="py-2 text-right font-medium">换手率变化</th>
                    <th className="py-2 text-right font-medium">相对行业强弱</th>
                    <th className="py-2 text-right font-medium">偏离MA20 / MA200</th>
                    <th className="py-2 text-left font-medium pl-3">异动原因</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                  {[...stocks]
                    .sort((a, b) => b.volumeRatio - a.volumeRatio)
                    .map((s) => (
                      <tr key={s.symbol} onClick={() => openQuickDrawer(s.symbol)} className="hover:bg-[var(--bg-hover)] cursor-pointer">
                        <td className="py-2 font-sans">
                          <span className="font-medium text-[var(--text-primary)]">{s.name}</span>
                          <div className="font-mono-num text-[10.5px] text-[var(--accent)]">{s.symbol}</div>
                        </td>
                        <td className={`py-2 text-right font-semibold ${s.volumeRatio >= 2.5 ? 'text-[var(--sig-warn)]' : 'text-[var(--text-primary)]'}`}>
                          {fmtMultiple(s.volumeRatio, 1)}
                        </td>
                        <td className="py-2 text-right text-[var(--text-secondary)]">
                          {s.volumeConsecutiveDays > 1 ? `${s.volumeConsecutiveDays}日` : '—'}
                        </td>
                        <td className={`py-2 text-right ${getDirectionColorClass(s.turnoverChangePct, conv)}`}>
                          {fmtPct(s.turnoverChangePct, 1, true)}
                        </td>
                        <td className={`py-2 text-right ${getDirectionColorClass(s.relStrengthSectorPct, conv)}`}>
                          {fmtPct(s.relStrengthSectorPct, 1, true)}
                        </td>
                        <td className="py-2 text-right text-[var(--text-secondary)]">
                          {fmtPct(s.ma20DiffPct, 1, true)} / {fmtPct(s.ma200DiffPct, 1, true)}
                        </td>
                        <td className={`py-2 pl-3 font-sans text-[12px] ${s.volumeReason === '原因待确认' ? 'text-[var(--sig-warn)] font-medium' : 'text-[var(--text-secondary)]'}`}>
                          {s.volumeReason}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'valuation' && focusStock && (
            <div className="space-y-4">
              <div className="terminal-elevated p-3.5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                    {focusStock.name} ({focusStock.symbol}) · 估值与终局预期差
                  </h2>
                  <select
                    aria-label="选择估值区间标的"
                    value={focusStock.symbol}
                    onChange={(e) => setFocusSymbol(e.target.value)}
                    className="px-2 py-1 text-[12px] rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] cursor-pointer"
                  >
                    {stocks.map((s) => (
                      <option key={s.symbol} value={s.symbol}>
                        {s.symbol} · {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <ScenarioValuation stock={focusStock} />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[12.5px] border-collapse min-w-[960px]">
                  <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 text-left font-medium">股票</th>
                      <th className="py-2 text-right font-medium">当前市值</th>
                      <th className="py-2 text-right font-medium">Fwd PE (分位)</th>
                      <th className="py-2 text-right font-medium">PEG</th>
                      <th className="py-2 text-right font-medium">2029 Base终局</th>
                      <th className="py-2 text-right font-medium">当前/Base兑现率</th>
                      <th className="py-2 text-right font-medium">市场隐含增速</th>
                      <th className="py-2 text-right font-medium">自身预测</th>
                      <th className="py-2 text-right font-medium">预期差</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                    {[...stocks]
                      .sort((a, b) => b.myGrowthForecastPct - b.impliedGrowthPct - (a.myGrowthForecastPct - a.impliedGrowthPct))
                      .map((s) => {
                        const spread = s.myGrowthForecastPct - s.impliedGrowthPct;
                        return (
                          <tr
                            key={s.symbol}
                            onClick={() => setFocusSymbol(s.symbol)}
                            className={`cursor-pointer ${focusStock.symbol === s.symbol ? 'bg-[var(--accent-subtle)]' : 'hover:bg-[var(--bg-hover)]'}`}
                          >
                            <td className="py-2 font-sans">
                              <span className="font-medium text-[var(--text-primary)]">{s.name}</span>
                              <span className="ml-1.5 font-mono-num text-[10.5px] text-[var(--accent)]">{s.symbol}</span>
                            </td>
                            <td className="py-2 text-right text-[var(--text-secondary)]">{fmtMarketCap(s.marketCapB, s.currency)}</td>
                            <td className="py-2 text-right text-[var(--text-primary)]">{fmtMultiple(s.forwardPE, 1)} ({s.pePercentile5Y}%)</td>
                            <td className="py-2 text-right text-[var(--text-secondary)]">{fmtNum(s.forwardPEG, 2)}</td>
                            <td className="py-2 text-right text-[var(--text-primary)]">{fmtMarketCap(s.baseTerminalCapB, s.currency)}</td>
                            <td className="py-2 text-right text-[var(--text-secondary)]">{fmtPct(s.currentVsBasePct, 1)}</td>
                            <td className="py-2 text-right text-[var(--text-secondary)]">{fmtPct(s.impliedGrowthPct, 1)}</td>
                            <td className="py-2 text-right text-[var(--text-primary)] font-medium">{fmtPct(s.myGrowthForecastPct, 1)}</td>
                            <td className={`py-2 text-right font-semibold ${getDirectionColorClass(spread, conv)}`}>
                              {fmtPp(spread, 1)}
                            </td>
                          </tr>
                        );
                      })}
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
