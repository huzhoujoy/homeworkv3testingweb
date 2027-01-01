import type { EventItem } from '../types/investment';
import type { FlowDirection, SankeyLinkSpec, SankeyModel, SankeyNodeSpec, SankeyTooltipLine } from './flowSankey';

/**
 * 事件强度（用于桑基带宽）：由事件文本中的量化幅度推导，幅度越大 → 线条越粗。
 * 锚点：ΔIRR pp 变化、机构持股 pp 变化、放量倍数、解禁占流通股比例。
 */
export function eventStrength(e: EventItem): number {
  const delta = e.deltaText ?? '';
  let s = 0;

  const irr = delta.match(/ΔIRR\s*([+-]?\d+(?:\.\d+)?)\s*pp/);
  if (irr) s = Math.max(s, Math.abs(parseFloat(irr[1])) * 3.6);

  const shift = delta.match(/(\d+(?:\.\d+)?)\s*%\s*→\s*(\d+(?:\.\d+)?)\s*%/);
  if (shift) s = Math.max(s, Math.abs(parseFloat(shift[2]) - parseFloat(shift[1])) * 2.6);

  const vol = delta.match(/放量倍数\s*(\d+(?:\.\d+)?)\s*x/);
  if (vol) s = Math.max(s, Math.max(0, parseFloat(vol[1]) - 1) * 5);

  const supply = delta.match(/流通供给\s*\+?\s*(\d+(?:\.\d+)?)\s*%/);
  if (supply) s = Math.max(s, parseFloat(supply[1]) * 0.8);

  const base =
    e.impact === 'negative' ? 6 : e.impact === 'warning' ? 5 : e.impact === 'positive' ? 4 : 2;
  s = Math.max(s, base);
  return Number(Math.min(30, Math.max(1, s)).toFixed(1));
}

export function eventDirection(e: EventItem): FlowDirection {
  if (e.impact === 'positive') return 'inflow';
  if (e.impact === 'negative' || e.impact === 'warning') return 'outflow';
  return 'missing'; // 中性 / 分歧事件不着绿也不着红
}

export interface BuildEventSankeyOptions {
  /** 个股 → 所属板块/主线 */
  sectorBySymbol: Map<string, string>;
  /** 个股 → 名称 */
  nameBySymbol: Map<string, string>;
}

const DIR_LABEL: Record<FlowDirection, string> = {
  inflow: '利多/正向',
  outflow: '利空/负向',
  missing: '中性/待确认',
};

/**
 * 事件传导桑基模型：事件类型 → 板块 → 个股；带宽 = 事件强度合计；方向 = 利多绿 / 利空红 / 中性灰。
 */
