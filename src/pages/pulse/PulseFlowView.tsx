import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import { INSTITUTIONAL_FLOW_RECORDS, SECTOR_MIGRATIONS } from '../../data/mockPulse';
import { FLOW_INSIDER_RECORDS, type InsiderEventKind } from '../../data/mockFlowInsider';
import type { PulseSnapshot } from '../../types/investment';
import { getStockSignalFlags } from '../../utils/pulse';
import {
  build13FSankeyModel,
  buildInsiderSankeyModel,
  type Metric13FMode,
  type MetricInsiderMode,
} from '../../utils/flowSankey';
import { InteractiveFlowSankey } from '../../components/charts/InteractiveFlowSankey';

interface PulseFlowViewProps {
  snapshot: PulseSnapshot;
}

type FlowActionFilter = 'all' | '新建仓' | '增持' | '减持' | '清仓';

const NON_ACTIVE_KINDS: InsiderEventKind[] = [
  '股权授予',
  '期权行权',
  '赠与',
  '代扣税',
  '10b5-1计划',
  '解禁',
];

const SIGNAL_DEFS = [
  { key: 'instAdd', label: '机构增持' },
  { key: 'insiderAdd', label: '管理层增持' },
  { key: 'buyback', label: '公司回购' },
  { key: 'epsUp', label: '盈利上调' },
  { key: 'volumeSpike', label: '异常放量' },
  { key: 'priceDrop', label: '股价下跌' },
  { key: 'unlockRisk', label: '大额解禁' },
] as const;

