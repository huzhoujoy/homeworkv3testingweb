import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';

export function MarketStatusBar() {
  const regime = dataService.getMarketRegime();
  const navigate = useAppStore((s) => s.navigate);
  const setMarketRegimeTab = useAppStore((s) => s.setMarketRegimeTab);

  return (
    <section
      aria-label="当前市场环境状态"
      className="terminal-panel px-3 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 overflow-x-auto"
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-2 w-full">
        {regime.statusMetrics.map((m) => {
          const isWarn = m.tone === 'warning' && m.changed;
          const isPos = m.tone === 'positive' && m.changed;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMarketRegimeTab(m.targetTab);
                navigate('market-regime');
              }}
              title={m.note}
              className={`group flex flex-col text-left px-2 py-1 rounded transition-colors cursor-pointer ${
                m.changed
                  ? isWarn
                    ? 'bg-[var(--sig-warn-bg)] hover:opacity-90'
                    : isPos
                      ? 'bg-[var(--sig-green-bg)] hover:opacity-90'
                      : 'bg-[var(--accent-subtle)] hover:opacity-90'
                  : 'hover:bg-[var(--bg-hover)]'
              }`}
            >
              <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                {m.label}
              </span>
              <div className="flex items-center gap-1 mt-0.5 whitespace-nowrap">
                <span
                  className={`text-[13px] font-semibold font-mono-num ${
                    m.changed
                      ? isWarn
                        ? 'text-[var(--sig-warn)]'
                        : isPos
                          ? 'text-[var(--sig-green)]'
                          : 'text-[var(--text-primary)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {m.value}
                </span>
                {m.direction === 'up' && (
                  <ArrowUpRight className={`w-3.5 h-3.5 shrink-0 ${isWarn ? 'text-[var(--sig-warn)]' : 'text-[var(--sig-green)]'}`} />
                )}
                {m.direction === 'down' && (
                  <ArrowDownRight className="w-3.5 h-3.5 shrink-0 text-[var(--sig-red)]" />
                )}
                {m.direction === 'flat' && (
                  <Minus className="w-3 h-3 shrink-0 text-[var(--text-muted)]" />
                )}
                {m.changed && (
                  <span className="text-[10px] text-[var(--text-muted)]">
                    原 {m.prevValue}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
