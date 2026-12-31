import { X, Trash2 } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import {
  fmtMarketCap,
  fmtMultiple,
  fmtNum,
  fmtPct,
  fmtPp,
  fmtPrice,
  getDirectionColorClass,
} from '../../utils/calculations';

export function CompareDrawer() {
  const open = useAppStore((s) => s.compareDrawerOpen);
  const setOpen = useAppStore((s) => s.setCompareDrawerOpen);
  const compareList = useAppStore((s) => s.compareList);
  const toggleCompare = useAppStore((s) => s.toggleCompare);
  const clearCompare = useAppStore((s) => s.clearCompare);
  const openStockDetail = useAppStore((s) => s.openStockDetail);
  const conv = useAppStore((s) => s.colorConvention);

  if (!open) return null;

  const stocks = compareList
    .map((sym) => dataService.getStockBySymbol(sym))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const rows: { label: string; render: (s: (typeof stocks)[number]) => string; colorFn?: (s: (typeof stocks)[number]) => string }[] = [
    { label: '当前价格', render: (s) => fmtPrice(s.price, s.currency) },
    { label: '当前市值', render: (s) => fmtMarketCap(s.marketCapB, s.currency) },
    { label: 'Expected IRR', render: (s) => fmtPct(s.expectedIRR, 1), colorFn: () => 'text-[var(--accent)] font-semibold' },
    {
      label: '30日 ΔIRR',
      render: (s) => fmtPp(s.expectedIRR - s.prevIRR30D, 1),
      colorFn: (s) => getDirectionColorClass(s.expectedIRR - s.prevIRR30D, conv),
    },
    { label: 'Bear / Bull IRR', render: (s) => `${fmtPct(s.bearIRR, 0)} / ${fmtPct(s.bullIRR, 0)}` },
    { label: '建议仓位', render: (s) => fmtPct(s.suggestedWeightPct, 1) },
    { label: 'ROIC (前期)', render: (s) => `${fmtPct(s.roic, 1)} (${fmtPct(s.roicPrev, 1)})` },
    { label: '3Y利润CAGR', render: (s) => fmtPct(s.cagr3Y, 1) },
    { label: 'Forward PE (分位)', render: (s) => `${fmtMultiple(s.forwardPE, 1)} (${s.pePercentile5Y}%)` },
    { label: 'Forward PEG', render: (s) => fmtNum(s.forwardPEG, 2) },
    {
      label: '30日EPS修正',
      render: (s) => fmtPct(s.epsRevision30D, 1, true),
      colorFn: (s) => getDirectionColorClass(s.epsRevision30D, conv),
    },
    { label: '净股东收益率', render: (s) => fmtPct(s.shareholderYieldPct, 2) },
    { label: 'FCF Yield', render: (s) => fmtPct(s.fcfYieldPct, 1) },
    { label: '成交异常倍数', render: (s) => fmtMultiple(s.volumeRatio, 1) },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onClick={() => setOpen(false)}>
      <div
        role="dialog"
        aria-label="多股横向比较"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[920px] max-h-[85vh] terminal-elevated flex flex-col overflow-hidden"
        style={{ boxShadow: 'var(--shadow-popover)' }}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">标的横向对比（最多4只）</h2>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">{stocks.length} / 4</span>
          </div>
          <div className="flex items-center gap-2">
            {stocks.length > 0 && (
              <button
                type="button"
                onClick={clearCompare}
                className="flex items-center gap-1 px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--sig-red)] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                清空
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="关闭对比窗口"
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {stocks.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-[var(--text-muted)]">
              暂无对比标的，可在任意表格点击股票打开抽屉后「加入对比」。
            </div>
          ) : (
            <table className="w-full text-[12.5px] border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-strong)]">
                  <th className="py-2 pr-3 text-left text-[11px] text-[var(--text-muted)] w-[140px]">指标</th>
                  {stocks.map((s) => (
                    <th key={s.symbol} className="py-2 px-3 text-right align-top">
                      <div className="flex flex-col items-end gap-0.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              openStockDetail(s.symbol);
                            }}
                            className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            {s.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCompare(s.symbol)}
                            aria-label={`移除 ${s.name}`}
                            className="text-[var(--text-muted)] hover:text-[var(--sig-red)] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="font-mono-num text-[11px] text-[var(--accent)]">{s.symbol}</span>
                        <span className="text-[10px] font-normal text-[var(--text-muted)]">{s.sector}</span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((r) => (
                  <tr key={r.label} className="hover:bg-[var(--bg-hover)]/50">
                    <td className="py-2 pr-3 text-[var(--text-secondary)]">{r.label}</td>
                    {stocks.map((s) => (
                      <td
                        key={s.symbol}
                        className={`py-2 px-3 text-right font-mono-num ${r.colorFn ? r.colorFn(s) : 'text-[var(--text-primary)]'}`}
                      >
                        {r.render(s)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
