import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { ArrowRight } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAppStore } from '../../store/useAppStore';
import { INSTITUTIONAL_FLOW_RECORDS, SECTOR_MIGRATIONS } from '../../data/mockPulse';
import type { PulseSnapshot } from '../../types/investment';
import { getStockSignalFlags } from '../../utils/pulse';
import { EChartBox, getChartPalette } from '../../components/common/EChartBox';

interface PulseFlowViewProps {
  snapshot: PulseSnapshot;
}

type FlowActionFilter = 'all' | '新建仓' | '增持' | '减持' | '清仓';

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

  const [actionFilter, setActionFilter] = useState<FlowActionFilter>('all');
  const [excludeRoutine, setExcludeRoutine] = useState(true);
  const [selectedSignals, setSelectedSignals] = useState<(typeof SIGNAL_DEFS)[number]['key'][]>([
    'instAdd',
    'epsUp',
  ]);

  const p = getChartPalette(theme);
  const isDark = theme === 'dark';
  const stocks = useMemo(() => dataService.getStocks(market), [market]);
  const symbolSet = useMemo(() => new Set(stocks.map((s) => s.symbol)), [stocks]);

  // Verify 13F disclosure visibility in time replay
  const samplePt = Object.values(snapshot.points)[0];
  const is13FVisible = samplePt?.disclosed13FVisible ?? true;

  // 8.1 3-Level Sankey: Institution -> Concept/Theme -> Stock
  const sankeyOption: EChartsOption = useMemo(() => {
    const records = INSTITUTIONAL_FLOW_RECORDS.filter(
      (r) => symbolSet.has(r.symbol) && (actionFilter === 'all' || r.action === actionFilter),
    );

    const nodesSet = new Set<string>();
    const instTheme = new Map<string, number>();
    const themeStock = new Map<string, number>();

    for (const r of records) {
      nodesSet.add(r.institution);
      nodesSet.add(r.theme);
      nodesSet.add(r.symbol);
      const k1 = `${r.institution}||${r.theme}`;
      instTheme.set(k1, (instTheme.get(k1) ?? 0) + r.estChangeM);
      const k2 = `${r.theme}||${r.symbol}`;
      themeStock.set(k2, (themeStock.get(k2) ?? 0) + r.estChangeM);
    }

    const links = [
      ...Array.from(instTheme.entries()).map(([k, v]) => {
        const [source, target] = k.split('||');
        return { source, target, value: v };
      }),
      ...Array.from(themeStock.entries()).map(([k, v]) => {
        const [source, target] = k.split('||');
        return { source, target, value: v };
      }),
    ];

    const nodes = Array.from(nodesSet).map((name) => {
      const isTheme = records.some((r) => r.theme === name);
      const isInst = records.some((r) => r.institution === name);
      return {
        name,
        itemStyle: {
          color: isInst ? p.accent : isTheme ? p.purple : p.green,
          borderColor: p.panel,
        },
      };
    });

    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        formatter: (pr: unknown) => {
          const item = pr as { dataType: string; name: string; value: number; data: { source?: string; target?: string } };
          if (item.dataType === 'edge') {
            return `${item.data.source} → ${item.data.target}<br/>估算持仓变动：$${item.value}M`;
          }
          return `<strong>${item.name}</strong><br/>汇总估算规模：$${item.value}M`;
        },
      },
      series: [
        {
          type: 'sankey',
          left: 16,
          right: 78,
          top: 12,
          bottom: 12,
          nodeWidth: 14,
          nodeGap: 10,
          emphasis: { focus: 'adjacency' },
          lineStyle: { color: 'source', curveness: 0.48, opacity: isDark ? 0.38 : 0.32 },
          label: { color: p.text, fontSize: 11 },
          data: nodes,
          links,
        },
      ],
    };
  }, [symbolSet, actionFilter, p, isDark]);

  // 8.3 Insider Transaction Relation Network
  const insiderOption: EChartsOption = useMemo(() => {
    const txs = stocks
      .flatMap((s) => s.insiderTransactions)
      .filter((t) => (!excludeRoutine || !t.isRoutinePlan) && t.txType !== '解禁');

    const nodeMap = new Map<string, { name: string; category: number; symbolSize: number }>();
    const links: { source: string; target: string; lineStyle: { color: string; width: number } }[] = [];

    const addNode = (name: string, category: number, symbolSize: number) => {
      if (!nodeMap.has(name)) nodeMap.set(name, { name, category, symbolSize });
    };

    for (const tx of txs.slice(0, 14)) {
      const roleNode = `${tx.role}`;
      const actionNode = tx.txType === '主动买入' || tx.txType === '公司回购' ? '主动增持/回购' : '主动减持';
      const coNode = `${tx.symbol.endsWith('.SZ') || tx.symbol.endsWith('.SH') ? tx.stockName : tx.symbol} (${tx.symbol})`;
      addNode(roleNode, 0, 26);
      addNode(actionNode, 1, 30);
      addNode(coNode, 2, tx.isAbnormal ? 26 : 19);
      links.push({
        source: roleNode,
        target: actionNode,
        lineStyle: { color: actionNode === '主动增持/回购' ? p.green : p.red, width: tx.isAbnormal ? 2.4 : 1.3 },
      });
      links.push({
        source: actionNode,
        target: coNode,
        lineStyle: { color: actionNode === '主动增持/回购' ? p.green : p.red, width: tx.isAbnormal ? 2.4 : 1.3 },
      });
    }

    return {
      tooltip: {
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
      },
      series: [
        {
          type: 'graph',
          layout: 'force',
          roam: true,
          force: { repulsion: 420, edgeLength: [85, 145], gravity: 0.08 },
          label: {
            show: true,
            position: 'right',
            color: p.text,
            fontSize: 10.5,
            formatter: (pr: unknown) => {
              const name = (pr as { name?: string }).name ?? '';
              return name.replace(/\s*\([^)]*\)$/, '');
            },
          },
          labelLayout: { hideOverlap: true },
          categories: [
            { name: '角色', itemStyle: { color: p.accent } },
            { name: '动作', itemStyle: { color: p.warn } },
            { name: '公司', itemStyle: { color: p.purple } },
          ],
          data: Array.from(nodeMap.values()),
          links,
        },
      ],
    };
  }, [stocks, excludeRoutine, p]);

  // 8.4 Multi-Signal Confluence (UpSet-style interactive filter)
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

  return (
    <div className="space-y-3">
      {/* P0: 13F Institution -> Theme -> Stock Sankey Flow */}
      <section className="terminal-panel p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
              13F 机构资金流向图（机构 → 概念主题 → 个股）
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              基于拆股/价格调整后的估算持仓变动规模，非实时净流入 · 报告期 2026Q3（滞后约46天披露）
            </p>
          </div>
          <div className="flex items-center p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]">
            {(['all', '新建仓', '增持', '减持', '清仓'] as FlowActionFilter[]).map((act) => (
              <button
                key={act}
                type="button"
                onClick={() => setActionFilter(act)}
                className={`px-2 py-0.5 rounded-sm cursor-pointer ${
                  actionFilter === act ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                }`}
              >
                {act === 'all' ? '全部' : act}
              </button>
            ))}
          </div>
        </div>

        {!is13FVisible ? (
          <div className="h-[300px] flex flex-col items-center justify-center rounded bg-[var(--bg-canvas)] border border-dashed border-[var(--sig-warn)] text-[12.5px] text-[var(--sig-warn)] px-4 text-center">
            <p className="font-medium">回放日期 {snapshot.date}：2026Q3 13F 机构持仓报告尚未公开披露</p>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-1">
              为避免未来信息泄露（Look-ahead bias），已自动隐藏2026-11-14后才公布的持仓数据。
            </p>
          </div>
        ) : (
          <EChartBox
            option={sankeyOption}
            height={340}
            testId="pulse-sankey-flow"
            onChartClick={(pr) => {
              const name = (pr as { name?: string }).name;
              if (name && symbolSet.has(name)) openPulseDrawer(name);
            }}
          />
        )}
      </section>

      {/* Sector Migration + Insider Relation Network */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <section className="terminal-panel p-3.5 lg:col-span-5 flex flex-col">
          <div className="mb-2">
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">同主体行业配置迁移（推断）</h2>
            <p className="text-[11px] text-[var(--text-muted)]">仅在同一机构持仓同步一减一增时建立迁移关联</p>
          </div>
          <div className="space-y-2.5 flex-1">
            {SECTOR_MIGRATIONS.map((m) => (
              <div key={m.entity} className="terminal-elevated p-2.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>{m.entity}</span>
                  <span className="font-mono-num text-[var(--accent)]">估算 ${m.estShiftM}M</span>
                </div>
                <div className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-primary)]">
                  <span>{m.from}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                  <span>{m.to}</span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">{m.note}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="terminal-panel p-3.5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div>
              <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">管理层交易关系网络图</h2>
              <p className="text-[11px] text-[var(--text-muted)]">区分真实现金主动买入与常规10b5-1计划减持</p>
            </div>
            <label className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={excludeRoutine}
                onChange={(e) => setExcludeRoutine(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>排除10b5-1常规计划</span>
            </label>
          </div>
          <EChartBox
            option={insiderOption}
            height={280}
            onChartClick={(pr) => {
              const name = (pr as { name?: string }).name ?? '';
              const match = name.match(/\(([^)]+)\)/);
              if (match?.[1] && symbolSet.has(match[1])) openPulseDrawer(match[1]);
            }}
          />
        </section>
      </div>

      {/* 8.4 Multi-Signal Confluence (UpSet-style interactive matrix) */}
      <section className="terminal-panel p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div>
            <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">多方筹码共振（交集筛选）</h2>
            <p className="text-[11px] text-[var(--text-muted)]">勾选任意组合条件，实时找出同时共振的股票节点</p>
          </div>
          <span className="font-mono-num text-[12px] text-[var(--accent)] font-medium">
            命中 {matchedStocks.length} / {stocks.length} 只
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
                className={`px-2.5 py-1 rounded border text-[11.5px] flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)] font-medium'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{def.label}</span>
                <span className="font-mono-num text-[10.5px] opacity-80">{cnt}</span>
              </button>
            );
          })}
        </div>

        {matchedStocks.length === 0 ? (
          <div className="py-6 text-center text-[12px] text-[var(--text-muted)]">
            当前组合条件下暂无完全重合标的，可减少一个条件重试。
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {matchedStocks.map((s) => (
              <button
                key={s.symbol}
                type="button"
                onClick={() => openPulseDrawer(s.symbol)}
                className="px-2.5 py-1.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-left cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-num text-[11px] font-semibold text-[var(--accent)]">{s.symbol}</span>
                  <span className="text-[12px] text-[var(--text-primary)] font-medium">{s.name}</span>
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
  );
}
