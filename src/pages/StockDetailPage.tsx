import { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  GitCompare,
  Star,
} from 'lucide-react';
import { dataService } from '../services/dataService';
import { useAppStore } from '../store/useAppStore';
import { ExpectationChart } from '../components/charts/ExpectationChart';
import { GrowthCurveChart } from '../components/charts/GrowthCurveChart';
import { ShareholderYieldWaterfall } from '../components/charts/ShareholderYieldWaterfall';
import { ScenarioValuation } from '../components/charts/ScenarioValuation';
import { EventTimeline } from '../components/common/EventTimeline';
import { DataFreshness } from '../components/common/MetricPrimitives';
import {
  fmtMarketCap,
  fmtMultiple,
  fmtNum,
  fmtPct,
  fmtPp,
  fmtPrice,
  getDirectionColorClass,
} from '../utils/calculations';

export function StockDetailPage() {
  const symbol = useAppStore((s) => s.selectedStockSymbol) ?? 'NVDA';
  const goBackFromDetail = useAppStore((s) => s.goBackFromDetail);
  const openAttribution = useAppStore((s) => s.openAttribution);
  const watchlist = useAppStore((s) => s.watchlist);
  const toggleWatchlist = useAppStore((s) => s.toggleWatchlist);
  const compareList = useAppStore((s) => s.compareList);
  const toggleCompare = useAppStore((s) => s.toggleCompare);
  const conv = useAppStore((s) => s.colorConvention);

  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

  const stock = dataService.getStockBySymbol(symbol);
  if (!stock) {
    return (
      <div className="p-6 text-center text-[var(--text-secondary)]">
        未找到股票代码：{symbol}
      </div>
    );
  }

  const isWatched = watchlist.includes(stock.symbol);
  const isCompared = compareList.includes(stock.symbol);
  const delta30D = Number((stock.expectedIRR - stock.prevIRR30D).toFixed(1));

  const toggleResearch = (k: string) =>
    setExpandedKeys((prev) => ({ ...prev, [k]: !prev[k] }));

  const deepSections: { key: string; title: string; content: string }[] = [
    { key: 'businessModel', title: '商业模式与护城河', content: stock.deepResearch.businessModel },
    { key: 'tamSamSom', title: 'TAM / SAM / SOM 空间测算', content: stock.deepResearch.tamSamSom },
    { key: 'marketShare', title: '市场份额与行业地位', content: stock.deepResearch.marketShare },
    { key: 'customersOrders', title: '核心客户与订单验证', content: stock.deepResearch.customersOrders },
    { key: 'capacityCheck', title: '产能与供给侧验证', content: stock.deepResearch.capacityCheck },
    { key: 'financialSummary', title: '财务三表核心质量摘要', content: stock.deepResearch.financialSummary },
    { key: 'mgmtAssessment', title: '管理层执行与资本配置评价', content: stock.deepResearch.mgmtAssessment },
    { key: 'techRisks', title: '技术替代与竞争格局风险', content: stock.deepResearch.techRisks },
    { key: 'valuationSummary', title: '完整估值报告与隐含假设', content: stock.deepResearch.valuationSummary },
    { key: 'bearRebuttal', title: '投资风险反驳与证伪触发器', content: stock.deepResearch.bearRebuttal },
    { key: 'irrMathNote', title: 'IRR 计算明细', content: stock.deepResearch.irrMathNote },
    { key: 'kellyMathNote', title: 'Kelly 仓位计算明细', content: stock.deepResearch.kellyMathNote },
  ];

  const matrixGroups = [
    {
      title: '经营质量',
      items: [
        { label: 'ROE', val: fmtPct(stock.roe, 1), delta: stock.roe - stock.roePrev, sub: fmtPp(stock.roe - stock.roePrev, 1) },
        { label: 'ROIC', val: fmtPct(stock.roic, 1), delta: stock.roic - stock.roicPrev, sub: fmtPp(stock.roic - stock.roicPrev, 1) },
        { label: '毛利率', val: fmtPct(stock.grossMargin, 1), delta: stock.grossMargin - stock.grossMarginPrev, sub: fmtPp(stock.grossMargin - stock.grossMarginPrev, 1) },
        { label: '净利率', val: fmtPct(stock.netMargin, 1), delta: stock.netMargin - stock.netMarginPrev, sub: fmtPp(stock.netMargin - stock.netMarginPrev, 1) },
      ],
    },
    {
      title: '盈利增长',
      items: [
        { label: '营收增速', val: fmtPct(stock.revGrowthCurr, 1), delta: 0, sub: `明 ${fmtPct(stock.nextYrRevGrowth, 1)}` },
        { label: '利润增速', val: fmtPct(stock.niGrowthCurr, 1), delta: 0, sub: `前 ${fmtPct(stock.niGrowthPrev, 0)}` },
        { label: '3Y CAGR', val: fmtPct(stock.cagr3Y, 1), delta: stock.forecastDiffPp, sub: `预期差 ${fmtPp(stock.forecastDiffPp, 1)}` },
        { label: '预测差异', val: fmtPp(stock.forecastDiffPp, 1), delta: 0, sub: `一致 ${fmtPct(stock.consensusNiGrowth, 1)}` },
      ],
    },
    {
      title: '市场定价',
      items: [
        { label: 'Forward PE', val: fmtMultiple(stock.forwardPE, 1), delta: 0, sub: `分位 ${stock.pePercentile5Y}%` },
        { label: 'Forward PEG', val: fmtNum(stock.forwardPEG, 2), delta: stock.forwardPEG !== null && stock.forwardPEGPrev !== null ? stock.forwardPEGPrev - stock.forwardPEG : null, sub: stock.forwardPEGPrev !== null ? `自 ${stock.forwardPEGPrev.toFixed(2)}` : '—' },
        { label: '30日EPS修正', val: fmtPct(stock.epsRevision30D, 1, true), delta: stock.epsRevision30D, sub: `上调 ${stock.upgradeRatioPct}%` },
        { label: '成交异常', val: fmtMultiple(stock.volumeRatio, 1), delta: 0, sub: stock.volumeRatio >= 2 ? `连放${stock.volumeConsecutiveDays}日` : '常态' },
      ],
    },
    {
      title: '股东回报',
      items: [
        { label: 'FCF Yield', val: fmtPct(stock.fcfYieldPct, 1), delta: stock.fcfYieldPct - stock.fcfYieldPrevPct, sub: fmtPp(stock.fcfYieldPct - stock.fcfYieldPrevPct, 1) },
        { label: '股息率', val: fmtPct(stock.dividendYieldPct, 2), delta: 0, sub: `OCF/NI ${stock.ocfToNi.toFixed(2)}x` },
        { label: '净回购率', val: fmtPct(stock.buybackYieldPct - stock.dilutionYieldPct, 2, true), delta: 0, sub: `稀释 ${fmtPct(stock.dilutionYieldPct, 1)}` },
        { label: '广义股东回报', val: fmtPct(stock.shareholderYieldPct, 2), delta: stock.shareholderYieldPct - stock.shareholderYieldPrevPct, sub: `自 ${fmtPct(stock.shareholderYieldPrevPct, 2)}` },
      ],
    },
  ];

  return (
    <div className="p-3 lg:p-4 space-y-3 max-w-[1680px] mx-auto">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={goBackFromDetail}
            className="flex items-center gap-1 px-2 py-1 text-[12px] rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>返回列表</span>
          </button>
          <span className="font-mono-num text-[14px] font-semibold text-[var(--accent)]">{stock.symbol}</span>
          <h1 className="text-[19px] font-bold text-[var(--text-primary)] truncate">{stock.name}</h1>
          <span className="hidden sm:inline text-[12px] text-[var(--text-muted)]">
            {stock.market === 'US' ? '美股' : 'A股'} · {stock.exchange} · {stock.sector} · {stock.theme}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <DataFreshness updatedAt={stock.valuationUpdatedAt} lagNote={stock.dataLagNote} />
          <button
            type="button"
            onClick={() => toggleWatchlist(stock.symbol)}
            className={`flex items-center gap-1 px-2.5 py-1 text-[12px] rounded border cursor-pointer ${
              isWatched
                ? 'border-[var(--sig-warn)] text-[var(--sig-warn)] bg-[var(--sig-warn-bg)]'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Star className="w-3.5 h-3.5" fill={isWatched ? 'currentColor' : 'none'} />
            <span>{isWatched ? '已自选' : '自选'}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(stock.symbol)}
            className={`flex items-center gap-1 px-2.5 py-1 text-[12px] rounded border cursor-pointer ${
              isCompared
                ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-subtle)]'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>{isCompared ? '对比中' : '对比'}</span>
          </button>
        </div>
      </div>

      {/* First-Screen Investment Conclusion Bar */}
      <section aria-label="核心投资结论" className="terminal-panel px-4 py-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-x-4 gap-y-3 items-end">
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">当前价格</div>
            <div className="font-mono-num text-[20px] font-bold text-[var(--text-primary)] leading-tight">
              {fmtPrice(stock.price, stock.currency)}
            </div>
            <div className={`font-mono-num text-[11px] ${getDirectionColorClass(stock.priceChange1D, conv)}`}>
              1D {fmtPct(stock.priceChange1D, 1, true)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">当前市值</div>
            <div className="font-mono-num text-[18px] font-semibold text-[var(--text-primary)] leading-tight">
              {fmtMarketCap(stock.marketCapB, stock.currency)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] truncate">{stock.archetype}</div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">Expected IRR</div>
            <div className="font-mono-num text-[22px] font-bold text-[var(--accent)] leading-tight">
              {fmtPct(stock.expectedIRR, 1)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] font-mono-num">
              现金流 {fmtPct(stock.cashFlowIRR, 1)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">30日 IRR 变化</div>
            <button
              type="button"
              onClick={() => openAttribution(stock.symbol)}
              className={`font-mono-num text-[18px] font-semibold leading-tight hover:underline cursor-pointer ${getDirectionColorClass(delta30D, conv)}`}
            >
              {fmtPp(delta30D, 1)}
            </button>
            <div className="text-[11px] text-[var(--text-muted)] font-mono-num">
              自 {fmtPct(stock.prevIRR30D, 1)} · 归因
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">Base IRR</div>
            <div className="font-mono-num text-[17px] font-semibold text-[var(--text-primary)] leading-tight">
              {fmtPct(stock.baseIRR, 1)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] font-mono-num">Bull {fmtPct(stock.bullIRR, 1)}</div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">Bear IRR</div>
            <div className={`font-mono-num text-[17px] font-semibold leading-tight ${getDirectionColorClass(stock.bearIRR, conv)}`}>
              {fmtPct(stock.bearIRR, 1, true)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] font-mono-num">下行 {fmtPct(stock.bearDownsidePct, 0)}</div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">建议仓位</div>
            <div className="font-mono-num text-[19px] font-bold text-[var(--text-primary)] leading-tight">
              {fmtPct(stock.suggestedWeightPct, 1)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">Kelly风险调整</div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">当前持仓</div>
            <div
              className={`font-mono-num text-[19px] font-semibold leading-tight ${
                stock.currentWeightPct > 15 ? 'text-[var(--sig-red)]' : 'text-[var(--text-primary)]'
              }`}
            >
              {fmtPct(stock.currentWeightPct, 1)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {stock.currentWeightPct > 15 ? '超过15%上限' : stock.watchState}
            </div>
          </div>
        </div>
        <div className="mt-2.5 pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="text-[var(--text-primary)]">
            <strong className="text-[var(--text-muted)] font-normal">最新判断：</strong>
            {stock.coreChangeHeadline} — {stock.coreChangeDetail}
          </span>
          <span className="text-[11.5px] text-[var(--sig-warn)] shrink-0">核心风险：{stock.keyRisk}</span>
        </div>
      </section>

      {/* Primary Above-the-Fold Grid: Expectation Crossover Chart (Primary) + 4-Domain Quality Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* Dominant Chart: Price vs Earnings Expectation Crossover */}
        <section aria-label="股价与盈利预期交叉曲线" className="terminal-panel p-3.5 xl:col-span-7 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
            <div>
              <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">股价与盈利预期交叉曲线</h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                标准化指数（基期=100）· 统一目标财年FY+1 · 区分盈利预测修正与估值重估
              </p>
            </div>
            <span className="font-mono-num text-[11.5px] text-[var(--text-secondary)]">
              当前状态：
              <strong className="text-[var(--accent)]">
                {stock.pricingState === 'expectation_gap'
                  ? '潜在预期差'
                  : stock.pricingState === 'digest_val'
                    ? '盈利消化估值'
                    : stock.pricingState === 'positive_res'
                      ? '正向共振'
                      : stock.pricingState === 'val_risk'
                        ? '估值风险'
                        : '负向共振'}
              </strong>
            </span>
          </div>
          <ExpectationChart stock={stock} height={315} />
        </section>

        {/* Compact 4-Domain Core Financial Matrix */}
        <section aria-label="核心财务指标矩阵" className="terminal-panel p-3.5 xl:col-span-5 grid grid-cols-2 gap-3">
          {matrixGroups.map((grp) => (
            <div key={grp.title} className="space-y-1.5">
              <div className="text-[11.5px] font-semibold text-[var(--text-secondary)] pb-1 border-b border-[var(--border-subtle)]">
                {grp.title}
              </div>
              <div className="space-y-2">
                {grp.items.map((item) => (
                  <div key={item.label} className="flex items-baseline justify-between gap-2">
                    <span className="text-[11.5px] text-[var(--text-muted)]">{item.label}</span>
                    <div className="text-right font-mono-num leading-tight">
                      <div className="text-[13px] font-medium text-[var(--text-primary)]">{item.val}</div>
                      <div
                        className={`text-[10.5px] ${
                          item.delta !== null && item.delta !== 0
                            ? getDirectionColorClass(item.delta, conv)
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {item.sub}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>

      {/* Secondary Charts Grid: Growth Curve + Shareholder Return + 3-Scenario Valuation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <section className="terminal-panel p-3.5 lg:col-span-4">
          <div className="mb-2">
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">历史与未来增长曲线</h2>
            <p className="text-[11px] text-[var(--text-muted)]">实线为历史实际值，虚线与淡底区间为预测值</p>
          </div>
          <GrowthCurveChart stock={stock} height={225} />
        </section>

        <section className="terminal-panel p-3.5 lg:col-span-4">
          <div className="mb-2">
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">股东回报结构分解</h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              (分红 + 回购 - 稀释) / 市值 · 净股本变化 {fmtPct(stock.netShareCountChangePct, 2, true)}
            </p>
          </div>
          <ShareholderYieldWaterfall stock={stock} height={200} />
          <div className="flex justify-between text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)] font-mono-num">
            <span>自由现金流 {stock.currency === 'USD' ? '$' : '¥'}{stock.fcfB.toFixed(1)}B</span>
            <span>注销比例 {fmtPct(stock.shareCancellationPct, 2)}</span>
          </div>
        </section>

        <section className="terminal-panel p-3.5 lg:col-span-4">
          <div className="mb-2">
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">三情景终局估值</h2>
            <p className="text-[11px] text-[var(--text-muted)]">对比 Bear / Base / Bull 终局市值与对应年化 IRR</p>
          </div>
          <ScenarioValuation stock={stock} compact />
        </section>
      </div>

      {/* Incremental Event Timeline + Institutional / Insider Flow */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <section className="terminal-panel p-3.5 lg:col-span-7 max-h-[380px] flex flex-col">
          <div className="flex items-center justify-between mb-2 shrink-0">
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">增量事件时间线</h2>
            <span className="text-[11px] text-[var(--text-muted)]">按时间倒序整合新闻、修正、13F、内部人与异常放量</span>
          </div>
          <EventTimeline events={stock.events} hideStockLink />
        </section>

        <section className="terminal-panel p-3.5 lg:col-span-5 space-y-3 max-h-[380px] overflow-y-auto">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">机构筹码 ({stock.institutionalHoldings[0]?.period ?? '2026Q3'})</h2>
              <span className="text-[10.5px] text-[var(--sig-warn)]">{stock.dataLagNote}</span>
            </div>
            <table className="w-full text-[11.5px] border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-1 text-left font-normal">机构名称</th>
                  <th className="py-1 text-left font-normal">动作</th>
                  <th className="py-1 text-right font-normal">持股比例</th>
                  <th className="py-1 text-right font-normal">变动</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                {stock.institutionalHoldings.map((h) => (
                  <tr key={h.institution}>
                    <td className="py-1.5 font-sans text-[var(--text-primary)]">{h.institution}</td>
                    <td className="py-1.5 font-sans text-[var(--text-secondary)]">{h.action}</td>
                    <td className="py-1.5 text-right text-[var(--text-primary)]">{h.ownershipPct.toFixed(2)}%</td>
                    <td className={`py-1.5 text-right ${getDirectionColorClass(h.changePct, conv)}`}>
                      {fmtPp(h.changePct, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <h2 className="text-[13px] font-semibold text-[var(--text-primary)] mb-1.5">内部筹码与回购/解禁</h2>
            <div className="divide-y divide-[var(--border-subtle)] text-[11.5px]">
              {stock.insiderTransactions.map((tx) => (
                <div key={tx.id} className="py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-medium ${tx.isAbnormal ? 'text-[var(--sig-warn)]' : 'text-[var(--text-primary)]'}`}>
                      {tx.txType} · {tx.role}
                    </span>
                    <span className="font-mono-num text-[var(--text-muted)]">{tx.date}</span>
                  </div>
                  <p className="text-[var(--text-secondary)] mt-0.5">{tx.note}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Collapsible Deep Research Dossier (L3) */}
      <section aria-label="深度研究档案" className="terminal-panel p-3.5">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">深度研究 L3（默认折叠，按需展开）</h2>
            <p className="text-[11px] text-[var(--text-muted)]">商业模式、订单验证、完整估值报告、反驳证据与 Kelly 计算明细</p>
          </div>
          <button
            type="button"
            onClick={() => {
              const allOpen = deepSections.every((s) => expandedKeys[s.key]);
              const next: Record<string, boolean> = {};
              for (const s of deepSections) next[s.key] = !allOpen;
              setExpandedKeys(next);
            }}
            className="text-[11.5px] text-[var(--accent)] hover:underline cursor-pointer"
          >
            {deepSections.every((s) => expandedKeys[s.key]) ? '全部折叠' : '全部展开'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {deepSections.map((sec) => {
            const open = Boolean(expandedKeys[sec.key]);
            return (
              <div key={sec.key} className="border border-[var(--border-subtle)] rounded bg-[var(--bg-elevated)]/50">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => toggleResearch(sec.key)}
                  className="w-full px-3 py-2 flex items-center justify-between text-left text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <span>{sec.title}</span>
                  {open ? <ChevronDown className="w-3.5 h-3.5 text-[var(--accent)]" /> : <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
                </button>
                {open && (
                  <div className="px-3 pb-2.5 pt-1 text-[12px] text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-subtle)]">
                    {sec.content}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
