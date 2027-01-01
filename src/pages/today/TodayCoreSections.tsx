import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { Archive, ChevronDown, ChevronUp } from 'lucide-react';
import { EChartBox, getChartPalette } from '../../components/common/EChartBox';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import type { TodayEvent, TodaySourceType } from '../../types/investment';
import { fmtRelativeTime } from '../../utils/today';
import { SOURCE_LABELS } from './TodayTimeline';
import { getSectorEtfQuote } from './sectorEtf';

function signedPct(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
}

function dirBadge(d: TodayEvent['direction']): { label: string; cls: string } {
  if (d === 'positive') return { label: '利多', cls: 'text-[var(--sig-green)]' };
  if (d === 'negative') return { label: '利空', cls: 'text-[var(--sig-red)]' };
  if (d === 'pending') return { label: '待确认', cls: 'text-[var(--sig-warn)]' };
  return { label: '中性', cls: 'text-[var(--text-muted)]' };
}

const SURGE_THRESHOLD = 1.5;

interface SurgingStock {
  symbol: string;
  shortSym: string;
  name: string;
  sector: string;
  market: string;
  ratio: number;
  changePct: number;
  days: number;
  mcap: number;
}

interface SectorBucket {
  sector: string;
  totalCount: number;
  stocks: SurgingStock[];
  avgRatio: number;
  medianDays: number;
  minDays: number;
  maxDays: number;
  etfCode: string;
  etfName: string;
  etfChangePct: number;
  sectorChangePct: number;
}

function useSurgingBySector(events: TodayEvent[]): SectorBucket[] {
  const market = useAppStore((s) => s.market);
  const todayScope = useAppStore((s) => s.todayScope);

  return useMemo(() => {
    const mkt = market === 'US' || market === 'CN' ? market : 'ALL';
    let pool = dataService.getStocks(mkt);
    if (todayScope === 'holding') pool = pool.filter((s) => s.currentWeightPct > 0);

    const bySector = new Map<string, SectorBucket>();
    for (const st of pool) {
      if (st.volumeRatio < SURGE_THRESHOLD) continue;
      let bucket = bySector.get(st.sector);
      if (!bucket) {
        bucket = {
          sector: st.sector,
          totalCount: 0,
          stocks: [],
          avgRatio: 0,
          medianDays: 1,
          minDays: 1,
          maxDays: 1,
          etfCode: '',
          etfName: '',
          etfChangePct: 0,
          sectorChangePct: 0,
        };
        bySector.set(st.sector, bucket);
      }
      bucket.stocks.push({
        symbol: st.symbol,
        shortSym: st.symbol.replace(/\.(SZ|SH)$/, ''),
        name: st.name,
        sector: st.sector,
        market: st.market,
        ratio: st.volumeRatio,
        changePct: st.priceChange1D,
        days: st.volumeConsecutiveDays,
        mcap: st.marketCapB,
      });
    }

    const totals = new Map<string, number>();
    for (const st of pool) totals.set(st.sector, (totals.get(st.sector) ?? 0) + 1);

    // 24h 放量事件里若出现板块名称与股票主板块不一致，把事件个股也补进对应板块桶
    for (const ev of events) {
      if (ev.sourceType !== 'volume') continue;
      for (const sec of ev.sectors) {
        const bucket = bySector.get(sec);
        for (const sym of ev.symbols) {
          const st = pool.find((s) => s.symbol === sym);
          if (st && st.volumeRatio >= SURGE_THRESHOLD) {
            const inAny = Array.from(bySector.values()).some((b) =>
              b.stocks.some((bs) => bs.symbol === sym),
            );
            if (bucket && !inAny) {
              bucket.stocks.push({
                symbol: st.symbol,
                shortSym: st.symbol.replace(/\.(SZ|SH)$/, ''),
                name: st.name,
                sector: st.sector,
                market: st.market,
                ratio: ev.volumeRatio ?? st.volumeRatio,
                changePct: st.priceChange1D,
                days: st.volumeConsecutiveDays,
                mcap: st.marketCapB,
              });
            }
          }
        }
      }
    }

    const out: SectorBucket[] = [];
    for (const b of bySector.values()) {
      if (b.stocks.length === 0) continue;
      b.stocks.sort((a, c) => c.ratio - a.ratio);
      const days = b.stocks.map((s) => s.days).sort((x, y) => x - y);
      b.totalCount = Math.max(totals.get(b.sector) ?? 0, b.stocks.length);
      b.avgRatio = b.stocks.reduce((acc, s) => acc + s.ratio, 0) / b.stocks.length;
      b.medianDays = days[Math.floor(days.length / 2)] ?? 1;
      b.minDays = days[0] ?? 1;
      b.maxDays = days[days.length - 1] ?? 1;
      const sectorMkt = b.stocks[0]?.market ?? mkt;
      const allSectorStocks = dataService
        .getStocks(sectorMkt === 'CN' || sectorMkt === 'US' ? sectorMkt : 'ALL')
        .filter((s) => s.sector === b.sector);
      const etfQ = getSectorEtfQuote(b.sector, sectorMkt, allSectorStocks);
      b.etfCode = etfQ.etfCode;
      b.etfName = etfQ.etfName;
      b.etfChangePct = etfQ.etfChangePct;
      b.sectorChangePct = etfQ.sectorChangePct;
      out.push(b);
    }

    return out.sort(
      (a, b) => b.stocks.length - a.stocks.length || b.medianDays - a.medianDays || b.avgRatio - a.avgRatio,
    );
  }, [market, todayScope, events]);
}

