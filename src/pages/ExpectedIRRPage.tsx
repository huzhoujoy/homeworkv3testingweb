import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Search, Star } from 'lucide-react';
import { dataService } from '../services/dataService';
import { DEFAULT_IRR_VISIBLE_COLUMNS, useAppStore } from '../store/useAppStore';
import { ColumnSettings, type ColumnOption } from '../components/common/ColumnSettings';
import { DataFreshness, EmptyState, SparklineCell, TabBar, type TabOption } from '../components/common/MetricPrimitives';
import type { StockRecord } from '../types/investment';
import {
  fmtMarketCap,
  fmtMultiple,
  fmtNum,
  fmtPct,
  fmtPp,
  fmtPrice,
  getDirectionColorClass,
} from '../utils/calculations';

type IRRTab =
  | 'all'
  | 'watchlist'
  | 'holding'
  | 'highest'
  | 'fastest_up'
  | 'eps_up'
  | 'divergence'
  | 'multi_signal';

const IRR_TABS: TabOption<IRRTab>[] = [
  { key: 'all', label: '全市场' },
  { key: 'watchlist', label: '自选股' },
  { key: 'holding', label: '我的持仓' },
  { key: 'highest', label: 'IRR最高' },
  { key: 'fastest_up', label: 'IRR提升最快' },
  { key: 'eps_up', label: '盈利预期上调' },
  { key: 'divergence', label: '盈利与股价背离' },
  { key: 'multi_signal', label: '多因素共振' },
];

const IRR_COLUMN_OPTIONS: ColumnOption[] = [
  { key: 'stock', label: '股票', group: '基础信息', locked: true },
  { key: 'sector', label: '行业', group: '基础信息' },
  { key: 'price', label: '价格', group: '基础信息' },
  { key: 'marketCap', label: '市值', group: '基础信息' },
  { key: 'roic', label: 'ROIC', group: '经营增长' },
  { key: 'cagr3Y', label: '3Y利润CAGR', group: '经营增长' },
  { key: 'niGrowthDelta', label: '利润增速变化', group: '经营增长' },
  { key: 'fcfYield', label: 'FCF Yield', group: '股东回报' },
  { key: 'dividendYield', label: '股息率', group: '股东回报' },
  { key: 'shareholderYield', label: '净股东收益率', group: '股东回报' },
  { key: 'forwardPE', label: 'Forward PE', group: '市场定价' },
  { key: 'forwardPEG', label: 'PEG', group: '市场定价' },
  { key: 'epsRevision', label: '盈利预期修正', group: '市场定价' },
  { key: 'bearIRR', label: 'Bear IRR', group: '投资回报' },
  { key: 'baseIRR', label: 'Base IRR', group: '投资回报' },
  { key: 'bullIRR', label: 'Bull IRR', group: '投资回报' },
  { key: 'expectedIRR', label: 'Expected IRR', group: '投资回报' },
  { key: 'deltaIRR7D', label: '7日ΔIRR', group: '变化' },
  { key: 'deltaIRR', label: '30日ΔIRR', group: '变化' },
  { key: 'irrTrend', label: 'IRR走势', group: '变化' },
  { key: 'bearDownside', label: 'Bear下行空间', group: '风险' },
  { key: 'keyRisk', label: '关键风险', group: '风险' },
  { key: 'suggestedWeight', label: '建议仓位', group: '决策' },
  { key: 'watchState', label: '关注状态', group: '决策' },
];

interface ColDef {
  id: string;
  label: string;
  align: 'left' | 'right';
  sortable: boolean;
  sortValue?: (s: StockRecord) => number | string;
  render: (s: StockRecord) => ReactNode;
}

