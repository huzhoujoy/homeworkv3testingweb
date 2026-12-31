import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, AlertTriangle, Calendar, ShieldAlert, TrendingUp } from 'lucide-react';
import { dataService } from '../services/dataService';
import { useAppStore } from '../store/useAppStore';
import { MarketStatusBar } from '../components/common/MarketStatusBar';
import { EventTimeline } from '../components/common/EventTimeline';
import { ColumnSettings, type ColumnOption } from '../components/common/ColumnSettings';
import { DataFreshness, EmptyState, MetricCell, TabBar, type TabOption } from '../components/common/MetricPrimitives';
import type { OpportunityCategory, StockRecord } from '../types/investment';
import {
  fmtMultiple,
  fmtNum,
  fmtPct,
  fmtPp,
  fmtPrice,
  getDirectionColorClass,
  getEpsRevisionByWindow,
  getIRRDeltaByWindow,
  getPrevIRRByWindow,
} from '../utils/calculations';

const OVERVIEW_TABS: TabOption<OpportunityCategory>[] = [
  { key: 'today_new', label: '今日新增' },
  { key: 'irr_up', label: 'IRR提升' },
  { key: 'eps_up', label: '盈利上调' },
  { key: 'divergence', label: '预期背离' },
  { key: 'volume_spike', label: '异常放量' },
  { key: 'multi_signal', label: '多信号共振' },
  { key: 'my_holding', label: '我的持仓' },
];

const OVERVIEW_COLUMNS: ColumnOption[] = [
  { key: 'stock', label: '股票', group: '基础', locked: true },
  { key: 'sector', label: '行业', group: '基础' },
  { key: 'price', label: '价格', group: '基础' },
  { key: 'expectedIRR', label: '期望IRR', group: '核心决策' },
  { key: 'deltaIRR', label: 'ΔIRR', group: '核心决策' },
  { key: 'nextYrNiGrowth', label: '前瞻增长', group: '成长与定价' },
  { key: 'forwardPEG', label: 'PEG', group: '成长与定价' },
  { key: 'epsRevision', label: '盈利修正', group: '成长与定价' },
  { key: 'volumeRatio', label: '成交异常', group: '资金行为' },
  { key: 'flowSignal', label: '资金行为', group: '资金行为' },
  { key: 'coreChange', label: '核心变化', group: '归因摘要' },
];

const DEFAULT_VISIBLE = OVERVIEW_COLUMNS.map((c) => c.key);

type SortKey = 'expectedIRR' | 'deltaIRR' | 'nextYrNiGrowth' | 'forwardPEG' | 'epsRevision' | 'volumeRatio' | 'price';

