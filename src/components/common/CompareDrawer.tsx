import { useMemo, useRef, useState } from 'react';
import { X, Trash2, Plus, Search } from 'lucide-react';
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

  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const allStocks = useMemo(() => dataService.getStocks('ALL'), []);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allStocks
      .filter((s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q))
      .sort((a, b) => {
        const aExact = a.symbol.toLowerCase() === q ? 0 : 1;
        const bExact = b.symbol.toLowerCase() === q ? 0 : 1;
        return aExact - bExact;
      })
      .slice(0, 8);
  }, [allStocks, query]);

  const isFull = compareList.length >= 4;

  if (!open) return null;

  const addSymbol = (symbol: string) => {
    if (compareList.includes(symbol) || compareList.length >= 4) return;
    toggleCompare(symbol);
    setQuery('');
    setFocused(false);
    inputRef.current?.blur();
  };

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

        {/* 搜索代码 / 名称加入对比 */}
        <div className="relative px-4 py-2.5 border-b border-[var(--border-subtle)]">
          <div
            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border bg-[var(--bg-panel)] transition-colors ${
              focused ? 'border-[var(--accent)]' : 'border-[var(--border-subtle)]'
            }`}
          >
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 120)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && suggestions.length > 0) {
                  const first = suggestions.find((s) => !compareList.includes(s.symbol));
                  if (first) addSymbol(first.symbol);
                }
                if (e.key === 'Escape') setFocused(false);
              }}
              disabled={isFull}
              placeholder={isFull ? '已达 4 只上限，移除后才可继续添加' : '搜索代码或名称加入对比（如 NVDA / 英伟达）'}
              aria-label="搜索代码或名称加入对比"
              className="flex-1 bg-transparent outline-none text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:cursor-not-allowed"
            />
          </div>

          {focused && query.trim() && (
            <div
              role="listbox"
              aria-label="匹配标的"
              className="absolute left-4 right-4 mt-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] z-10 overflow-hidden"
              style={{ boxShadow: 'var(--shadow-popover)' }}
            >
              {suggestions.length === 0 ? (
                <div className="px-3 py-2 text-[12px] text-[var(--text-muted)]">未找到匹配的标的</div>
              ) : (
                suggestions.map((s) => {
                  const added = compareList.includes(s.symbol);
                  return (
                    <button
                      key={s.symbol}
                      type="button"
                      role="option"
                      aria-selected={added}
                      disabled={added || isFull}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => addSymbol(s.symbol)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-1.5 text-left text-[12px] transition-colors ${
                        added || isFull
                          ? 'text-[var(--text-muted)] cursor-not-allowed'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-num text-[var(--accent)] w-[84px] shrink-0 truncate">{s.symbol}</span>
                        <span className="truncate">{s.name}</span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0 text-[11px] text-[var(--text-muted)]">
                        <span>{s.market === 'US' ? '美股' : 'A股'}</span>
                        {added ? (
                          <span>已加入</span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-[var(--accent)]">
                            <Plus className="w-3 h-3" />
                            加入
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-auto p-4">
          {stocks.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-[var(--text-muted)]">
              暂无对比标的，在上方搜索代码或名称加入对比（最多 4 只）。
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
                  {stocks.length < 4 && (
                    <th className="py-2 px-2 text-right align-top w-[64px]">
                      <button
                        type="button"
                        onClick={() => {
                          setFocused(true);
                          inputRef.current?.focus();
                        }}
                        aria-label="添加对比标的"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-dashed border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3 h-3" />
                        添加
                      </button>
                    </th>
                  )}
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
