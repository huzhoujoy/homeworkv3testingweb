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

  // Fixed A-share flow polarity required by spec:
  // Red = inflow/buy, Green = outflow/sell, Neutral = nodes/bg/missing
  const colors = useMemo(
    () =>
      isDark
        ? {
            inflow: '#E0636B',
            inflowStrong: '#F07178',
            outflow: '#2EB88A',
            outflowStrong: '#3CD19F',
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
            inflow: '#DC3C45',
            inflowStrong: '#C52831',
            outflow: '#0E9F6E',
            outflowStrong: '#0A855C',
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
    <div ref={wrapRef} data-testid={testId} className="relative w-full select-none">
      {/* Explicit legend (required: Red = inflow/buy, Green = outflow/sell, neutral nodes/bg) */}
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
        {model.periodInfo && (
          <span className="font-mono-num text-[10.5px] text-[var(--text-muted)]">
            {model.periodInfo}
          </span>
        )}
      </div>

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
            const baseOpacity = isDark ? 0.52 : 0.44;
            const opacity = !hasFocus ? baseOpacity : active ? (isHovered ? 0.92 : 0.78) : 0.08;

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

        {/* Layer 3: Neutral nodes + sharp haloed labels */}
        <g>
          {layout.nodes.map((n) => {
            const isSel = selectedNodeId === n.id;
            const isHov = hover?.kind === 'node' && hover.node.id === n.id;
            const dim = activeNodeIds !== null && !activeNodeIds.has(n.id);
            const clickable = Boolean(n.symbol) || Boolean(onSelectNode);

            const labelX =
              n.col === 0
                ? n.x - 8
                : n.col === 1
                  ? n.x + n.w * 0.5
                  : n.x + n.w + 8;
            const labelAnchor = n.col === 0 ? 'end' : n.col === 1 ? 'middle' : 'start';
            const labelY = n.col === 1 ? n.y + n.h * 0.5 + 3.5 : n.y + n.h * 0.5 + (n.sublabel ? -1 : 3.5);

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
                {/* Wider invisible click/hover pad around node */}
                <rect
                  x={n.x - 6}
                  y={Math.min(n.y - 2, n.y + n.h * 0.5 - 9)}
                  width={n.w + 12}
                  height={Math.max(n.h + 4, 18)}
                  fill="transparent"
                />
                <rect
                  x={n.x}
                  y={n.y}
                  width={n.w}
                  height={n.h}
                  rx={2}
                  fill={isSel ? colors.nodeSelected : isHov ? colors.nodeHover : colors.nodeFill}
                />
                {n.col === 1 && (() => {
                  const estW = Array.from(n.label).reduce(
                    (acc, ch) => acc + (ch.charCodeAt(0) > 127 ? 11.4 : 6.4),
                    0,
                  ) + 12;
                  return (
                    <rect
                      x={labelX - estW * 0.5}
                      y={labelY - 10.5}
                      width={estW}
                      height={15}
                      rx={3}
                      fill={isDark ? 'rgba(19, 23, 29, 0.78)' : 'rgba(255, 255, 255, 0.88)'}
                      className="pointer-events-none"
                    />
                  );
                })()}
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor={labelAnchor}
                  fontSize={11}
                  fontWeight={isSel || isHov || n.col === 2 ? 500 : 400}
                  fill={colors.text}
                  className={n.symbol ? 'hover:underline' : ''}
                >
                  {n.label}
                </text>
                {n.sublabel && n.col !== 1 && (
                  <text
                    x={labelX}
                    y={n.y + n.h * 0.5 + 11.5}
                    textAnchor={labelAnchor}
                    fontSize={9.5}
                    fill={colors.textSub}
                    className="font-mono-num"
                  >
                    {n.sublabel}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Quiet footer note */}
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)] leading-relaxed">
        <span>{model.disclaimer}</span>
        {model.missingNotice && (
          <span className="text-[var(--text-secondary)]">{model.missingNotice}</span>
        )}
      </div>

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
                  ? '#F07178'
                  : '#DC3C45'
                : line.tone === 'outflow'
                  ? isDark
                    ? '#3CD19F'
                    : '#0E9F6E'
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