function heatColor(chg: number): string {
  if (chg >= 5) return '#0B8A5F';
  if (chg >= 2) return '#159E70';
  if (chg > 0) return '#24AC7E';
  if (chg <= -5) return '#C62F3B';
  if (chg <= -2) return '#D8434F';
  if (chg < 0) return '#E35B66';
  return '#7B8794';
}

/**
 * 图形模式专用：板块放量「大方块图」（Treemap）。
 * 面积 = 放量权重：等权时单股权重 = 量比（量比 1 就是 1），按市值时 = 市值 × 量比；
 * 放量股票越多、量比越大，板块块面积越大。方块颜色 = 涨跌（绿涨红跌），点击开个股详情。
 */
export function VolumeTreemapSection({
  events,
  onOpenStock,
}: {
  events: TodayEvent[];
  onOpenStock: (symbol: string) => void;
}) {
  const isDark = useAppStore((s) => s.theme === 'dark');
  const buckets = useSurgingBySector(events);
  const [weightMode, setWeightMode] = useState<'equal' | 'mcap'>('equal');

  const option = useMemo<EChartsOption>(() => {
    const pal = getChartPalette(isDark ? 'dark' : 'light');
    const sectorBorder = isDark ? '#1e293b' : '#e8eef5';
    const leafBorder = isDark ? '#0f172a' : '#ffffff';

    const weightOf = (s: SurgingStock) => (weightMode === 'equal' ? s.ratio : s.mcap * s.ratio);

    const data = buckets.map((b) => {
      const children = b.stocks.map((s) => ({
        name: s.shortSym,
        value: Number(weightOf(s).toFixed(4)),
        symbol: s.symbol,
        stockName: s.name,
        sector: s.sector,
        ratio: s.ratio,
        changePct: s.changePct,
        days: s.days,
        mcap: s.mcap,
        itemStyle: { color: heatColor(s.changePct) },
      }));
      return {
        name: b.sector,
        sector: b.sector,
        surgeCount: b.stocks.length,
        medianDays: b.medianDays,
        etfCode: b.etfCode,
        etfName: b.etfName,
        etfChangePct: b.etfChangePct,
        sectorChangePct: b.sectorChangePct,
        value: Number(children.reduce((acc, c) => acc + c.value, 0).toFixed(4)),
        itemStyle: { color: pal.panel },
        children,
      };
    });

    return {
      tooltip: {
        backgroundColor: pal.panel,
        borderColor: pal.border,
        textStyle: { color: pal.text, fontSize: 12 },
        extraCssText: 'box-shadow: var(--shadow-popover); border-radius: 8px;',
        formatter: (info: unknown) => {
          const d = (info as { data?: Record<string, unknown> })?.data;
          if (!d) return '';
          if (d.children) {
            const ec = Number(d.etfChangePct ?? 0);
            const ecCol = ec >= 0 ? '#12B886' : '#F15B64';
            return `<div style="font-weight:600;color:${pal.text};margin-bottom:4px">${String(d.sector)}</div>
              <div style="color:${pal.secondary};font-size:11.5px;margin-bottom:3px">对应ETF：<b style="color:${pal.text}">${String(d.etfCode)}</b> ${String(d.etfName)}　涨跌 <b style="color:${ecCol}">${signedPct(ec)}</b>（板块加权 ${signedPct(Number(d.sectorChangePct ?? 0))}）</div>
              <div style="color:${pal.secondary};font-size:11.5px">放量股票 <b style="color:${pal.text}">${d.surgeCount} 只</b> · 持续放量中位数 <b style="color:${pal.text}">${d.medianDays} 天</b></div>`;
          }
          const chg = Number(d.changePct ?? 0);
          const col = chg >= 0 ? '#12B886' : '#F15B64';
          return `<div style="font-weight:600;color:${pal.text};margin-bottom:4px">${String(d.stockName)} (${String(d.symbol)})</div>
            <div style="color:${pal.muted};font-size:11px;margin-bottom:4px">板块：${String(d.sector)} · 总市值 ${Number(d.mcap ?? 0).toFixed(1)}B</div>
            <div style="color:${pal.secondary};font-size:12px">量比 <b style="color:${pal.text}">${Number(d.ratio ?? 0).toFixed(1)}x</b>　涨跌 <b style="color:${col}">${signedPct(chg)}</b>　持续放量 <b style="color:${pal.text}">${d.days} 天</b></div>`;
        },
      },
      series: [
        {
          type: 'treemap',
          animation: false,
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          itemStyle: { borderColor: leafBorder, borderWidth: 2, gapWidth: 2 },
          levels: [
            {
              itemStyle: { borderColor: leafBorder, borderWidth: 3, gapWidth: 4 },
              upperLabel: { show: false },
            },
            {
              upperLabel: {
                show: true,
                height: 26,
                color: pal.text,
                backgroundColor: sectorBorder,
                fontSize: 12,
                fontWeight: 600,
                padding: [0, 8],
                rich: {
                  up: { color: isDark ? '#2EB88A' : '#0B8A5F', fontWeight: 700, fontSize: 12 },
                  down: { color: isDark ? '#E0636B' : '#C62F3B', fontWeight: 700, fontSize: 12 },
                },
                formatter: (p: unknown) => {
                  const d = (p as { data?: { sector?: string; etfChangePct?: number } }).data;
                  const ec = Number(d?.etfChangePct ?? 0);
                  const cls = ec >= 0 ? 'up' : 'down';
                  return `${d?.sector ?? ''}  {${cls}|${signedPct(ec)}}`;
                },
              },
              itemStyle: { borderColor: sectorBorder, borderWidth: 2, gapWidth: 3 },
            },
            {
              label: {
                show: true,
                fontSize: 11,
                fontWeight: 600,
                color: '#ffffff',
                lineHeight: 14,
                overflow: 'truncate',
                formatter: (p: unknown) => {
                  const d = (p as { data?: { name?: string; ratio?: number; changePct?: number } }).data;
                  return `${d?.name ?? ''}\n${Number(d?.ratio ?? 0).toFixed(1)}x  ${signedPct(Number(d?.changePct ?? 0))}`;
                },
              },
              itemStyle: { borderColor: leafBorder, borderWidth: 2, gapWidth: 2 },
              emphasis: {
                label: { show: true },
                itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.28)' },
              },
            },
          ],
          data,
        },
      ],
    };
  }, [buckets, isDark, weightMode]);

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2
          className="text-[14px] font-semibold text-[var(--text-primary)] cursor-default"
          title={`面积 = 放量权重之和（等权：量比 1 算 1；按市值：市值×量比），放量股票越多、量比越大面积越大。方块颜色：绿涨红跌，悬停看明细，点击看个股。量比 ≥ ${SURGE_THRESHOLD}x 计为放量。`}
        >
          板块放量
        </h2>
        <div
          className="inline-flex items-center rounded-md bg-[var(--bg-elevated)] p-0.5 text-[11px]"
          role="group"
          aria-label="方块面积权重"
          title="切换方块面积口径：等权（量比为权重）/ 按市值（市值×量比）"
        >
          <button
            type="button"
            onClick={() => setWeightMode('equal')}
            className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
              weightMode === 'equal'
                ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-sm font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            等权
          </button>
          <button
            type="button"
            onClick={() => setWeightMode('mcap')}
            className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
              weightMode === 'mcap'
                ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-sm font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            按市值
          </button>
        </div>
      </div>

      <div className="terminal-panel p-2">
        {buckets.length === 0 ? (
          <div className="py-14 text-center text-[12px] text-[var(--text-muted)]">当前范围内暂无量比达标板块</div>
        ) : (
          <EChartBox
            option={option}
            height={360}
            testId="today-volume-treemap"
            onChartClick={(p: unknown) => {
              const sym = (p as { data?: { symbol?: string } })?.data?.symbol;
              if (sym) onOpenStock(sym);
            }}
          />
        )}
      </div>
    </section>
  );
}

