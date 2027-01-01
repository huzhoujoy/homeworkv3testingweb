import { Fragment, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { PortfolioConstraints, PortfolioHolding, StockRecord } from '../../types/investment';
import { useAppStore } from '../../store/useAppStore';
import { fmtPct, fmtPp, getDirectionColorClass } from '../../utils/calculations';

interface PortfolioHoldingsTableProps {
  /** 受市场筛选后的持仓行 */
  holdings: PortfolioHolding[];
  /** 全组合持仓（主题合计与上限判定按全组合口径） */
  allHoldings: PortfolioHolding[];
  stocks: StockRecord[];
  constraints: PortfolioConstraints;
}

interface ThemeGroup {
  theme: string;
  rows: PortfolioHolding[];
  /** 全组合口径的主题合计权重 */
  totalWeightPct: number;
  memberCount: number;
  overCap: boolean;
}

/** 仓位偏差迷你条：以 ±4pp 为满刻度 */
const DEVIATION_BAR_SCALE_PP = 4;

export function PortfolioHoldingsTable({
  holdings,
  allHoldings,
  stocks,
  constraints,
}: PortfolioHoldingsTableProps) {
  const openQuickDrawer = useAppStore((s) => s.openQuickDrawer);
  const openStockDetail = useAppStore((s) => s.openStockDetail);
  const conv = useAppStore((s) => s.colorConvention);

  const [collapsedThemes, setCollapsedThemes] = useState<string[]>([]);
  const toggleTheme = (theme: string) =>
    setCollapsedThemes((prev) =>
      prev.includes(theme) ? prev.filter((t) => t !== theme) : [...prev, theme],
    );

  const groups = useMemo<ThemeGroup[]>(() => {
    const visibleByTheme = new Map<string, PortfolioHolding[]>();
    for (const h of holdings) {
      const arr = visibleByTheme.get(h.theme) ?? [];
      arr.push(h);
      visibleByTheme.set(h.theme, arr);
    }

    const totalsAll = new Map<string, { sum: number; count: number }>();
    for (const h of allHoldings) {
      const t = totalsAll.get(h.theme) ?? { sum: 0, count: 0 };
      t.sum += h.currentWeightPct;
      t.count += 1;
      totalsAll.set(h.theme, t);
    }

    return Array.from(visibleByTheme.entries())
      .map(([theme, rows]) => {
        const t = totalsAll.get(theme) ?? {
          sum: rows.reduce((acc, h) => acc + h.currentWeightPct, 0),
          count: rows.length,
        };
        const totalWeightPct = Number(t.sum.toFixed(1));
        return {
          theme,
          rows: [...rows].sort((a, b) => b.currentWeightPct - a.currentWeightPct),
          totalWeightPct,
          memberCount: t.count,
          overCap: totalWeightPct > constraints.maxSingleThemePct,
        };
      })
      .sort((a, b) => b.totalWeightPct - a.totalWeightPct);
  }, [holdings, allHoldings, constraints.maxSingleThemePct]);

  const isFilteredView = holdings.length !== allHoldings.length;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-1.5">
        <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">持仓明细</h3>
      </div>

      {holdings.length === 0 ? (
        <div className="py-6 text-center text-[12px] text-[var(--text-muted)] bg-[var(--bg-elevated)]/40 rounded-md">
          当前市场暂无持仓
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px] border-collapse min-w-[1020px]">
            <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pr-3 text-left font-medium">股票 / 主题簇</th>
                <th className="py-2 px-2 text-right font-medium">当前权重</th>
                <th className="py-2 px-2 text-right font-medium">目标权重</th>
                <th className="py-2 px-2 text-right font-medium">仓位偏差</th>
                <th className="py-2 px-2 text-right font-medium">买入IRR → 当前IRR</th>
                <th className="py-2 px-2 text-right font-medium">Bear风险</th>
                <th className="py-2 px-2 text-right font-medium">vs QQQM超额</th>
                <th className="py-2 px-2 text-right font-medium" title="Half Kelly / Quarter Kelly（参考上限）">
                  凯利 ½ / ¼
                </th>
                <th className="py-2 pl-3 text-left font-medium">调仓建议</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {groups.map((group) => {
                const isCollapsed = collapsedThemes.includes(group.theme);
                const capPct = constraints.maxSingleThemePct;
                const capBarPct = Math.min(100, (group.totalWeightPct / Math.max(1, capPct)) * 100);
                const capDelta = Number((group.totalWeightPct - capPct).toFixed(1));
                const Chevron = isCollapsed ? ChevronRight : ChevronDown;

                return (
                  <Fragment key={group.theme}>
                    {/* 主题簇小计行：与数据列对齐（合计 → 上限 → 超限/结余 → 成员） */}
                    <tr className="bg-[var(--bg-elevated)]/70">
                      <td className="py-1.5 pl-1 pr-3">
                        <button
                          type="button"
                          aria-expanded={!isCollapsed}
                          onClick={() => toggleTheme(group.theme)}
                          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          <Chevron className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span>{group.theme}</span>
                        </button>
                        <span className="ml-1.5 text-[10.5px] text-[var(--text-muted)] font-mono-num whitespace-nowrap">
                          {group.memberCount} 只
                        </span>
                      </td>
                      <td
                        className={`py-1.5 px-2 text-right font-mono-num text-[12px] font-semibold whitespace-nowrap ${
                          group.overCap ? 'text-[var(--sig-red)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="text-[10px] font-normal text-[var(--text-muted)] mr-1">合计</span>
                        {group.totalWeightPct.toFixed(1)}%
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono-num text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                        上限 {capPct}%
                      </td>
                      <td className="py-1.5 px-2 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <span
                            className="relative inline-block h-1.5 w-[42px] rounded-full bg-[var(--bg-panel)] overflow-hidden shrink-0"
                            aria-hidden="true"
                          >
                            <span
                              className={`absolute left-0 top-0 bottom-0 ${
                                group.overCap ? 'bg-[var(--sig-red)]' : 'bg-[var(--accent)]/75'
                              }`}
                              style={{ width: `${capBarPct}%` }}
                            />
                          </span>
                          <span
                            className={`font-mono-num text-[11px] font-medium whitespace-nowrap w-[80px] text-right ${
                              group.overCap ? 'text-[var(--sig-red)]' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {group.overCap
                              ? `超限 +${capDelta.toFixed(1)}pp`
                              : `结余 ${Math.abs(capDelta).toFixed(1)}pp`}
                          </span>
                        </div>
                      </td>
                      <td colSpan={5} className="py-1.5 pl-3 font-sans text-[11px] text-[var(--text-muted)]">
                        成员：{group.rows.map((h) => h.symbol).join(' · ')}
                        {isFilteredView ? '（主题合计为全组合口径）' : ''}
                      </td>
                    </tr>

                    {/* 主题簇内持仓行 */}
                    {!isCollapsed &&
                      group.rows.map((h) => {
                        const st = stocks.find((s) => s.symbol === h.symbol);
                        const deviation = Number((h.currentWeightPct - h.targetWeightPct).toFixed(1));
                        const overSingleCap = h.currentWeightPct > constraints.maxSingleStockPct;
                        const devW = Math.min(1, Math.abs(deviation) / DEVIATION_BAR_SCALE_PP) * 50;
                        const devColorClass =
                          deviation >= 1
                            ? 'text-[var(--sig-red)] font-semibold'
                            : deviation <= -1
                              ? 'text-[var(--sig-warn)] font-semibold'
                              : 'text-[var(--text-secondary)]';

                        return (
                          <tr
                            key={h.symbol}
                            onClick={() => openQuickDrawer(h.symbol)}
                            className={`hover:bg-[var(--bg-hover)] cursor-pointer ${
                              overSingleCap ? 'bg-[var(--sig-red-bg)]/25' : ''
                            }`}
                          >
                            <td className="py-2 pr-3 font-sans">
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
                            <td
                              className={`py-2 px-2 text-right font-semibold ${
                                overSingleCap ? 'text-[var(--sig-red)]' : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {fmtPct(h.currentWeightPct, 1)}
                            </td>
                            <td className="py-2 px-2 text-right text-[var(--accent)] font-medium">
                              {fmtPct(h.targetWeightPct, 1)}
                            </td>
                            <td className="py-2 px-2 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <span
                                  className="relative inline-block h-1.5 w-[42px] rounded-full bg-[var(--bg-panel)] overflow-hidden shrink-0"
                                  aria-hidden="true"
                                >
                                  <span className="absolute left-1/2 top-0 bottom-0 w-[1px] -translate-x-1/2 bg-[var(--border-strong)]" />
                                  <span
                                    className={`absolute top-0 bottom-0 ${
                                      deviation >= 0 ? 'bg-[var(--sig-red)]' : 'bg-[var(--sig-warn)]'
                                    }`}
                                    style={
                                      deviation >= 0
                                        ? { left: '50%', width: `${devW}%` }
                                        : { right: '50%', width: `${devW}%` }
                                    }
                                  />
                                </span>
                                <span className={`font-mono-num w-[48px] text-right ${devColorClass}`}>
                                  {fmtPp(deviation, 1)}
                                </span>
                              </div>
                            </td>
                            <td className="py-2 px-2 text-right whitespace-nowrap">
                              <span className="text-[var(--text-muted)]">{fmtPct(h.buyTimeIRR, 1)} → </span>
                              <span className="font-semibold text-[var(--text-primary)]">
                                {fmtPct(h.currentIRR, 1)}
                              </span>
                              <span
                                className={`ml-1 text-[10.5px] ${getDirectionColorClass(h.irrChangePp, conv)}`}
                              >
                                ({fmtPp(h.irrChangePp, 1)})
                              </span>
                            </td>
                            <td className={`py-2 px-2 text-right ${getDirectionColorClass(h.bearRiskPct, conv)}`}>
                              {fmtPct(h.bearRiskPct, 1, true)}
                            </td>
                            <td
                              className={`py-2 px-2 text-right font-medium ${getDirectionColorClass(
                                h.excessReturnVsQQQM,
                                conv,
                              )}`}
                            >
                              {fmtPp(h.excessReturnVsQQQM, 1)}
                            </td>
                            <td
                              className="py-2 px-2 text-right whitespace-nowrap text-[var(--text-secondary)]"
                              title={`Full Kelly ${h.kellyFullPct.toFixed(1)}% · Half ${h.kellyHalfPct.toFixed(
                                1,
                              )}% · Quarter ${h.kellyQuarterPct.toFixed(1)}% · 相关性调整后 ${
                                h.corrAdjustedPct
                              }%（= 目标权重）`}
                            >
                              {fmtPct(h.kellyHalfPct, 1)}
                              <span className="text-[var(--text-muted)]"> / </span>
                              {fmtPct(h.kellyQuarterPct, 1)}
                            </td>
                            <td className="py-2 pl-3 font-sans text-[12px] text-[var(--text-secondary)] max-w-[230px]">
                              {h.actionNote}
                            </td>
                          </tr>
                        );
                      })}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

    </div>
  );
}
