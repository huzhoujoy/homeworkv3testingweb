import { useEffect, useMemo, useRef, useState } from 'react';
import {
  layoutSankey3Col,
  type FlowDirection,
  type LayoutLink,
  type LayoutNode,
  type SankeyModel,
  type SankeyTooltipLine,
} from '../../utils/flowSankey';

interface InteractiveFlowSankeyProps {
  model: SankeyModel;
  columnTitles: [string, string, string];
  isDark: boolean;
  height?: number;
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string | null) => void;
  onStockClick?: (symbol: string) => void;
  testId?: string;
  emptyText?: string;
  inflowLegend?: string;
  outflowLegend?: string;
  missingLegend?: string;
  minimal?: boolean;
}

function fitLabel(text: string, maxW: number, fontSize: number): string {
  let w = 0;
  let out = '';
  for (const ch of text) {
    const cw = ch.charCodeAt(0) > 127 ? fontSize : fontSize * 0.56;
    if (w + cw > maxW) return out + '…';
    w += cw;
    out += ch;
  }
  return out;
}

type HoverState =
  | { kind: 'link'; link: LayoutLink; x: number; y: number }
  | { kind: 'node'; node: LayoutNode; x: number; y: number }
  | null;

export function InteractiveFlowSankey({
  model,
  columnTitles,
  isDark,
  height = 420,
  selectedNodeId = null,
  onSelectNode,
  onStockClick,
  testId,
  emptyText = '当前筛选条件下暂无符合条件的流向记录',
  inflowLegend = '＋ 流入 / 买入',
  outflowLegend = '－ 流出 / 卖出',
  missingLegend = '数据缺失 / 缺少可比报告',
  minimal = false,
}: InteractiveFlowSankeyProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(860);
  const [hover, setHover] = useState<HoverState>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      if (w > 120) setWidth(Math.floor(w));
    });
    ro.observe(el);
    setWidth(Math.max(460, Math.floor(el.getBoundingClientRect().width || 860)));
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(() => layoutSankey3Col(model, width, height), [model, width, height]);

  // Unified site polarity: Positive/Inflow = GREEN, Negative/Outflow = RED
  const colors = useMemo(
    () =>
      isDark
        ? {
            inflow: '#2EB88A',
            inflowStrong: '#3CD19F',
            outflow: '#E0636B',
            outflowStrong: '#F07178',
            missing: '#64748B',
            nodeFill: '#475569',
            nodeHover: '#94A3B8',
            nodeSelected: '#E2E8F0',
            text: '#E5E9F0',
            textSub: '#7B8798',
            textHalo: '#13171D',
            colTitle: '#6B7788',
          }
        : {
            inflow: '#0E9F6E',
            inflowStrong: '#0A855C',
            outflow: '#DC3C45',
            outflowStrong: '#C52831',
            missing: '#94A3B8',
            nodeFill: '#94A3B8',
            nodeHover: '#475569',
            nodeSelected: '#1E293B',
            text: '#1F2937',
            textSub: '#6B7280',
            textHalo: '#FFFFFF',
            colTitle: '#8A94A3',
          },
    [isDark],
  );

  // Determine active chain IDs for full left-to-right path highlighting
  const activeChains = useMemo(() => {
    const set = new Set<string>();
    const targetNodeId = hover?.kind === 'node' ? hover.node.id : (!hover && selectedNodeId ? selectedNodeId : null);

    if (hover?.kind === 'link') {
      for (const cid of hover.link.chainIds) set.add(cid);
      return set;
    }
    if (targetNodeId) {
      for (const l of layout.links) {
        if (l.sourceId === targetNodeId || l.targetId === targetNodeId) {
          for (const cid of l.chainIds) set.add(cid);
        }
      }
    }
    return set.size > 0 ? set : null;
  }, [hover, selectedNodeId, layout.links]);

  const activeNodeIds = useMemo(() => {
    if (!activeChains) return null;
    const ns = new Set<string>();
    for (const l of layout.links) {
      if (l.chainIds.some((c) => activeChains.has(c))) {
        ns.add(l.sourceId);
        ns.add(l.targetId);
      }
    }
    if (hover?.kind === 'node') ns.add(hover.node.id);
    if (selectedNodeId) ns.add(selectedNodeId);
    return ns;
  }, [activeChains, layout.links, hover, selectedNodeId]);

  // 每个实体节点：绿（正向/利多）/ 红（负向/利空）/ 灰（中性或缺失）的占比条数据
  const nodeFlowSplit = useMemo(() => {
    const m = new Map<string, { inflow: number; outflow: number; missing: number }>();
    for (const l of layout.links) {
      for (const id of [l.sourceId, l.targetId]) {
        const rec = m.get(id) ?? { inflow: 0, outflow: 0, missing: 0 };
        if (l.direction === 'inflow') rec.inflow += l.value;
        else if (l.direction === 'outflow') rec.outflow += l.value;
        else rec.missing += 1;
        m.set(id, rec);
      }
    }
    return m;
  }, [layout.links]);

  const isLinkActive = (l: LayoutLink) => {
    if (!activeChains) return true;
    return l.chainIds.some((c) => activeChains.has(c));
  };

  const getDirColor = (dir: FlowDirection, strong = false) => {
    if (dir === 'inflow') return strong ? colors.inflowStrong : colors.inflow;
    if (dir === 'outflow') return strong ? colors.outflowStrong : colors.outflow;
    return colors.missing;
  };

  // Edge-aware tooltip positioning
  const tooltipStyle = useMemo(() => {
    if (!hover) return undefined;
    const pad = 16;
    const estW = 320;
    const estH = 220;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    let left = hover.x + pad;
    let top = hover.y - 12;
    if (left + estW > vw - 12) left = Math.max(12, hover.x - estW - pad);
    if (top + estH > vh - 12) top = Math.max(12, vh - estH - 12);
    if (top < 12) top = 12;
    return { left, top };
  }, [hover]);

  const tooltipLines: SankeyTooltipLine[] =
    hover?.kind === 'link'
      ? hover.link.tooltipLines
      : hover?.kind === 'node'
        ? hover.node.tooltipLines
        : [];

  if (model.nodes.length === 0 || model.links.length === 0) {
    return (
      <div
        ref={wrapRef}
        data-testid={testId}
        style={{ height }}
        className="flex items-center justify-center text-[12.5px] text-[var(--text-muted)]"
      >
        {emptyText}
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      data-testid={testId}
      className="relative w-full select-none"
      title={
        minimal
          ? `${inflowLegend} · ${outflowLegend}${model.hasMissingData ? ` · ${missingLegend}` : ''}（节点底栏为正向/负向占比）${model.disclaimer ? `\n${model.disclaimer}` : ''}${model.missingNotice ? `\n${model.missingNotice}` : ''}`
          : undefined
      }
    >
      {/* Explicit legend: Green = positive/inflow, Red = negative/outflow */}
      {!minimal && (
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[11px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-3 h-[5px] rounded-[2px]"
              style={{ backgroundColor: colors.inflow }}
            />
            <span>{inflowLegend}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-3 h-[5px] rounded-[2px]"
              style={{ backgroundColor: colors.outflow }}
            />
            <span>{outflowLegend}</span>
          </span>
          {model.hasMissingData && (
            <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
              <span
                className="inline-block w-3 h-0 border-t-[2px] border-dashed"
                style={{ borderColor: colors.missing }}
              />
              <span>{missingLegend}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[10.5px] text-[var(--text-muted)]">节点底栏：正向(绿) / 负向(红) 占比</span>
          {model.periodInfo && (
            <span className="font-mono-num text-[10.5px] text-[var(--text-muted)]">
              {model.periodInfo}
            </span>
          )}
        </div>
      </div>
      )}

      <svg
        width="100%"
        height={layout.height}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        className="block overflow-visible"
        onMouseLeave={() => setHover(null)}
        aria-label={model.metricLabel}
      >
        {/* Subtle column headers */}
        {[0, 1, 2].map((col) => (
          <text
            key={col}
            x={
              col === 0
                ? layout.colX[0]
                : col === 1
                  ? layout.colX[1] + layout.nodeWidth * 0.5
                  : layout.colX[2] + layout.nodeWidth
            }
            y={12}
            textAnchor={col === 0 ? 'start' : col === 1 ? 'middle' : 'end'}
            fontSize={10.5}
            fontWeight={500}
            fill={colors.colTitle}
          >
            {columnTitles[col]}
          </text>
        ))}

        {/* Layer 1: Visible proportional ribbons */}
        <g>
          {layout.links.map((l) => {
            const active = isLinkActive(l);
            const hasFocus = activeChains !== null;
            const isHovered = hover?.kind === 'link' && hover.link.id === l.id;
            const baseOpacity = isDark ? 0.42 : 0.3;
            const opacity = !hasFocus ? baseOpacity : active ? (isHovered ? 0.94 : 0.84) : 0.06;

            if (l.direction === 'missing') {
              return (
                <path
                  key={`vis-${l.id}`}
                  d={l.centerPathD}
                  fill="none"
                  stroke={colors.missing}
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  opacity={!hasFocus ? 0.7 : active ? 0.95 : 0.12}
                  className="pointer-events-none transition-opacity duration-150"
                />
              );
            }

            return (
              <path
                key={`vis-${l.id}`}
                data-link-id={l.id}
                data-direction={l.direction}
                data-value={l.value}
                data-thickness={l.thickness.toFixed(2)}
                d={l.ribbonD}
                fill={getDirColor(l.direction, isHovered)}
                opacity={opacity}
                className="pointer-events-none transition-opacity duration-150"
              />
            );
          })}
        </g>

        {/* Layer 2: Wide transparent hit targets (ensures thin ribbons stay easy to hover!) */}
        <g>
          {layout.links.map((l) => (
            <path
              key={`hit-${l.id}`}
              d={l.centerPathD}
              fill="none"
              stroke="transparent"
              strokeWidth={l.hitWidth}
              strokeLinecap="butt"
              className="cursor-pointer"
              onMouseEnter={(e) => setHover({ kind: 'link', link: l, x: e.clientX, y: e.clientY })}
              onMouseMove={(e) => setHover({ kind: 'link', link: l, x: e.clientX, y: e.clientY })}
              onClick={() => {
                if (l.targetId.startsWith('stock:')) {
                  const sym = l.targetId.slice(6);
                  onStockClick?.(sym);
                } else {
                  onSelectNode?.(selectedNodeId === l.sourceId ? null : l.sourceId);
                }
              }}
            />
          ))}
        </g>

        {/* Layer 3: 矩形实体卡（内置名称 + 底部流入/流出占比条） */}
        <g>
          {layout.nodes.map((n) => {
            const isSel = selectedNodeId === n.id;
            const isHov = hover?.kind === 'node' && hover.node.id === n.id;
            const dim = activeNodeIds !== null && !activeNodeIds.has(n.id);
            const clickable = Boolean(n.symbol) || Boolean(onSelectNode);
            const padX = 8;
            const rawLabel = n.label;
            const restAfterSym =
              n.symbol && rawLabel.startsWith(n.symbol) ? rawLabel.slice(n.symbol.length).trim() : null;
            const estW = (s: string) =>
              Array.from(s).reduce((w, ch) => w + (ch.charCodeAt(0) > 127 ? 10.5 : 5.9), 0);
            // For stock nodes whose name is long pure English, prefer clean ticker over mid-word ellipsis
            const preferredLabel =
              restAfterSym && /^[\x00-\x7F]+$/.test(restAfterSym) && estW(rawLabel) > n.w - padX * 2
                ? n.symbol!
                : rawLabel;
            const label = fitLabel(preferredLabel, n.w - padX * 2, 10.5);
            const showSub = Boolean(n.sublabel) && n.h >= 44;
            const barH = 3;
            const barX = n.x + 3;
            const barW = n.w - 6;
            const barY = n.y + n.h - barH - 3;
            const labelY = showSub
              ? n.y + 15
              : Math.min(n.y + n.h / 2 + 3.5, barY - 2.5);
            const split = nodeFlowSplit.get(n.id);
            const total = split ? split.inflow + split.outflow : 0;
            const inflowW = total > 0 && split ? (split.inflow / total) * barW : 0;
            const outflowW = total > 0 && split ? (split.outflow / total) * barW : 0;
            const missingW = Math.max(0, barW - inflowW - outflowW);
            const cardFill = isSel
              ? isDark ? '#22324A' : '#EFF6FF'
              : isHov
                ? isDark ? '#1E2836' : '#F8FAFC'
                : isDark ? '#171E27' : '#FFFFFF';
            const cardBorder = isSel
              ? isDark ? '#60A5FA' : '#2563EB'
              : isHov
                ? isDark ? '#64748B' : '#94A3B8'
                : isDark ? '#2B3644' : '#E2E8F0';

            return (
              <g
                key={n.id}
                data-node-id={n.id}
                data-col={n.col}
                data-node-y={n.y.toFixed(1)}
                opacity={dim ? 0.25 : 1}
                className={`${clickable ? 'cursor-pointer' : ''} transition-opacity duration-150`}
                onMouseEnter={(e) => setHover({ kind: 'node', node: n, x: e.clientX, y: e.clientY })}
                onMouseMove={(e) => setHover({ kind: 'node', node: n, x: e.clientX, y: e.clientY })}
                onClick={() => {
                  if (n.symbol && onStockClick) {
                    onStockClick(n.symbol);
                  } else if (onSelectNode) {
                    onSelectNode(isSel ? null : n.id);
                  }
                }}
              >
                <rect
                  x={n.x}
                  y={n.y}
                  width={n.w}
                  height={n.h}
                  rx={4}
                  fill={cardFill}
                  stroke={cardBorder}
                  strokeWidth={isSel || isHov ? 1.3 : 1}
                />
                <text
                  x={n.x + padX}
                  y={labelY}
                  textAnchor="start"
                  fontSize={10.5}
                  fontWeight={isSel || isHov || n.col === 2 ? 600 : 500}
                  fill={colors.text}
                  className={n.symbol ? 'hover:underline' : ''}
                >
                  {label}
                </text>
                {showSub && n.sublabel && (
                  <text
                    x={n.x + padX}
                    y={n.y + 27}
                    textAnchor="start"
                    fontSize={9.5}
                    fill={colors.textSub}
                    className="font-mono-num"
                  >
                    {fitLabel(n.sublabel, n.w - padX * 2, 9.5)}
                  </text>
                )}

                {/* 底部：正向(绿) / 负向(红) 占比条 */}
                {total > 0 && (
                  <g>
                    <title>{`${n.label}：正向 ${model.valueFormatter(split!.inflow)} ｜ 负向 ${model.valueFormatter(split!.outflow)}`}</title>
                    <rect x={barX} y={barY} width={barW} height={barH} rx={1.5} fill={isDark ? '#0E141B' : '#EEF2F6'} />
                    {inflowW > 0.2 && (
                      <rect x={barX} y={barY} width={inflowW} height={barH} rx={1.5} fill={getDirColor('inflow')} />
                    )}
                    {outflowW > 0.2 && (
                      <rect
                        x={barX + inflowW}
                        y={barY}
                        width={outflowW}
                        height={barH}
                        fill={getDirColor('outflow')}
                      />
                    )}
                    {missingW > 0.2 && (
                      <rect
                        x={barX + inflowW + outflowW}
                        y={barY}
                        width={missingW}
                        height={barH}
                        fill={colors.missing}
                        opacity={0.7}
                      />
                    )}
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Quiet footer note */}
      {!minimal && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)] leading-relaxed">
          <span>{model.disclaimer}</span>
          {model.missingNotice && (
            <span className="text-[var(--text-secondary)]">{model.missingNotice}</span>
          )}
        </div>
      )}

      {/* Viewport-safe hover tooltip */}
      {hover && tooltipStyle && (
        <div
          role="tooltip"
          style={{
            ...tooltipStyle,
            boxShadow: 'var(--shadow-popover)',
          }}
          className="fixed z-50 pointer-events-none w-[312px] rounded-lg bg-[var(--bg-panel)]/96 backdrop-blur-md px-3.5 py-2.5 text-[11.5px] border border-[var(--border-subtle)] space-y-1.5"
        >
          {tooltipLines.map((line, i) => {
            const valColor =
              line.tone === 'inflow'
                ? isDark
                  ? '#3CD19F'
                  : '#0E9F6E'
                : line.tone === 'outflow'
                  ? isDark
                    ? '#F07178'
                    : '#DC3C45'
                  : line.tone === 'strong'
                    ? 'var(--text-primary)'
                    : line.tone === 'muted'
                      ? 'var(--text-muted)'
                      : 'var(--text-secondary)';
            return (
              <div key={i} className="flex items-start justify-between gap-3">
                <span className="text-[var(--text-muted)] shrink-0">{line.label}</span>
                <span
                  style={{ color: valColor }}
                  className={`text-right leading-snug ${
                    line.tone === 'strong' ? 'font-semibold' : 'font-mono-num'
                  }`}
                >
                  {line.value}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