/**
 * 表格模式专用：板块放量与持续天数表（纯表格，说明文字放表头悬停提示）。
 */
export function VolumeSectorTable({
  events,
  onOpenStock,
}: {
  events: TodayEvent[];
  onOpenStock: (symbol: string) => void;
}) {
  const buckets = useSurgingBySector(events);

  return (
    <div className="terminal-panel overflow-hidden">
      <div className="px-3.5 pt-2.5 pb-2 border-b border-[var(--border-subtle)]">
        <h3
          className="text-[13px] font-semibold text-[var(--text-primary)] cursor-default"
          title={`口径：个股量比 ≥ ${SURGE_THRESHOLD}x 视为在放量；持续天数取板块内放量股的中位数（括号内为个股最小–最大范围）。点击右侧个股可查看详情。`}
        >
          板块放量与持续天数
        </h3>
      </div>

      {buckets.length === 0 ? (
        <div className="py-6 text-center text-[12px] text-[var(--text-muted)]">当前范围内暂无量比达标板块</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12px]">
            <thead className="text-[11px] text-[var(--text-muted)] bg-[var(--bg-elevated)]/40">
              <tr>
                <th className="py-2 px-3.5 font-normal whitespace-nowrap" title="放量股票所属的行业板块">
                  相关板块
                </th>
                <th className="py-2 px-3 font-normal whitespace-nowrap" title="对应板块 ETF 当日涨跌幅（当前为 Mock 测算口径，悬停数值可看板块加权涨跌）">
                  板块/ETF涨跌
                </th>
                <th className="py-2 px-3 font-normal whitespace-nowrap" title={`量比 ≥ ${SURGE_THRESHOLD}x 的股票只数 / 板块股票总数`}>
                  放量股票数
                </th>
                <th className="py-2 px-3 font-normal whitespace-nowrap" title="板块内放量股持续放量天数的中位数（括号内为个股范围）">
                  持续放量天数
                </th>
                <th className="py-2 px-3 font-normal text-right whitespace-nowrap" title="板块内放量股的平均量比">
                  平均量比
                </th>
                <th className="py-2 px-3.5 font-normal" title="具体在放量的个股（量比 / 当日涨跌），点击查看个股">
                  放量个股
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {buckets.map((b) => (
                <tr key={b.sector} className="hover:bg-[var(--bg-hover)]/40 transition-colors">
                  <td className="py-2.5 px-3.5 font-medium text-[var(--text-primary)] whitespace-nowrap">{b.sector}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-1.5 font-mono-num">
                      <span className="text-[10.5px] text-[var(--text-muted)]">{b.etfCode}</span>
                      <span className={`font-semibold ${b.etfChangePct > 0 ? 'text-[var(--sig-green)]' : b.etfChangePct < 0 ? 'text-[var(--sig-red)]' : 'text-[var(--text-secondary)]'}`} title={`${b.etfName} 当日涨跌 ${signedPct(b.etfChangePct)}；板块成分加权涨跌 ${signedPct(b.sectorChangePct)}`}>
                        {signedPct(b.etfChangePct)}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {b.stocks.length}
                      <span className="text-[var(--text-muted)] font-normal"> / {b.totalCount}</span>
                    </span>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap font-mono-num">
                    <span className={`font-semibold ${b.medianDays >= 3 ? 'text-[var(--sig-warn)]' : 'text-[var(--text-primary)]'}`}>
                      {b.medianDays} 天
                    </span>
                    {b.minDays !== b.maxDays && (
                      <span className="ml-1 text-[11px] text-[var(--text-muted)]">
                        ({b.minDays}–{b.maxDays})
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-[var(--text-primary)] whitespace-nowrap">
                    {b.avgRatio.toFixed(1)}x
                  </td>
                  <td className="py-2.5 px-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {b.stocks.map((s) => (
                        <button
                          key={s.symbol}
                          type="button"
                          onClick={() => onOpenStock(s.symbol)}
                          title={`${s.name}：量比 ${s.ratio.toFixed(1)}x，涨跌 ${signedPct(s.changePct)}，持续放量 ${s.days} 天`}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[11px] cursor-pointer transition-colors"
                        >
                          <span className="font-mono-num text-[var(--text-primary)]">{s.shortSym}</span>
                          <span className="font-mono-num text-[var(--text-muted)]">{s.ratio.toFixed(1)}x</span>
                          <span
                            className={`font-mono-num ${
                              s.changePct > 0
                                ? 'text-[var(--sig-green)]'
                                : s.changePct < 0
                                  ? 'text-[var(--sig-red)]'
                                  : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {signedPct(s.changePct)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/**
 * 把细粒度 categoryTag / sourceType 归并为用户易理解的子新闻类别。
 */
function subCategoryOf(ev: TodayEvent): string {
  const tag = ev.categoryTag || '';
  if (ev.sourceType === 'form4' || /增持|减持|买入|10b5|CFO|CEO|内部人/.test(tag)) {
    return '内部人增减持';
  }
  if (ev.sourceType === 'volume' || /放量|量价/.test(tag)) {
    return '量价异动';
  }
  if (ev.sourceType === '13f' || /建仓|清仓|机构|持仓|13F/.test(tag)) {
    return '机构持仓与13F';
  }
  if (/财报|回购|分红|股东回报/.test(tag) || (ev.sourceType === 'filing' && !/订单/.test(tag))) {
    return '财报与股东回报';
  }
  if (/需求|供需|TAM|产能|订单|资本开支|首次提出/.test(tag) && ev.sourceType !== 'estimate') {
    return '行业供需与产业催化';
  }
  if (/盈利|预期|估值/.test(tag) || ev.sourceType === 'estimate') {
    return '盈利预期与估值调整';
  }
  if (ev.sourceType === 'research' || ev.sourceType === 'investor' || /观点|研报/.test(tag)) {
    return '研报观点与评级';
  }
  return '公司新闻与公告';
}

interface SubCategoryGroup {
  tag: string;
  items: TodayEvent[];
}

interface ThemeGroup {
  theme: string;
  subs: SubCategoryGroup[];
  items: TodayEvent[];
  itemCount: number;
  posCount: number;
  negCount: number;
  totalReposts: number;
  symbols: string[];
}

/**
 * 主题下的新闻明细（子类别 → 具体新闻，默认展开；每条支持展开原文与归档）。
 * 被「资讯 · 财经」的新闻聚类与「资讯 · 精选」的 AI 总结卡片共用。
 */
export function NewsItemsTree({
  items,
  holdingSymbols,
  onOpenStock,
}: {
  items: TodayEvent[];
  /** 传入持仓标的集合后，命中持仓的新闻行会打上「持仓」标记 */
  holdingSymbols?: Set<string>;
  onOpenStock: (symbol: string) => void;
}) {
  const archiveEvent = useAppStore((s) => s.archiveEvent);
  const [collapsedSubs, setCollapsedSubs] = useState<Set<string>>(() => new Set());
  const [openItems, setOpenItems] = useState<Set<string>>(() => new Set());

  const subs = useMemo<SubCategoryGroup[]>(() => {
    const bySub = new Map<string, TodayEvent[]>();
    for (const ev of items) {
      const tag = subCategoryOf(ev);
      const arr = bySub.get(tag) ?? [];
      arr.push(ev);
      bySub.set(tag, arr);
    }
    return Array.from(bySub.entries())
      .map(([tag, its]) => ({
        tag,
        items: [...its].sort((a, b) => b.effectiveTimeIso.localeCompare(a.effectiveTimeIso)),
      }))
      .sort((a, b) => b.items.length - a.items.length);
  }, [items]);

  const toggleSub = (key: string) => {
    setCollapsedSubs((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleItem = (id: string) => {
    setOpenItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="divide-y divide-[var(--border-subtle)]">
      {subs.map((sub) => {
        const subCollapsed = collapsedSubs.has(sub.tag);
        return (
          <div key={sub.tag} className="px-3.5 py-1.5">
            <div
              role="button"
              tabIndex={0}
              onClick={() => toggleSub(sub.tag)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleSub(sub.tag);
                }
              }}
              title={`子新闻类别：${sub.tag}（${sub.items.length} 条，点击${subCollapsed ? '展开' : '收起'}）`}
              className="flex items-center justify-between gap-2 py-0.5 cursor-pointer group"
            >
              <div className="flex items-center gap-2">
                <span className="inline-block w-1 h-3 rounded-sm bg-[var(--accent)]" />
                <span className="text-[12px] font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                  {sub.tag}
                </span>
                <span className="text-[10.5px] text-[var(--text-muted)] font-mono-num">{sub.items.length}</span>
              </div>
              {subCollapsed ? (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              )}
            </div>

            {!subCollapsed && (
              <div className="mt-1 ml-2.5 space-y-1 border-l border-[var(--border-subtle)] pl-2.5">
                {sub.items.map((ev) => {
                  const dt = dirBadge(ev.direction);
                  const open = openItems.has(ev.id);
                  return (
                    <div
                      key={ev.id}
                      className="rounded bg-[var(--bg-elevated)]/35 px-2.5 py-1.5 hover:bg-[var(--bg-elevated)]/80 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => toggleItem(ev.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleItem(ev.id);
                            }
                          }}
                          title={`${ev.title}\n${ev.summary}\n来源：${ev.sourceName} · 合并 ${ev.repostCount} 篇同源转载`}
                          className="min-w-0 flex-1 cursor-pointer flex flex-wrap items-center gap-x-2 gap-y-1"
                        >
                          <span className="px-1.5 py-0 rounded bg-[var(--bg-panel)] text-[10px] text-[var(--text-muted)] shrink-0">
                            {SOURCE_LABELS[ev.sourceType]}
                          </span>
                          <span className={`text-[10.5px] font-medium shrink-0 ${dt.cls}`}>{dt.label}</span>
                          {holdingSymbols && ev.symbols.some((sym) => holdingSymbols.has(sym)) && (
                            <span
                              title="与当前持仓相关"
                              className="px-1 py-0 rounded bg-[var(--accent)]/10 text-[var(--accent)] text-[10px] font-medium shrink-0"
                            >
                              持仓
                            </span>
                          )}
                          <span className="text-[12px] font-medium text-[var(--text-primary)] truncate">
                            {ev.title}
                          </span>
                          <span className="ml-auto text-[10.5px] font-mono-num text-[var(--text-muted)] shrink-0">
                            {fmtRelativeTime(ev.effectiveTimeIso)}
                            {ev.repostCount > 1 ? ` · ×${ev.repostCount}` : ''}
                          </span>
                        </div>

                        <div className="shrink-0 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => archiveEvent(ev.id)}
                            title="归档（移入「归档」Tab，可恢复）"
                            aria-label={`归档 ${ev.title}`}
                            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleItem(ev.id)}
                            title={open ? '收起' : '展开原文与来源'}
                            aria-label={open ? '收起详情' : '展开详情'}
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      {open && (
                        <div className="mt-1.5 pt-1.5 border-t border-[var(--border-subtle)] space-y-1 text-[11px]">
                          <p className="text-[var(--text-secondary)] leading-relaxed">{ev.summary}</p>
                          {ev.rawSnippet && (
                            <p className="text-[var(--text-muted)] leading-relaxed bg-[var(--bg-panel)] rounded px-2 py-1.5">
                              {ev.rawSnippet}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)]">
                            <span>{ev.sourceName}</span>
                            {ev.symbols.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1">
                                {ev.symbols.map((sym) => (
                                  <button
                                    key={sym}
                                    type="button"
                                    onClick={() => onOpenStock(sym)}
                                    className="px-1.5 py-0.5 rounded bg-[var(--bg-panel)] font-mono-num text-[var(--accent)] hover:underline cursor-pointer"
                                  >
                                    {sym}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * 新闻主题聚类面板（精简文字版）：
 * 主题 → 子新闻类别 → 具体新闻（默认展开），说明全部收进 Hover 悬停提示。
 */
export function NewsSection({
  events,
  sources,
  title = '新闻聚类',
  holdingSymbols,
  onOpenStock,
}: {
  events: TodayEvent[];
  sources?: TodaySourceType[];
  title?: string;
  holdingSymbols?: Set<string>;
  onOpenStock: (symbol: string) => void;
}) {
  const [collapsedThemes, setCollapsedThemes] = useState<Set<string>>(() => new Set());

  const pool = useMemo(
    () =>
      sources
        ? events.filter((e) => sources.includes(e.sourceType))
        : events.filter((e) => e.sourceType !== 'volume'),
    [events, sources],
  );

  const themeGroups: ThemeGroup[] = useMemo(() => {
    const byTheme = new Map<string, TodayEvent[]>();
    for (const ev of pool) {
      const theme = ev.themes?.[0] || ev.sectors?.[0] || '其他消息';
      const arr = byTheme.get(theme) ?? [];
      arr.push(ev);
      byTheme.set(theme, arr);
    }

    const out: ThemeGroup[] = [];
    for (const [theme, tItems] of byTheme.entries()) {
      const bySub = new Map<string, TodayEvent[]>();
      for (const ev of tItems) {
        const tag = subCategoryOf(ev);
        const arr = bySub.get(tag) ?? [];
        arr.push(ev);
        bySub.set(tag, arr);
      }
      const subs: SubCategoryGroup[] = Array.from(bySub.entries())
        .map(([tag, items]) => ({
          tag,
          items: [...items].sort((a, b) => b.effectiveTimeIso.localeCompare(a.effectiveTimeIso)),
        }))
        .sort((a, b) => b.items.length - a.items.length);

      out.push({
        theme,
        subs,
        items: tItems,
        itemCount: tItems.length,
        posCount: tItems.filter((i) => i.direction === 'positive').length,
        negCount: tItems.filter((i) => i.direction === 'negative').length,
        totalReposts: tItems.reduce((acc, i) => acc + (i.repostCount || 1), 0),
        symbols: Array.from(new Set(tItems.flatMap((i) => i.symbols))).slice(0, 8),
      });
    }
    return out.sort((a, b) => b.itemCount - a.itemCount || b.totalReposts - a.totalReposts);
  }, [pool]);

  const toggleTheme = (key: string) => {
    setCollapsedThemes((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAll = () => {
    setCollapsedThemes(new Set());
  };

  const collapseAll = () => {
    setCollapsedThemes(new Set(themeGroups.map((g) => g.theme)));
  };

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2
          className="text-[14px] font-semibold text-[var(--text-primary)] cursor-default"
          title={`主题 → 子新闻类别 → 具体新闻（同源转载已合并，共 ${themeGroups.length} 个主题 / ${pool.length} 条消息）。点击主题或子类别可展开/收起。`}
        >
          {title}
        </h2>
        <div className="flex items-center gap-3 text-[11px]">
          <button
            type="button"
            onClick={expandAll}
            title="全部展开主题与子类别"
            className="text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
          >
            展开
          </button>
          <button
            type="button"
            onClick={collapseAll}
            title="全部收起"
            className="text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
          >
            收起
          </button>
        </div>
      </div>

      {themeGroups.length === 0 ? (
        <div className="terminal-panel py-8 text-center text-[12px] text-[var(--text-muted)]">
          近24小时暂无新闻消息
        </div>
      ) : (
        <div className="space-y-2.5">
          {themeGroups.map((g) => {
            const themeCollapsed = collapsedThemes.has(g.theme);
            return (
              <div key={g.theme} className="terminal-panel overflow-hidden">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleTheme(g.theme)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleTheme(g.theme);
                    }
                  }}
                  title={`${g.itemCount} 条消息，${g.subs.length} 个子类别，合并 ${g.totalReposts} 篇同源转载${g.symbols.length ? `；相关标的：${g.symbols.join('、')}` : ''}（点击${themeCollapsed ? '展开' : '收起'}）`}
                  className="flex items-center justify-between gap-3 px-3.5 py-2 bg-[var(--bg-elevated)]/60 hover:bg-[var(--bg-hover)]/50 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[13px] font-semibold text-[var(--text-primary)]">{g.theme}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10.5px] font-mono-num bg-[var(--bg-panel)] text-[var(--text-secondary)]">
                      {g.itemCount}
                    </span>
                    <span className="flex items-center gap-1.5 text-[11px] font-mono-num">
                      {g.posCount > 0 && (
                        <span className="text-[var(--sig-green)]" title={`利多 ${g.posCount} 条`}>
                          +{g.posCount}
                        </span>
                      )}
                      {g.negCount > 0 && (
                        <span className="text-[var(--sig-red)]" title={`利空 ${g.negCount} 条`}>
                          −{g.negCount}
                        </span>
                      )}
                    </span>
                  </div>
                  {themeCollapsed ? (
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
                  )}
                </div>

                {!themeCollapsed && (
                  <div className="border-t border-[var(--border-subtle)]">
                    <NewsItemsTree items={g.items} holdingSymbols={holdingSymbols} onOpenStock={onOpenStock} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