export function PulseFlowView({ snapshot }: PulseFlowViewProps) {
  const theme = useAppStore((s) => s.theme);
  const market = useAppStore((s) => s.market);
  const openPulseDrawer = useAppStore((s) => s.openPulseDrawer);
  const isDark = theme === 'dark';

  // ---- Chart 1 (13F) state — preserved across metric toggle ----
  const [metric13F, setMetric13F] = useState<Metric13FMode>('amount');
  const [actionFilter, setActionFilter] = useState<FlowActionFilter>('all');
  const [themeFilter, setThemeFilter] = useState<string>('all');
  const [onlyInversion13F, setOnlyInversion13F] = useState(false);
  const [selected13FNode, setSelected13FNode] = useState<string | null>(null);

  // ---- Chart 2 (Insider) state — preserved across metric toggle ----
  const [metricInsider, setMetricInsider] = useState<MetricInsiderMode>('amount');
  const [insiderStock, setInsiderStock] = useState<string>('all');
  const [includeNonActive, setIncludeNonActive] = useState(false);
  const [activeNonActiveKinds, setActiveNonActiveKinds] = useState<InsiderEventKind[]>([
    '10b5-1计划',
    '股权授予',
    '期权行权',
    '代扣税',
    '赠与',
    '解禁',
  ]);
  const [selectedInsiderNode, setSelectedInsiderNode] = useState<string | null>(null);

  // ---- Multi-signal confluence ----
  const [selectedSignals, setSelectedSignals] = useState<(typeof SIGNAL_DEFS)[number]['key'][]>([
    'instAdd',
    'epsUp',
  ]);

  const stocks = useMemo(() => dataService.getStocks(market), [market]);
  const symbolSet = useMemo(() => new Set(stocks.map((s) => s.symbol)), [stocks]);
  const stockNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of stocks) m.set(s.symbol, s.name);
    return m;
  }, [stocks]);

  // Verify 13F disclosure visibility in time replay
  const samplePt = Object.values(snapshot.points)[0];
  const is13FVisible = samplePt?.disclosed13FVisible ?? true;

  // Theme options for 13F filter
  const themeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of INSTITUTIONAL_FLOW_RECORDS) {
      if (!symbolSet.has(r.symbol)) continue;
      if (r.themeSplits?.length) {
        r.themeSplits.forEach((sp) => set.add(sp.theme));
      } else {
        set.add(r.theme);
      }
    }
    return Array.from(set);
  }, [symbolSet]);

  const filtered13FRecords = useMemo(() => {
    if (!onlyInversion13F) return INSTITUTIONAL_FLOW_RECORDS;
    return INSTITUTIONAL_FLOW_RECORDS.filter(
      (r) => r.institution === 'Atlas 长线私募' || r.institution === 'Beacon 精选基金',
    );
  }, [onlyInversion13F]);

  // Compute deterministic locked column order from 'amount' base so switching metrics NEVER reorders nodes
  const locked13FOrder = useMemo(() => {
    return build13FSankeyModel(filtered13FRecords, {
      metricMode: 'amount',
      symbolSet,
      stockNameMap,
      actionFilter,
      themeFilter,
    }).columnOrder;
  }, [filtered13FRecords, symbolSet, stockNameMap, actionFilter, themeFilter]);

  const model13F = useMemo(
    () =>
      build13FSankeyModel(filtered13FRecords, {
        metricMode: metric13F,
        symbolSet,
        stockNameMap,
        actionFilter,
        themeFilter,
        lockedColumnOrder: locked13FOrder,
      }),
    [filtered13FRecords, metric13F, symbolSet, stockNameMap, actionFilter, themeFilter, locked13FOrder],
  );

  // Stock options for Insider filter (within current market)
  const insiderStockOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of FLOW_INSIDER_RECORDS) {
      if (!symbolSet.has(r.symbol)) continue;
      if (!seen.has(r.symbol)) seen.set(r.symbol, r.stockName);
    }
    return Array.from(seen.entries()).map(([symbol, name]) => ({ symbol, name }));
  }, [symbolSet]);

  const effectiveInsiderStock =
    insiderStock === 'all' || symbolSet.has(insiderStock) ? insiderStock : 'all';

  const nonActiveSet = useMemo(
    () => new Set<InsiderEventKind>(activeNonActiveKinds),
    [activeNonActiveKinds],
  );

  // Deterministic locked column order for insider chart
  const lockedInsiderOrder = useMemo(() => {
    return buildInsiderSankeyModel(FLOW_INSIDER_RECORDS, {
      metricMode: 'amount',
      symbolSet,
      stockFilter: effectiveInsiderStock,
      includeNonActive,
      allowedNonActiveKinds: nonActiveSet,
    }).columnOrder;
  }, [symbolSet, effectiveInsiderStock, includeNonActive, nonActiveSet]);

  const modelInsider = useMemo(
    () =>
      buildInsiderSankeyModel(FLOW_INSIDER_RECORDS, {
        metricMode: metricInsider,
        symbolSet,
        stockFilter: effectiveInsiderStock,
        includeNonActive,
        allowedNonActiveKinds: nonActiveSet,
        lockedColumnOrder: lockedInsiderOrder,
      }),
    [metricInsider, symbolSet, effectiveInsiderStock, includeNonActive, nonActiveSet, lockedInsiderOrder],
  );

  const toggleNonActiveKind = (kind: InsiderEventKind) => {
    setActiveNonActiveKinds((prev) =>
      prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind],
    );
  };

  const toggleSignal = (key: (typeof SIGNAL_DEFS)[number]['key']) => {
    setSelectedSignals((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const matchedStocks = useMemo(() => {
    if (selectedSignals.length === 0) return stocks;
    return stocks.filter((s) => {
      const flags = getStockSignalFlags(s);
      return selectedSignals.every((k) => flags[k]);
    });
  }, [stocks, selectedSignals]);

  const segBtnCls = (active: boolean) =>
    `px-2.5 py-1 rounded-[5px] text-[11.5px] transition-colors cursor-pointer whitespace-nowrap ${
      active
        ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] font-medium shadow-xs'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <div className="space-y-4">
      {/* 1. 13F 机构持仓流向桑基图 */}
      <section className="terminal-panel px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
          <div>
            <h2 className="text-[14.5px] font-semibold text-[var(--text-primary)] tracking-tight">
              13F 机构持仓流向图
            </h2>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
              {metric13F === 'amount'
                ? '估算增持 / 减持金额 · 机构 → 概念主题 → 个股'
                : '占机构上期完整组合比重 · 节点顺序锁定便于直接对比'}
            </p>
          </div>

          {/* Controls: Metric Switch + Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="13F 线宽口径"
              data-testid="sankey-13f-mode-switch"
              className="inline-flex items-center p-0.5 rounded-md bg-[var(--bg-elevated)]"
            >
              <button
                type="button"
                aria-pressed={metric13F === 'amount'}
                onClick={() => setMetric13F('amount')}
                className={segBtnCls(metric13F === 'amount')}
              >
                按金额
              </button>
              <button
                type="button"
                aria-pressed={metric13F === 'ratio'}
                onClick={() => setMetric13F('ratio')}
                className={segBtnCls(metric13F === 'ratio')}
              >
                按机构占比
              </button>
            </div>

            <select
              aria-label="概念主题筛选"
              value={themeFilter}
              onChange={(e) => setThemeFilter(e.target.value)}
              className="h-[28px] px-2 rounded-md bg-[var(--bg-elevated)] text-[11.5px] text-[var(--text-primary)] focus:outline-none cursor-pointer"
            >
              <option value="all">全部主题</option>
              {themeOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center p-0.5 rounded-md bg-[var(--bg-elevated)] text-[11px]">
              {(['all', '新建仓', '增持', '减持', '清仓'] as FlowActionFilter[]).map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => setActionFilter(act)}
                  className={`px-2 py-0.5 rounded-[4px] cursor-pointer transition-colors ${
                    actionFilter === act
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {act === 'all' ? '全部' : act}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-pressed={onlyInversion13F}
              onClick={() => {
                setOnlyInversion13F((v) => !v);
                setThemeFilter('all');
                setActionFilter('all');
              }}
              className={`h-[28px] px-2.5 rounded-md text-[11px] cursor-pointer transition-colors ${
                onlyInversion13F
                  ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              title="对比 Atlas ($10M/$1B=1%) 与 Beacon ($5M/$100M=5%) 在两种口径下的线宽反转"
            >
              占比反转示例
            </button>
          </div>
        </div>

        {!is13FVisible ? (
          <div className="h-[340px] flex flex-col items-center justify-center rounded-md bg-[var(--bg-canvas)] text-[12.5px] text-[var(--sig-warn)] px-4 text-center">
            <p className="font-medium">回放日期 {snapshot.date}：2026Q3 13F 机构持仓报告尚未公开披露</p>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-1">
              为避免未来信息泄露（Look-ahead bias），已自动隐藏 2026-11-14 后才公布的持仓数据。
            </p>
          </div>
        ) : (
          <InteractiveFlowSankey
            model={model13F}
            columnTitles={['机构 / 私募', '概念主题', '个股']}
            isDark={isDark}
            height={onlyInversion13F ? 260 : 440}
            selectedNodeId={selected13FNode}
            onSelectNode={setSelected13FNode}
            onStockClick={(sym) => {
              if (symbolSet.has(sym)) openPulseDrawer(sym);
            }}
            testId="pulse-sankey-flow"
            inflowLegend="＋ 流入 / 买入（估算增持）"
            outflowLegend="－ 流出 / 卖出（估算减持）"
            missingLegend="缺少可比报告"
          />
        )}
      </section>

      {/* 2. 管理层交易关系桑基图（身份 → 交易人 → 个股） */}
      <section className="terminal-panel px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
          <div>
            <h2 className="text-[14.5px] font-semibold text-[var(--text-primary)] tracking-tight">
              管理层交易关系图
            </h2>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
              {metricInsider === 'amount'
                ? '成交金额口径（跨市场 USD/CNY = 7.2 折算，悬浮保留原币） · 身份 → 交易人 → 个股'
                : '实际成交股数口径（买卖分开聚合，悬浮显示占同方向股数比） · 节点顺序锁定'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="管理层交易线宽口径"
              data-testid="sankey-insider-mode-switch"
              className="inline-flex items-center p-0.5 rounded-md bg-[var(--bg-elevated)]"
            >
              <button
                type="button"
                aria-pressed={metricInsider === 'amount'}
                onClick={() => setMetricInsider('amount')}
                className={segBtnCls(metricInsider === 'amount')}
              >
                按金额
              </button>
              <button
                type="button"
                aria-pressed={metricInsider === 'shares'}
                onClick={() => setMetricInsider('shares')}
                className={segBtnCls(metricInsider === 'shares')}
              >
                按份额（股数）
              </button>
            </div>

            <select
              aria-label="标的筛选"
              value={effectiveInsiderStock}
              onChange={(e) => setInsiderStock(e.target.value)}
              className="h-[28px] px-2 rounded-md bg-[var(--bg-elevated)] text-[11.5px] text-[var(--text-primary)] focus:outline-none cursor-pointer"
            >
              <option value="all">全部标的</option>
              {insiderStockOptions.map((o) => (
                <option key={o.symbol} value={o.symbol}>
                  {o.symbol} {o.name}
                  {o.symbol === 'INTC'
                    ? ' · 金额/股数反转'
                    : o.symbol === 'MSFT'
                      ? ' · 同人双向'
                      : o.symbol === 'NVDA'
                        ? ' · 含数据缺失'
                        : ''}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--text-secondary)] cursor-pointer select-none px-1">
              <input
                type="checkbox"
                checked={includeNonActive}
                onChange={(e) => setIncludeNonActive(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>包含非主动事件</span>
            </label>
          </div>
        </div>

        {/* Separated non-active event filter strip (only shown when enabled) */}
        {includeNonActive && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mb-2.5 pb-2 border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
            <span className="text-[var(--text-muted)]">非主动事件：</span>
            {NON_ACTIVE_KINDS.map((kind) => {
              const checked = activeNonActiveKinds.includes(kind);
              return (
                <label key={kind} className="inline-flex items-center gap-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleNonActiveKind(kind)}
                    className="accent-[var(--accent)]"
                  />
                  <span>{kind}</span>
                </label>
              );
            })}
          </div>
        )}

        <InteractiveFlowSankey
          model={modelInsider}
          columnTitles={['身份', '交易人', '个股']}
          isDark={isDark}
          height={effectiveInsiderStock === 'all' ? 390 : 280}
          selectedNodeId={selectedInsiderNode}
          onSelectNode={setSelectedInsiderNode}
          onStockClick={(sym) => {
            if (symbolSet.has(sym)) openPulseDrawer(sym);
          }}
          testId="pulse-sankey-insider"
          inflowLegend="＋ 流入 / 买入（主动买入）"
          outflowLegend="－ 流出 / 卖出（主动卖出）"
          missingLegend="数据缺失 / 授予赠与等"
        />
      </section>

      {/* Secondary analytical context: Sector migration + Multi-signal confluence */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="terminal-panel px-5 py-4 lg:col-span-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">同主体行业配置迁移</h2>
            <p className="text-[11px] text-[var(--text-muted)]">仅在同一机构持仓同步一减一增时建立关联</p>
          </div>
          <div className="divide-y divide-[var(--border-subtle)] flex-1">
            {SECTOR_MIGRATIONS.map((m) => (
              <div key={m.entity} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>{m.entity}</span>
                  <span className="font-mono-num text-[var(--text-secondary)]">估算 ${m.estShiftM}M</span>
                </div>
                <div className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-primary)]">
                  <span>{m.from}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  <span>{m.to}</span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">{m.note}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="terminal-panel px-5 py-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">多方筹码共振</h2>
              <p className="text-[11px] text-[var(--text-muted)]">勾选条件交集，定位同时满足共振的标的</p>
            </div>
            <span className="font-mono-num text-[12px] text-[var(--text-secondary)]">
              命中 {matchedStocks.length} / {stocks.length}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {SIGNAL_DEFS.map((def) => {
              const active = selectedSignals.includes(def.key);
              const cnt = stocks.filter((s) => getStockSignalFlags(s)[def.key]).length;
              return (
                <button
                  key={def.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleSignal(def.key)}
                  className={`px-2.5 py-1 rounded-md text-[11.5px] flex items-center gap-1.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{def.label}</span>
                  <span className="font-mono-num text-[10.5px] opacity-75">{cnt}</span>
                </button>
              );
            })}
          </div>

          {matchedStocks.length === 0 ? (
            <div className="py-6 text-center text-[12px] text-[var(--text-muted)]">
              当前组合暂无完全重合标的，可减少一个条件重试。
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {matchedStocks.map((s) => (
                <button
                  key={s.symbol}
                  type="button"
                  onClick={() => openPulseDrawer(s.symbol)}
                  className="px-3 py-2 rounded-md bg-[var(--bg-elevated)]/70 hover:bg-[var(--bg-hover)] text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-num text-[11px] font-semibold text-[var(--accent)]">{s.symbol}</span>
                    <span className="text-[12px] text-[var(--text-primary)] font-medium truncate">{s.name}</span>
                  </div>
                  <div className="text-[10.5px] font-mono-num text-[var(--text-muted)] mt-0.5">
                    IRR {s.expectedIRR.toFixed(1)}% · 修正 {s.epsRevision30D > 0 ? '+' : ''}
                    {s.epsRevision30D.toFixed(1)}%
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
