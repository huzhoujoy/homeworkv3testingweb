import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { EChartBox, getChartPalette } from '../../components/common/EChartBox';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { ColorConvention, TodayEvent } from '../../types/investment';
import { SOURCE_LABELS } from './TodayTimeline';
import { fmtRelativeTime, getEventCategoryTab, getWindowBoundsMs, TODAY_AS_OF_MS } from '../../utils/today';
import { getPulseColor } from '../../utils/pulse';

export type TodayDimensionKey = 'fundamental' | 'sentiment' | 'flow' | 'opportunity';
export type ViewDisplayMode = 'pulse' | 'data';

const DIM_LABEL: Record<TodayDimensionKey, string> = {
  fundamental: '经营变化',
  sentiment: '市场情绪',
  flow: '资金流向',
  opportunity: '投资机会',
};

const LANES: TodayDimensionKey[] = ['fundamental', 'sentiment', 'flow', 'opportunity'];

export function getTodayDimensionForEvent(ev: TodayEvent): TodayDimensionKey {
  const c = getEventCategoryTab(ev);
  if (c === 'trade') return 'sentiment';
  if (c === 'chips') return 'flow';
  if (c === 'expectation' || c === 'opinion') return 'opportunity';
  return 'fundamental';
}

function fmtSigned(v: number | null | undefined, digits = 1, suffix = ''): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)}${suffix}`;
}

function toneClass(v: number | null | undefined, conv: ColorConvention): string {
  if (v === null || v === undefined || !Number.isFinite(v) || Math.abs(v) < 1e-6) return 'text-[var(--text-secondary)]';
  const pos = v > 0;
  if (conv === 'green_up') return pos ? 'text-[var(--sig-green)]' : 'text-[var(--sig-red)]';
  return pos ? 'text-[var(--sig-red)]' : 'text-[var(--sig-green)]';
}

function fmtClock(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '--:--';
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ts));
}

function directionLabel(d: TodayEvent['direction']): string {
  if (d === 'positive') return '利好';
  if (d === 'negative') return '利空';
  return '待确认/分歧';
}

function action13FLabel(a?: TodayEvent['instAction']): string {
  if (a === 'first_buy') return '首次建仓';
  if (a === 'add') return '增持加仓';
  if (a === 'trim') return '减持减仓';
  if (a === 'exit') return '清仓退出';
  return '持仓变动';
}

function form4Label(t?: TodayEvent['form4Type']): string {
  switch (t) {
    case 'active_buy': return '主动买入';
    case 'cluster_buy': return '集体增持';
    case 'rare_buy': return '罕见增持';
    case 'active_sell': return '主动卖出';
    case 'large_unplanned_sell': return '非计划大减持';
    case 'plan_10b5_1': return '10b5-1计划减持';
    case 'option_exercise': return '期权行权';
    default: return '内部人交易';
  }
}

function isSellAction(ev: TodayEvent): boolean {
  if (ev.instAction === 'trim' || ev.instAction === 'exit') return true;
  if (ev.form4Type === 'active_sell' || ev.form4Type === 'large_unplanned_sell' || ev.form4Type === 'plan_10b5_1') return true;
  return ev.direction === 'negative' && (ev.estAmountM ?? 0) > 0;
}

function chipActionLabel(ev: TodayEvent): string {
  if (ev.sourceType === '13f') return action13FLabel(ev.instAction);
  if (ev.sourceType === 'form4') return form4Label(ev.form4Type);
  if (ev.filingType === 'buyback') return '回购授权';
  if (ev.filingType === 'unlock') return '限售解禁';
  if (ev.filingType === 'issuance') return '增发融资';
  if (ev.filingType === 'reduction') return '股东减持';
  return ev.categoryTag || '公司行动';
}

function actorOf(ev: TodayEvent): string {
  if (ev.sourceType === '13f') return ev.instName || '披露机构';
  if (ev.sourceType === 'form4') return ev.insiderRole || '内部人';
  return ev.sourceName || '公司公告';
}

/** 返回当前市场 / 持仓范围下可见的标的代码（避免美股视图混入 A股代码）；ignoreHoldingScope 用于不按持仓过滤的视图（如资讯） */
export function useVisibleSymbols(opts?: { ignoreHoldingScope?: boolean }) {
  const market = useAppStore((s) => s.market);
  const todayScope = useAppStore((s) => s.todayScope);
  const ignoreHoldingScope = opts?.ignoreHoldingScope ?? false;
  const holdingSet = useMemo(
    () => new Set(dataService.getStocks('ALL').filter((s) => s.currentWeightPct > 0).map((s) => s.symbol)),
    [],
  );

  return useMemo(() => {
    const mkt = market;
    return (ev: TodayEvent): string[] =>
      ev.symbols.filter((sym) => {
        if (mkt !== 'ALL') {
          const isCN = /\.(SZ|SH)$/i.test(sym) || /^\d{6}$/.test(sym);
          if (mkt === 'CN' && !isCN) return false;
          if (mkt === 'US' && isCN) return false;
        }
        if (!ignoreHoldingScope && todayScope === 'holding' && !holdingSet.has(sym)) return false;
        return true;
      });
  }, [market, todayScope, holdingSet, ignoreHoldingScope]);
}

function SubButton({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
        active
          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium'
          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
      }`}
    >
      {children}
    </button>
  );
}