export function ExpectedIRRPage() {
  const market = useAppStore((s) => s.market);
  const irrTab = useAppStore((s) => s.irrTab);
  const setIrrTab = useAppStore((s) => s.setIrrTab);
  const watchlist = useAppStore((s) => s.watchlist);
  const toggleWatchlist = useAppStore((s) => s.toggleWatchlist);
  const irrVisibleColumns = useAppStore((s) => s.irrVisibleColumns);
  const setIrrVisibleColumns = useAppStore((s) => s.setIrrVisibleColumns);
  const openQuickDrawer = useAppStore((s) => s.openQuickDrawer);
  const openStockDetail = useAppStore((s) => s.openStockDetail);
  const openAttribution = useAppStore((s) => s.openAttribution);
  const conv = useAppStore((s) => s.colorConvention);

  const [query, setQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState('ALL');
  const [minIRR, setMinIRR] = useState<string>('all');
  const [sortCol, setSortCol] = useState<string>('expectedIRR');
  const [sortDesc, setSortDesc] = useState<boolean>(true);

  const allStocks = useMemo(() => dataService.getStocks(market), [market]);
  const sectors = useMemo(() => ['ALL', ...Array.from(new Set(allStocks.map((s) => s.sector)))], [allStocks]);
  const maxIRR = useMemo(() => Math.max(25, ...allStocks.map((s) => s.expectedIRR)), [allStocks]);

  const columnDefs: ColDef[] = useMemo(
    () => [
      {
        id: 'stock',
        label: '股票',
        align: 'left',
        sortable: true,
        sortValue: (s) => s.name,
        render: (s) => {
          const watched = watchlist.includes(s.symbol);
          return (
            <div className="flex items-center gap-2 min-w-[152px]">
              <button
                type="button"
                aria-label={watched ? `取消自选 ${s.name}` : `加自选 ${s.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleWatchlist(s.symbol);
                }}
                className={`p-0.5 cursor-pointer ${watched ? 'text-[var(--sig-warn)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
              >
                <Star className="w-3 h-3" fill={watched ? 'currentColor' : 'none'} />
              </button>
              <div className="flex flex-col leading-tight min-w-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openStockDetail(s.symbol);
                  }}
                  className="text-left font-medium text-[var(--text-primary)] hover:text-[var(--accent)] truncate cursor-pointer"
                >
                  {s.name}
                </button>
                <span className="font-mono-num text-[10.5px] text-[var(--accent)]">{s.symbol}</span>
              </div>
            </div>
          );
        },
      },
      {
        id: 'sector',
        label: '行业',
        align: 'left',
        sortable: true,
        sortValue: (s) => s.sector,
        render: (s) => <span className="text-[12px] text-[var(--text-secondary)] whitespace-nowrap">{s.sector}</span>,
      },
      {
        id: 'price',
        label: '价格',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.priceChange1D,
        render: (s) => (
          <div className="text-right font-mono-num">
            <div className="text-[var(--text-primary)]">{fmtPrice(s.price, s.currency)}</div>
            <div className={`text-[10.5px] ${getDirectionColorClass(s.priceChange1D, conv)}`}>
              {fmtPct(s.priceChange1D, 1, true)}
            </div>
          </div>
        ),
      },
      {
        id: 'marketCap',
        label: '市值',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.marketCapB,
        render: (s) => (
          <span className="font-mono-num text-[12px] text-[var(--text-secondary)] whitespace-nowrap">
            {fmtMarketCap(s.marketCapB, s.currency)}
          </span>
        ),
      },
      {
        id: 'roic',
        label: 'ROIC',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.roic,
        render: (s) => {
          const d = s.roic - s.roicPrev;
          return (
            <div className="text-right font-mono-num">
              <div className="text-[var(--text-primary)]">{fmtPct(s.roic, 1)}</div>
              <div className={`text-[10.5px] ${getDirectionColorClass(d, conv)}`}>{fmtPp(d, 1)}</div>
            </div>
          );
        },
      },
      {
        id: 'cagr3Y',
        label: '3Y利润CAGR',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.cagr3Y,
        render: (s) => (
          <div className="text-right font-mono-num">
            <div className="text-[var(--text-primary)]">{fmtPct(s.cagr3Y, 1)}</div>
            <div className="text-[10.5px] text-[var(--text-muted)]">差异 {fmtPp(s.forecastDiffPp, 1)}</div>
          </div>
        ),
      },
      {
        id: 'niGrowthDelta',
        label: '增速变化',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.niGrowthCurr - s.niGrowthPrev,
        render: (s) => (
          <span className={`font-mono-num ${getDirectionColorClass(s.niGrowthCurr - s.niGrowthPrev, conv)}`}>
            {fmtPp(s.niGrowthCurr - s.niGrowthPrev, 1)}
          </span>
        ),
      },
      {
        id: 'fcfYield',
        label: 'FCF Yield',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.fcfYieldPct,
        render: (s) => <span className="font-mono-num text-[var(--text-primary)]">{fmtPct(s.fcfYieldPct, 1)}</span>,
      },
      {
        id: 'dividendYield',
        label: '股息率',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.dividendYieldPct,
        render: (s) => <span className="font-mono-num text-[var(--text-secondary)]">{fmtPct(s.dividendYieldPct, 2)}</span>,
      },
      {
        id: 'shareholderYield',
        label: '净股东回报',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.shareholderYieldPct,
        render: (s) => (
          <span className={`font-mono-num font-medium ${getDirectionColorClass(s.shareholderYieldPct, conv)}`}>
            {fmtPct(s.shareholderYieldPct, 2)}
          </span>
        ),
      },
      {
        id: 'forwardPE',
        label: 'Fwd PE',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.forwardPE,
        render: (s) => (
          <div className="text-right font-mono-num">
            <div className="text-[var(--text-primary)]">{fmtMultiple(s.forwardPE, 1)}</div>
            <div className="text-[10.5px] text-[var(--text-muted)]">分位 {s.pePercentile5Y}%</div>
          </div>
        ),
      },
      {
        id: 'forwardPEG',
        label: 'PEG',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.forwardPEG ?? 999,
        render: (s) => (
          <div className="text-right font-mono-num">
            <div className="text-[var(--text-primary)]">{fmtNum(s.forwardPEG, 2)}</div>
            {s.forwardPEGPrev !== null && s.forwardPEG !== null && (
              <div className="text-[10.5px] text-[var(--text-muted)]">自 {s.forwardPEGPrev.toFixed(2)}</div>
            )}
          </div>
        ),
      },
      {
        id: 'epsRevision',
        label: '30日EPS修正',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.epsRevision30D,
        render: (s) => (
          <div className={`text-right font-mono-num font-medium ${getDirectionColorClass(s.epsRevision30D, conv)}`}>
            {fmtPct(s.epsRevision30D, 1, true)}
          </div>
        ),
      },
      {
        id: 'bearIRR',
        label: 'Bear IRR',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.bearIRR,
        render: (s) => (
          <span className={`font-mono-num ${getDirectionColorClass(s.bearIRR, conv)}`}>
            {fmtPct(s.bearIRR, 1, true)}
          </span>
        ),
      },
      {
        id: 'baseIRR',
        label: 'Base IRR',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.baseIRR,
        render: (s) => <span className="font-mono-num text-[var(--text-primary)]">{fmtPct(s.baseIRR, 1)}</span>,
      },
      {
        id: 'bullIRR',
        label: 'Bull IRR',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.bullIRR,
        render: (s) => <span className="font-mono-num text-[var(--text-primary)]">{fmtPct(s.bullIRR, 1)}</span>,
      },
      {
        id: 'expectedIRR',
        label: 'Expected IRR',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.expectedIRR,
        render: (s) => {
          const barW = Math.max(0, Math.min(100, (s.expectedIRR / maxIRR) * 100));
          return (
            <div className="min-w-[92px] text-right">
              <div className="font-mono-num text-[13px] font-semibold text-[var(--accent)]">
                {fmtPct(s.expectedIRR, 1)}
              </div>
              <div className="h-[3px] w-full bg-[var(--border-subtle)] rounded-full overflow-hidden mt-1">
                <div className="h-full bg-[var(--accent)]" style={{ width: `${barW.toFixed(0)}%` }} />
              </div>
            </div>
          );
        },
      },
      {
        id: 'deltaIRR7D',
        label: '7日ΔIRR',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.expectedIRR - s.prevIRR7D,
        render: (s) => {
          const v = s.expectedIRR - s.prevIRR7D;
          return <span className={`font-mono-num ${getDirectionColorClass(v, conv)}`}>{fmtPp(v, 1)}</span>;
        },
      },
      {
        id: 'deltaIRR',
        label: '30日ΔIRR',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.expectedIRR - s.prevIRR30D,
        render: (s) => {
          const v = s.expectedIRR - s.prevIRR30D;
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openAttribution(s.symbol);
              }}
              title="点击展开IRR变化归因"
              className={`font-mono-num font-semibold hover:underline cursor-pointer ${getDirectionColorClass(v, conv)}`}
            >
              <div>{fmtPp(v, 1)}</div>
              <div className="text-[10px] font-normal text-[var(--text-muted)]">自 {fmtPct(s.prevIRR30D, 1)}</div>
            </button>
          );
        },
      },
      {
        id: 'irrTrend',
        label: 'IRR走势',
        align: 'left',
        sortable: false,
        render: (s) => (
          <SparklineCell
            data={s.irrTrend30D}
            positive={s.expectedIRR >= s.prevIRR30D}
            label={`${s.name} IRR走势`}
          />
        ),
      },
      {
        id: 'bearDownside',
        label: 'Bear下行',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.bearDownsidePct,
        render: (s) => <span className="font-mono-num text-[var(--sig-red)]">{fmtPct(s.bearDownsidePct, 1)}</span>,
      },
      {
        id: 'keyRisk',
        label: '关键风险',
        align: 'left',
        sortable: false,
        render: (s) => (
          <span className="text-[11.5px] text-[var(--text-secondary)] truncate block max-w-[200px]" title={s.keyRisk}>
            {s.keyRisk}
          </span>
        ),
      },
      {
        id: 'suggestedWeight',
        label: '建议仓位',
        align: 'right',
        sortable: true,
        sortValue: (s) => s.suggestedWeightPct,
        render: (s) => (
          <div className="text-right font-mono-num">
            <div className="text-[var(--text-primary)] font-semibold">{fmtPct(s.suggestedWeightPct, 1)}</div>
            <div className="text-[10.5px] text-[var(--text-muted)]">
              {s.currentWeightPct > 0 ? `现 ${fmtPct(s.currentWeightPct, 1)}` : '未持有'}
            </div>
          </div>
        ),
      },
      {
        id: 'watchState',
        label: '关注状态',
        align: 'left',
        sortable: true,
        sortValue: (s) => s.watchState,
        render: (s) => {
          const v = s.watchState;
          const cls =
            v === '重点追踪'
              ? 'text-[var(--accent)] font-medium'
              : v === '警惕证伪'
                ? 'text-[var(--sig-red)] font-medium'
                : 'text-[var(--text-secondary)]';
          return <span className={`text-[12px] whitespace-nowrap ${cls}`}>{v}</span>;
        },
      },
    ],
    [watchlist, toggleWatchlist, openStockDetail, openAttribution, conv, maxIRR],
  );

  const visibleCols = useMemo(
    () => columnDefs.filter((c) => irrVisibleColumns.includes(c.id)),
    [columnDefs, irrVisibleColumns],
  );

  const rows = useMemo(() => {
    let list = [...allStocks];
    switch (irrTab) {
      case 'watchlist':
        list = list.filter((s) => watchlist.includes(s.symbol));
        break;
      case 'holding':
        list = list.filter((s) => s.currentWeightPct > 0);
        break;
      case 'highest':
        list = list.filter((s) => s.expectedIRR >= 15);
        break;
      case 'fastest_up':
        list = list.filter((s) => s.expectedIRR - s.prevIRR30D >= 1.5);
        break;
      case 'eps_up':
        list = list.filter((s) => s.epsRevision30D >= 3);
        break;
      case 'divergence':
        list = list.filter((s) => s.pricingState === 'expectation_gap');
        break;
      case 'multi_signal':
        list = list.filter((s) => s.categories.includes('multi_signal'));
        break;
      case 'all':
      default:
        break;
    }

    if (sectorFilter !== 'ALL') {
      list = list.filter((s) => s.sector === sectorFilter);
    }
    if (minIRR === '15') list = list.filter((s) => s.expectedIRR >= 15);
    if (minIRR === '18') list = list.filter((s) => s.expectedIRR >= 18);

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.symbol.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.sector.toLowerCase().includes(q) ||
          s.theme.toLowerCase().includes(q),
      );
    }

    const col = columnDefs.find((c) => c.id === sortCol);
    if (col?.sortValue) {
      list.sort((a, b) => {
        const av = col.sortValue!(a);
        const bv = col.sortValue!(b);
        if (typeof av === 'number' && typeof bv === 'number') {
          return sortDesc ? bv - av : av - bv;
        }
        return sortDesc ? String(bv).localeCompare(String(av)) : String(av).localeCompare(String(bv));
      });
    }
    return list;
  }, [allStocks, irrTab, watchlist, sectorFilter, minIRR, query, sortCol, sortDesc, columnDefs]);

  const handleSort = (colId: string) => {
    if (sortCol === colId) {
      setSortDesc(!sortDesc);
    } else {
      setSortCol(colId);
      setSortDesc(colId !== 'forwardPEG');
    }
  };

  return (
    <div className="p-3 lg:p-4 space-y-3 max-w-[1920px] mx-auto">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[19px] font-semibold text-[var(--text-primary)] tracking-tight">投资回报 Expected IRR</h1>
          <span className="text-[12px] text-[var(--text-muted)]">
            概率加权年化预期回报率 · 点击 ΔIRR 可展开瀑布归因 · 终局年份 2029
          </span>
        </div>
        <DataFreshness updatedAt={`${dataService.lastSyncDate} ${dataService.lastSyncTime}`} />
      </div>

      <section className="terminal-panel overflow-hidden">
        <div className="px-3 pt-1 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)]">
          <TabBar tabs={IRR_TABS} active={irrTab} onChange={setIrrTab} ariaLabel="IRR筛选标签" compact />
          <div className="flex flex-wrap items-center gap-2 py-1.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="筛选代码/名称/主题"
                aria-label="筛选股票"
                className="pl-7 pr-2 py-1 text-[12px] w-[155px] rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <select
              aria-label="按行业筛选"
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value)}
              className="px-2 py-1 text-[12px] rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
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

            <select
              aria-label="IRR下限筛选"
              value={minIRR}
              onChange={(e) => setMinIRR(e.target.value)}
              className="px-2 py-1 text-[12px] rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
            >
              <option value="all">全部IRR</option>
              <option value="15">IRR ≥ 15%</option>
              <option value="18">IRR ≥ 18%</option>
            </select>

            <ColumnSettings
              options={IRR_COLUMN_OPTIONS}
              visibleKeys={irrVisibleColumns}
              onChange={setIrrVisibleColumns}
              onReset={() => setIrrVisibleColumns(DEFAULT_IRR_VISIBLE_COLUMNS)}
            />
          </div>
        </div>

        <div className="px-3 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-row-alt)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <span className="font-mono-num">
            共 {rows.length} 只标的 · 默认展示核心决策列（其余 {IRR_COLUMN_OPTIONS.length - irrVisibleColumns.length} 列可在列设置中开启）
          </span>
          <span className="font-mono-num">主口径：概率加权IRR（悬浮/详情可对比现金流IRR）</span>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="未找到符合条件的标的"
            description="请放宽IRR阈值或清空搜索关键词。"
            actionLabel="重置筛选"
            onAction={() => {
              setQuery('');
              setSectorFilter('ALL');
              setMinIRR('all');
              setIrrTab('all');
            }}
          />
        ) : (
          <div className="overflow-x-auto max-h-[calc(100vh-230px)] overflow-y-auto">
            <table className="w-full text-[12.5px] border-collapse">
              <thead className="sticky top-0 z-20 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                <tr>
                  {visibleCols.map((col) => {
                    const isPinned = col.id === 'stock';
                    const isSorted = sortCol === col.id;
                    return (
                      <th
                        key={col.id}
                        className={`py-2 px-2.5 font-medium whitespace-nowrap select-none ${
                          col.align === 'left' ? 'text-left' : 'text-right'
                        } ${isPinned ? 'sticky left-0 z-30 bg-[var(--bg-elevated)] border-r border-[var(--border-subtle)]' : ''}`}
                      >
                        {col.sortable ? (
                          <button
                            type="button"
                            onClick={() => handleSort(col.id)}
                            className="hover:text-[var(--text-primary)] cursor-pointer inline-flex items-center gap-0.5"
                          >
                            <span>{col.label}</span>
                            {isSorted && (sortDesc ? <ArrowDown className="w-3 h-3 text-[var(--accent)]" /> : <ArrowUp className="w-3 h-3 text-[var(--accent)]" />)}
                          </button>
                        ) : (
                          col.label
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((s) => (
                  <tr
                    key={s.symbol}
                    onClick={() => openQuickDrawer(s.symbol)}
                    className="hover:bg-[var(--bg-hover)] transition-colors cursor-pointer group"
                  >
                    {visibleCols.map((col) => {
                      const isPinned = col.id === 'stock';
                      return (
                        <td
                          key={col.id}
                          className={`py-2 px-2.5 whitespace-nowrap ${
                            col.align === 'left' ? 'text-left' : 'text-right'
                          } ${
                            isPinned
                              ? 'sticky left-0 z-10 bg-[var(--bg-panel)] group-hover:bg-[var(--bg-hover)] border-r border-[var(--border-subtle)]'
                              : ''
                          }`}
                        >
                          {col.render(s)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
