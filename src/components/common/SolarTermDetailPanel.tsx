import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import type { ReactNode } from 'react';
import { ArrowUpRight, Flame, Lock } from 'lucide-react';
import type { MerrillClockSnapshot } from '../../data/mockMerrillClock';
import { SPREAD_GRAIN_OPTIONS, getSolarTermDetail, type SpreadGrain } from '../../data/mockSolarTermDetail';
import { useAppStore } from '../../store/useAppStore';
import { StyleAllocationTreemap } from '../portfolio/StyleAllocationTreemap';
import { EChartBox, getChartPalette } from './EChartBox';

function fmtSignedPct(v: number, digits = 1): string {
  const s = Math.abs(v).toFixed(digits);
  if (v > 0) return `+${s}%`;
  if (v < 0) return `−${s}%`;
  return `${s}%`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * 节气详情面板（右上角小卡片点开 / 我的组合图形视图内嵌）：
 * 节气进度轴（棘轮 1 升温 / 棘轮 2 收敛）→ 棘轮锁定提示 → 剪刀差 D(t) 与历史收敛走势
 * → 当前节气标准配比 × 实盘持仓方块图（四季主线按标准配比等比，列内是持仓股票代码方块 + 多配/缺配）。
 */
export function SolarTermDetailPanel({
  snapshot,
  onGoPortfolio,
  onSelectSymbol,
  headerRight,
  valuationSlot,
}: {
  snapshot: MerrillClockSnapshot;
  onGoPortfolio: () => void;
  /** 点击配比方块里的股票代码时触发；缺省打开个股抽屉 */
  onSelectSymbol?: (symbol: string) => void;
  /** 头部右侧插槽（原「刻度详情」位置，现放 图形 / 表格 切换） */
  headerRight?: ReactNode;
  /** 估值参考插槽：渲染在剪刀差区块上方 */
  valuationSlot?: ReactNode;
}) {
  const theme = useAppStore((s) => s.theme);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);
  // 剪刀差走势粒度：日线 / 周线 / 月线 / 年线（每个点 = 1 交易日 / 1 周 / 1 月 / 1 年）
  const [grain, setGrain] = useState<SpreadGrain>('day');
  const detail = useMemo(() => getSolarTermDetail(snapshot, grain), [snapshot, grain]);
  const grainOption = SPREAD_GRAIN_OPTIONS.find((o) => o.key === grain) ?? SPREAD_GRAIN_OPTIONS[0];
  const palette = useMemo(() => getChartPalette(theme), [theme]);

  const { ruler, spread, ratchet } = detail;

  // 当前所处刻度：最后一个已到达的节点
  let currentIdx = 0;
  for (let i = 0; i < ruler.length; i += 1) {
    if (detail.progressPct >= ruler[i].pct) currentIdx = i;
  }
  const peakNode = ruler[3];
  const pointerLeft = clamp(detail.progressPct, 2, 98);

  const chartOption = useMemo<EChartsOption>(() => {
    const dates = spread.series.map((p) => p.date);
    const values = spread.series.map((p) => p.value);
    const labelInterval = grain === 'day' ? 6 : grain === 'week' ? 3 : grain === 'month' ? 5 : 0;
    return {
      grid: { left: 46, right: 18, top: 26, bottom: 24 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: palette.panel,
        borderColor: palette.border,
        textStyle: { color: palette.text, fontSize: 11 },
        formatter: (params: unknown) => {
          const arr = params as { axisValue?: string; dataIndex?: number; data?: number }[];
          const p = arr && arr[0];
          if (!p) return '';
          const pt = typeof p.dataIndex === 'number' ? spread.series[p.dataIndex] : undefined;
          const label = pt ? pt.fullDate : p.axisValue;
          return `${label}${grainOption.label} · D(t) ${Number(p.data).toFixed(2)}%`;
        },
      },
      xAxis: {
        type: 'category',
        data: dates,
        boundaryGap: false,
        axisLine: { lineStyle: { color: palette.border } },
        axisTick: { show: false },
        axisLabel: {
          color: palette.muted,
          fontSize: 9.5,
          interval: labelInterval,
          formatter: (v: string) => v,
        },
      },
      yAxis: {
        type: 'value',
        min: -8,
        max: 3,
        interval: 2.75,
        axisLabel: {
          color: palette.muted,
          fontSize: 10,
          formatter: (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`,
        },
        splitLine: { lineStyle: { color: palette.splitLine } },
      },
      series: [
        {
          name: '相对剪刀差 D(t)',
          type: 'line',
          data: values,
          smooth: false,
          symbol: 'circle',
          symbolSize: grain === 'day' ? 0 : grain === 'week' ? 4 : 6,
          showSymbol: grain !== 'day',
          lineStyle: { color: palette.red, width: 2 },
          itemStyle: { color: palette.red, borderColor: palette.panel, borderWidth: 1 },
          areaStyle: { color: 'rgba(220, 60, 69, 0.08)' },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: palette.warn, type: 'dashed', width: 1.2 },
            label: {
              formatter: `换季收敛触发线 (+${spread.triggerLineValue.toFixed(1)}%)`,
              position: 'insideEndTop',
              color: palette.warn,
              fontSize: 10,
            },
            data: [{ yAxis: spread.triggerLineValue }],
          },
          markPoint: spread.peakDate
            ? {
                symbol: 'circle',
                symbolSize: 7,
                itemStyle: { color: palette.red, borderColor: palette.panel, borderWidth: 1.5 },
                label: {
                  formatter: '峰值 D_max 拐点',
                  position: 'top',
                  color: palette.red,
                  fontSize: 10,
                },
                data: [{ name: '峰值 D_max 拐点', coord: [spread.peakDate, spread.dMax], value: spread.dMax }],
              }
            : undefined,
        },
      ],
    };
  }, [spread, palette, grain, grainOption.label]);

  return (
    <div className="space-y-5">
      {/* ── 1. 季节 / 节气 + 进度轴 + 棘轮锁定 ───────────────────────── */}
      <div className="space-y-4">
        {/* 头部：季节 + 节气 + 锁（点开看棘轮锁定说明）+ 当前进度；右侧点开刻度详情 */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="px-2 py-1 rounded-md border text-[12px] font-semibold whitespace-nowrap"
              style={{ borderColor: palette.red, color: palette.red }}
            >
              {detail.seasonTitle}
            </span>
            <span className="text-[22px] font-bold text-[var(--text-primary)] leading-none whitespace-nowrap">
              {detail.termName}
            </span>
            {ratchet.locked && (
              <span
                title="棘轮锁定"
                className="inline-flex items-center gap-1 h-6 px-2 rounded-md border shrink-0 text-[11.5px] font-medium whitespace-nowrap"
                style={{
                  borderColor: 'var(--sig-warn)',
                  color: 'var(--sig-warn)',
                  backgroundColor: 'var(--sig-warn-bg)',
                }}
              >
                <Lock className="w-3.5 h-3.5" />
                反抽消化中
              </span>
            )}
          </div>
          {headerRight}
        </div>

        {/* 进度轴：只显示 5 个刻度名 + 当前指针（刻度详情内容已隐藏） */}
        <div className="px-1">
          <div className="relative mt-8 mb-1.5">
            {/* 当前实际运行节点（按时间进度定位） */}
            <div
              className="absolute -top-1.5 -bottom-1.5 z-20 flex items-center pointer-events-none"
              style={{ left: `${pointerLeft}%`, transform: 'translateX(-50%)' }}
            >
              <span className="block w-[3px] h-5 rounded-full bg-[#4A4038] ring-2 ring-[var(--bg-panel)]" />
            </div>
            <div
              className="absolute -top-8 z-30 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#4A4038] text-white text-[10.5px] font-mono-num whitespace-nowrap"
              style={{ left: `${pointerLeft}%` }}
            >
              {detail.progressPct.toFixed(1)}%
              <span className="absolute left-1/2 -bottom-[3px] -translate-x-1/2 w-2 h-2 rotate-45 bg-[#4A4038]" />
            </div>

            {/* 轨道：由浅到深再到浅——大暑（75%）最热颜色最深，之后向立秋过渡到秋季金色并变浅 */}
            <div
              className="relative h-2 rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, rgba(220,60,69,0.28) 0%, rgba(220,60,69,0.62) 48%, #DC3C45 75%, rgba(183,121,31,0.78) 90%, rgba(183,121,31,0.42) 100%)',
              }}
            >

              {ruler.map((node, i) => {
                const isCurrent = i === currentIdx;
                const isPeak = i === 3;
                const isEdgeEnd = i === ruler.length - 1;
                return (
                  <div
                    key={node.name}
                    className="absolute top-1/2"
                    style={{
                      left: `${node.pct}%`,
                      transform: isEdgeEnd ? 'translate(-100%, -50%)' : 'translate(-50%, -50%)',
                    }}
                  >
                    {isPeak ? (
                      <span
                        className="w-5 h-5 rounded-full bg-[var(--bg-panel)] flex items-center justify-center border"
                        style={{ borderColor: palette.red }}
                        title={`${node.name}：最热极值锚点 (${node.pct}%)`}
                      >
                        <Flame className="w-3 h-3" style={{ color: palette.red }} />
                      </span>
                    ) : (
                      <span
                        className={`w-3.5 h-3.5 rounded-full bg-[var(--bg-panel)] border-2 block ${
                          isCurrent ? 'border-[var(--text-primary)]' : 'border-[var(--text-muted)]'
                        }`}
                        title={isCurrent ? `${node.name}：当前节气` : node.name}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 刻度标签：只显示刻度名 */}
          <div className="relative h-5">
            {ruler.map((node, i) => {
              const isCurrent = i === currentIdx;
              const isEdgeEnd = i === ruler.length - 1;
              return (
                <div
                  key={node.name}
                  className="absolute top-0 leading-tight whitespace-nowrap"
                  style={{
                    left: `${node.pct}%`,
                    transform: isEdgeEnd ? 'translateX(-100%)' : i === 0 ? 'translateX(0)' : 'translateX(-50%)',
                    textAlign: isEdgeEnd ? 'right' : i === 0 ? 'left' : 'center',
                  }}
                >
                  <div
                    className={`text-[12px] ${
                      isCurrent
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {node.name}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 棘轮锁定说明：常驻展示，放在换季建议上方（无底色，纯文本） */}
        {ratchet.locked && (
          <div
            className="px-0.5 text-[12px] leading-relaxed text-[var(--text-secondary)]"
          >
            <span>
              <strong className="text-[var(--text-primary)]">
                🔒 单向持有不倒车（第 {ratchet.days} 个交易日 · 回撤 {ratchet.drawdownPct.toFixed(1)}%）：
              </strong>
              节气进度锁定，已连续 {ratchet.days} 个交易日；消费服务权益代理较季内高点回撤{' '}
              {ratchet.laggingDrawdownPct.toFixed(4)}%，等待价差重新确认。
            </span>
          </div>
        )}

        {/* 换季建议（纯文本、无底色，不用红色——红色只留给注意项；与锁说明重复的细节已去掉） */}
        <div className="px-0.5 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
          <span className="font-medium text-[var(--text-primary)]">→ 换季建仓：</span>
          等待价差重新确认，周频季节信号决定换季。
        </div>
      </div>

      {/* 估值参考（我的组合 vs SPY / QQQ），紧贴剪刀差上方 */}
      {valuationSlot}

      {/* ── 2. 剪刀差（Spread）定量证据与历史收敛走势 ────────────────── */}
      <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
              剪刀差（Spread）
            </h3>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              主导资产「{spread.dominantAsset}」 vs 接棒资产「{spread.successorAsset}」
            </p>
          </div>
          <div className="flex items-center gap-1 p-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] shrink-0">
            {SPREAD_GRAIN_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setGrain(opt.key)}
                aria-pressed={grain === opt.key}
                className={`px-2 py-0.5 text-[11px] rounded-sm cursor-pointer whitespace-nowrap ${
                  grain === opt.key
                    ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-[var(--border-subtle)] p-3">
            <div className="text-[11px] text-[var(--text-muted)]">当前剪刀差 D(t)</div>
            <div
              className="mt-1 font-mono-num text-[22px] font-semibold leading-none"
              style={{ color: spread.currentD >= 0 ? 'var(--sig-green)' : 'var(--sig-red)' }}
            >
              {fmtSignedPct(spread.currentD)}
            </div>
            <div className="mt-1.5 text-[10.5px] text-[var(--text-muted)]">领先幅度</div>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] p-3">
            <div className="text-[11px] text-[var(--text-muted)]">本季极值 D_max</div>
            <div className="mt-1 font-mono-num text-[22px] font-semibold leading-none text-[var(--text-primary)]">
              {fmtSignedPct(spread.dMax)}
            </div>
            <div className="mt-1.5 text-[10.5px] text-[var(--text-muted)]">{spread.peakAnchorText}</div>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--text-muted)]">收敛换季进度</span>
              <span className="font-mono-num text-[11px] font-semibold text-[var(--text-primary)]">
                {spread.convergencePct.toFixed(1)}%
              </span>
            </div>
            <div className="mt-3 h-1.5 rounded-full bg-[var(--bg-panel)] overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${clamp(spread.convergencePct, 0, 100)}%`,
                  backgroundColor: palette.warn,
                }}
              />
            </div>
            <div className="mt-2.5 text-[10.5px] text-[var(--text-muted)]">
              已回撤 {spread.pulledBackPct.toFixed(1)}% / 阈值 {spread.thresholdPct.toFixed(1)}% →{' '}
              {spread.handoverTermName}
            </div>
          </div>
        </div>

        <EChartBox option={chartOption} height={230} />

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 h-[2px]" style={{ backgroundColor: palette.red }} />
            相对剪刀差 D(t)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-2 h-2 rounded-full"
              style={{ backgroundColor: palette.red }}
            />
            本季峰值拐点 D_max
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-4 h-0 border-t border-dashed"
              style={{ borderColor: palette.warn }}
            />
            换季触发线
          </span>
        </div>
      </div>
      <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
            标准配比
          </h3>
          <button
            type="button"
            onClick={onGoPortfolio}
            className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap"
          >
            去总盘核对实盘缺口
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <StyleAllocationTreemap
          allocation={detail.allocation}
          onSelectSymbol={onSelectSymbol ?? openPulseDrawer}
        />
      </div>
    </div>
  );
}