export function OverviewPage() {
  const market = useAppStore((s) => s.market);
  const timeWindow = useAppStore((s) => s.timeWindow);
  const overviewTab = useAppStore((s) => s.overviewTab);
  const setOverviewTab = useAppStore((s) => s.setOverviewTab);
  const openQuickDrawer = useAppStore((s) => s.openQuickDrawer);
  const openStockDetail = useAppStore((s) => s.openStockDetail);
  const openAttribution = useAppStore((s) => s.openAttribution);
  const navigate = useAppStore((s) => s.navigate);
  const conv = useAppStore((s) => s.colorConvention);

  const [sortKey, setSortKey] = useState<SortKey>('deltaIRR');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [visibleCols, setVisibleCols] = useState<string[]>(DEFAULT_VISIBLE);

  const stocks = useMemo(() => dataService.getStocks(market), [market]);
  const events = useMemo(() => dataService.getEvents(market), [market]);
  const alerts = useMemo(() => dataService.getPortfolioAlerts(market), [market]);

  const tabCounts = useMemo(() => {
    const counts: Record<OpportunityCategory, number> = {
      today_new: 0,
      irr_up: 0,
      eps_up: 0,
      divergence: 0,
      volume_spike: 0,
      multi_signal: 0,
      my_holding: 0,
    };
    for (const s of stocks) {
      for (const c of s.categories) {
        counts[c]++;
      }
    }
    return counts;
  }, [stocks]);

  const sectors = useMemo(() => ['ALL', ...Array.from(new Set(stocks.map((s) => s.sector)))], [stocks]);

  const rows = useMemo(() => {
    let filtered = stocks.filter((s) => s.categories.includes(overviewTab));
    if (sectorFilter !== 'ALL') {
      filtered = filtered.filter((s) => s.sector === sectorFilter);
    }
    return [...filtered].sort((a, b) => {
      const getVal = (s: StockRecord): number => {
        switch (sortKey) {
          case 'expectedIRR':
            return s.expectedIRR;
          case 'deltaIRR':
            return getIRRDeltaByWindow(s, timeWindow);
          case 'nextYrNiGrowth':
            return s.nextYrNiGrowth;
          case 'forwardPEG':
            return s.forwardPEG ?? 999;
          case 'epsRevision':
            return getEpsRevisionByWindow(s, timeWindow);
          case 'volumeRatio':
            return s.volumeRatio;
          case 'price':
            return s.priceChange1D;
        }
      };
      const av = getVal(a);
      const bv = getVal(b);
      return sortDir === 'desc' ? bv - av : av - bv;
    });
  }, [stocks, overviewTab, sectorFilter, sortKey, sortDir, timeWindow]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'desc' ? 'asc' : 'desc');
    } else {
      setSortKey(key);
      setSortDir(key === 'forwardPEG' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 inline ml-0.5 text-[var(--accent)]" />
    ) : (
      <ArrowUp className="w-3 h-3 inline ml-0.5 text-[var(--accent)]" />
    );
  };

  const show = (key: string) => visibleCols.includes(key);

  const tabsWithCounts = OVERVIEW_TABS.map((t) => ({ ...t, count: tabCounts[t.key] }));

  return (
    <div className="p-3 lg:p-4 space-y-3 max-w-[1920px] mx-auto">
      {/* Page Title & Freshness */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[19px] font-semibold text-[var(--text-primary)] tracking-tight">投资观察</h1>
          <span className="text-[12px] text-[var(--text-muted)]">聚焦增量变化与预期差机会</span>
        </div>
        <DataFreshness updatedAt={`${dataService.lastSyncDate} ${dataService.lastSyncTime}`} />
      </div>

      {/* Top 10%: Compact Market Status Strip */}
      <MarketStatusBar />

      {/* Middle 55%: Core Investment Opportunities Table */}
      <section aria-label="核心投资机会" className="terminal-panel overflow-hidden">
        <div className="px-3 pt-1 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)]">
          <TabBar
            tabs={tabsWithCounts}
            active={overviewTab}
            onChange={setOverviewTab}
            ariaLabel="机会筛选分类"
            compact
          />
          <div className="flex items-center gap-2 py-1.5 shrink-0">
            <select
              aria-label="按行业筛选"
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value)}
              className="px-2 py-1 text-[12px] rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] focus:outline-none cursor-pointer"
            >
              <option value="ALL">全部行业</option>
              {sectors
                .filter((s) => s !== 'ALL')
                .map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
            </select>
            <ColumnSettings
              options={OVERVIEW_COLUMNS}
              visibleKeys={visibleCols}
              onChange={setVisibleCols}
              onReset={() => setVisibleCols(DEFAULT_VISIBLE)}
            />
            <button
              type="button"
              onClick={() => navigate('expected-irr')}
              className="hidden sm:inline text-[12px] text-[var(--accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              完整IRR表 →
            </button>
          </div>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="当前分类下暂无显著异动标的"
            description="当天没有超出阈值的增量信号时保持简洁，可切换市场或查看全部投资回报筛选。"
            actionLabel="重置筛选"
            onAction={() => {
              setSectorFilter('ALL');
              setOverviewTab('irr_up');
            }}
          />
        ) : (
          <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
            <table className="w-full text-[12.5px] border-collapse min-w-[980px]">
              <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                <tr>
                  {show('stock') && (
                    <th className="py-2 pl-3 pr-2 text-left font-medium sticky left-0 bg-[var(--bg-elevated)] z-20 w-[160px]">
                      股票
                    </th>
                  )}
                  {show('sector') && <th className="py-2 px-2 text-left font-medium w-[92px]">行业</th>}
                  {show('price') && (
                    <th className="py-2 px-2 text-right font-medium w-[86px]">
                      <button type="button" onClick={() => handleSort('price')} className="hover:text-[var(--text-primary)] cursor-pointer">
                        价格{renderSortIcon('price')}
                      </button>
                    </th>
                  )}
                  {show('expectedIRR') && (
                    <th className="py-2 px-2 text-right font-medium w-[88px]">
                      <button type="button" onClick={() => handleSort('expectedIRR')} className="hover:text-[var(--text-primary)] cursor-pointer">
                        期望IRR{renderSortIcon('expectedIRR')}
                      </button>
                    </th>
                  )}
                  {show('deltaIRR') && (
                    <th className="py-2 px-2 text-right font-medium w-[108px]">
                      <button type="button" onClick={() => handleSort('deltaIRR')} className="hover:text-[var(--text-primary)] cursor-pointer">
                        ΔIRR ({timeWindow}){renderSortIcon('deltaIRR')}
                      </button>
                    </th>
                  )}
                  {show('nextYrNiGrowth') && (
                    <th className="py-2 px-2 text-right font-medium w-[86px]">
                      <button type="button" onClick={() => handleSort('nextYrNiGrowth')} className="hover:text-[var(--text-primary)] cursor-pointer">
                        前瞻增长{renderSortIcon('nextYrNiGrowth')}
                      </button>
                    </th>
                  )}
                  {show('forwardPEG') && (
                    <th className="py-2 px-2 text-right font-medium w-[84px]">
                      <button type="button" onClick={() => handleSort('forwardPEG')} className="hover:text-[var(--text-primary)] cursor-pointer">
                        PEG{renderSortIcon('forwardPEG')}
                      </button>
                    </th>
                  )}
                  {show('epsRevision') && (
                    <th className="py-2 px-2 text-right font-medium w-[92px]">
                      <button type="button" onClick={() => handleSort('epsRevision')} className="hover:text-[var(--text-primary)] cursor-pointer">
                        盈利修正{renderSortIcon('epsRevision')}
                      </button>
                    </th>
                  )}
                  {show('volumeRatio') && (
                    <th className="py-2 px-2 text-right font-medium w-[82px]">
                      <button type="button" onClick={() => handleSort('volumeRatio')} className="hover:text-[var(--text-primary)] cursor-pointer">
                        成交异常{renderSortIcon('volumeRatio')}
                      </button>
                    </th>
                  )}
                  {show('flowSignal') && <th className="py-2 px-2 text-left font-medium w-[152px]">资金行为</th>}
                  {show('coreChange') && <th className="py-2 pl-2 pr-3 text-left font-medium min-w-[260px]">核心变化</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((s) => {
                  const deltaIRR = getIRRDeltaByWindow(s, timeWindow);
                  const prevIRR = getPrevIRRByWindow(s, timeWindow);
                  const epsRev = getEpsRevisionByWindow(s, timeWindow);
                  const pegDelta =
                    s.forwardPEG !== null && s.forwardPEGPrev !== null
                      ? Number((s.forwardPEG - s.forwardPEGPrev).toFixed(2))
                      : null;

                  return (
                    <tr
                      key={s.symbol}
                      onClick={() => openQuickDrawer(s.symbol)}
                      className="hover:bg-[var(--bg-hover)] transition-colors cursor-pointer group"
                    >
                      {show('stock') && (
                        <td className="py-2 pl-3 pr-2 sticky left-0 bg-[var(--bg-panel)] group-hover:bg-[var(--bg-hover)] z-10">
                          <div className="flex flex-col leading-tight">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openStockDetail(s.symbol);
                              }}
                              className="text-left font-medium text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer truncate"
                            >
                              {s.name}
                            </button>
                            <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-[var(--text-muted)] mt-0.5">
                              <span className="text-[var(--accent)]">{s.symbol}</span>
                              <span>·</span>
                              <span>{s.market === 'US' ? '美股' : 'A股'}</span>
                            </div>
                          </div>
                        </td>
                      )}
                      {show('sector') && (
                        <td className="py-2 px-2 text-[12px] text-[var(--text-secondary)] whitespace-nowrap">
                          {s.sector}
                        </td>
                      )}
                      {show('price') && (
                        <td className="py-2 px-2">
                          <MetricCell
                            value={fmtPrice(s.price, s.currency)}
                            deltaValue={s.priceChange1D}
                            deltaLabel={fmtPct(s.priceChange1D, 1, true)}
                          />
                        </td>
                      )}
                      {show('expectedIRR') && (
                        <td className="py-2 px-2">
                          <MetricCell
                            value={fmtPct(s.expectedIRR, 1)}
                            subText={`原 ${fmtPct(prevIRR, 1)}`}
                            highlight
                          />
                        </td>
                      )}
                      {show('deltaIRR') && (
                        <td
                          className={`py-2 px-2 ${
                            deltaIRR >= 3
                              ? 'bg-[var(--sig-green-bg)]/50'
                              : deltaIRR <= -2
                                ? 'bg-[var(--sig-red-bg)]/50'
                                : ''
                          }`}
                        >
                          <MetricCell
                            value={fmtPp(deltaIRR, 1)}
                            subText="点击归因"
                            deltaValue={deltaIRR}
                            colorValueByDelta
                            highlight
                            onClick={() => openAttribution(s.symbol)}
                            title="点击查看IRR变动归因瀑布图"
                          />
                        </td>
                      )}
                      {show('nextYrNiGrowth') && (
                        <td className="py-2 px-2">
                          <MetricCell
                            value={fmtPct(s.nextYrNiGrowth, 1)}
                            subText={`现 ${fmtPct(s.niGrowthCurr, 0)}`}
                          />
                        </td>
                      )}
                      {show('forwardPEG') && (
                        <td className="py-2 px-2">
                          <MetricCell
                            value={fmtNum(s.forwardPEG, 2)}
                            subText={
                              pegDelta !== null && s.forwardPEGPrev !== null
                                ? `自 ${s.forwardPEGPrev.toFixed(2)}`
                                : undefined
                            }
                          />
                        </td>
                      )}
                      {show('epsRevision') && (
                        <td className="py-2 px-2">
                          <div className={`text-right font-mono-num text-[12.5px] font-medium ${getDirectionColorClass(epsRev, conv)}`}>
                            {fmtPct(epsRev, 1, true)}
                          </div>
                          <div className="text-right font-mono-num text-[10.5px] text-[var(--text-muted)]">
                            上修占 {s.upgradeRatioPct}%
                          </div>
                        </td>
                      )}
                      {show('volumeRatio') && (
                        <td className="py-2 px-2">
                          <div
                            className={`text-right font-mono-num text-[12.5px] font-medium ${
                              s.volumeRatio >= 2.5 ? 'text-[var(--sig-warn)]' : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {fmtMultiple(s.volumeRatio, 1)}
                          </div>
                          <div className="text-right font-mono-num text-[10.5px] text-[var(--text-muted)]">
                            {s.volumeRatio >= 2.0 ? `连放${s.volumeConsecutiveDays}日` : '正常区间'}
                          </div>
                        </td>
                      )}
                      {show('flowSignal') && (
                        <td className="py-2 px-2 text-[11.5px] leading-tight">
                          <div className="text-[var(--text-primary)] whitespace-nowrap">
                            机构 {s.instDeltaQtrPp > 0 ? '+' : ''}
                            {s.instDeltaQtrPp.toFixed(1)}pp
                          </div>
                          <div
                            className={`truncate max-w-[144px] ${
                              s.insiderAbnormal ? 'text-[var(--sig-warn)] font-medium' : 'text-[var(--text-muted)]'
                            }`}
                            title={s.insiderSignal}
                          >
                            {s.insiderAbnormal ? s.insiderSignal : s.instConsensus}
                          </div>
                        </td>
                      )}
                      {show('coreChange') && (
                        <td className="py-2 pl-2 pr-3 text-[12px] text-[var(--text-primary)] leading-snug min-w-[260px]">
                          <div className="font-medium">{s.coreChangeHeadline}</div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">{s.archetype}</div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bottom 35%: Incremental Intelligence & Portfolio Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Incremental Intel Timeline */}
        <section aria-label="增量情报" className="terminal-panel p-3 lg:col-span-7 flex flex-col max-h-[370px]">
          <div className="flex items-center justify-between mb-2 shrink-0">
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">增量情报</h2>
            <span className="text-[11px] text-[var(--text-muted)]">仅呈现边际变化与超出常态事实</span>
          </div>
          <EventTimeline events={events} maxItems={12} />
        </section>

        {/* Portfolio Alerts */}
        <section aria-label="我的持仓提醒" className="terminal-panel p-3 lg:col-span-5 flex flex-col max-h-[370px]">
          <div className="flex items-center justify-between mb-2 shrink-0">
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">我的持仓提醒</h2>
            <button
              type="button"
              onClick={() => navigate('portfolio')}
              className="text-[11.5px] text-[var(--accent)] hover:underline cursor-pointer"
            >
              前往组合管理 →
            </button>
          </div>
          <div className="overflow-y-auto divide-y divide-[var(--border-subtle)] pr-1">
            {alerts.length === 0 ? (
              <EmptyState title="当前市场持仓无异常提醒" description="全部风控约束处于正常范围。" />
            ) : (
              alerts.map((al) => {
                const Icon =
                  al.severity === 'high'
                    ? ShieldAlert
                    : al.category.includes('财报')
                      ? Calendar
                      : al.severity === 'medium'
                        ? AlertTriangle
                        : TrendingUp;
                const toneClass =
                  al.severity === 'high'
                    ? 'text-[var(--sig-red)]'
                    : al.severity === 'medium'
                      ? 'text-[var(--sig-warn)]'
                      : 'text-[var(--sig-green)]';

                return (
                  <button
                    key={al.id}
                    type="button"
                    onClick={() => openQuickDrawer(al.symbol)}
                    className="w-full text-left py-2.5 px-1 hover:bg-[var(--bg-hover)]/60 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${toneClass}`} />
                        <span className="font-mono-num font-semibold text-[var(--accent)]">{al.symbol}</span>
                        <span className="text-[var(--text-primary)] font-medium">{al.stockName}</span>
                        <span className="text-[var(--text-muted)]">· {al.category}</span>
                      </div>
                      <span className={`font-mono-num font-medium shrink-0 ${toneClass}`}>{al.metricChange}</span>
                    </div>
                    <p className="text-[12.5px] font-medium text-[var(--text-primary)] mt-1">{al.title}</p>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">{al.detail}</p>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