function SubBar({ left, right }: { left: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 pb-2 border-b border-[var(--border-subtle)]">
      <div className="flex flex-wrap items-center gap-3 text-[12px]">{left}</div>
      {right ? <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">{right}</div> : null}
    </div>
  );
}

// ==================== 事件详情浮层（导出供「全部」视图复用） ====================

export function TodayEventDetailPopover({
  evs,
  visibleSymbols,
  onOpenStock,
  onClose,
}: {
  evs: TodayEvent[];
  visibleSymbols: (ev: TodayEvent) => string[];
  onOpenStock: (symbol: string) => void;
  onClose: () => void;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const conv = useAppStore((s) => s.colorConvention);
  const safeIdx = Math.min(activeIdx, evs.length - 1);
  const ev = evs[safeIdx];
  if (!ev) return null;
  const syms = visibleSymbols(ev);

  return (
    <div
      className="fixed bottom-5 right-5 z-40 w-[450px] max-w-[calc(100vw-32px)] max-h-[78vh] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl p-4"
      data-testid="today-event-detail-popover"
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
          <span className="font-medium text-[var(--text-primary)]">近24小时变化详情</span>
          <span className="truncate max-w-[170px]">· {ev.sourceName}</span>
          {evs.length > 1 && <span className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[10.5px]">共 {evs.length} 条相关</span>}
        </div>
        <button type="button" onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer p-0.5" aria-label="关闭详情">
          <X size={15} />
        </button>
      </div>

      {evs.length > 1 && (
        <div className="mb-3 space-y-1 max-h-[110px] overflow-y-auto pr-1">
          {evs.map((it, i) => (
            <button
              key={it.id}
              type="button"
              onClick={() => setActiveIdx(i)}
              className={`w-full text-left px-2 py-1 rounded text-[11px] leading-snug cursor-pointer ${
                i === safeIdx ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {fmtClock(it.effectiveTimeIso)} · {it.title}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mb-2 text-[11px] text-[var(--text-muted)]">
        <span className="font-mono-num">{fmtClock(ev.effectiveTimeIso)}</span>
        <span>（{fmtRelativeTime(ev.effectiveTimeIso, TODAY_AS_OF_MS)}）</span>
        <span className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[10.5px]">{SOURCE_LABELS[ev.sourceType]}</span>
        <span className={`px-1.5 py-0.5 rounded text-[10.5px] ${ev.direction === 'positive' ? toneClass(1, conv) : ev.direction === 'negative' ? toneClass(-1, conv) : 'text-[var(--text-muted)]'}`}>
          {directionLabel(ev.direction)}
        </span>
        <span className="px-2 py-0.5 rounded-full bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold font-mono-num text-[11px]">
          {ev.deltaHighlight || ev.categoryTag}
        </span>
      </div>

      <h4 className="text-[13.5px] font-semibold text-[var(--text-primary)] leading-snug mb-1.5">{ev.title}</h4>
      <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed mb-3">{ev.summary}</p>

      {ev.surpriseMetrics && ev.surpriseMetrics.length > 0 && (
        <div className="mb-3 rounded-lg border border-[var(--border-subtle)] overflow-hidden">
          <div className="px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-muted)] bg-[var(--bg-elevated)]/60">实际 vs 市场预期</div>
          <table className="w-full text-[11.5px] border-collapse">
            <thead>
              <tr className="text-[10.5px] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                <th className="text-left font-normal py-1.5 px-2.5">指标</th>
                <th className="text-right font-normal py-1.5 px-2.5">市场预期</th>
                <th className="text-right font-normal py-1.5 px-2.5">实际值</th>
                <th className="text-right font-normal py-1.5 px-2.5">预期差</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]/50">
              {ev.surpriseMetrics.map((m, i) => (
                <tr key={i}>
                  <td className="py-1.5 px-2.5 text-[var(--text-primary)]">{m.metric}</td>
                  <td className="py-1.5 px-2.5 text-right font-mono-num text-[var(--text-muted)]">{m.consensus}</td>
                  <td className="py-1.5 px-2.5 text-right font-mono-num text-[var(--text-primary)] font-medium">{m.actual}</td>
                  <td className={`py-1.5 px-2.5 text-right font-mono-num font-semibold ${toneClass(m.surprisePct, conv)}`}>{fmtSigned(m.surprisePct, 1, '%')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(ev.targetChange || ev.ratingChange || ev.amendmentNote || ev.txOrReportDate) && (
        <div className="mb-3 space-y-1 text-[11.5px] text-[var(--text-secondary)]">
          {ev.txOrReportDate && <div><span className="text-[var(--text-muted)]">对应交易日/报告期：</span>{ev.txOrReportDate}</div>}
          {ev.ratingChange && <div><span className="text-[var(--text-muted)]">评级：</span>{ev.ratingChange}</div>}
          {ev.targetChange && <div><span className="text-[var(--text-muted)]">目标价：</span>{ev.targetChange}</div>}
          {ev.amendmentNote && <div className="text-[var(--text-muted)]">修订说明：{ev.amendmentNote}</div>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
        {syms.map((sym) => (
          <button
            key={sym}
            type="button"
            onClick={() => onOpenStock(sym)}
            className="px-2 py-0.5 rounded border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[11px] font-mono-num text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            {sym} ↗
          </button>
        ))}
      </div>
      {ev.rawSnippet && <p className="text-[10.5px] text-[var(--text-muted)] leading-relaxed border-t border-[var(--border-subtle)] pt-2">{ev.rawSnippet}</p>}
    </div>
  );
}

// ==================== 24小时时间轴气泡图 ====================

export function TodayEventTimeline({
  events,
  lanes = true,
  height = 430,
  onSelectEvents,
}: {
  events: TodayEvent[];
  lanes?: boolean;
  height?: number;
  onSelectEvents: (evs: TodayEvent[]) => void;
}) {
  const isDark = useAppStore((s) => s.theme === 'dark');
  const conv = useAppStore((s) => s.colorConvention);
  const visibleSymbols = useVisibleSymbols();

  const option = useMemo<EChartsOption>(() => {
    const pal = getChartPalette(isDark ? 'dark' : 'light');
    const { startMs, endMs } = getWindowBoundsMs('24h', '');
    const laneNames = LANES.map((k) => DIM_LABEL[k]);
    const symLaneMap = new Map<string, number>();
    const symLabels: string[] = [];

    const points = events.map((ev, idx) => {
      const ts = Date.parse(ev.effectiveTimeIso);
      const dim = getTodayDimensionForEvent(ev);
      let y: number;
      let yOffset = 0;
      if (lanes) {
        y = LANES.indexOf(dim);
      } else {
        const syms = visibleSymbols(ev);
        const key = syms[0] ?? '综合';
        if (!symLaneMap.has(key)) {
          symLaneMap.set(key, symLaneMap.size);
          symLabels.push(key.replace(/\.(SZ|SH)$/i, ''));
        }
        y = symLaneMap.get(key)!;
        // 同一标的相近时刻的多条消息做轻微纵向错位，避免完全重叠
        yOffset = ((idx % 3) - 1) * 0.14;
      }
      const color =
        ev.direction === 'positive'
          ? getPulseColor(40, conv, isDark, false)
          : ev.direction === 'negative'
            ? getPulseColor(-40, conv, isDark, false)
            : isDark
              ? '#d8a34d'
              : '#c98f22';
      return {
        value: [ts, y + yOffset],
        ev,
        labelText: (ev.deltaHighlight || ev.categoryTag || '').slice(0, 12),
        itemStyle: { color, opacity: 0.86, borderColor: isDark ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.8)', borderWidth: 1 },
      };
    });

    return {
      grid: { left: lanes ? 78 : 76, right: 38, top: 48, bottom: 50 },
      tooltip: {
        trigger: 'item',
        backgroundColor: pal.panel,
        borderColor: pal.border,
        textStyle: { color: pal.text, fontSize: 12 },
        extraCssText: 'box-shadow: var(--shadow-popover); border-radius: 8px;',
        formatter: (p: unknown) => {
          const ev = (p as { data?: { ev?: TodayEvent } })?.data?.ev;
          if (!ev) return '';
          return `<div style="font-weight:600;color:${pal.text};margin-bottom:4px;white-space:normal">${ev.title}</div>
            <div style="color:${pal.muted};font-size:11px;margin-bottom:4px">${fmtClock(ev.effectiveTimeIso)} · ${fmtRelativeTime(ev.effectiveTimeIso, TODAY_AS_OF_MS)} · ${DIM_LABEL[getTodayDimensionForEvent(ev)]}</div>
            <div style="color:${pal.text};font-family:'IBM Plex Mono',monospace;font-size:12px;margin-bottom:4px">${ev.deltaHighlight || ''}</div>
            <div style="color:${pal.secondary};font-size:11px;line-height:1.5;white-space:normal">${ev.summary}</div>`;
        },
      },
      xAxis: {
        type: 'time',
        min: startMs,
        max: endMs,
        axisLine: { onZero: false, lineStyle: { color: pal.border } },
        axisTick: { show: false },
        axisLabel: {
          color: pal.muted,
          fontSize: 11,
          fontFamily: 'IBM Plex Mono, monospace',
          formatter: (val: number) => fmtClock(new Date(val).toISOString()),
        },
        splitLine: { show: true, lineStyle: { color: pal.splitLine, type: 'dashed' } },
      },
      yAxis: lanes
        ? {
            type: 'category',
            data: laneNames,
            inverse: true,
            axisLine: { show: false },
            axisTick: { show: false },
            axisLabel: { color: pal.text, fontSize: 11.5, fontWeight: 500 },
            splitLine: { show: true, lineStyle: { color: pal.splitLine } },
          }
        : {
            type: 'category',
            data: symLabels,
            inverse: true,
            axisLine: { show: false },
            axisTick: { show: false },
            axisLabel: { color: pal.text, fontSize: 11.5, fontFamily: 'IBM Plex Mono, monospace' },
            splitLine: { show: true, lineStyle: { color: pal.splitLine } },
          },
      series: [
        {
          type: 'scatter',
          symbolSize: (_val: unknown, params: unknown) => {
            const imp = (params as { data?: { ev?: TodayEvent } })?.data?.ev?.importance ?? 80;
            return Math.max(14, Math.min(32, 13 + (imp - 65) * 0.5));
          },
          label: {
            show: true,
            position: 'top',
            distance: 4,
            formatter: (params: unknown) => (params as { data?: { labelText?: string } })?.data?.labelText ?? '',
            fontSize: 10.5,
            fontWeight: 500,
            color: pal.text,
            backgroundColor: isDark ? 'rgba(18,24,32,0.82)' : 'rgba(255,255,255,0.9)',
            padding: [1, 5],
            borderRadius: 3,
          },
          labelLayout: { hideOverlap: true, moveOverlap: 'shiftY' },
          emphasis: { focus: 'self', itemStyle: { opacity: 1 } },
          data: points,
        },
      ],
    };
  }, [events, lanes, isDark, conv, visibleSymbols]);

  if (events.length === 0) {
    return <div className="py-16 text-center text-[12.5px] text-[var(--text-muted)]">当前筛选条件下近24小时暂无变化消息</div>;
  }

  return (
    <div>
      <EChartBox
        option={option}
        height={`${height}px`}
        testId="today-event-timeline"
        onChartClick={(params: unknown) => {
          const ev = (params as { data?: { ev?: TodayEvent } })?.data?.ev;
          if (ev) onSelectEvents([ev]);
        }}
      />
      <p className="text-[11px] text-[var(--text-muted)]">
        时间范围：最近 24 小时（截至 {fmtClock(new Date(TODAY_AS_OF_MS).toISOString())} 快照时刻）；{lanes ? '纵轴为四个变化维度，' : '纵轴为相关标的，'}圆点大小=消息重要度，颜色=利好/利空方向，点击圆点查看指标前后变化。
      </p>
    </div>
  );
}

// ==================== 四象限散点（基于24h事件数值） ====================

interface EvPoint {
  symbol: string;
  name: string;
  x: number;
  y: number;
  size: number;
  colorScore: number;
  label?: string;
  ev: TodayEvent;
  tipRows: [string, string][];
}

function QuadrantScatter({
  points,
  xName,
  yName,
  quadrants,
  height = 490,
  onSelectEvent,
}: {
  points: EvPoint[];
  xName: string;
  yName: string;
  quadrants: [string, string, string, string];
  height?: number;
  onSelectEvent: (ev: TodayEvent) => void;
}) {
  const isDark = useAppStore((s) => s.theme === 'dark');
  const conv = useAppStore((s) => s.colorConvention);

  const option = useMemo<EChartsOption>(() => {
    const pal = getChartPalette(isDark ? 'dark' : 'light');
    if (points.length === 0) return { series: [] };
    let minX = Math.min(0, ...points.map((p) => p.x));
    let maxX = Math.max(0, ...points.map((p) => p.x));
    let minY = Math.min(0, ...points.map((p) => p.y));
    let maxY = Math.max(0, ...points.map((p) => p.y));
    const spanX = Math.max(maxX - minX, 4);
    const spanY = Math.max(maxY - minY, 4);
    minX -= spanX * 0.2;
    maxX += spanX * 0.2;
    minY -= spanY * 0.22;
    maxY += spanY * 0.22;

    const sizes = points.map((p) => p.size);
    const minSize = Math.min(...sizes);
    const maxSize = Math.max(...sizes);
    const symSize = (sz: number) => {
      const ratio = maxSize > minSize ? (sz - minSize) / (maxSize - minSize) : 0.5;
      return Number((20 + ratio * 18).toFixed(1));
    };

    const quadBg = isDark ? 'rgba(148,163,184,0.04)' : 'rgba(100,116,139,0.045)';
    const cornerText = (text: string, pos: Record<string, number | string>) => ({
      type: 'text' as const,
      ...pos,
      silent: true,
      style: {
        text,
        fill: pal.secondary,
        fontSize: 11,
        fontWeight: 500,
        backgroundColor: isDark ? 'rgba(20,26,34,0.86)' : 'rgba(255,255,255,0.88)',
        padding: [4, 7],
        borderRadius: 4,
      },
    });

    return {
      grid: { left: 58, right: 40, top: 48, bottom: 60 },
      graphic: [
        cornerText(quadrants[0], { left: 66, top: 54 }),
        cornerText(quadrants[1], { right: 48, top: 54 }),
        cornerText(quadrants[2], { left: 66, bottom: 68 }),
        cornerText(quadrants[3], { right: 48, bottom: 68 }),
      ],
      tooltip: {
        trigger: 'item',
        backgroundColor: pal.panel,
        borderColor: pal.border,
        textStyle: { color: pal.text, fontSize: 12 },
        extraCssText: 'box-shadow: var(--shadow-popover); border-radius: 8px;',
        formatter: (params: unknown) => {
          const d = (params as { data?: { point?: EvPoint } })?.data?.point;
          if (!d) return '';
          const rows = d.tipRows
            .map(([k, v]) => `<div style="display:flex;justify-content:space-between;gap:20px;line-height:1.8"><span style="color:${pal.secondary}">${k}</span><span style="font-family:'IBM Plex Mono',monospace;color:${pal.text}">${v}</span></div>`)
            .join('');
          return `<div style="font-weight:600;margin-bottom:4px;color:${pal.text};max-width:300px;white-space:normal">${d.ev.title}</div><div style="color:${pal.muted};font-size:11px;margin-bottom:4px">${fmtClock(d.ev.effectiveTimeIso)} · ${fmtRelativeTime(d.ev.effectiveTimeIso, TODAY_AS_OF_MS)}</div>${rows}`;
        },
      },
      xAxis: {
        type: 'value',
        name: xName,
        nameLocation: 'middle',
        nameGap: 34,
        nameTextStyle: { color: pal.secondary, fontSize: 11 },
        min: Number(minX.toFixed(1)),
        max: Number(maxX.toFixed(1)),
        axisLine: { onZero: false, lineStyle: { color: pal.border } },
        axisTick: { show: false },
        axisLabel: { color: pal.muted, fontSize: 11, fontFamily: 'IBM Plex Mono, monospace', showMinLabel: false, showMaxLabel: false },
        splitLine: { show: false },
      },
      yAxis: {
        type: 'value',
        name: yName,
        nameLocation: 'end',
        nameGap: 10,
        nameTextStyle: { color: pal.secondary, fontSize: 11, align: 'left', padding: [0, 0, 0, -34] },
        min: Number(minY.toFixed(1)),
        max: Number(maxY.toFixed(1)),
        axisLine: { onZero: false, lineStyle: { color: pal.border } },
        axisTick: { show: false },
        axisLabel: { color: pal.muted, fontSize: 11, fontFamily: 'IBM Plex Mono, monospace', showMinLabel: false, showMaxLabel: false },
        splitLine: { show: false },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: (_val: unknown, params: unknown) => symSize((params as { data?: { rawSize?: number } })?.data?.rawSize ?? 50),
          label: {
            show: true,
            position: 'top',
            distance: 4,
            formatter: (params: unknown) => (params as { data?: { point?: EvPoint } })?.data?.point?.label ?? '',
            fontSize: 11,
            fontWeight: 600,
            color: pal.text,
            backgroundColor: isDark ? 'rgba(15,20,27,0.78)' : 'rgba(255,255,255,0.85)',
            padding: [1, 4],
            borderRadius: 3,
          },
          labelLayout: { hideOverlap: true, moveOverlap: 'shiftY' },
          emphasis: { focus: 'self', itemStyle: { opacity: 1, borderWidth: 2, borderColor: pal.text } },
          itemStyle: { opacity: 0.86, borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.75)', borderWidth: 1 },
          markArea: {
            silent: true,
            data: [
              [{ xAxis: minX, yAxis: 0, itemStyle: { color: quadBg } }, { xAxis: 0, yAxis: maxY }],
              [{ xAxis: 0, yAxis: 0, itemStyle: { color: quadBg } }, { xAxis: maxX, yAxis: maxY }],
              [{ xAxis: minX, yAxis: minY, itemStyle: { color: quadBg } }, { xAxis: 0, yAxis: 0 }],
              [{ xAxis: 0, yAxis: minY, itemStyle: { color: quadBg } }, { xAxis: maxX, yAxis: 0 }],
            ] as never,
          },
          markLine: {
            silent: true,
            symbol: 'none',
            label: { show: false },
            lineStyle: { color: pal.border, type: 'dashed', width: 1 },
            data: [{ xAxis: 0 }, { yAxis: 0 }],
          },
          data: points.map((p) => ({
            value: [Number(p.x.toFixed(2)), Number(p.y.toFixed(2))],
            rawSize: p.size,
            point: p,
            itemStyle: { color: getPulseColor(p.colorScore, conv, isDark, false) },
          })),
        },
      ],
    };
  }, [points, xName, yName, quadrants, isDark, conv]);

  if (points.length === 0) {
    return <div className="py-14 text-center text-[12.5px] text-[var(--text-muted)]">近24小时窗口内当前筛选范围暂无带 EPS 修正数值的消息，可切换「预期修正幅度条形」或「24h 观点时间轴」查看其余事件。</div>;
  }

  return (
    <EChartBox
      option={option}
      height={`${height}px`}
      testId="today-dimension-quadrant"
      onChartClick={(params: unknown) => {
        const ev = (params as { data?: { point?: EvPoint } })?.data?.point?.ev;
        if (ev) onSelectEvent(ev);
      }}
    />
  );
}

// ==================== 横向正负条形图（基于24h事件数值） ====================

interface DeltaBarItem {
  id: string;
  label: string;
  value: number;
  unitText: string;
  tag?: string;
  colorScore: number;
  tipLines: [string, string][];
}

function DeltaBarChart({
  items,
  height = 460,
  onSelectItem,
}: {
  items: DeltaBarItem[];
  height?: number;
  onSelectItem: (item: DeltaBarItem) => void;
}) {
  const isDark = useAppStore((s) => s.theme === 'dark');
  const conv = useAppStore((s) => s.colorConvention);

  const option = useMemo<EChartsOption>(() => {
    const pal = getChartPalette(isDark ? 'dark' : 'light');
    const sorted = [...items].sort((a, b) => a.value - b.value);
    const labels = sorted.map((it) => it.label);
    const vals = sorted.map((it) => it.value);
    const minV = Math.min(0, ...vals);
    const maxV = Math.max(0, ...vals);
    const spanV = Math.max(1, maxV - minV);
    const axisMin = minV < 0 ? Number((minV - spanV * 0.24).toFixed(2)) : 0;
    const axisMax = Number((maxV + spanV * 0.28).toFixed(2));

    const fmtItem = (it: DeltaBarItem) =>
      it.unitText === '$M'
        ? `${it.value > 0 ? '+' : '-'}$${Math.abs(it.value).toFixed(Math.abs(it.value) < 10 ? 1 : 0)}M`
        : `${it.value > 0 ? '+' : ''}${it.value.toFixed(1)}${it.unitText}`;

    const labelBase = {
      show: true,
      fontSize: 10.5,
      fontFamily: 'IBM Plex Mono, monospace',
      color: pal.text,
    };

    const seriesData = (isPos: boolean) =>
      sorted.map((it) => ({
        value: isPos ? (it.value >= 0 ? Number(it.value.toFixed(2)) : null) : it.value < 0 ? Number(it.value.toFixed(2)) : null,
        src: it,
        itemStyle: { color: getPulseColor(it.colorScore, conv, isDark, false) },
      }));

    return {
      grid: { left: 172, right: 30, top: 20, bottom: 28 },
      tooltip: {
        trigger: 'item',
        backgroundColor: pal.panel,
        borderColor: pal.border,
        textStyle: { color: pal.text, fontSize: 12 },
        extraCssText: 'box-shadow: var(--shadow-popover); border-radius: 8px;',
        formatter: (params: unknown) => {
          const it = (params as { data?: { src?: DeltaBarItem } })?.data?.src;
          if (!it) return '';
          const rows = it.tipLines
            .map(([k, v]) => `<div style="display:flex;justify-content:space-between;gap:18px;line-height:1.8"><span style="color:${pal.secondary}">${k}</span><span style="font-family:'IBM Plex Mono',monospace;color:${pal.text}">${v}</span></div>`)
            .join('');
          const tagLine = it.tag ? `<div style="margin-bottom:3px;color:${pal.muted};font-size:11px">关联变化：${it.tag}</div>` : '';
          return `<div style="font-weight:600;margin-bottom:4px;color:${pal.text};max-width:300px;white-space:normal">${it.label}</div>${tagLine}${rows}`;
        },
      },
      xAxis: {
        type: 'value',
        min: axisMin,
        max: axisMax,
        axisLabel: {
          color: pal.muted,
          fontSize: 11,
          fontFamily: 'IBM Plex Mono, monospace',
          showMinLabel: false,
          showMaxLabel: false,
          formatter: (v: number) => (items.some((i) => i.unitText === '$M') ? `$${v}M` : `${v}`),
        },
        splitLine: { lineStyle: { color: pal.splitLine } },
      },
      yAxis: {
        type: 'category',
        data: labels,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: pal.text, fontSize: 11, width: 162, overflow: 'truncate' },
      },
      series: [
        {
          type: 'bar',
          stack: 'metric',
          barMaxWidth: 18,
          itemStyle: { borderRadius: [0, 3, 3, 0] },
          label: { ...labelBase, position: 'right', formatter: (p: unknown) => { const it = (p as { data?: { src?: DeltaBarItem } })?.data?.src; return it ? fmtItem(it) : ''; } },
          data: seriesData(true),
        },
        {
          type: 'bar',
          stack: 'metric',
          barMaxWidth: 18,
          itemStyle: { borderRadius: [3, 0, 0, 3] },
          label: { ...labelBase, position: 'left', formatter: (p: unknown) => { const it = (p as { data?: { src?: DeltaBarItem } })?.data?.src; return it ? fmtItem(it) : ''; } },
          data: seriesData(false),
        },
      ],
    };
  }, [items, isDark, conv]);

  if (items.length === 0) {
    return <div className="py-16 text-center text-[12.5px] text-[var(--text-muted)]">当前窗口内暂无可量化的数值变动，可切换时间轴或表格查看定性消息。</div>;
  }

  return (
    <EChartBox
      option={option}
      height={`${Math.max(260, height)}px`}
      testId="today-delta-bar"
      onChartClick={(params: unknown) => {
        const it = (params as { data?: { src?: DeltaBarItem } })?.data?.src;
        if (it) onSelectItem(it);
      }}
    />
  );
}

function Th({ children, className = '' }: { children: React.ReactNode; onClick?: () => void; className?: string }) {
  return <th className={`py-2.5 px-2.5 text-[11px] font-medium text-[var(--text-muted)] whitespace-nowrap ${className}`}>{children}</th>;
}

export interface TodayDimensionViewProps {
  tab: TodayDimensionKey;
  mode: ViewDisplayMode;
  events: TodayEvent[];
  onOpenDetail: (symbol: string) => void;
  visibleSymbols: (ev: TodayEvent) => string[];
}

// ==================== 主入口 ====================

export function TodayDimensionView(props: TodayDimensionViewProps) {
  const { tab, visibleSymbols } = props;
  const conv = useAppStore((s) => s.colorConvention);
  const [detailEvs, setDetailEvs] = useState<TodayEvent[] | null>(null);

  const scopedEvents = useMemo(
    () => props.events.filter((ev) => visibleSymbols(ev).length > 0),
    [props.events, visibleSymbols],
  );
  const scopedProps = useMemo(() => ({ ...props, events: scopedEvents }), [props, scopedEvents]);

  const openEvents = (evs: TodayEvent[]) => setDetailEvs(evs);

  const symChips = (ev: TodayEvent) => {
    const syms = props.visibleSymbols(ev);
    if (syms.length === 0) return <span className="text-[11px] text-[var(--text-muted)]">—</span>;
    return (
      <div className="flex flex-wrap items-center gap-1">
        {syms.slice(0, 3).map((sym) => (
          <button
            key={sym}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              props.onOpenDetail(sym);
            }}
            className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[10.5px] font-mono-num text-[var(--text-primary)] cursor-pointer"
          >
            {sym}
          </button>
        ))}
        {syms.length > 3 && <span className="text-[10.5px] text-[var(--text-muted)]">+{syms.length - 3}</span>}
      </div>
    );
  };

  const deltaPill = (text: string, dir: TodayEvent['direction']) => (
    <span
      className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-mono-num font-medium whitespace-nowrap ${
        dir === 'positive'
          ? toneClass(1, conv) + ' bg-[var(--bg-elevated)]'
          : dir === 'negative'
            ? toneClass(-1, conv) + ' bg-[var(--bg-elevated)]'
            : 'text-[var(--text-secondary)] bg-[var(--bg-elevated)]'
      }`}
    >
      {text || '—'}
    </span>
  );

  const timeCell = (iso: string) => (
    <div className="whitespace-nowrap">
      <div className="font-mono-num text-[12px] text-[var(--text-primary)]">{fmtClock(iso)}</div>
      <div className="text-[10.5px] text-[var(--text-muted)]">{fmtRelativeTime(iso, TODAY_AS_OF_MS)}</div>
    </div>
  );

  const trProps = (ev: TodayEvent) => ({
    onClick: () => openEvents([ev]),
    className: 'hover:bg-[var(--bg-hover)]/70 cursor-pointer transition-colors',
  });

  const renderTable = (headers: React.ReactNode, rows: React.ReactNode) => (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse table-auto">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45">{headers}</tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]/60">{rows}</tbody>
      </table>
    </div>
  );

  const ctx = { ...scopedProps, openEvents, symChips, deltaPill, timeCell, trProps, renderTable, conv };

  return (
    <div>
      {tab === 'fundamental' && <FundamentalDim {...ctx} />}
      {tab === 'sentiment' && <SentimentDim {...ctx} />}
      {tab === 'flow' && <FlowDim {...ctx} />}
      {tab === 'opportunity' && <OpportunityDim {...ctx} />}
      {detailEvs && (
        <TodayEventDetailPopover
          key={detailEvs.map((e) => e.id).join(',')}
          evs={detailEvs}
          visibleSymbols={props.visibleSymbols}
          onOpenStock={props.onOpenDetail}
          onClose={() => setDetailEvs(null)}
        />
      )}
    </div>
  );
}

type Ctx = TodayDimensionViewProps & {
  openEvents: (evs: TodayEvent[]) => void;
  conv: ColorConvention;
  symChips: (ev: TodayEvent) => React.ReactNode;
  deltaPill: (t: string, d: TodayEvent['direction']) => React.ReactNode;
  timeCell: (iso: string) => React.ReactNode;
  trProps: (ev: TodayEvent) => React.HTMLAttributes<HTMLTableRowElement>;
  renderTable: (headers: React.ReactNode, rows: React.ReactNode) => React.ReactNode;
};

// ==================== 经营变化 ====================

function FundamentalDim(ctx: Ctx) {
  const { events, mode, conv, renderTable, trProps, timeCell, symChips, deltaPill, openEvents } = ctx;
  const [view, setView] = useState<'deltaBar' | 'timeline'>('deltaBar');
  const [sortBy, setSortBy] = useState<'time' | 'imp'>('time');

  const deltas = useMemo(() => {
    const items: (DeltaBarItem & { ev: TodayEvent })[] = [];
    for (const ev of events) {
      if (ev.beforeAfter && ev.beforeAfter.length > 0) {
        ev.beforeAfter.forEach((b, i) => {
          const m = b.delta.match(/([+-]?\d+(?:\.\d+)?)(%|pp)?/);
          if (!m) return;
          const val = parseFloat(m[1]);
          const unit = m[2] ?? '%';
          items.push({
            id: `${ev.id}-ba-${i}`,
            label: b.metric.length > 13 ? b.metric.slice(0, 13) + '…' : b.metric,
            value: val,
            unitText: unit,
            tag: unit === 'pp' ? `${b.before}→${b.after}` : undefined,
            colorScore: Math.sign(val) * Math.min(60, Math.max(10, Math.abs(val) * 3)),
            tipLines: [
              ['变化指标', b.metric],
              ['变化前 → 后', `${b.before} → ${b.after}`],
              ['变动幅度', b.delta],
              ['时间', `${fmtClock(ev.effectiveTimeIso)} (${fmtRelativeTime(ev.effectiveTimeIso, TODAY_AS_OF_MS)})`],
            ],
            ev,
          });
        });
      } else if (ev.surpriseMetrics && ev.surpriseMetrics.length > 0) {
        ev.surpriseMetrics.forEach((sm, i) => {
          items.push({
            id: `${ev.id}-sm-${i}`,
            label: `${sm.metric}·预期差`,
            value: sm.surprisePct,
            unitText: '%',
            colorScore: sm.surprisePct * 6,
            tipLines: [
              ['市场预期', sm.consensus],
              ['实际公布', sm.actual],
              ['预期差', fmtSigned(sm.surprisePct, 1, '%')],
              ['时间', `${fmtClock(ev.effectiveTimeIso)} (${fmtRelativeTime(ev.effectiveTimeIso, TODAY_AS_OF_MS)})`],
            ],
            ev,
          });
        });
      }
    }
    return items;
  }, [events]);

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => (sortBy === 'time' ? Date.parse(b.effectiveTimeIso) - Date.parse(a.effectiveTimeIso) : b.importance - a.importance)),
    [events, sortBy],
  );

  if (mode === 'pulse') {
    return (
      <div>
        <SubBar
          left={
            <>
              <SubButton active={view === 'deltaBar'} onClick={() => setView('deltaBar')}>指标前后变化幅度</SubButton>
              <SubButton active={view === 'timeline'} onClick={() => setView('timeline')}>24h 事件时间轴</SubButton>
            </>
          }
          right={<span>近24小时经营变化消息 {events.length} 条 · 点击元素查看前值→后值</span>}
        />
        {view === 'deltaBar' ? (
          <div>
            <DeltaBarChart items={deltas} height={Math.max(320, deltas.length * 34 + 50)} onSelectItem={(it) => { const f = deltas.find((d) => d.id === it.id); if (f) openEvents([f.ev]); }} />
            <p className="mt-2 text-[11px] text-[var(--text-muted)]">
              仅绘制近24小时消息里给出前后数值对比的指标变动；未给百分比的订单/回购等定性消息可在「24h 事件时间轴」或表格中查看。
            </p>
          </div>
        ) : (
          <TodayEventTimeline events={events} lanes={false} height={420} onSelectEvents={openEvents} />
        )}
      </div>
    );
  }

  return (
    <div>
      <SubBar
        left={<span className="text-[var(--text-secondary)] text-[12px]">近24小时经营变化消息（{events.length} 条）</span>}
        right={
          <span className="flex items-center gap-3 text-[11px]">
            <button type="button" onClick={() => setSortBy('time')} className={`cursor-pointer ${sortBy === 'time' ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)]'}`}>按时间</button>
            <button type="button" onClick={() => setSortBy('imp')} className={`cursor-pointer ${sortBy === 'imp' ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)]'}`}>按重要度</button>
          </span>
        }
      />
      {events.length === 0 ? (
        <div className="py-16 text-center text-[12px] text-[var(--text-muted)]">近24小时内暂无该范围内的经营变化消息</div>
      ) : (
        renderTable(
          <>
            <Th>时间</Th>
            <Th>变化标签</Th>
            <Th>核心指标变化（前值 → 后值）</Th>
            <Th>来源</Th>
            <Th>相关标的</Th>
            <Th className="text-right">重要度</Th>
          </>,
          sortedEvents.map((ev) => {
            const ba = ev.beforeAfter?.[0];
            const sm = ev.surpriseMetrics?.[0];
            return (
              <tr key={ev.id} {...trProps(ev)}>
                <td className="py-2.5 px-2.5">{timeCell(ev.effectiveTimeIso)}</td>
                <td className="py-2.5 px-2.5 whitespace-nowrap">
                  {deltaPill(ev.deltaHighlight || ev.categoryTag, ev.direction)}
                  <div className="text-[10px] text-[var(--text-muted)] mt-1">{ev.categoryTag}</div>
                </td>
                <td className="py-2.5 px-2.5 text-[11.5px] text-[var(--text-primary)] max-w-[380px]">
                  {ba ? (
                    <div>
                      <span className="text-[var(--text-muted)] mr-1.5">{ba.metric}</span>
                      <span className="font-mono-num">{ba.before}</span>
                      <span className="mx-1.5 text-[var(--text-muted)]">→</span>
                      <span className="font-mono-num font-medium">{ba.after}</span>
                      <span className={`ml-1.5 font-mono-num font-semibold ${toneClass(parseFloat(ba.delta.replace(/[^\d.-]/g, '')), conv)}`}>({ba.delta})</span>
                    </div>
                  ) : sm ? (
                    <div>
                      <span className="text-[var(--text-muted)] mr-1.5">{sm.metric}预期差</span>
                      <span className="font-mono-num">{sm.consensus}</span>
                      <span className="mx-1.5 text-[var(--text-muted)]">→</span>
                      <span className="font-mono-num font-medium">{sm.actual}</span>
                      <span className={`ml-1.5 font-mono-num font-semibold ${toneClass(sm.surprisePct, conv)}`}>({fmtSigned(sm.surprisePct, 1, '%')})</span>
                    </div>
                  ) : (
                    <span className="text-[var(--text-secondary)] block truncate" title={ev.title}>{ev.title}</span>
                  )}
                  {ev.beforeAfter && ev.beforeAfter.length > 1 && (
                    <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5">另有 {ev.beforeAfter.length - 1} 项指标前后变化，点击查看</div>
                  )}
                </td>
                <td className="py-2.5 px-2.5 text-[11px] text-[var(--text-muted)] whitespace-nowrap">{SOURCE_LABELS[ev.sourceType]}</td>
                <td className="py-2.5 px-2.5">{symChips(ev)}</td>
                <td className="py-2.5 px-2.5 text-right font-mono-num text-[12px] text-[var(--text-secondary)]">{ev.importance}</td>
              </tr>
            );
          }),
        )
      )}
    </div>
  );
}

// ==================== 市场情绪 ====================

function SentimentDim(ctx: Ctx) {
  const { events: allEvents, mode, conv, renderTable, trProps, timeCell, symChips, openEvents, visibleSymbols } = ctx;
  const isDark = useAppStore((s) => s.theme === 'dark');
  const events = useMemo(() => allEvents.filter((e) => e.sourceType === 'volume'), [allEvents]);
  const [view, setView] = useState<'volumeBar' | 'moveBar'>('volumeBar');

  const items = useMemo(() => {
    const out: { ev: TodayEvent; label: string; ratio: number }[] = [];
    const seen = new Set<string>();
    for (const ev of [...events].sort((a, b) => Date.parse(b.effectiveTimeIso) - Date.parse(a.effectiveTimeIso))) {
      const vis = visibleSymbols(ev);
      if (vis.length === 0) continue;
      const sym = vis[0];
      if (seen.has(sym)) continue;
      seen.add(sym);
      out.push({ ev, label: sym.replace(/\.(SZ|SH)$/i, ''), ratio: ev.volumeRatio ?? 1 });
    }
    return out.sort((a, b) => b.ratio - a.ratio);
  }, [events, visibleSymbols]);

  const barOption = useMemo<EChartsOption>(() => {
    const pal = getChartPalette(isDark ? 'dark' : 'light');
    return {
      grid: { left: 62, right: 28, top: 56, bottom: 50 },
      tooltip: {
        trigger: 'item',
        backgroundColor: pal.panel,
        borderColor: pal.border,
        textStyle: { color: pal.text, fontSize: 12 },
        extraCssText: 'box-shadow: var(--shadow-popover); border-radius: 8px;',
        formatter: (p: unknown) => {
          const ev = (p as { data?: { ev?: TodayEvent } })?.data?.ev;
          if (!ev) return '';
          return `<div style="font-weight:600;color:${pal.text};margin-bottom:5px;white-space:normal">${ev.title}</div>
            <div style="color:${pal.muted};font-size:11px;margin-bottom:4px">${fmtClock(ev.effectiveTimeIso)} · ${fmtRelativeTime(ev.effectiveTimeIso, TODAY_AS_OF_MS)}</div>
            <div style="color:${pal.secondary};font-size:12px">放量倍数 <b style="font-family:'IBM Plex Mono',monospace;color:${pal.text}">${ev.volumeRatio?.toFixed(1) ?? '—'}x</b>　时点涨跌 <b style="font-family:'IBM Plex Mono',monospace;color:${pal.text}">${fmtSigned(ev.priceChangeTodayPct, 1, '%')}</b>　相对强弱 <b style="font-family:'IBM Plex Mono',monospace;color:${pal.text}">${fmtSigned(ev.relStrengthPct, 1, '%')}</b></div>
            <div style="color:${pal.secondary};font-size:11px;margin-top:4px;max-width:300px;line-height:1.5;white-space:normal">${ev.summary}</div>`;
        },
      },
      xAxis: {
        type: 'category',
        data: items.map((it) => it.label),
        axisLine: { lineStyle: { color: pal.border } },
        axisTick: { show: false },
        axisLabel: { color: pal.text, fontSize: 12, fontFamily: 'IBM Plex Mono, monospace', fontWeight: 500 },
      },
      yAxis: {
        type: 'value',
        name: '同时刻放量倍数',
        nameTextStyle: { color: pal.muted, fontSize: 11 },
        min: 0,
        max: (v: { max: number }) => Math.max(2, Math.ceil(v.max * 1.32)),
        axisLabel: { color: pal.muted, fontSize: 11, fontFamily: 'IBM Plex Mono, monospace', formatter: (v: number) => `${v}x` },
        splitLine: { lineStyle: { color: pal.splitLine } },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: items.length <= 4 ? 72 : 48,
          barCategoryGap: '42%',
          itemStyle: { borderRadius: [5, 5, 0, 0] },
          label: {
            show: true,
            position: 'top',
            fontSize: 13,
            fontWeight: 600,
            fontFamily: 'IBM Plex Mono, monospace',
            color: pal.text,
            lineHeight: 18,
            formatter: (p: unknown) => {
              const ev = (p as { data?: { ev?: TodayEvent } })?.data?.ev;
              const r = ev?.volumeRatio ?? 0;
              const chg = ev?.priceChangeTodayPct;
              return `${r.toFixed(1)}x\n${chg != null ? `${chg >= 0 ? '+' : ''}${chg.toFixed(1)}%` : ''}`;
            },
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: pal.secondary, type: 'dashed', width: 1 },
            label: { formatter: '常态 1.0x', position: 'insideEndTop', color: pal.muted, fontSize: 10 },
            data: [{ yAxis: 1 }],
          },
          data: items.map((it) => ({
            value: Number(it.ratio.toFixed(2)),
            ev: it.ev,
            itemStyle: {
              color:
                it.ev.direction === 'positive'
                  ? getPulseColor(42, conv, isDark, false)
                  : it.ev.direction === 'negative'
                    ? getPulseColor(-42, conv, isDark, false)
                    : isDark ? '#d8a34d' : '#c98f22',
            },
          })),
        },
      ],
    };
  }, [items, isDark, conv]);

  const evById = useMemo(() => new Map(items.map((it) => [it.ev.id, it.ev])), [items]);
  const moveItems: DeltaBarItem[] = items
    .filter((it) => it.ev.priceChangeTodayPct != null)
    .map((it) => ({
      id: it.ev.id,
      label: `${it.label} 放量${it.ratio.toFixed(1)}x`,
      value: it.ev.priceChangeTodayPct!,
      unitText: '%',
      tag: `${it.ratio.toFixed(1)}x`,
      colorScore: it.ev.priceChangeTodayPct! * 8,
      tipLines: [
        ['放量倍数', `${it.ratio.toFixed(1)}x`],
        ['时点涨跌', fmtSigned(it.ev.priceChangeTodayPct, 1, '%')],
        ['相对板块强弱', fmtSigned(it.ev.relStrengthPct, 1, '%')],
      ],
    }));

  if (mode === 'pulse') {
    return (
      <div>
        <SubBar
          left={
            <>
              <SubButton active={view === 'volumeBar'} onClick={() => setView('volumeBar')}>放量柱状图</SubButton>
              <SubButton active={view === 'moveBar'} onClick={() => setView('moveBar')}>异动涨跌幅对比</SubButton>
            </>
          }
          right={<span>仅含近24小时触发放量异动的 {items.length} 只标的 · 点击柱子查看消息详情</span>}
        />
        {items.length === 0 ? (
          <div className="py-16 text-center text-[12px] text-[var(--text-muted)]">近24小时内当前市场暂无异常放量事件</div>
        ) : view === 'volumeBar' ? (
          <EChartBox option={barOption} height="400px" testId="today-sentiment-volume-bar" onChartClick={(p: unknown) => { const ev = (p as { data?: { ev?: TodayEvent } })?.data?.ev; if (ev) openEvents([ev]); }} />
        ) : (
          <DeltaBarChart items={moveItems} height={280} onSelectItem={(it) => { const ev = evById.get(it.id); if (ev) openEvents([ev]); }} />
        )}
      </div>
    );
  }

  return (
    <div>
      <SubBar left={<span className="text-[12px] text-[var(--text-secondary)]">近24小时量价异动事件（按放量倍数排序）</span>} right={<span>共 {items.length} 条</span>} />
      {items.length === 0 ? (
        <div className="py-16 text-center text-[12px] text-[var(--text-muted)]">近24小时内当前市场暂无异常放量事件</div>
      ) : (
        renderTable(
          <>
            <Th>发生时间</Th>
            <Th>异动类型</Th>
            <Th className="text-right">放量倍数</Th>
            <Th className="text-right">时点涨跌</Th>
            <Th className="text-right">相对强弱</Th>
            <Th>催化确认</Th>
            <Th>相关标的</Th>
            <Th>事件说明</Th>
          </>,
          items.map(({ ev }) => (
            <tr key={ev.id} {...trProps(ev)}>
              <td className="py-2.5 px-2.5">{timeCell(ev.effectiveTimeIso)}</td>
              <td className="py-2.5 px-2.5 whitespace-nowrap text-[11.5px] font-medium text-[var(--text-primary)]">{ev.categoryTag}</td>
              <td className="py-2.5 px-2.5 text-right font-mono-num">
                <span className={`px-1.5 py-0.5 rounded ${(ev.volumeRatio ?? 0) >= 2.5 ? 'bg-[var(--sig-warn)]/15 text-[var(--sig-warn)] font-semibold' : 'text-[var(--text-primary)] font-medium'}`}>
                  {ev.volumeRatio != null ? `${ev.volumeRatio.toFixed(1)}x` : '—'}
                </span>
              </td>
              <td className={`py-2.5 px-2.5 text-right font-mono-num text-[12px] ${toneClass(ev.priceChangeTodayPct, conv)}`}>{fmtSigned(ev.priceChangeTodayPct, 1, '%')}</td>
              <td className={`py-2.5 px-2.5 text-right font-mono-num text-[12px] ${toneClass(ev.relStrengthPct, conv)}`}>{fmtSigned(ev.relStrengthPct, 1, '%')}</td>
              <td className="py-2.5 px-2.5 text-[11px] whitespace-nowrap">
                <span className={`px-1.5 py-0.5 rounded ${ev.hasPublicCatalyst ? 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]' : 'bg-[var(--sig-warn)]/12 text-[var(--sig-warn)]'}`}>
                  {ev.hasPublicCatalyst ? '有公开催化' : '原因待确认'}
                </span>
              </td>
              <td className="py-2.5 px-2.5">{symChips(ev)}</td>
              <td className="py-2.5 px-2.5 text-[11.5px] text-[var(--text-secondary)] max-w-[280px] truncate" title={ev.title}>{ev.summary || ev.title}</td>
            </tr>
          )),
        )
      )}
    </div>
  );
}

// ==================== 资金流向 ====================

function FlowDim(ctx: Ctx) {
  const { events, mode, conv, renderTable, trProps, timeCell, symChips, deltaPill, openEvents, visibleSymbols } = ctx;
  const isDark = useAppStore((s) => s.theme === 'dark');
  const [group, setGroup] = useState<'13f' | 'form4' | 'corp'>('13f');
  const [graphType, setGraphType] = useState<'sankey' | 'bar'>('sankey');

  const groups = useMemo(() => {
    const m = { '13f': [] as TodayEvent[], form4: [] as TodayEvent[], corp: [] as TodayEvent[] };
    for (const ev of events) {
      if (ev.sourceType === '13f') m['13f'].push(ev);
      else if (ev.sourceType === 'form4') m.form4.push(ev);
      else m.corp.push(ev);
    }
    return m;
  }, [events]);

  const totalCount = groups['13f'].length + groups.form4.length + groups.corp.length;
  const activeGroup: '13f' | 'form4' | 'corp' =
    groups[group].length > 0 || totalCount === 0
      ? group
      : groups['13f'].length > 0 ? '13f' : groups.form4.length > 0 ? 'form4' : 'corp';

  const gEvs = useMemo(
    () => [...groups[activeGroup]].sort((a, b) => Date.parse(b.effectiveTimeIso) - Date.parse(a.effectiveTimeIso)),
    [groups, activeGroup],
  );

  const groupTabs = (
    <>
      {groups['13f'].length > 0 && <SubButton active={activeGroup === '13f'} onClick={() => setGroup('13f')}>机构 13F ({groups['13f'].length})</SubButton>}
      {groups.form4.length > 0 && <SubButton active={activeGroup === 'form4'} onClick={() => setGroup('form4')}>内部人交易 ({groups.form4.length})</SubButton>}
      {groups.corp.length > 0 && <SubButton active={activeGroup === 'corp'} onClick={() => setGroup('corp')}>公司行动 ({groups.corp.length})</SubButton>}
      {totalCount === 0 && <span className="text-[12px] text-[var(--text-muted)]">近24h暂无资金披露</span>}
    </>
  );

  const { sankeyOption, nodeEventsMap } = useMemo(() => {
    const pal = getChartPalette(isDark ? 'dark' : 'light');
    const nodes = new Map<string, { name: string; level: number }>();
    const linkMap = new Map<string, number>();
    const evMap = new Map<string, TodayEvent[]>();

    const touchNode = (name: string, level: number, ev: TodayEvent) => {
      if (!nodes.has(name)) nodes.set(name, { name, level });
      const arr = evMap.get(name) ?? [];
      if (!arr.some((e) => e.id === ev.id)) arr.push(ev);
      evMap.set(name, arr);
    };
    const addLink = (s: string, t: string, v: number) => {
      const k = `${s}||${t}`;
      linkMap.set(k, (linkMap.get(k) ?? 0) + v);
    };

    for (const ev of gEvs) {
      const syms = visibleSymbols(ev);
      if (syms.length === 0) continue;
      const actor = actorOf(ev);
      const act = chipActionLabel(ev);
      const amt = ev.estAmountM ?? 10;
      touchNode(actor, 0, ev);
      touchNode(act, 1, ev);
      addLink(actor, act, amt);
      const per = Math.max(1, amt / syms.length);
      for (const s of syms) {
        touchNode(s, 2, ev);
        addLink(act, s, per);
      }
    }

    const colColor = (level: number, name: string) => {
      if (level === 2) return getPulseColor(12, conv, isDark, false);
      if (level === 1) {
        const isSell = name.includes('减持') || name.includes('清仓') || name.includes('卖出');
        const isBuy = name.includes('建仓') || name.includes('增持') || name.includes('买入');
        if (isSell) return getPulseColor(-35, conv, isDark, false);
        if (isBuy) return getPulseColor(35, conv, isDark, false);
      }
      return isDark ? '#7f93a8' : '#6d8299';
    };

    const links = Array.from(linkMap.entries()).map(([k, v]) => {
      const [source, target] = k.split('||');
      return { source, target, value: Number(v.toFixed(1)) };
    });

    const opt: EChartsOption = {
      tooltip: {
        trigger: 'item',
        backgroundColor: pal.panel,
        borderColor: pal.border,
        textStyle: { color: pal.text, fontSize: 12 },
        formatter: (p: unknown) => {
          const d = p as { dataType?: string; name?: string; value?: number };
          if (d.dataType === 'edge') return `近24h估算变动金额：<b>$${(d.value ?? 0).toFixed(1)}M</b>`;
          const evs = evMap.get(d.name ?? '') ?? [];
          const sum = evs.reduce((acc, e) => acc + (e.estAmountM ?? 0), 0);
          return `<div style="font-weight:600;color:${pal.text};margin-bottom:3px">${d.name}</div><div style="color:${pal.secondary};font-size:11px">近24h相关事件 ${evs.length} 条 · 合计约 $${sum.toFixed(1)}M</div>`;
        },
      },
      series: [
        {
          type: 'sankey',
          left: 105,
          right: 105,
          top: 22,
          bottom: 22,
          nodeWidth: 14,
          nodeGap: 20,
          layoutIterations: 32,
          emphasis: { focus: 'adjacency' },
          lineStyle: { color: 'source', opacity: 0.26, curveness: 0.5 },
          label: { color: pal.text, fontSize: 11.5, fontWeight: 500 },
          itemStyle: { borderWidth: 0, borderRadius: 2 },
          data: Array.from(nodes.values()).map((n) => ({ name: n.name, itemStyle: { color: colColor(n.level, n.name) } })),
          links,
        },
      ],
    };

    return { sankeyOption: opt, nodeEventsMap: evMap };
  }, [gEvs, isDark, conv, visibleSymbols]);

  const evById = useMemo(() => new Map(gEvs.map((e) => [e.id, e])), [gEvs]);
  const barItems: DeltaBarItem[] = gEvs.map((ev) => {
    const amt = ev.estAmountM ?? 0;
    const sell = isSellAction(ev);
    return {
      id: ev.id,
      label: `${actorOf(ev)} · ${chipActionLabel(ev)}`,
      value: sell ? -amt : amt,
      unitText: '$M',
      colorScore: sell ? -35 : 35,
      tipLines: [
        ['主体', actorOf(ev)],
        ['动作', chipActionLabel(ev)],
        ['估算金额', `$${amt.toFixed(1)}M`],
        ['披露时间', `${fmtClock(ev.effectiveTimeIso)} (${fmtRelativeTime(ev.effectiveTimeIso, TODAY_AS_OF_MS)})`],
      ],
    };
  });

  return (
    <div>
      <SubBar
        left={groupTabs}
        right={
          mode === 'pulse' ? (
            <span className="flex items-center gap-1">
              <SubButton active={graphType === 'sankey'} onClick={() => setGraphType('sankey')}>流向桑基</SubButton>
              <SubButton active={graphType === 'bar'} onClick={() => setGraphType('bar')}>金额正负条形</SubButton>
            </span>
          ) : (
            <span>近24小时新披露 {gEvs.length} 条</span>
          )
        }
      />

      {mode === 'pulse' ? (
        gEvs.length === 0 ? (
          <div className="py-16 text-center text-[12px] text-[var(--text-muted)]">近24小时窗口内暂无该类资金披露记录</div>
        ) : graphType === 'sankey' ? (
          <div>
            <EChartBox
              option={sankeyOption}
              height={`${Math.max(340, gEvs.length * 56 + 110)}px`}
              testId="today-flow-24h-sankey"
              onChartClick={(p: unknown) => {
                const name = (p as { name?: string; dataType?: string })?.name;
                if (!name) return;
                const evs = nodeEventsMap.get(name);
                if (evs && evs.length > 0) openEvents(evs);
              }}
            />
            <p className="mt-2 text-[11px] text-[var(--text-muted)]">
              仅统计近 24 小时窗口内新披露的变动（非历史季度全量持仓）；三列依次为「披露主体 → 动作 → 个股」，带宽=本次估算变动金额。点击节点查看对应 24h 事件详情。
            </p>
          </div>
        ) : (
          <DeltaBarChart items={barItems} height={Math.max(260, barItems.length * 38 + 60)} onSelectItem={(it) => { const ev = evById.get(it.id); if (ev) openEvents([ev]); }} />
        )
      ) : gEvs.length === 0 ? (
        <div className="py-16 text-center text-[12px] text-[var(--text-muted)]">近24小时窗口内暂无该类资金披露记录</div>
      ) : (
        renderTable(
          <>
            <Th>披露时间</Th>
            <Th>{activeGroup === '13f' ? '机构' : activeGroup === 'form4' ? '身份' : '主体'}</Th>
            <Th>标的</Th>
            <Th>动作</Th>
            <Th className="text-right">估算金额</Th>
            <Th>口径/背景</Th>
            <Th>变化标签</Th>
          </>,
          gEvs.map((ev) => (
            <tr key={ev.id} {...trProps(ev)}>
              <td className="py-2.5 px-2.5">{timeCell(ev.effectiveTimeIso)}</td>
              <td className="py-2.5 px-2.5 text-[12px] text-[var(--text-primary)] font-medium max-w-[150px] truncate" title={actorOf(ev)}>{actorOf(ev)}</td>
              <td className="py-2.5 px-2.5">{symChips(ev)}</td>
              <td className="py-2.5 px-2.5 whitespace-nowrap">
                <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] bg-[var(--bg-elevated)] ${isSellAction(ev) ? toneClass(-1, conv) : toneClass(1, conv)}`}>
                  {chipActionLabel(ev)}
                </span>
                {ev.isRoutinePlan && <div className="text-[10px] text-[var(--text-muted)] mt-0.5">常规计划内</div>}
              </td>
              <td className="py-2.5 px-2.5 text-right font-mono-num text-[12px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
                {ev.estAmountM != null ? `$${ev.estAmountM.toFixed(ev.estAmountM < 10 ? 1 : 0)}M` : '—'}
              </td>
              <td className="py-2.5 px-2.5 text-[11px] text-[var(--text-muted)] max-w-[190px] truncate" title={ev.txOrReportDate || ev.amendmentNote || ''}>
                {ev.txOrReportDate || ev.amendmentNote || ev.summary}
              </td>
              <td className="py-2.5 px-2.5">{deltaPill(ev.deltaHighlight || ev.categoryTag, ev.direction)}</td>
            </tr>
          )),
        )
      )}
    </div>
  );
}

// ==================== 投资机会 ====================

function OpportunityDim(ctx: Ctx) {
  const { events, mode, conv, renderTable, trProps, timeCell, symChips, deltaPill, openEvents, visibleSymbols } = ctx;
  const [userView, setUserView] = useState<'quad' | 'epsBar' | 'timeline' | null>(null);

  const quadPoints: EvPoint[] = useMemo(() => {
    const out: EvPoint[] = [];
    for (const ev of events) {
      if (ev.epsRevisionPct == null || ev.priceChangeTodayPct == null) continue;
      const syms = visibleSymbols(ev);
      if (syms.length === 0) continue;
      const sym = syms[0].replace(/\.(SZ|SH)$/i, '');
      out.push({
        symbol: sym,
        name: sym,
        x: ev.priceChangeTodayPct,
        y: ev.epsRevisionPct,
        size: ev.importance,
        colorScore: ev.epsRevisionPct * 6,
        label: `${sym} ${fmtSigned(ev.epsRevisionPct, 1, '%')}`,
        ev,
        tipRows: [
          ['EPS 预期修正', fmtSigned(ev.epsRevisionPct, 1, '%')],
          ['当日股价反应', fmtSigned(ev.priceChangeTodayPct, 1, '%')],
          ['消息内 IRR 变化', fmtSigned(ev.irrDeltaPp, 1, 'pp')],
          ['预期方向', directionLabel(ev.direction)],
        ],
      });
    }
    return out;
  }, [events, visibleSymbols]);

  const view: 'quad' | 'epsBar' | 'timeline' = userView ?? (quadPoints.length >= 3 ? 'quad' : 'timeline');

  const epsBarItems: DeltaBarItem[] = useMemo(() => {
    return events
      .filter((ev) => ev.epsRevisionPct != null)
      .map((ev) => ({
        id: ev.id,
        label: `${ev.sourceType === 'estimate' ? '一致预期' : ev.broker || '观点'} · ${ev.deltaHighlight}`,
        value: ev.epsRevisionPct!,
        unitText: '%',
        tag: ev.irrDeltaPp != null ? `IRR ${fmtSigned(ev.irrDeltaPp, 1, 'pp')}` : undefined,
        colorScore: ev.epsRevisionPct! * 6,
        tipLines: [
          ['EPS 修正幅度', fmtSigned(ev.epsRevisionPct, 1, '%')],
          ['消息内 IRR 变化', fmtSigned(ev.irrDeltaPp, 1, 'pp')],
          ['当日股价反应', fmtSigned(ev.priceChangeTodayPct, 1, '%')],
        ],
      }));
  }, [events]);
  const epsEvById = useMemo(() => new Map(events.filter((e) => e.epsRevisionPct != null).map((e) => [e.id, e])), [events]);

  if (mode === 'pulse') {
    return (
      <div>
        <SubBar
          left={
            <>
              <SubButton active={view === 'quad'} onClick={() => setUserView('quad')}>EPS修正 × 股价反应</SubButton>
              <SubButton active={view === 'epsBar'} onClick={() => setUserView('epsBar')}>预期修正幅度条形</SubButton>
              <SubButton active={view === 'timeline'} onClick={() => setUserView('timeline')}>24h 观点时间轴</SubButton>
            </>
          }
          right={<span>近24小时预期/观点消息 {events.length} 条（量化点 {quadPoints.length} 个）· 点击看详情</span>}
        />
        {view === 'quad' ? (
          <QuadrantScatter
            xName="消息发生时股价涨跌 (%) →"
            yName="24h EPS 预期修正 (%) ↑"
            quadrants={['上修未涨 · 预期差机会', '上修上涨 · 正向共振', '下修下跌 · 风险释放', '下修上涨 · 背离风险']}
            height={480}
            onSelectEvent={(ev) => openEvents([ev])}
            points={quadPoints}
          />
        ) : view === 'epsBar' ? (
          <DeltaBarChart items={epsBarItems} height={Math.max(260, epsBarItems.length * 42 + 60)} onSelectItem={(it) => { const ev = epsEvById.get(it.id); if (ev) openEvents([ev]); }} />
        ) : (
          <TodayEventTimeline events={events} lanes={false} height={420} onSelectEvents={openEvents} />
        )}
      </div>
    );
  }

  return (
    <div>
      <SubBar left={<span className="text-[12px] text-[var(--text-secondary)]">近24小时预期与观点变化（按时间排序）</span>} right={<span>共 {events.length} 条</span>} />
      {events.length === 0 ? (
        <div className="py-16 text-center text-[12px] text-[var(--text-muted)]">近24小时内暂无该范围的预期变化消息</div>
      ) : (
        renderTable(
          <>
            <Th>时间</Th>
            <Th>标的</Th>
            <Th>来源</Th>
            <Th>变化结论</Th>
            <Th className="text-right">EPS修正</Th>
            <Th className="text-right">消息内IRRΔ</Th>
            <Th>目标价 / 评级</Th>
            <Th>核心逻辑</Th>
          </>,
          [...events]
            .sort((a, b) => Date.parse(b.effectiveTimeIso) - Date.parse(a.effectiveTimeIso))
            .map((ev) => (
              <tr key={ev.id} {...trProps(ev)}>
                <td className="py-2.5 px-2.5">{timeCell(ev.effectiveTimeIso)}</td>
                <td className="py-2.5 px-2.5">{symChips(ev)}</td>
                <td className="py-2.5 px-2.5 text-[11.5px] text-[var(--text-secondary)] whitespace-nowrap max-w-[120px] truncate" title={ev.sourceName}>
                  {ev.broker || (ev.sourceType === 'estimate' ? '一致预期' : ev.investorName || SOURCE_LABELS[ev.sourceType])}
                </td>
                <td className="py-2.5 px-2.5">{deltaPill(ev.deltaHighlight || ev.categoryTag, ev.direction)}</td>
                <td className={`py-2.5 px-2.5 text-right font-mono-num text-[12px] ${toneClass(ev.epsRevisionPct, conv)}`}>{fmtSigned(ev.epsRevisionPct, 1, '%')}</td>
                <td className={`py-2.5 px-2.5 text-right font-mono-num text-[12px] ${toneClass(ev.irrDeltaPp, conv)}`}>{fmtSigned(ev.irrDeltaPp, 1, 'pp')}</td>
                <td className="py-2.5 px-2.5 text-[11px] text-[var(--text-secondary)] max-w-[160px] truncate" title={ev.targetChange || ev.ratingChange || ''}>
                  {ev.targetChange || ev.ratingChange || <span className="text-[var(--text-muted)]">—</span>}
                </td>
                <td className="py-2.5 px-2.5 text-[11.5px] text-[var(--text-secondary)] max-w-[260px] truncate" title={ev.summary}>{ev.summary}</td>
              </tr>
            )),
        )
      )}
    </div>
  );
}
