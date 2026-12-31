import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import { fmtPct, getDirectionColorClass, getIRRDeltaByWindow, fmtPp } from '../../utils/calculations';

export function GlobalStockSearch() {
  const searchOpen = useAppStore((s) => s.searchOpen);
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);
  const openStockDetail = useAppStore((s) => s.openStockDetail);
  const openQuickDrawer = useAppStore((s) => s.openQuickDrawer);
  const conv = useAppStore((s) => s.colorConvention);
  const timeWindow = useAppStore((s) => s.timeWindow);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(!searchOpen);
      } else if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, setSearchOpen]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery('');
    }
  }, [searchOpen]);

  const allStocks = useMemo(() => dataService.getStocks('ALL'), []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allStocks.slice(0, 10);
    return allStocks
      .filter(
        (s) =>
          s.symbol.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.englishName.toLowerCase().includes(q) ||
          s.sector.toLowerCase().includes(q) ||
          s.theme.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [allStocks, query]);

  if (!searchOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] bg-black/55 px-4"
      onClick={() => setSearchOpen(false)}
    >
      <div
        role="dialog"
        aria-label="全局股票搜索"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[600px] terminal-elevated overflow-hidden"
        style={{ boxShadow: 'var(--shadow-popover)' }}
      >
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="输入股票代码、中文名、英文名或行业主题…"
            aria-label="搜索股票"
            className="w-full bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            aria-label="关闭搜索"
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto divide-y divide-[var(--border-subtle)]">
          {matches.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[var(--text-muted)]">
              未找到匹配标的
            </div>
          ) : (
            matches.map((s) => {
              const delta = getIRRDeltaByWindow(s, timeWindow);
              return (
                <div
                  key={s.symbol}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => openStockDetail(s.symbol)}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-[12px] font-semibold text-[var(--accent)]">{s.symbol}</span>
                      <span className="text-[13px] font-medium text-[var(--text-primary)]">{s.name}</span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {s.market === 'US' ? '美股' : 'A股'} · {s.sector}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                      {s.coreChangeHeadline}
                    </p>
                  </button>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono-num">
                      <div className="text-[12px] text-[var(--text-primary)]">IRR {fmtPct(s.expectedIRR, 1)}</div>
                      <div className={`text-[11px] ${getDirectionColorClass(delta, conv)}`}>
                        {timeWindow} {fmtPp(delta, 1)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        openQuickDrawer(s.symbol);
                      }}
                      className="px-2 py-1 text-[11px] rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                    >
                      速览
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