export function buildEventSankeyModel(
  events: EventItem[],
  opts: BuildEventSankeyOptions,
): SankeyModel {
  const { sectorBySymbol, nameBySymbol } = opts;

  interface Chain {
    chainId: string;
    type: string;
    sector: string;
    symbol: string;
    name: string;
    direction: FlowDirection;
    strength: number;
    event: EventItem;
  }

  const chains: Chain[] = events.map((e, i) => ({
    chainId: `${e.id || i}`,
    type: e.type,
    sector: sectorBySymbol.get(e.symbol) ?? '其他板块',
    symbol: e.symbol,
    name: nameBySymbol.get(e.symbol) ?? e.stockName,
    direction: eventDirection(e),
    strength: eventStrength(e),
    event: e,
  }));

  const valueFormatter = (v: number) => `${v.toFixed(1)} 强度`;

  const nodeMap = new Map<string, SankeyNodeSpec>();
  const edgeMap = new Map<
    string,
    {
      id: string;
      colFrom: 0 | 1;
      sourceId: string;
      targetId: string;
      direction: FlowDirection;
      value: number;
      chainIds: Set<string>;
      events: EventItem[];
      fromLabel: string;
      toLabel: string;
    }
  >();

  const ensureNode = (id: string, col: 0 | 1 | 2, label: string, symbol?: string) => {
    if (nodeMap.has(id)) return;
    nodeMap.set(id, {
      id,
      col,
      label,
      symbol,
      stableSortValue: 0,
      inValue: 0,
      outValue: 0,
      tooltipLines: [],
    });
  };

  for (const c of chains) {
    const typeId = `type:${c.type}`;
    const sectorId = `sector:${c.sector}`;
    const stockId = `stock:${c.symbol}`;
    ensureNode(typeId, 0, c.type);
    ensureNode(sectorId, 1, c.sector);
    ensureNode(stockId, 2, c.name, c.symbol);

    const addEdge = (colFrom: 0 | 1, sourceId: string, targetId: string, fromLabel: string, toLabel: string) => {
      const k = `${colFrom}||${sourceId}||${targetId}||${c.direction}`;
      let e = edgeMap.get(k);
      if (!e) {
        e = {
          id: `${sourceId}=>${targetId}::${c.direction}`,
          colFrom,
          sourceId,
          targetId,
          direction: c.direction,
          value: 0,
          chainIds: new Set<string>(),
          events: [],
          fromLabel,
          toLabel,
        };
        edgeMap.set(k, e);
      }
      e.value += c.strength;
      e.chainIds.add(c.chainId);
      e.events.push(c.event);
    };
    addEdge(0, typeId, sectorId, c.type, c.sector);
    addEdge(1, sectorId, stockId, c.sector, c.name);
  }

  // 节点合计值 & 排序（按强度合计降序）
  const nodes = Array.from(nodeMap.values());
  for (const l of edgeMap.values()) {
    const s = nodeMap.get(l.sourceId)!;
    const t = nodeMap.get(l.targetId)!;
    s.outValue += l.value;
    t.inValue += l.value;
  }
  for (const n of nodes) n.stableSortValue = -(n.inValue + n.outValue);

  const columnOrder: [string[], string[], string[]] = [[], [], []];
  for (const col of [0, 1, 2] as const) {
    columnOrder[col] = nodes
      .filter((n) => n.col === col)
      .sort((a, b) => a.stableSortValue - b.stableSortValue || a.label.localeCompare(b.label))
      .map((n) => n.id);
  }

  // 节点 tooltip 与副标题
  for (const n of nodes) {
    const related = Array.from(edgeMap.values()).filter((l) => l.sourceId === n.id || l.targetId === n.id);
    const dirs = new Set(related.map((l) => l.direction));
    const count = new Set(related.flatMap((l) => Array.from(l.chainIds))).size;
    const total = Math.max(n.inValue, n.outValue);
    if (n.col === 0) n.sublabel = `${count} 条`;
    if (n.col === 2) n.sublabel = `强度 ${((n.inValue + n.outValue) / 2).toFixed(0)}`;
    n.tooltipLines = [
      { label: n.col === 0 ? '事件类型' : n.col === 1 ? '板块（主线）' : '个股', value: n.label, tone: 'strong' },
      { label: '涉及事件', value: `${count} 条`, tone: 'muted' },
      { label: '强度合计', value: valueFormatter(total), tone: 'strong' },
      ...(dirs.size > 0
        ? [
            {
              label: '方向',
              value: Array.from(dirs).map((d) => DIR_LABEL[d]).join(' / '),
              tone: (dirs.size === 1 && dirs.has('inflow') ? 'inflow' : dirs.size === 1 && dirs.has('outflow') ? 'outflow' : 'muted') as 'inflow' | 'outflow' | 'muted',
            },
          ]
        : []),
    ];
  }

  const links: SankeyLinkSpec[] = Array.from(edgeMap.values()).map((e) => {
    const top = [...e.events].sort((a, b) => eventStrength(b) - eventStrength(a))[0];
    const lines: SankeyTooltipLine[] = [
      {
        label: '传导',
        value: `${e.fromLabel} → ${e.toLabel}`,
        tone: 'strong',
      },
      { label: '方向', value: DIR_LABEL[e.direction], tone: e.direction === 'outflow' ? 'outflow' : e.direction === 'inflow' ? 'inflow' : 'muted' },
      { label: '事件数', value: `${e.events.length} 条`, tone: 'muted' },
      { label: '强度合计', value: valueFormatter(e.value), tone: e.direction === 'outflow' ? 'outflow' : e.direction === 'inflow' ? 'inflow' : 'muted' },
    ];
    if (top) {
      lines.push({ label: '主导事件', value: top.title, tone: 'muted' });
      lines.push({ label: '量化幅度', value: top.deltaText, tone: 'muted' });
    }
    return {
      id: e.id,
      colFrom: e.colFrom,
      sourceId: e.sourceId,
      targetId: e.targetId,
      direction: e.direction,
      value: Number(e.value.toFixed(2)),
      pairNet: (e.direction === 'outflow' ? -1 : 1) * e.value,
      hasDualBand: false,
      chainIds: Array.from(e.chainIds),
      label: `${DIR_LABEL[e.direction]} ${valueFormatter(e.value)}`,
      tooltipLines: lines,
    };
  });

  return {
    nodes,
    links,
    columnOrder,
    metricLabel: '事件强度传导',
    formulaText: '带宽 = Σ 事件强度（由量化幅度推导）',
    disclaimer: '带宽表示事件强度合计（非金额）；利多/正向为绿、利空/负向为红、中性/待确认为灰；点击个股查看明细。',
    periodInfo: `当前筛选相关事件 ${events.length} 条`,
    unitSuffix: '强度',
    valueFormatter,
    hasMissingData: links.some((l) => l.direction === 'missing'),
  };
}
