import { useMemo, useState } from 'react';
import type { EChartsOption, SeriesOption } from 'echarts';
import { ArrowLeft } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { CAPEX_REPORT_PERIOD, QUARTERLY_CAPEX_RECORDS } from '../../data/mockCapex';
import {
  aggregateSectorCapex,
  fmtMoneyM,
  fmtSignedMoneyM,
  fmtYoYPct,
  getCapexBubbleDiameter,
  getCapexColor,
  resolveCapexRecord,
} from '../../utils/capex';
import { EChartBox, getChartPalette } from '../common/EChartBox';

type CapexDirFilter = 'all' | 'up' | 'down';

export function QuarterlyCapexChart() {
  const market = useAppStore((s) => s.market);
  const theme = useAppStore((s) => s.theme);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);
  const isDark = theme === 'dark';
  const p = getChartPalette(theme);

  // Default: industry level; clicking an industry drills down to its constituent stocks
  const [viewMode, setViewMode] = useState<'sector' | 'stock'>('sector');
  const [selectedSector, setSelectedSector] = useState<string | null>(null);
  const [dirFilter, setDirFilter] = useState<CapexDirFilter>('all');

  const resolvedAll = useMemo(() => {
    return QUARTERLY_CAPEX_RECORDS
      .filter((r) => market === 'ALL' || r.market === market)
      .map(resolveCapexRecord);
  }, [market]);

  const effectiveSector =
    selectedSector && resolvedAll.some((r) => r.sector === selectedSector)
      ? selectedSector
      : null;

  const isDrilledStock = viewMode === 'stock' || effectiveSector !== null;

  const sectorBubbles = useMemo(() => {
    const all = aggregateSectorCapex(resolvedAll);
    return all.filter((sec) => {
      if (sec.comparableCount === 0 || sec.capexYoYPct === null || sec.revYoYPct === null) return false;
      if (dirFilter === 'up') return sec.capexDeltaUsdM > 0;
      if (dirFilter === 'down') return sec.capexDeltaUsdM < 0;
      return true;
    });
  }, [resolvedAll, dirFilter]);

  const stockScope = useMemo(() => {
    const list = effectiveSector
      ? resolvedAll.filter((s) => s.sector === effectiveSector)
      : resolvedAll;
    return list.filter((s) => {
      if (dirFilter === 'up') return (s.capexDeltaUsdM ?? 0) > 0;
      if (dirFilter === 'down') return (s.capexDeltaUsdM ?? 0) < 0;
      return true;
    });
  }, [resolvedAll, effectiveSector, dirFilter]);

  const comparableStocks = useMemo(
    () => stockScope.filter((s) => s.isComparable && s.capexYoYPct !== null && s.revYoYPct !== null),
    [stockScope],
  );

  // Non-comparable items (e.g. prior-year CapEx === 0) stay visible in detail list instead of distorting Y axis
  const nonComparableStocks = useMemo(() => {
    if (isDrilledStock) {
      return stockScope.filter((s) => !s.isComparable);
    }
    return resolvedAll.filter((s) => !s.isComparable);
  }, [isDrilledStock, stockScope, resolvedAll]);

  const chartOption: EChartsOption = useMemo(() => {
    interface PointItem {
      name: string;
      id: string;
      isSector: boolean;
      x: number;
      y: number;
      absDelta: number;
      delta: number;
      color: string;
      tooltipHtml: string;
    }

    const items: PointItem[] = !isDrilledStock
      ? (() => {
          const maxAbs = Math.max(1, ...sectorBubbles.map((s) => Math.abs(s.capexDeltaUsdM)));
          return sectorBubbles.map((s) => {
            const covText = `${s.comparableCount} / ${s.totalCount} 家`;
            const exclNote =
              s.excludedCount > 0
                ? `<div style="color:${p.muted};font-size:10.5px;margin-top:2px;">已剔除 ${s.excludedCount} 家：${s.excludedSymbols.map((e) => `${e.name}（${e.reason}）`).join('；')}</div>`
                : '';
            const ytdNote =
              s.ytdConvertedCount > 0
                ? `<div style="color:${p.muted};font-size:10.5px;">含 ${s.ytdConvertedCount} 家年初至今累计值换算单季度</div>`
                : '';
            const tooltipHtml = [
              `<div style="font-weight:600;margin-bottom:5px;">${s.sector} <span style="font-weight:400;color:${p.muted};font-size:11px;">${s.reportPeriod}</span></div>`,
              `<div style="display:flex;justify-content:space-between;gap:16px;"><span style="color:${p.muted};">本期资本开支</span><span style="font-family:IBM Plex Mono,monospace;">${fmtMoneyM(s.capexCurrUsdM, 'USD')}</span></div>`,
              `<div style="display:flex;justify-content:space-between;gap:16px;"><span style="color:${p.muted};">去年同期</span><span style="font-family:IBM Plex Mono,monospace;">${fmtMoneyM(s.capexPrevUsdM, 'USD')}</span></div>`,
              `<div style="display:flex;justify-content:space-between;gap:16px;"><span style="color:${p.muted};">同比增减金额</span><span style="font-family:IBM Plex Mono,monospace;font-weight:600;color:${s.capexDeltaUsdM >= 0 ? (isDark ? '#3CD19F' : '#0E9F6E') : (isDark ? '#F07178' : '#DC3C45')};">${fmtSignedMoneyM(s.capexDeltaUsdM, 'USD')}</span></div>`,
              `<div style="display:flex;justify-content:space-between;gap:16px;"><span style="color:${p.muted};">资本开支同比</span><span style="font-family:IBM Plex Mono,monospace;">${fmtYoYPct(s.capexYoYPct)}</span></div>`,
              `<div style="display:flex;justify-content:space-between;gap:16px;"><span style="color:${p.muted};">单季营收同比</span><span style="font-family:IBM Plex Mono,monospace;">${fmtYoYPct(s.revYoYPct)}</span></div>`,
              `<div style="display:flex;justify-content:space-between;gap:16px;"><span style="color:${p.muted};">TTM CapEx / 营收</span><span style="font-family:IBM Plex Mono,monospace;">${s.ttmCapexToRevPct !== null ? `${s.ttmCapexToRevPct.toFixed(1)}%` : '—'}</span></div>`,
              `<div style="display:flex;justify-content:space-between;gap:16px;margin-top:4px;padding-top:4px;border-top:1px solid ${p.border};"><span style="color:${p.muted};">样本覆盖</span><span style="font-family:IBM Plex Mono,monospace;">${covText}</span></div>`,
              `<div style="color:${p.muted};font-size:10.5px;">同批可比公司先汇总金额再计算增速 · ${s.currencyLabel}</div>`,
              ytdNote,
              exclNote,
              `<div style="color:${p.accent};font-size:10.5px;margin-top:3px;">点击气泡下钻到成分股 →</div>`,
            ].join('');
            return {
              name: s.sector,
              id: s.sector,
              isSector: true,
              x: s.revYoYPct!,
              y: s.capexYoYPct!,
              absDelta: Math.abs(s.capexDeltaUsdM),
              delta: s.capexDeltaUsdM,
              color: getCapexColor(s.capexDeltaUsdM, s.capexYoYPct, isDark),
              tooltipHtml: tooltipHtml + `<span data-max="${maxAbs}"></span>`,
            };
          });
        })()
      : comparableStocks.map((s) => {
          const isCn = s.currency === 'CNY';
          const origCurr = s.currency;
          const covSector = resolvedAll.filter((r) => r.sector === s.sector);
          const compSectorCnt = covSector.filter((r) => r.isComparable).length;
          const tooltipHtml = [
            `<div style="font-weight:600;margin-bottom:5px;">${s.symbol} ${s.name} <span style="font-weight:400;color:${p.muted};font-size:11px;">${s.reportPeriod}</span></div>`,
            `<div style="display:flex;justify-content:space-between;gap:16px;"><span style="color:${p.muted};">本期资本开支</span><span style="font-family:IBM Plex Mono,monospace;">${s.capexCurrOrigM !== null ? fmtMoneyM(s.capexCurrOrigM, origCurr) : '—'}</span></div>`,
            `<div style="display:flex;justify-content:space-between;gap:16px;"><span style="color:${p.muted};">去年同期</span><span style="font-family:IBM Plex Mono,monospace;">${s.capexPrevOrigM !== null ? fmtMoneyM(s.capexPrevOrigM, origCurr) : '—'}</span></div>`,
            `<div style="display:flex;justify-content:space-between;gap:16px;"><span style="color:${p.muted};">同比增减金额</span><span style="font-family:IBM Plex Mono,monospace;font-weight:600;color:${(s.capexDeltaOrigM ?? 0) >= 0 ? (isDark ? '#3CD19F' : '#0E9F6E') : (isDark ? '#F07178' : '#DC3C45')};">${s.capexDeltaOrigM !== null ? fmtSignedMoneyM(s.capexDeltaOrigM, origCurr) : '—'}</span></div>`,
            `<div style="display:flex;justify-content:space-between;gap:16px;"><span style="color:${p.muted};">资本开支同比</span><span style="font-family:IBM Plex Mono,monospace;">${fmtYoYPct(s.capexYoYPct)}</span></div>`,
            `<div style="display:flex;justify-content:space-between;gap:16px;"><span style="color:${p.muted};">单季营收同比</span><span style="font-family:IBM Plex Mono,monospace;">${fmtYoYPct(s.revYoYPct)}</span></div>`,
            `<div style="display:flex;justify-content:space-between;gap:16px;"><span style="color:${p.muted};">TTM CapEx / 营收</span><span style="font-family:IBM Plex Mono,monospace;">${s.ttmCapexToRevPct !== null ? `${s.ttmCapexToRevPct.toFixed(1)}%` : '—'}</span></div>`,
            `<div style="display:flex;justify-content:space-between;gap:16px;margin-top:4px;padding-top:4px;border-top:1px solid ${p.border};"><span style="color:${p.muted};">所属行业样本</span><span style="font-family:IBM Plex Mono,monospace;">${s.sector} (${compSectorCnt}/${covSector.length})</span></div>`,
            s.convertedFromYtd
              ? `<div style="color:${p.muted};font-size:10.5px;">口径：已由年初至今累计值换算为单季度</div>`
              : '',
            isCn
              ? `<div style="color:${p.muted};font-size:10.5px;">气泡面积按 USD/CNY = 7.2 折算金额统一比较</div>`
              : '',
            s.note ? `<div style="color:${p.secondary};font-size:10.5px;margin-top:2px;">${s.note}</div>` : '',
          ].join('');
          return {
            name: s.market === 'CN' ? s.name : s.symbol,
            id: s.symbol,
            isSector: false,
            x: s.revYoYPct!,
            y: s.capexYoYPct!,
            absDelta: Math.abs(s.capexDeltaUsdM ?? 0),
            delta: s.capexDeltaUsdM ?? 0,
            color: getCapexColor(s.capexDeltaUsdM ?? 0, s.capexYoYPct, isDark),
            tooltipHtml,
          };
        });

    const maxAbs = Math.max(1, ...items.map((i) => i.absDelta));
    const xs = items.map((i) => i.x);
    const ys = items.map((i) => i.y);
    const xMinRaw = xs.length ? Math.min(0, ...xs) : -20;
    const xMaxRaw = xs.length ? Math.max(0, ...xs) : 40;
    const yMinRaw = ys.length ? Math.min(0, ...ys) : -40;
    const yMaxRaw = ys.length ? Math.max(0, ...ys) : 60;

    const xPad = Math.max(6, (xMaxRaw - xMinRaw) * 0.14);
    const yPad = Math.max(10, (yMaxRaw - yMinRaw) * 0.14);
    const xMin = Math.floor((xMinRaw - xPad) / 5) * 5;
    const xMax = Math.ceil((xMaxRaw + xPad) / 5) * 5;
    const yMin = Math.floor((yMinRaw - yPad) / 10) * 10;
    const yMax = Math.ceil((yMaxRaw + yPad) / 10) * 10;

    // Equal-growth line y = x clipped to visible plot box
    const diagStart = Math.max(xMin, yMin);
    const diagEnd = Math.min(xMax, yMax);
    const diagCoords: [number, number][] =
      diagEnd > diagStart ? [[diagStart, diagStart], [diagEnd, diagEnd]] : [];

    const series: SeriesOption[] = [
      {
        type: 'scatter',
        z: 3,
        symbolSize: (val: number[]) => getCapexBubbleDiameter(val[2], maxAbs),
        label: {
          show: true,
          position: 'top',
          distance: 5,
          formatter: (pr: unknown) => (pr as { data: { name: string } }).data.name,
          color: p.secondary,
          fontSize: 10.5,
          textBorderColor: p.panel,
          textBorderWidth: 2.5,
        },
        labelLayout: { hideOverlap: true, moveOverlap: 'shiftY' },
        emphasis: {
          scale: 1.12,
          itemStyle: { opacity: 1 },
        },
        data: items.map((i) => ({
          name: i.name,
          symbolId: i.id,
          isSector: i.isSector,
          tooltipHtml: i.tooltipHtml,
          value: [i.x, i.y, i.absDelta, i.delta],
          itemStyle: {
            color: i.color,
            borderColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)',
            borderWidth: 1,
          },
        })),
        markLine: {
          silent: true,
          symbol: ['none', 'none'],
          label: { show: false },
          lineStyle: { color: p.muted, width: 1, type: 'solid', opacity: isDark ? 0.45 : 0.4 },
          data: [{ xAxis: 0 }, { yAxis: 0 }],
        },
      },
    ];

    if (diagCoords.length === 2) {
      series.push({
        type: 'line',
        z: 1,
        silent: true,
        symbol: 'none',
        lineStyle: {
          color: p.muted,
          width: 1.2,
          type: 'dashed',
          opacity: isDark ? 0.55 : 0.5,
        },
        data: diagCoords,
        endLabel: {
          show: true,
          formatter: '资本开支增速 = 营收增速',
          color: p.muted,
          fontSize: 10,
          distance: 6,
          offset: [-122, -10],
          textBorderColor: p.panel,
          textBorderWidth: 2.5,
        },
      } as SeriesOption);
    }

    return {
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 11.5 },
        extraCssText: 'box-shadow: var(--shadow-popover); border-radius: 8px; padding: 10px 12px;',
        formatter: (pr: unknown) => (pr as { data?: { tooltipHtml?: string } }).data?.tooltipHtml ?? '',
      },
      grid: { top: 30, left: 54, right: 32, bottom: 42 },
      xAxis: {
        type: 'value',
        name: '单季度营收同比 (%)',
        nameLocation: 'middle',
        nameGap: 26,
        nameTextStyle: { color: p.muted, fontSize: 11 },
        min: xMin,
        max: xMax,
        axisLabel: { color: p.muted, fontSize: 10.5, formatter: '{value}%' },
        axisLine: { lineStyle: { color: p.border } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: '单季度资本开支同比 (%)',
        nameLocation: 'end',
        nameGap: 12,
        nameTextStyle: { color: p.muted, fontSize: 11, align: 'left', padding: [0, 0, 0, -28] },
        min: yMin,
        max: yMax,
        axisLabel: { color: p.muted, fontSize: 10.5, formatter: '{value}%' },
        axisLine: { lineStyle: { color: p.border } },
        splitLine: { lineStyle: { color: p.splitLine, type: 'dashed' } },
      },
      series,
    };
  }, [isDrilledStock, sectorBubbles, comparableStocks, resolvedAll, p, isDark]);

  const segBtnCls = (active: boolean) =>
    `px-2.5 py-0.5 rounded-[4px] cursor-pointer transition-colors ${
      active
        ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] font-medium'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <section className="terminal-panel px-5 py-4" data-testid="capex-section">
      {/* Header + Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[14.5px] font-semibold text-[var(--text-primary)] tracking-tight">
              季度资本开支变化
            </h2>
            {effectiveSector && (
              <button
                type="button"
                onClick={() => {
                  setSelectedSector(null);
                  setViewMode('sector');
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[11px] text-[var(--accent)] cursor-pointer transition-colors"
                data-testid="capex-back-btn"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>返回全部行业</span>
              </button>
            )}
          </div>
          <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
            {effectiveSector
              ? `当前下钻：${effectiveSector}（点击个股气泡查看详情）`
              : isDrilledStock
                ? '个股单季度营收同比 × 资本开支同比'
                : '默认按行业同批可比公司汇总计算 · 点击行业气泡下钻成分股'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {/* Direction filter */}
          <div className="inline-flex items-center p-0.5 rounded-md bg-[var(--bg-elevated)]">
            {([
              { k: 'all', l: '全部' },
              { k: 'up', l: '开支增加' },
              { k: 'down', l: '开支减少' },
            ] as const).map((d) => (
              <button
                key={d.k}
                type="button"
                onClick={() => setDirFilter(d.k)}
                className={segBtnCls(dirFilter === d.k)}
              >
                {d.l}
              </button>
            ))}
          </div>

          {/* Sector / Stock level toggle (matches supply/demand chart) */}
          <div className="inline-flex items-center p-0.5 rounded-md bg-[var(--bg-elevated)]" data-testid="capex-mode-switch">
            <button
              type="button"
              onClick={() => {
                setViewMode('sector');
                setSelectedSector(null);
              }}
              className={segBtnCls(!isDrilledStock)}
            >
              行业级
            </button>
            <button
              type="button"
              onClick={() => setViewMode('stock')}
              className={segBtnCls(isDrilledStock)}
            >
              个股级
            </button>
          </div>
        </div>
      </div>

      {/* Explicit legend (Green = increase, Red = decrease, area = |delta|) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1 text-[11px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: isDark ? '#2EB88A' : '#0E9F6E' }}
            />
            <span>资本开支增加</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: isDark ? '#E0636B' : '#DC3C45' }}
            />
            <span>资本开支减少</span>
          </span>
          <span className="text-[var(--text-muted)]">深浅 = 同比变化幅度 · 面积 = |同比增减金额|</span>
        </div>
        <span className="font-mono-num text-[10.5px] text-[var(--text-muted)]">
          报告期 {CAPEX_REPORT_PERIOD}
        </span>
      </div>

      {/* Bubble chart */}
      <EChartBox
        option={chartOption}
        height={360}
        testId="pulse-capex-bubble"
        onChartClick={(params) => {
          const d = (params as { data?: { symbolId?: string; isSector?: boolean } }).data;
          if (!d?.symbolId) return;
          if (d.isSector) {
            setSelectedSector(d.symbolId);
          } else {
            openPulseDrawer(d.symbolId);
          }
        }}
      />

      {/* Non-comparable detail strip (e.g. prior-year CapEx === 0) */}
      {nonComparableStocks.length > 0 && (
        <div className="mt-2 pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px]">
          <span className="text-[var(--text-muted)]">不可比 / 特殊样本明细：</span>
          {nonComparableStocks.map((s) => (
            <button
              key={s.symbol}
              type="button"
              onClick={() => openPulseDrawer(s.symbol)}
              className="inline-flex items-center gap-2 px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer transition-colors"
            >
              <span className="font-medium text-[var(--text-primary)]">{s.name}</span>
              <span className="font-mono-num">
                {s.capexCurrOrigM !== null ? fmtMoneyM(s.capexCurrOrigM, s.currency) : '—'} vs{' '}
                {s.capexPrevOrigM !== null ? fmtMoneyM(s.capexPrevOrigM, s.currency) : '—'}
              </span>
              <span className="font-mono-num text-[var(--text-primary)]">
                增减 {s.capexDeltaOrigM !== null ? fmtSignedMoneyM(s.capexDeltaOrigM, s.currency) : '—'}
              </span>
              <span className="text-[var(--sig-warn)]">同比：不可比</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
