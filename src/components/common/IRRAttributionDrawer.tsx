import { useMemo } from 'react';
import { X, ArrowRight } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import { EChartBox, getChartPalette } from './EChartBox';
import { fmtPct, fmtPp, getDirectionColorClass, reconcileIRRAttribution } from '../../utils/calculations';

export function IRRAttributionDrawer() {
  const symbol = useAppStore((s) => s.attributionSymbol);
  const openAttribution = useAppStore((s) => s.openAttribution);
  const openStockDetail = useAppStore((s) => s.openStockDetail);
  const theme = useAppStore((s) => s.theme);
  const conv = useAppStore((s) => s.colorConvention);

  const stock = symbol ? dataService.getStockBySymbol(symbol) : undefined;

  const option: EChartsOption = useMemo(() => {
    if (!stock) return {};
    const p = getChartPalette(theme);
    const items = stock.irrAttribution30D;
    const total = reconcileIRRAttribution(items);
    const labels = [...items.map((i) => i.label), '合计变动'];
    const values = [...items.map((i) => i.contributionPp), total];

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        valueFormatter: (v) => `${Number(v) > 0 ? '+' : ''}${Number(v).toFixed(2)}pp`,
      },
      grid: { top: 20, left: 100, right: 54, bottom: 26 },
      xAxis: {
        type: 'value',
        axisLabel: { color: p.muted, fontSize: 11, formatter: '{value}pp' },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: labels,
        axisLine: { lineStyle: { color: p.border } },
        axisLabel: { color: p.secondary, fontSize: 12 },
        axisTick: { show: false },
      },
      series: [
        {
          type: 'bar',
          barWidth: 20,
          data: values.map((v, i) => ({
            value: Number(v.toFixed(2)),
            itemStyle: {
              color:
                i === values.length - 1
                  ? p.accent
                  : v >= 0
                    ? conv === 'green_up' ? p.green : p.red
                    : conv === 'green_up' ? p.red : p.green,
              borderRadius: 2,
            },
          })),
          label: {
            show: true,
            position: 'right',
            color: p.text,
            fontSize: 11,
            fontFamily: '"IBM Plex Mono", monospace',
            formatter: (params) => {
              const v = Number(params.value);
              return `${v > 0 ? '+' : ''}${v.toFixed(1)}pp`;
            },
          },
        },
      ],
    };
  }, [stock, theme, conv]);

  if (!symbol || !stock) return null;

  const totalDelta = reconcileIRRAttribution(stock.irrAttribution30D);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={() => openAttribution(null)}>
      <aside
        role="dialog"
        aria-label={`${stock.name} IRR变化归因`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] h-full bg-[var(--bg-panel)] border-l border-[var(--border-subtle)] flex flex-col"
        style={{ boxShadow: 'var(--shadow-popover)' }}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-[12px] font-semibold text-[var(--accent)]">{stock.symbol}</span>
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">{stock.name} · IRR变化归因</h2>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono-num">
              30日变动：{fmtPct(stock.prevIRR30D, 1)} → {fmtPct(stock.expectedIRR, 1)}（后台归因数据）
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAttribution(null)}
            aria-label="关闭归因面板"
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="terminal-elevated p-3 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">30日前 IRR</div>
              <div className="font-mono-num text-[18px] font-semibold text-[var(--text-secondary)]">
                {fmtPct(stock.prevIRR30D, 1)}
              </div>
            </div>
            <div className="text-center">
              <div className="text-[11px] text-[var(--text-muted)]">合计归因</div>
              <div className={`font-mono-num text-[18px] font-semibold ${getDirectionColorClass(totalDelta, conv)}`}>
                {fmtPp(totalDelta, 1)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-[var(--text-muted)]">当前 IRR</div>
              <div className="font-mono-num text-[18px] font-semibold text-[var(--accent)]">
                {fmtPct(stock.expectedIRR, 1)}
              </div>
            </div>
          </div>

          <div>
            <div className="text-[12px] font-medium text-[var(--text-primary)] mb-1">贡献来源拆解（百分点）</div>
            <EChartBox option={option} height={240} />
          </div>

          <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
            {stock.irrAttribution30D.map((item) => (
              <div key={item.label} className="py-2.5 flex items-start justify-between gap-3">
                <div>
                  <div className="text-[12.5px] font-medium text-[var(--text-primary)]">{item.label}</div>
                  <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">{item.detail}</div>
                </div>
                <span className={`font-mono-num text-[13px] font-semibold shrink-0 ${getDirectionColorClass(item.contributionPp, conv)}`}>
                  {fmtPp(item.contributionPp, 1)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex justify-end">
          <button
            type="button"
            onClick={() => {
              openAttribution(null);
              openStockDetail(stock.symbol);
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded text-[12px] font-medium bg-[var(--accent)] text-white hover:opacity-90 cursor-pointer"
          >
            <span>查看完整估值与计算明细</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </div>
  );
}
