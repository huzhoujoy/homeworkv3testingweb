import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { AlertTriangle, Archive, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { EChartBox } from '../../components/common/EChartBox';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { StockRecord, TodayEvent } from '../../types/investment';
import { buildTodayHoldingCards, fmtRelativeTime } from '../../utils/today';
import { SOURCE_LABELS } from './TodayTimeline';

interface TabCommonProps {
  events: TodayEvent[];
  onSelectSymbol: (symbol: string) => void;
}

function extractStockSymbol(p: unknown): string | undefined {
  if (!p || typeof p !== 'object') return undefined;
  const data = (p as { data?: unknown }).data;
  if (!data || typeof data !== 'object') return undefined;
  const sym = (data as { stockSymbol?: unknown }).stockSymbol;
  return typeof sym === 'string' ? sym : undefined;
}

function useStockMap(): Map<string, StockRecord> {
  return useMemo(() => {
    const m = new Map<string, StockRecord>();
    for (const s of dataService.getStocks('ALL')) m.set(s.symbol, s);
    return m;
  }, []);
}

function dirTone(dir: TodayEvent['direction']): string {
  if (dir === 'positive') return 'text-[var(--sig-green)]';
  if (dir === 'negative') return 'text-[var(--sig-red)]';
  if (dir === 'pending') return 'text-[var(--sig-warn)]';
  return 'text-[var(--text-secondary)]';
}

function EmptyBlock({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="terminal-panel py-12 px-4 text-center space-y-1">
      <p className="text-[13.5px] font-medium text-[var(--text-primary)]">{title}</p>
      <p className="text-[11.5px] text-[var(--text-muted)]">{subtitle}</p>
    </div>
  );
}

/* ==================== 2. 交易异动 (Volume Spikes) ==================== */
export function TodayVolumeTab({ events, onSelectSymbol }: TabCommonProps) {
  const theme = useAppStore((s) => s.theme);
  const isDark = theme === 'dark';
  const stockMap = useStockMap();
  const [onlyUnexplained, setOnlyUnexplained] = useState(false);

  const volEvents = useMemo(
    () =>
      events.filter(
        (e) => e.sourceType === 'volume' && (!onlyUnexplained || e.hasPublicCatalyst === false),
      ),
    [events, onlyUnexplained],
  );

  const unexplainedCount = events.filter(
    (e) => e.sourceType === 'volume' && e.hasPublicCatalyst === false,
  ).length;

  const option = useMemo<EChartsOption>(() => {
    const axisColor = isDark ? '#9DA7B3' : '#475569';
    const splitColor = isDark ? '#252B33' : '#E2E8F0';
    const data = volEvents.map((e) => {
      const sym = e.symbols[0] ?? e.id;
      const st = stockMap.get(sym);
      const unexplained = e.hasPublicCatalyst === false;
      const color = unexplained
        ? '#D7A54A'
        : (e.relStrengthPct ?? 0) >= 0
          ? '#2FA875'
          : '#E05252';
      return {
        value: [e.relStrengthPct ?? 0, e.volumeRatio ?? 1.5, e.importance],
        name: st ? `${st.name} (${sym})` : sym,
        stockSymbol: sym,
        displayLabel: st?.market === 'CN' ? st.name : sym,
        eventTitle: e.title,
        reason: unexplained ? '放量但暂未发现公开原因' : '已有公开催化',
        symbolSize: Math.max(24, Math.min(64, (e.volumeRatio ?? 2) * 14)),
        itemStyle: {
          color,
          opacity: 0.85,
          borderColor: unexplained ? '#F5C451' : isDark ? '#E6EDF3' : '#0F172A',
          borderWidth: unexplained ? 2.5 : 1,
          borderType: (unexplained ? 'dashed' : 'solid') as 'dashed' | 'solid',
        },
      };
    });

    return {
      backgroundColor: 'transparent',
      grid: { left: 54, right: 32, top: 36, bottom: 48 },
      tooltip: {
        trigger: 'item',
        confine: true,
        formatter: (p: unknown) => {
          const d = (p as { data: { name: string; value: number[]; eventTitle: string; reason: string } }).data;
          return `<div style="font-size:12px;max-width:260px;white-space:normal">
            <strong>${d.name}</strong><br/>
            成交量倍数：<b>${d.value[1].toFixed(1)}x</b> · 相对行业：<b>${d.value[0] >= 0 ? '+' : ''}${d.value[0].toFixed(1)}%</b><br/>
            <span style="color:#9DA7B3">${d.reason}</span><br/>
            ${d.eventTitle}
          </div>`;
        },
      },
      xAxis: {
        name: '相对行业涨跌 (%)',
        nameLocation: 'middle',
        nameGap: 28,
        nameTextStyle: { color: axisColor, fontSize: 11 },
        axisLabel: { color: axisColor, fontSize: 11 },
        splitLine: { lineStyle: { color: splitColor } },
      },
      yAxis: {
        name: '同时刻成交量倍数 (x)',
        nameLocation: 'middle',
        nameGap: 40,
        nameTextStyle: { color: axisColor, fontSize: 11 },
        min: 0.5,
        axisLabel: { color: axisColor, fontSize: 11, formatter: '{value}x' },
        splitLine: { lineStyle: { color: splitColor } },
      },
      series: [
        {
          type: 'scatter',
          data,
          label: {
            show: true,
            position: 'top',
            formatter: (p: unknown) => (p as { data: { displayLabel: string } }).data.displayLabel,
            color: isDark ? '#E6EDF3' : '#0F172A',
            fontSize: 11,
            fontWeight: 600,
          },
          labelLayout: { hideOverlap: true },
        },
      ],
    };
  }, [volEvents, isDark, stockMap]);

  return (
    <div className="space-y-3">
      <div className="terminal-panel p-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">交易异动气泡图</h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            盘中放量按历史同时刻累计量对比 · 虚线琥珀圈 = 放量但暂未发现公开原因
          </p>
        </div>
        <button
          type="button"
          aria-pressed={onlyUnexplained}
          onClick={() => setOnlyUnexplained((v) => !v)}
          className={`px-2.5 py-1 text-[11px] rounded border cursor-pointer ${
            onlyUnexplained
              ? 'bg-[var(--sig-warn)]/15 border-[var(--sig-warn)] text-[var(--sig-warn)] font-medium'
              : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
          }`}
        >
          仅看「放量但暂未发现公开原因」（{unexplainedCount}）
        </button>
      </div>

      {volEvents.length === 0 ? (
        <EmptyBlock title="当前窗口暂无匹配交易异动" subtitle="不会使用历史成交异动填充当前视图" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-8 terminal-panel p-3">
            <EChartBox
              option={option}
              height={340}
              testId="today-volume-chart"
              onChartClick={(p) => {
                const sym = extractStockSymbol(p);
                if (sym && stockMap.has(sym)) onSelectSymbol(sym);
              }}
            />
          </div>
          <div className="lg:col-span-4 space-y-2">
            {volEvents.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => e.symbols[0] && onSelectSymbol(e.symbols[0])}
                className={`w-full text-left terminal-panel p-2.5 hover:border-[var(--accent)] cursor-pointer transition-colors ${
                  e.hasPublicCatalyst === false ? 'border-dashed border-[var(--sig-warn)]/80' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                    {e.symbols.join(', ')}
                  </span>
                  <span className={`font-mono-num font-semibold ${dirTone(e.direction)}`}>
                    {e.volumeRatio?.toFixed(1)}x · {e.hasPublicCatalyst === false ? '原因待确认' : '有催化'}
                  </span>
                </div>
                <p className="text-[12px] font-medium text-[var(--text-primary)] mt-1">{e.title}</p>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">{e.summary}</p>
                <div className="text-[10px] text-[var(--text-muted)] mt-1 font-mono-num">
                  {fmtRelativeTime(e.effectiveTimeIso)} · {e.sourceName}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 3. 新闻事件 (Topic Clusters + Propagation SVG) ==================== */
export function TodayNewsTab({
  events,
  onSelectSymbol,
  sources = ['news'],
  title = '新闻事件主题簇与传导链',
}: TabCommonProps & { sources?: TodayEvent['sourceType'][]; title?: string }) {
  const newsEvents = useMemo(
    () => events.filter((e) => sources.includes(e.sourceType)),
    [events, sources],
  );
  const [selectedId, setSelectedId] = useState<string>(newsEvents[0]?.id ?? '');
  const active = newsEvents.find((e) => e.id === selectedId) ?? newsEvents[0];
  const archiveEvent = useAppStore((s) => s.archiveEvent);

  if (newsEvents.length === 0) {
    return (
      <EmptyBlock
        title="当前筛选范围内近24小时暂无相关新闻事件"
        subtitle="同源转载合并去重，无新闻时保持空白，不以历史旧闻填充"
      />
    );
  }

  const chainColor = active
    ? active.direction === 'positive'
      ? '#16A34A'
      : active.direction === 'negative'
        ? '#DC2626'
        : '#8A94A6'
    : '#4C9AFF';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">{title}</h3>
          <p className="text-[11px] text-[var(--text-muted)]">
            同源报道自动去重（如20家媒体转载同一事件 = 1个独立催化事件）· 点击标的节点穿透个股详情
          </p>
        </div>
      </div>

      {/* Topic Cluster Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {newsEvents.map((ev) => {
          const isSel = active?.id === ev.id;
          return (
            <div
              key={ev.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedId(ev.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedId(ev.id);
                }
              }}
              className={`text-left terminal-panel p-3 space-y-1.5 cursor-pointer transition-colors ${
                isSel ? 'border-[var(--accent)] bg-[var(--accent-subtle)]/35' : 'hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="text-[var(--accent)] font-medium">{ev.categoryTag}</span>
                <span className="font-mono-num text-[var(--text-muted)]">
                  合并 {ev.repostCount} 篇转载 · {fmtRelativeTime(ev.effectiveTimeIso)}
                </span>
              </div>
              <p className="text-[13px] font-semibold text-[var(--text-primary)] leading-snug">{ev.title}</p>
              <p className="text-[11.5px] text-[var(--text-secondary)] line-clamp-2">{ev.summary}</p>
              <div className="flex items-center justify-between pt-1 text-[10.5px]">
                <span className="text-[var(--text-muted)] truncate">{ev.sectors.join(' / ')}</span>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className={`font-mono-num font-semibold ${dirTone(ev.direction)}`}>{ev.deltaHighlight}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      archiveEvent(ev.id);
                    }}
                    title="归档这条新闻（移入「归档」Tab，可随时恢复）"
                    aria-label={`归档 ${ev.title}`}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer transition-colors"
                  >
                    <Archive className="w-3 h-3" />
                    <span>归档</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Inline SVG Propagation Graph */}
      {active && (
        <div className="terminal-panel p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
              事件影响传导链：{active.categoryTag}
            </h3>
            <span className="text-[10.5px] text-[var(--text-muted)]">点击标的节点穿透个股详情</span>
          </div>
          <div className="overflow-x-auto">
            <svg
              viewBox="0 0 860 190"
              className="w-full min-w-[680px] h-[190px] bg-[var(--bg-canvas)] rounded border border-[var(--border-subtle)]"
              role="img"
              aria-label="新闻事件影响传导链"
            >
              {/* Arrows */}
              <defs>
                <marker id="arrow-today" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,1 L7,4 L0,7 Z" fill="#4C9AFF" />
                </marker>
              </defs>
              <line x1="220" y1="95" x2="310" y2="95" stroke="#4C9AFF" strokeWidth="1.6" markerEnd="url(#arrow-today)" />
              {active.symbols.slice(0, 4).map((sym, idx, arr) => {
                const step = 150 / Math.max(1, arr.length);
                const y = 20 + step * idx + step / 2;
                return (
                  <path
                    key={sym}
                    d={`M 510 95 C 570 95, 570 ${y}, 630 ${y}`}
                    fill="none"
                    stroke={chainColor}
                    strokeWidth="1.5"
                    markerEnd="url(#arrow-today)"
                  />
                );
              })}

              {/* Node 1: Event */}
              <rect x="16" y="45" width="208" height="100" rx="6" fill="var(--bg-panel)" stroke="#4C9AFF" strokeWidth="1.5" />
              <text x="30" y="68" fill="var(--accent)" fontSize="11" fontWeight="600">独立新闻事件（{active.repostCount}源去重）</text>
              <text x="30" y="90" fill="var(--text-primary)" fontSize="11.5" fontWeight="600">
                {active.title.slice(0, 13)}
              </text>
              <text x="30" y="109" fill="var(--text-primary)" fontSize="11.5" fontWeight="600">
                {active.title.slice(13, 27)}{active.title.length > 27 ? '…' : ''}
              </text>
              <text x="30" y="130" fill="var(--text-secondary)" fontSize="10.5">
                {active.deltaHighlight} · {fmtRelativeTime(active.effectiveTimeIso)}
              </text>

              {/* Node 2: Transmission sector/theme */}
              <rect x="315" y="55" width="195" height="80" rx="6" fill="var(--bg-panel)" stroke="var(--border-strong)" strokeWidth="1.2" />
              <text x="329" y="79" fill="var(--text-muted)" fontSize="10.5">产业传导环节</text>
              <text x="329" y="102" fill="var(--text-primary)" fontSize="12" fontWeight="600">
                {active.themes.slice(0, 2).join(' · ')}
              </text>
              <text x="329" y="121" fill="var(--text-secondary)" fontSize="10.5">
                {active.sectors.slice(0, 3).join(' / ')}
              </text>

              {/* Node 3: Benefited / Impacted stocks */}
              {active.symbols.slice(0, 4).map((sym, idx, arr) => {
                const step = 150 / Math.max(1, arr.length);
                const y = 20 + step * idx + step / 2 - 15;
                return (
                  <g
                    key={sym}
                    onClick={() => onSelectSymbol(sym)}
                    className="cursor-pointer"
                  >
                    <rect
                      x="634"
                      y={y}
                      width="195"
                      height="30"
                      rx="4"
                      fill="var(--bg-elevated)"
                      stroke={chainColor}
                      strokeWidth="1.2"
                    />
                    <text x="646" y={y + 19} fill="var(--text-primary)" fontSize="11.5" fontWeight="600">
                      {sym} · {active.direction === 'negative' ? '承压影响' : active.direction === 'positive' ? '直接受益' : '关联关注'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 4. 盈利预期 (4-Quadrant Bubble Chart) ==================== */
export function TodayEstimateTab({ events, onSelectSymbol }: TabCommonProps) {
  const theme = useAppStore((s) => s.theme);
  const isDark = theme === 'dark';
  const stockMap = useStockMap();

  const estEvents = useMemo(
    () =>
      events.filter(
        (e) =>
          (e.sourceType === 'estimate' || typeof e.epsRevisionPct === 'number') &&
          typeof e.priceChangeTodayPct === 'number' &&
          typeof e.epsRevisionPct === 'number',
      ),
    [events],
  );

  const option = useMemo<EChartsOption>(() => {
    const axisColor = isDark ? '#9DA7B3' : '#475569';
    const splitColor = isDark ? '#252B33' : '#E2E8F0';
    const data = estEvents.map((e) => {
      const sym = e.symbols[0] ?? e.id;
      const st = stockMap.get(sym);
      const irrD = e.irrDeltaPp ?? 0;
      const color = irrD > 0.5 ? '#2FA875' : irrD < -0.5 ? '#E05252' : '#9DA7B3';
      return {
        value: [e.priceChangeTodayPct ?? 0, e.epsRevisionPct ?? 0, irrD],
        stockSymbol: sym,
        displayLabel: sym,
        title: e.title,
        symbolSize: Math.max(22, Math.min(58, Math.abs(e.epsRevisionPct ?? 1) * 5 + 16)),
        itemStyle: { color, opacity: 0.85, borderColor: isDark ? '#E6EDF3' : '#0F172A', borderWidth: 1 },
      };
    });

    return {
      backgroundColor: 'transparent',
      grid: { left: 56, right: 32, top: 36, bottom: 48 },
      tooltip: {
        trigger: 'item',
        confine: true,
        formatter: (p: unknown) => {
          const d = (p as { data: { stockSymbol: string; value: number[]; title: string } }).data;
          return `<div style="font-size:12px;max-width:260px;white-space:normal">
            <strong>${d.stockSymbol}</strong><br/>
            今日股价变化：<b>${d.value[0] >= 0 ? '+' : ''}${d.value[0].toFixed(1)}%</b><br/>
            今日盈利修正：<b>${d.value[1] >= 0 ? '+' : ''}${d.value[1].toFixed(1)}%</b><br/>
            Expected IRR 变化：<b>${d.value[2] >= 0 ? '+' : ''}${d.value[2].toFixed(1)}pp</b><br/>
            ${d.title}
          </div>`;
        },
      },
      xAxis: {
        name: '今日股价变化 (%)',
        nameLocation: 'middle',
        nameGap: 28,
        min: -8,
        max: 6,
        nameTextStyle: { color: axisColor, fontSize: 11 },
        axisLabel: { color: axisColor, fontSize: 11, formatter: '{value}%' },
        splitLine: { lineStyle: { color: splitColor } },
      },
      yAxis: {
        name: '今日 EPS 修正 (%)',
        nameLocation: 'middle',
        nameGap: 42,
        min: -12,
        max: 9,
        nameTextStyle: { color: axisColor, fontSize: 11 },
        axisLabel: { color: axisColor, fontSize: 11, formatter: '{value}%' },
        splitLine: { lineStyle: { color: splitColor } },
      },
      series: [
        {
          type: 'scatter',
          data,
          label: {
            show: true,
            position: 'top',
            formatter: (p: unknown) => (p as { data: { displayLabel: string } }).data.displayLabel,
            color: isDark ? '#E6EDF3' : '#0F172A',
            fontSize: 11,
            fontWeight: 600,
          },
          labelLayout: { hideOverlap: true },
          markLine: {
            silent: true,
            symbol: 'none',
            label: { show: false },
            lineStyle: { color: isDark ? '#475569' : '#94A3B8', type: 'dashed' },
            data: [{ xAxis: 0 }, { yAxis: 0 }],
          },
          markArea: {
            silent: true,
            itemStyle: { color: 'transparent' },
            label: { color: axisColor, fontSize: 10.5, fontWeight: 600 },
            data: [
              [
                { coord: [-8, 0], name: '预期差机会（上修·下跌）', label: { position: 'insideTopLeft', color: '#2FA875' } },
                { coord: [0, 9] },
              ],
              [
                { coord: [0, -12], name: '估值风险（下修·上涨）', label: { position: 'insideBottomRight', color: '#E05252' } },
                { coord: [6, 0] },
              ],
            ],
          },
        },
      ],
    };
  }, [estEvents, isDark, stockMap]);

  if (estEvents.length === 0) {
    return <EmptyBlock title="当前窗口暂无盈利预期修正" subtitle="对比口径严格基于同日快照" />;
  }

  return (
    <div className="space-y-3">
      <div className="terminal-panel p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
              盈利预期修正 × 股价反应四象限
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              气泡大小=修正幅度 · 颜色=Expected IRR变化（绿升红降） · 左上象限优先关注背离机会
            </p>
          </div>
        </div>
        <EChartBox
          option={option}
          height={350}
          testId="today-estimate-chart"
          onChartClick={(p) => {
            const sym = extractStockSymbol(p);
            if (sym && stockMap.has(sym)) onSelectSymbol(sym);
          }}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {estEvents.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => e.symbols[0] && onSelectSymbol(e.symbols[0])}
            className="text-left terminal-panel p-2.5 hover:border-[var(--accent)] cursor-pointer space-y-1"
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono-num font-semibold text-[var(--text-primary)]">{e.symbols[0]}</span>
              <span className="text-[var(--accent)]">{e.categoryTag}</span>
            </div>
            <p className="text-[12px] text-[var(--text-primary)] line-clamp-2">{e.title}</p>
            <div className="flex items-center gap-3 pt-0.5 text-[11px] font-mono-num">
              <span className={(e.epsRevisionPct ?? 0) >= 0 ? 'text-[var(--sig-green)]' : 'text-[var(--sig-red)]'}>
                EPS {(e.epsRevisionPct ?? 0) >= 0 ? '+' : ''}{e.epsRevisionPct}%
              </span>
              <span className="text-[var(--text-secondary)]">
                股价 {(e.priceChangeTodayPct ?? 0) >= 0 ? '+' : ''}{e.priceChangeTodayPct}%
              </span>
              <span className={(e.irrDeltaPp ?? 0) >= 0 ? 'text-[var(--sig-green)]' : 'text-[var(--sig-red)]'}>
                IRR {(e.irrDeltaPp ?? 0) >= 0 ? '+' : ''}{e.irrDeltaPp}pp
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ==================== 5. 机构披露 (13F 3-level Sankey + Honest Empty Guard) ==================== */
export function Today13FTab({ events, onSelectSymbol }: TabCommonProps) {
  const theme = useAppStore((s) => s.theme);
  const isDark = theme === 'dark';
  const emptyDemo = useAppStore((s) => s.todayEmpty13FDemo);
  const setEmptyDemo = useAppStore((s) => s.setTodayEmpty13FDemo);
  const [subFilter, setSubFilter] = useState<'all' | 'first_buy' | 'add' | 'trim' | 'exit' | 'co_buy' | 'co_sell'>('all');

  const f13Events = useMemo(() => {
    if (emptyDemo) return [];
    const base = events.filter((e) => e.sourceType === '13f');
    if (subFilter === 'all') return base;
    if (subFilter === 'co_buy') return base.filter((e) => e.categoryTag.includes('共同买入'));
    if (subFilter === 'co_sell') return base.filter((e) => e.categoryTag.includes('共同卖出') || e.instAction === 'exit');
    return base.filter((e) => e.instAction === subFilter);
  }, [events, emptyDemo, subFilter]);

  const option = useMemo<EChartsOption>(() => {
    const nodeSet = new Set<string>();
    const links: { source: string; target: string; value: number }[] = [];
    for (const ev of f13Events) {
      const inst = ev.instName ?? '披露机构';
      const th = ev.themes[0] ?? '主题';
      nodeSet.add(inst);
      nodeSet.add(th);
      const amt = Math.max(40, ev.estAmountM ?? 100);
      links.push({ source: inst, target: th, value: amt });
      const perSym = amt / Math.max(1, ev.symbols.length);
      for (const sym of ev.symbols) {
        nodeSet.add(sym);
        links.push({ source: th, target: sym, value: Math.max(20, Math.round(perSym)) });
      }
    }
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'item', confine: true },
      series: [
        {
          type: 'sankey',
          left: 16,
          right: 120,
          top: 16,
          bottom: 16,
          emphasis: { focus: 'adjacency' },
          data: Array.from(nodeSet).map((name) => ({ name })),
          links,
          label: { color: isDark ? '#E6EDF3' : '#0F172A', fontSize: 11 },
          lineStyle: { color: 'source', opacity: 0.45, curveness: 0.5 },
        },
      ],
    };
  }, [f13Events, isDark]);

  return (
    <div className="space-y-3">
      <div className="terminal-panel p-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
            今日新增 13F 机构披露（报告期与披露日分离）
          </h2>
          <p className="text-[11px] text-[var(--sig-warn)] inline-flex items-center gap-1 mt-0.5">
            <Info className="w-3 h-3 shrink-0" />
            提示：今天披露 ≠ 今天买入；所有持仓反映历史季度（如 2026Q3）截止日快照
          </p>
        </div>

        <button
          type="button"
          aria-pressed={emptyDemo}
          onClick={() => setEmptyDemo(!emptyDemo)}
          className={`px-2.5 py-1 text-[11px] rounded border cursor-pointer ${
            emptyDemo
              ? 'bg-[var(--accent-subtle)] border-[var(--accent)] text-[var(--accent)] font-medium'
              : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
          }`}
        >
          {emptyDemo ? '恢复今日披露示例' : '演示「今日无新增13F」空态'}
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ['all', '全部'],
            ['first_buy', '首次建仓'],
            ['add', '显著增持'],
            ['trim', '显著减持'],
            ['exit', '清仓'],
            ['co_buy', '共同买入'],
            ['co_sell', '共同卖出'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setSubFilter(k)}
            className={`px-2.5 py-1 text-[11px] rounded border cursor-pointer ${
              subFilter === k
                ? 'bg-[var(--accent-subtle)] text-[var(--accent)] border-[var(--accent)]/50 font-medium'
                : 'bg-[var(--bg-panel)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {f13Events.length === 0 ? (
        <EmptyBlock
          title="今日暂无新增 13F 披露"
          subtitle="严格遵循真实时间窗口：绝不使用上一季度的旧 13F 报告填充今日页面。"
        />
      ) : (
        <div className="space-y-3">
          <div className="terminal-panel p-3">
            <div className="text-[11px] text-[var(--text-muted)] pb-1">
              资金披露流向：今日披露机构 → 投资主题 → 涉及标的
            </div>
            <EChartBox option={option} height={280} testId="today-13f-sankey" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {f13Events.map((e) => (
              <div key={e.id} className="terminal-panel p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[10.5px]">
                  <span className="font-semibold text-[var(--accent)]">{e.instName}</span>
                  <div className="flex items-center gap-1">
                    {e.isAmendment && (
                      <span className="px-1 rounded-sm bg-[var(--sig-warn)]/20 text-[var(--sig-warn)] text-[9.5px] font-medium">
                        13F/A修订
                      </span>
                    )}
                    <span className={`font-semibold ${dirTone(e.direction)}`}>{e.deltaHighlight}</span>
                  </div>
                </div>
                <p className="text-[12.5px] font-medium text-[var(--text-primary)]">{e.title}</p>
                <div className="text-[10.5px] text-[var(--sig-warn)] font-mono-num">
                  报告期：{e.txOrReportDate} · 披露：{e.effectiveTimeIso.slice(0, 10)}
                </div>
                {e.amendmentNote && (
                  <p className="text-[10.5px] text-[var(--text-muted)] bg-[var(--bg-elevated)] px-2 py-1 rounded">
                    修订说明：{e.amendmentNote}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {e.symbols.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => onSelectSymbol(sym)}
                      className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[10.5px] font-mono-num cursor-pointer"
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 6. 内部人交易 (Diverging Buy/Sell Bars + Routine Toggle) ==================== */
export function TodayForm4Tab({ events, onSelectSymbol }: TabCommonProps) {
  const theme = useAppStore((s) => s.theme);
  const isDark = theme === 'dark';
  const [hideRoutine, setHideRoutine] = useState(true);

  const rawF4 = useMemo(() => events.filter((e) => e.sourceType === 'form4'), [events]);
  const f4Events = useMemo(
    () => (hideRoutine ? rawF4.filter((e) => !e.isRoutinePlan) : rawF4),
    [rawF4, hideRoutine],
  );
  const routineCount = rawF4.filter((e) => e.isRoutinePlan).length;

  const option = useMemo<EChartsOption>(() => {
    const axisColor = isDark ? '#9DA7B3' : '#475569';
    const labels = f4Events.map((e) => `${e.symbols[0]} (${e.insiderRole ?? '内部人'})`);
    const values = f4Events.map((e) => {
      const signed = e.direction === 'negative' || e.isRoutinePlan ? -(e.estAmountM ?? 5) : e.estAmountM ?? 5;
      return {
        value: signed,
        itemStyle: {
          color: e.isRoutinePlan ? '#64748B' : signed >= 0 ? '#2FA875' : '#E05252',
          opacity: e.isRoutinePlan ? 0.55 : 0.9,
        },
        stockSymbol: e.symbols[0],
        txDate: e.txOrReportDate,
      };
    });
    return {
      backgroundColor: 'transparent',
      grid: { left: 150, right: 40, top: 24, bottom: 32 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        confine: true,
        formatter: (params: unknown) => {
          const item = (params as { name: string; value: number; data: { txDate?: string } }[])[0];
          return `<div style="font-size:12px"><strong>${item.name}</strong><br/>估算金额：<b>$${Math.abs(item.value)}M</b><br/>${item.data.txDate ?? ''}</div>`;
        },
      },
      xAxis: {
        type: 'value',
        name: '金额 ($M) · 左减右增',
        nameLocation: 'middle',
        nameGap: 20,
        nameTextStyle: { color: axisColor, fontSize: 10.5 },
        axisLabel: { color: axisColor, fontSize: 10.5 },
        splitLine: { lineStyle: { color: isDark ? '#252B33' : '#E2E8F0' } },
      },
      yAxis: {
        type: 'category',
        data: labels,
        axisLabel: { color: isDark ? '#E6EDF3' : '#0F172A', fontSize: 11 },
      },
      series: [{ type: 'bar', data: values, barMaxWidth: 26 }],
    };
  }, [f4Events, isDark]);

  return (
    <div className="space-y-3">
      <div className="terminal-panel p-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
            内部人交易分布（Form 4 / 董监高）
          </h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            明确区分「交易日」与「披露日」；默认降低 10b5-1 常规预设减持计划权重
          </p>
        </div>
        <button
          type="button"
          aria-pressed={hideRoutine}
          onClick={() => setHideRoutine((v) => !v)}
          className={`px-2.5 py-1 text-[11px] rounded border cursor-pointer ${
            hideRoutine
              ? 'bg-[var(--accent-subtle)] border-[var(--accent)]/50 text-[var(--accent)] font-medium'
              : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
          }`}
        >
          {hideRoutine ? `已隐藏 ${routineCount} 条 10b5-1 常规计划` : '显示全部（含 10b5-1 常规计划）'}
        </button>
      </div>

      {f4Events.length === 0 ? (
        <EmptyBlock title="当前窗口暂无非计划性内部人交易" subtitle="可切换按钮查看是否包含常规 10b5-1 减持计划" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-6 terminal-panel p-3">
            <EChartBox
              option={option}
              height={290}
              testId="today-form4-chart"
              onChartClick={(p) => {
                const sym = extractStockSymbol(p);
                if (sym) onSelectSymbol(sym);
              }}
            />
          </div>
          <div className="lg:col-span-6 space-y-2">
            {f4Events.map((e) => (
              <div
                key={e.id}
                className={`terminal-panel p-2.5 space-y-1 ${e.isRoutinePlan ? 'opacity-60' : ''}`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <button
                    type="button"
                    onClick={() => e.symbols[0] && onSelectSymbol(e.symbols[0])}
                    className="font-mono-num font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    {e.symbols[0]} · {e.insiderRole}
                  </button>
                  <span className={`font-semibold ${dirTone(e.direction)}`}>{e.categoryTag}</span>
                </div>
                <p className="text-[12.5px] font-medium text-[var(--text-primary)]">{e.title}</p>
                <p className="text-[10.5px] font-mono-num text-[var(--sig-warn)]">
                  {e.txOrReportDate}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">{e.rawSnippet}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 7. 研报观点 (Broker → Theme → Stock Sankey + Incremental Cards) ==================== */
export function TodayResearchTab({ events, onSelectSymbol }: TabCommonProps) {
  const theme = useAppStore((s) => s.theme);
  const isDark = theme === 'dark';
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const resEvents = useMemo(() => events.filter((e) => e.sourceType === 'research'), [events]);

  const option = useMemo<EChartsOption>(() => {
    const nodeSet = new Set<string>();
    const links: { source: string; target: string; value: number }[] = [];
    for (const e of resEvents) {
      const br = e.broker ?? e.sourceName;
      const th = e.themes[0] ?? '行业研究';
      nodeSet.add(br);
      nodeSet.add(th);
      links.push({ source: br, target: th, value: e.importance });
      for (const sym of e.symbols) {
        nodeSet.add(sym);
        links.push({ source: th, target: sym, value: Math.round(e.importance / Math.max(1, e.symbols.length)) });
      }
    }
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'item', confine: true },
      series: [
        {
          type: 'sankey',
          left: 16,
          right: 110,
          top: 16,
          bottom: 16,
          emphasis: { focus: 'adjacency' },
          data: Array.from(nodeSet).map((name) => ({ name })),
          links,
          label: { color: isDark ? '#E6EDF3' : '#0F172A', fontSize: 11 },
          lineStyle: { color: 'source', opacity: 0.42, curveness: 0.5 },
        },
      ],
    };
  }, [resEvents, isDark]);

  if (resEvents.length === 0) {
    return <EmptyBlock title="当前窗口暂无新增研报摘要" subtitle="不会将历史研报包装成今日更新" />;
  }

  return (
    <div className="space-y-3">
      <div className="terminal-panel p-3">
        <div className="pb-1">
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
            今日研报观点流向（研究机构 → 投资主题 → 个股）
          </h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            聚焦相比上期报告的增量修正（TAM / EPS / 目标价变化），点击下方卡片展开前后对比
          </p>
        </div>
        <EChartBox option={option} height={260} testId="today-research-sankey" />
      </div>

      <div className="space-y-2">
        {resEvents.map((e) => {
          const isExp = expandedId === e.id;
          return (
            <div key={e.id} className="terminal-panel p-3 space-y-2">
              <button
                type="button"
                onClick={() => setExpandedId(isExp ? null : e.id)}
                className="w-full text-left flex items-start justify-between gap-2 cursor-pointer"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-semibold text-[var(--accent)]">{e.broker ?? e.sourceName}</span>
                    <span className="text-[var(--text-secondary)]">{e.ratingChange}</span>
                    <span className="font-mono-num text-[var(--text-primary)]">{e.targetChange}</span>
                    <span className="font-mono-num text-[var(--text-muted)]">{fmtRelativeTime(e.effectiveTimeIso)}</span>
                  </div>
                  <p className="text-[13px] font-semibold text-[var(--text-primary)]">{e.title}</p>
                  <p className="text-[11.5px] text-[var(--text-secondary)]">{e.summary}</p>
                </div>
                <div className="shrink-0 text-[var(--text-muted)] pt-1">
                  {isExp ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </div>
              </button>

              {isExp && (
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                  {e.beforeAfter && e.beforeAfter.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {e.beforeAfter.map((ba) => (
                        <div key={ba.metric} className="p-2 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]">
                          <div className="text-[var(--text-muted)]">{ba.metric}</div>
                          <div className="flex items-baseline justify-between font-mono-num mt-0.5">
                            <span className="line-through text-[var(--text-secondary)]">{ba.before}</span>
                            <span className="font-semibold text-[var(--text-primary)]">{ba.after}</span>
                            <span className={dirTone(e.direction)}>{ba.delta}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-[var(--text-muted)]">{e.rawSnippet}</span>
                    <div className="flex gap-1.5">
                      {e.symbols.map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => onSelectSymbol(sym)}
                          className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] font-mono-num cursor-pointer"
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== 8. 投资人观点 (Force Graph + 3-Way Claim Distinction) ==================== */
const CLAIM_META: Record<NonNullable<TodayEvent['claimType']>, { label: string; cls: string }> = {
  opinion_bull: { label: '公开看多观点（非持仓证实）', cls: 'text-[var(--sig-green)] border-[var(--sig-green)]/40 bg-[var(--sig-green)]/10' },
  opinion_bear: { label: '公开看空/谨慎观点', cls: 'text-[var(--sig-red)] border-[var(--sig-red)]/40 bg-[var(--sig-red)]/10' },
  opinion_neutral: { label: '中性观点', cls: 'text-[var(--text-secondary)] border-[var(--border-subtle)] bg-[var(--bg-elevated)]' },
  self_reported_buy: { label: '投资人自述买入（未经文件证实）', cls: 'text-[var(--sig-warn)] border-[var(--sig-warn)]/40 bg-[var(--sig-warn)]/10' },
  filed_buy: { label: '文件证实买入（已过13F核验）', cls: 'text-[var(--accent)] border-[var(--accent)]/50 bg-[var(--accent-subtle)]' },
};

export function TodayInvestorTab({ events, onSelectSymbol }: TabCommonProps) {
  const theme = useAppStore((s) => s.theme);
  const isDark = theme === 'dark';
  const invEvents = useMemo(() => events.filter((e) => e.sourceType === 'investor'), [events]);

  const option = useMemo<EChartsOption>(() => {
    const people = new Set<string>();
    const themes = new Set<string>();
    const syms = new Set<string>();
    const links: { source: string; target: string; lineStyle?: { color: string; curveness: number; width: number; opacity: number } }[] = [];
    const seenLink = new Set<string>();

    for (const e of invEvents) {
      const person = e.investorName ?? '投资人';
      const th = e.themes[0] ?? '主题';
      people.add(person);
      themes.add(th);
      const lk1 = `${person}->${th}`;
      if (!seenLink.has(lk1)) {
        seenLink.add(lk1);
        links.push({
          source: person,
          target: th,
          lineStyle: {
            color: e.direction === 'negative' ? '#E05252' : e.claimType === 'filed_buy' ? '#4C9AFF' : '#2FA875',
            curveness: 0.12,
            width: 1.8,
            opacity: 0.85,
          },
        });
      }
      for (const sym of e.symbols) {
        syms.add(sym);
        const lk2 = `${th}->${sym}`;
        if (!seenLink.has(lk2)) {
          seenLink.add(lk2);
          links.push({
            source: th,
            target: sym,
            lineStyle: { color: isDark ? '#64748B' : '#94A3B8', curveness: 0.12, width: 1.4, opacity: 0.75 },
          });
        }
      }
    }

    const layoutCol = (items: string[], x: number, category: number, symbolSize: number, isStock = false) => {
      const n = Math.max(1, items.length);
      return items.map((name, i) => ({
        name,
        category,
        x,
        y: n === 1 ? 150 : 40 + (220 / (n - 1)) * i,
        symbolSize,
        stockSymbol: isStock ? name : undefined,
      }));
    };

    const data = [
      ...layoutCol(Array.from(people), 90, 0, 34),
      ...layoutCol(Array.from(themes), 300, 1, 28),
      ...layoutCol(Array.from(syms), 510, 2, 26, true),
    ];

    return {
      backgroundColor: 'transparent',
      legend: {
        top: 6,
        textStyle: { color: isDark ? '#9DA7B3' : '#475569', fontSize: 11 },
      },
      tooltip: { trigger: 'item', confine: true },
      series: [
        {
          type: 'graph',
          layout: 'none',
          top: 48,
          bottom: 34,
          left: 42,
          right: 48,
          roam: false,
          categories: [
            { name: '投资人 / 机构', itemStyle: { color: '#4C9AFF' } },
            { name: '讨论主题', itemStyle: { color: '#D7A54A' } },
            { name: '涉及标的', itemStyle: { color: '#2FA875' } },
          ],
          data,
          links,
          label: {
            show: true,
            position: 'bottom',
            distance: 6,
            color: isDark ? '#E6EDF3' : '#0F172A',
            fontSize: 11,
            fontWeight: 500,
          },
          edgeSymbol: ['none', 'arrow'],
          edgeSymbolSize: [4, 7],
          emphasis: { focus: 'adjacency' },
        },
      ],
    };
  }, [invEvents, isDark]);

  if (invEvents.length === 0) {
    return <EmptyBlock title="当前窗口暂无投资人公开观点" subtitle="当前 X API 尚未接入，展示为演示数据原型" />;
  }

  return (
    <div className="space-y-3">
      <div className="terminal-panel p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[var(--sig-warn)]/5 border-[var(--sig-warn)]/30">
        <span className="inline-flex items-center gap-1.5 text-[var(--sig-warn)] font-medium">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          数据源说明：X API 尚未接入（当前为演示摘录），严格区分「口头观点 / 自述买入 / 文件证实买入」
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-6 terminal-panel p-3">
          <EChartBox
            option={option}
            height={340}
            testId="today-investor-graph"
            onChartClick={(p) => {
              const sym = extractStockSymbol(p);
              if (sym) onSelectSymbol(sym);
            }}
          />
        </div>
        <div className="lg:col-span-6 space-y-2">
          {invEvents.map((e) => {
            const cm = e.claimType ? CLAIM_META[e.claimType] : CLAIM_META.opinion_neutral;
            return (
              <div key={e.id} className="terminal-panel p-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {e.investorName} · <span className="text-[var(--text-muted)] font-normal">{e.investorOrg}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {e.isFirstTimeMention && (
                      <span className="px-1.5 py-0.5 rounded-sm bg-[var(--accent-subtle)] text-[var(--accent)] text-[10px] font-medium">
                        首次提及
                      </span>
                    )}
                    {e.stanceChanged && (
                      <span className="px-1.5 py-0.5 rounded-sm bg-[var(--sig-red)]/15 text-[var(--sig-red)] text-[10px] font-semibold">
                        多翻空预警
                      </span>
                    )}
                  </div>
                </div>
                <div className={`inline-block px-2 py-0.5 rounded border text-[10px] font-medium ${cm.cls}`}>
                  {cm.label}
                </div>
                <p className="text-[12.5px] font-medium text-[var(--text-primary)]">{e.title}</p>
                <p className="text-[11px] text-[var(--text-secondary)]">{e.summary}</p>
                <div className="flex items-center justify-between pt-0.5 text-[10.5px]">
                  <span className="font-mono-num text-[var(--text-muted)]">{fmtRelativeTime(e.effectiveTimeIso)}</span>
                  <div className="flex gap-1.5">
                    {e.symbols.map((sym) => (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => onSelectSymbol(sym)}
                        className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] font-mono-num cursor-pointer"
                      >
                        {sym}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ==================== 9. 财报公告 (Actual vs Consensus Beat/Miss Bars) ==================== */
export function TodayFilingsTab({ events, onSelectSymbol }: TabCommonProps) {
  const filEvents = useMemo(() => events.filter((e) => e.sourceType === 'filing'), [events]);

  if (filEvents.length === 0) {
    return <EmptyBlock title="当前窗口暂无新增财报与重大公告" subtitle="不以过往季度公告填充" />;
  }

  return (
    <div className="space-y-3">
      <div className="terminal-panel p-3">
        <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
          今日财报与重大公告（实际 vs 一致预期）
        </h2>
        <p className="text-[11px] text-[var(--text-muted)]">
          聚焦预期差（Beat / Miss）与下季指引变动，而非堆砌全文公告
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filEvents.map((e) => (
          <div
            key={e.id}
            className={`terminal-panel p-3.5 space-y-2.5 ${
              e.isLogicRisk ? 'border-[var(--sig-red)]/60' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => e.symbols[0] && onSelectSymbol(e.symbols[0])}
                    className="font-mono-num font-bold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    {e.symbols.join(', ')}
                  </button>
                  <span className="text-[var(--text-muted)]">{e.categoryTag}</span>
                  <span className="font-mono-num text-[var(--text-muted)]">{fmtRelativeTime(e.effectiveTimeIso)}</span>
                </div>
                <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">{e.title}</h3>
              </div>
              <span className={`font-mono-num text-[12px] font-semibold shrink-0 ${dirTone(e.direction)}`}>
                {e.deltaHighlight}
              </span>
            </div>

            <p className="text-[11.5px] text-[var(--text-secondary)]">{e.summary}</p>

            {e.surpriseMetrics && e.surpriseMetrics.length > 0 && (
              <div className="space-y-2 pt-1">
                {e.surpriseMetrics.map((m) => {
                  const pct = Math.max(-15, Math.min(15, m.surprisePct));
                  const w = Math.abs(pct) / 15 * 50;
                  const beat = m.surprisePct >= 0;
                  return (
                    <div key={m.metric} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--text-secondary)]">{m.metric}</span>
                        <span className="font-mono-num text-[var(--text-primary)]">
                          预期 {m.consensus} → 实际 <strong>{m.actual}</strong>{' '}
                          <span className={beat ? 'text-[var(--sig-green)]' : 'text-[var(--sig-red)]'}>
                            ({beat ? '+' : ''}{m.surprisePct.toFixed(1)}%)
                          </span>
                        </span>
                      </div>
                      <div className="relative h-2 rounded bg-[var(--bg-elevated)] overflow-hidden">
                        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-[var(--border-strong)]" />
                        <div
                          style={{
                            left: beat ? '50%' : `${50 - w}%`,
                            width: `${w}%`,
                            backgroundColor: beat ? 'var(--sig-green)' : 'var(--sig-red)',
                          }}
                          className="absolute top-0 bottom-0 rounded-sm"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {e.beforeAfter && e.beforeAfter.length > 0 && (
              <div className="grid grid-cols-1 gap-1.5 pt-1">
                {e.beforeAfter.map((ba) => (
                  <div key={ba.metric} className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[var(--bg-elevated)] text-[11px] font-mono-num">
                    <span className="text-[var(--text-secondary)]">{ba.metric}</span>
                    <span>
                      <span className="line-through text-[var(--text-muted)] mr-2">{ba.before}</span>
                      <strong className="text-[var(--text-primary)]">{ba.after}</strong>
                      <span className={`ml-2 ${dirTone(e.direction)}`}>{ba.delta}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== 10. 我的持仓 (Prioritized Cards + Collapsed Quiet Holdings) ==================== */
export function TodayHoldingsTab({ events, onSelectSymbol }: TabCommonProps) {
  const readIds = useAppStore((s) => s.readEventIds);
  const [showQuiet, setShowQuiet] = useState(false);

  const { active, quiet } = useMemo(
    () => buildTodayHoldingCards(dataService.getStocks('ALL'), events, readIds),
    [events, readIds],
  );

  return (
    <div className="space-y-3">
      <div className="terminal-panel p-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
            我的持仓今日变化（按逻辑重要性排序）
          </h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            排序：逻辑证伪 → 重大经营变化 → Expected IRR 显著变动 → 机构/管理层 → 新闻研报 → 异常成交
          </p>
        </div>
        <span className="font-mono-num text-[11.5px] text-[var(--text-secondary)]">
          有变化 <strong className="text-[var(--text-primary)]">{active.length}</strong> 只 · 无变化{' '}
          <strong>{quiet.length}</strong> 只
        </span>
      </div>

      {active.length === 0 ? (
        <EmptyBlock title="当前时间窗口内持仓暂无新增变化" subtitle="所有持仓均未触发新的披露、修正或异动事件" />
      ) : (
        <div className="space-y-2.5">
          {active.map((card) => {
            const isRisk = card.priorityTier === 1;
            return (
              <div
                key={card.symbol}
                className={`terminal-panel p-3.5 space-y-2 ${
                  isRisk ? 'border-l-4 border-l-[var(--sig-red)] border-[var(--sig-red)]/50' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSymbol(card.symbol)}
                      className="text-[14px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      {card.name} <span className="font-mono-num text-[12px] text-[var(--text-muted)]">{card.symbol}</span>
                    </button>
                    <span
                      className={`px-1.5 py-0.5 rounded-sm text-[10.5px] font-medium ${
                        isRisk
                          ? 'bg-[var(--sig-red)]/15 text-[var(--sig-red)]'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]'
                      }`}
                    >
                      P{card.priorityTier} · {card.priorityLabel}
                    </span>
                    {card.unreadCount > 0 && (
                      <span className="text-[10.5px] font-mono-num text-[var(--accent)]">
                        {card.unreadCount} 条未读
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 font-mono-num text-[11.5px]">
                    <span className="text-[var(--text-secondary)]">仓位 {card.weightPct.toFixed(1)}%</span>
                    <span className="text-[var(--text-primary)]">
                      IRR <strong>{card.irrCurrent.toFixed(1)}%</strong>{' '}
                      <span className={card.irrDeltaPp >= 0 ? 'text-[var(--sig-green)]' : 'text-[var(--sig-red)]'}>
                        ({card.irrDeltaPp >= 0 ? '+' : ''}{card.irrDeltaPp.toFixed(1)}pp)
                      </span>
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-[var(--border-subtle)]">
                  {card.events.map((e) => (
                    <div key={e.id} className="py-1.5 flex flex-wrap items-start justify-between gap-2 text-[12px]">
                      <div className="min-w-0 flex-1">
                        <span className="text-[10.5px] text-[var(--text-muted)] mr-1.5">
                          [{SOURCE_LABELS[e.sourceType]}]
                        </span>
                        <span className="text-[var(--text-primary)] font-medium">{e.title}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono-num text-[11px]">
                        <span className={dirTone(e.direction)}>{e.deltaHighlight}</span>
                        <span className="text-[var(--text-muted)]">{fmtRelativeTime(e.effectiveTimeIso)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quiet holdings collapsed by default */}
      {quiet.length > 0 && (
        <div className="terminal-panel p-3">
          <button
            type="button"
            onClick={() => setShowQuiet((v) => !v)}
            className="w-full flex items-center justify-between text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <span>无新增变化的持仓（默认折叠，共 {quiet.length} 只）</span>
            {showQuiet ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showQuiet && (
            <div className="flex flex-wrap gap-2 mt-2.5 pt-2.5 border-t border-[var(--border-subtle)]">
              {quiet.map((s) => (
                <button
                  key={s.symbol}
                  type="button"
                  onClick={() => onSelectSymbol(s.symbol)}
                  className="px-2.5 py-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[11px] font-mono-num text-[var(--text-secondary)] cursor-pointer"
                >
                  {s.name} ({s.symbol}) · {s.currentWeightPct.toFixed(1)}%
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
