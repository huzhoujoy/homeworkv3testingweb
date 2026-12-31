import { useAppStore } from '../../store/useAppStore';
import type { StockRecord } from '../../types/investment';
import { fmtMarketCap, fmtPct, getDirectionColorClass } from '../../utils/calculations';

interface ScenarioValuationProps {
  stock: StockRecord;
  compact?: boolean;
}

export function ScenarioValuation({ stock, compact = false }: ScenarioValuationProps) {
  const conv = useAppStore((s) => s.colorConvention);
  const curr = stock.currency;
  const maxVal = Math.max(stock.bullTerminalCapB, stock.marketCapB) * 1.08;
  const minVal = Math.min(stock.bearTerminalCapB, stock.marketCapB) * 0.85;
  const span = Math.max(1, maxVal - minVal);
  const pctPos = (v: number) => `${Math.max(0, Math.min(100, ((v - minVal) / span) * 100)).toFixed(1)}%`;

  return (
    <div className="space-y-3">
      {/* Horizontal Valuation Range Strip */}
      <div>
        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] mb-1.5">
          <span className="whitespace-nowrap">
            {stock.terminalYear}终局区间（折现率 {stock.discountRatePct}%）
          </span>
          <span className="font-mono-num whitespace-nowrap shrink-0">
            当前/Base <strong className="text-[var(--text-primary)]">{fmtPct(stock.currentVsBasePct, 1)}</strong>
          </span>
        </div>

        <div className="relative h-9 bg-[var(--bg-elevated)] rounded border border-[var(--border-subtle)] px-3 flex items-center">
          {/* Range track between Bear and Bull */}
          <div
            className="absolute h-2 rounded-sm bg-[var(--accent-subtle)] border border-[var(--accent)]/40"
            style={{
              left: pctPos(stock.bearTerminalCapB),
              right: `${(100 - parseFloat(pctPos(stock.bullTerminalCapB))).toFixed(1)}%`,
            }}
          />
          {/* Base marker */}
          <div
            className="absolute top-1.5 bottom-1.5 w-[2px] bg-[var(--text-secondary)]"
            style={{ left: pctPos(stock.baseTerminalCapB) }}
            title={`Base终局: ${fmtMarketCap(stock.baseTerminalCapB, curr)}`}
          />
          {/* Expected marker */}
          <div
            className="absolute top-1 bottom-1 w-[2px] bg-[var(--accent)]"
            style={{ left: pctPos(stock.expectedTerminalCapB) }}
            title={`概率加权期望终局: ${fmtMarketCap(stock.expectedTerminalCapB, curr)}`}
          />
          {/* Current Market Cap marker */}
          <div
            className="absolute w-3 h-3 rounded-full bg-[var(--sig-warn)] border-2 border-[var(--bg-panel)] -translate-x-1/2 z-10"
            style={{ left: pctPos(stock.marketCapB) }}
            title={`当前市值: ${fmtMarketCap(stock.marketCapB, curr)}`}
          />
        </div>

        <div className="grid grid-cols-4 gap-2 mt-1.5 text-[11px] font-mono-num">
          <div>
            <span className="text-[var(--text-muted)]">Bear </span>
            <span className="text-[var(--text-primary)]">{fmtMarketCap(stock.bearTerminalCapB, curr)}</span>
          </div>
          <div>
            <span className="text-[var(--text-muted)]">当前 </span>
            <span className="text-[var(--sig-warn)] font-medium">{fmtMarketCap(stock.marketCapB, curr)}</span>
          </div>
          <div className="text-right">
            <span className="text-[var(--text-muted)]">Base </span>
            <span className="text-[var(--text-primary)]">{fmtMarketCap(stock.baseTerminalCapB, curr)}</span>
          </div>
          <div className="text-right">
            <span className="text-[var(--text-muted)]">Bull </span>
            <span className="text-[var(--text-primary)]">{fmtMarketCap(stock.bullTerminalCapB, curr)}</span>
          </div>
        </div>
      </div>

      {/* 3-Scenario Comparison Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-[12px] border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] text-[11px]">
              <th className="py-1.5 text-left font-medium">情景</th>
              <th className="py-1.5 text-right font-medium">收入增速</th>
              <th className="py-1.5 text-right font-medium">终局净利率</th>
              <th className="py-1.5 text-right font-medium">终局PE</th>
              {!compact && <th className="py-1.5 text-right font-medium">终局市值</th>}
              {!compact && <th className="py-1.5 text-right font-medium">现值折现</th>}
              <th className="py-1.5 text-right font-medium">概率</th>
              <th className="py-1.5 text-right font-medium">年化IRR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
            {stock.scenarios.map((sc) => (
              <tr key={sc.name} className="hover:bg-[var(--bg-hover)]/60">
                <td className="py-1.5 text-left font-sans font-medium text-[var(--text-primary)]">{sc.name}</td>
                <td className="py-1.5 text-right text-[var(--text-secondary)]">{fmtPct(sc.revenueGrowth, 1)}</td>
                <td className="py-1.5 text-right text-[var(--text-secondary)]">{fmtPct(sc.terminalMargin, 1)}</td>
                <td className="py-1.5 text-right text-[var(--text-secondary)]">{sc.terminalPE.toFixed(1)}x</td>
                {!compact && (
                  <td className="py-1.5 text-right text-[var(--text-primary)]">{fmtMarketCap(sc.terminalMarketCap, curr)}</td>
                )}
                {!compact && (
                  <td className="py-1.5 text-right text-[var(--text-secondary)]">{fmtMarketCap(sc.discountedValue, curr)}</td>
                )}
                <td className="py-1.5 text-right text-[var(--text-muted)]">{(sc.probability * 100).toFixed(0)}%</td>
                <td className={`py-1.5 text-right font-semibold ${getDirectionColorClass(sc.annualIRR, conv)}`}>
                  {fmtPct(sc.annualIRR, 1, true)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-3 font-mono-num">
          <span>概率加权IRR: <strong className="text-[var(--accent)]">{fmtPct(stock.expectedIRR, 1)}</strong></span>
          <span>现金流IRR: <strong className="text-[var(--text-primary)]">{fmtPct(stock.cashFlowIRR, 1)}</strong></span>
        </div>
        <div className="font-mono-num">
          隐含增长 {fmtPct(stock.impliedGrowthPct, 1)} vs 自身预测 {fmtPct(stock.myGrowthForecastPct, 1)}
        </div>
      </div>
    </div>
  );
}
