import { useEffect, useMemo, useRef, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { EChartBox, getChartPalette } from '../common/EChartBox';
import { useAppStore } from '../../store/useAppStore';
import type { SeasonCategory } from '../../types/clusters';

export interface ClockBubbleNode {
  ticker: string;
  name: string;
  weightPct: number;
  category: SeasonCategory;
  clusterName?: string;
}

export interface ClockClusterInput {
  id: string;
  name: string;
  category: SeasonCategory;
  weightPct: number;
  crowded?: boolean;
  drift?: boolean;
  feature?: string;
  capPct?: number;
  members: { ticker: string; weightPct: number }[];
}

interface MerrillClockBubbleMapProps {
  nodes: ClockBubbleNode[];
  clusters: ClockClusterInput[];
  labels: string[];
  matrix: number[][];
  /** 当前周期对应的风格主线（高亮该象限） */
  currentCategory?: SeasonCategory;
  height?: number;
}

const ORDER: SeasonCategory[] = ['OFFENSIVE', 'COMMODITY', 'ADVANCED', 'DEFENSIVE'];

const QUADRANT: Record<
  SeasonCategory,
  { title: string; season: string; pos: 'insideTopRight' | 'insideTopLeft' | 'insideBottomLeft' | 'insideBottomRight'; sx: number; sy: number }
> = {
  OFFENSIVE: { title: '进攻资产', season: '过热 · 夏', pos: 'insideTopRight', sx: 1, sy: 1 },
  COMMODITY: { title: '商品受益', season: '滞胀 · 秋', pos: 'insideTopLeft', sx: -1, sy: 1 },
  ADVANCED: { title: '类现金', season: '衰退 · 冬', pos: 'insideBottomLeft', sx: -1, sy: -1 },
  DEFENSIVE: { title: '防御资产', season: '复苏 · 春', pos: 'insideBottomRight', sx: 1, sy: -1 },
};

const SHORT_LABEL: Record<SeasonCategory, string> = {
  OFFENSIVE: '进攻',
  COMMODITY: '商品受益',
  ADVANCED: '类现金',
  DEFENSIVE: '防御',
};

const DARK_HEX: Record<SeasonCategory, string> = {
  OFFENSIVE: '#5AA2FF',
  COMMODITY: '#B18CFF',
  ADVANCED: '#93A4BC',
  DEFENSIVE: '#35C795',
};

const LIGHT_HEX: Record<SeasonCategory, string> = {
  OFFENSIVE: '#2F7BF6',
  COMMODITY: '#7B52E0',
  ADVANCED: '#64748B',
  DEFENSIVE: '#0E9F6E',
};

/** 半径系数：r(px) = K * sqrt(比例%)，圆面积 ∝ 比例 */
const K = 4.6;
/** 坐标轴范围即绘图区像素 */
const PAD_L = 14;
const PAD_R = 8;
const PAD_T = 18;
const PAD_B = 22;

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** 与白色混合，得到高光色 */
function lighten(hex: string, t: number): string {
  const [r, g, b] = hexToRgb(hex);
  const m = (c: number) => Math.round(c + (255 - c) * t);
  return `rgb(${m(r)}, ${m(g)}, ${m(b)})`;
}

/**
 * 美林时钟 · 持仓风险全景图（一张图承载全部图形信息）：
 * - 四个象限：过热(进攻) / 滞胀(商品受益) / 衰退(类现金) / 复苏(防御)
 * - 象限内按簇分组（虚线圈=聚类集中度）：圈内是成分股圆圈（面积 ∝ 占股票仓位比例）
 * - 风险编码：拥挤/超限簇 = 红色虚线圈 + 红色标签；风格漂移簇 = 琥珀虚线圈
 * - 象限角标：当前季度 + 风格敞口 + 簇数；高相关(≥0.65)个股用细红线连接
 */
export function MerrillClockBubbleMap({
  nodes,
  clusters,
  labels,
  matrix,
  currentCategory,
  height = 560,
}: MerrillClockBubbleMapProps) {
  const theme = useAppStore((s) => s.theme);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(480);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      if (w > 0) setWidth((prev) => (Math.abs(prev - w) > 1 ? w : prev));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const option: EChartsOption = useMemo(() => {
    const p = getChartPalette(theme);
    const colorMap = p.isDark ? DARK_HEX : LIGHT_HEX;
    const plotW = Math.max(280, width - PAD_L - PAD_R);
    const plotH = Math.max(280, height - PAD_T - PAD_B);
    const halfW = plotW / 2;
    const halfH = plotH / 2;

    const sumW = nodes.reduce((s, n) => s + n.weightPct, 0) || 1;
    const normOf = (w: number) => (w / sumW) * 100;
    const nodeByTicker = new Map(nodes.map((n) => [n.ticker, n]));

    // 按风格主线分桶 → 簇（带成员）
    const buckets: Record<
      SeasonCategory,
      { id: string; name: string; crowded?: boolean; drift?: boolean; feature?: string; capPct?: number; tickers: string[] }[]
    > = { OFFENSIVE: [], COMMODITY: [], ADVANCED: [], DEFENSIVE: [] };
    for (const c of clusters) {
      const tickers = c.members.map((m) => m.ticker).filter((t) => nodeByTicker.has(t));
      if (tickers.length === 0) continue;
      buckets[c.category].push({
        id: c.id,
        name: c.name,
        crowded: c.crowded,
        drift: c.drift,
        feature: c.feature,
        capPct: c.capPct,
        tickers,
      });
    }
    // 未归属任何簇的持仓（兜底）
    const placed = new Set<string>();
    ORDER.forEach((cat) => buckets[cat].forEach((b) => b.tickers.forEach((t) => placed.add(t))));
    for (const n of nodes) {
      if (placed.has(n.ticker)) continue;
      const bucket = buckets[n.category];
      const other = bucket.find((b) => b.id === '__other__');
      if (other) other.tickers.push(n.ticker);
      else bucket.push({ id: '__other__', name: '其他', tickers: [n.ticker] });
    }

    const scatterData: Record<string, unknown>[] = [];
    const ringData: Record<string, unknown>[] = [];
    const clusterLabels: Record<string, unknown>[] = [];
    const stockPos = new Map<string, [number, number]>();
    const exposure: Record<SeasonCategory, number> = { OFFENSIVE: 0, COMMODITY: 0, ADVANCED: 0, DEFENSIVE: 0 };
    const clusterCount: Record<SeasonCategory, number> = { OFFENSIVE: 0, COMMODITY: 0, ADVANCED: 0, DEFENSIVE: 0 };
    const crowdedCount: Record<SeasonCategory, number> = { OFFENSIVE: 0, COMMODITY: 0, ADVANCED: 0, DEFENSIVE: 0 };

    ORDER.forEach((cat) => {
      const q = QUADRANT[cat];
      const hex = colorMap[cat];
      const qcx = q.sx > 0 ? halfW + halfW / 2 : halfW / 2;
      const qcy = q.sy > 0 ? halfH * 0.5 + 12 : halfH * 1.5 - 12;

      // 簇内布局（px，相对簇中心）
      const groups = buckets[cat]
        .map((g) => {
          const members = g.tickers
            .map((t) => nodeByTicker.get(t)!)
            .map((n) => ({ n, norm: normOf(n.weightPct), r: K * Math.sqrt(Math.max(0.5, normOf(n.weightPct))) }))
            .sort((a, b) => b.norm - a.norm);
          const count = members.length;
          const offsets: [number, number][] = [];
          if (count === 1) {
            offsets.push([0, 0]);
          } else {
            let ringR = 0;
            if (count === 2) {
              ringR = (members[0].r + members[1].r + 4) / 2;
            } else {
              const need = members.map((m, i) => m.r + members[(i + 1) % count].r + 4);
              ringR = Math.max(...need) / (2 * Math.sin(Math.PI / count));
            }
            for (let i = 0; i < count; i++) {
              const a = -Math.PI / 2 + (i * 2 * Math.PI) / count;
              offsets.push([Math.cos(a) * ringR, Math.sin(a) * ringR]);
            }
          }
          const maxR = Math.max(...members.map((m) => m.r));
          const maxOff = Math.max(...offsets.map(([x, y]) => Math.hypot(x, y)));
          const Rc = maxOff + maxR + 6;
          const weight = members.reduce((s, m) => s + m.norm, 0);
          const center: [number, number] = [qcx, qcy];
          return { g, members, offsets, Rc, weight, center };
        })
        .sort((a, b) => b.weight - a.weight);

      // 簇在象限内排布（px）
      const m = groups.length;
      const gap = 8;
      if (m === 1) {
        groups[0].center = [qcx, qcy];
      } else if (m === 2) {
        const sep = groups[0].Rc + groups[1].Rc + gap;
        const maxSep = halfW - groups[0].Rc - groups[1].Rc - 16;
        const s = Math.min(sep, Math.max(0, maxSep));
        groups[0].center = [qcx - s / 2, qcy];
        groups[1].center = [qcx + s / 2, qcy];
      } else if (m === 3) {
        groups.forEach((gr, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
          const radX = Math.max(0, halfW * 0.62 - gr.Rc);
          const radY = Math.max(0, halfH * 0.55 - gr.Rc);
          gr.center = [qcx + Math.cos(a) * radX, qcy + Math.sin(a) * radY];
        });
      } else {
        groups.forEach((gr, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          gr.center = [
            qcx + (col === 0 ? -1 : 1) * Math.max(0, halfW / 2 - gr.Rc - 4),
            qcy + (row === 0 ? -1 : 1) * Math.max(0, halfH / 4 - gr.Rc * 0.2),
          ];
        });
      }

      exposure[cat] = Number(groups.reduce((s, gr) => s + gr.weight, 0).toFixed(1));
      clusterCount[cat] = groups.length;
      crowdedCount[cat] = groups.filter((gr) => gr.g.crowded).length;

      groups.forEach((gr, gi) => {
        const [gx, gy] = gr.center;
        const risky = !!gr.g.crowded;
        const drift = !!gr.g.drift;
        // 簇圈：正常用风格色细虚线；拥挤/超限转红；漂移转琥珀
        const ringColor = risky ? p.red : drift ? p.warn : hex;
        ringData.push({
          value: [gx, gy],
          symbolSize: Math.max(14, 2 * gr.Rc),
          itemStyle: {
            color: risky
              ? rgba(p.isDark ? '#E36B72' : '#D1434B', 0.06)
              : 'transparent',
            borderColor: rgba(ringColor, p.isDark ? 0.7 : 0.62),
            borderWidth: risky ? 1.5 : 1,
            borderType: risky ? 'solid' : 'dashed',
          },
        });

        // 簇标签：贴簇圈外侧（上象限放圈下，下象限放圈上），多簇逐行错开
        const above = q.sy <= 0;
        const ly = above ? gy - gr.Rc - gi * 12 : gy + gr.Rc + gi * 12;
        clusterLabels.push({
          cluster: {
            name: gr.g.name,
            weightPct: Number(gr.weight.toFixed(1)),
            crowded: risky,
            drift,
            feature: gr.g.feature,
            capPct: gr.g.capPct,
            members: gr.members.map((mm) => `${mm.n.name} ${mm.norm.toFixed(1)}%`).join(' · '),
          },
          value: [gx, ly],
          label: {
            show: true,
            position: above ? 'top' : 'bottom',
            distance: 2,
            color: risky ? p.red : drift ? p.warn : p.secondary,
            fontSize: 9,
            fontWeight: risky ? 'bold' : 'normal',
            textBorderColor: p.panel,
            textBorderWidth: 2.5,
            formatter: `${gr.g.name} ${gr.weight.toFixed(1)}%`,
          },
        });

        // 成员圆圈：径向渐变 + 微光
        gr.members.forEach((mem, i) => {
          const [ox, oy] = gr.offsets[i];
          const px = gx + ox;
          const py = gy + oy;
          stockPos.set(mem.n.ticker, [px, py]);
          scatterData.push({
            name: mem.n.name,
            ticker: mem.n.ticker,
            normPct: mem.norm,
            weightPct: mem.n.weightPct,
            clusterName: gr.g.name,
            categoryLabel: SHORT_LABEL[cat],
            value: [px, py],
            symbolSize: Math.max(12, 2 * mem.r),
            itemStyle: {
              color: {
                type: 'radial',
                x: 0.34,
                y: 0.3,
                r: 0.9,
                colorStops: [
                  { offset: 0, color: lighten(hex, p.isDark ? 0.38 : 0.3) },
                  { offset: 0.55, color: hex },
                  { offset: 1, color: rgba(hex, p.isDark ? 0.78 : 0.85) },
                ],
              },
              shadowBlur: 9,
              shadowColor: rgba(hex, 0.3),
              borderColor: rgba('#FFFFFF', p.isDark ? 0.28 : 0.6),
              borderWidth: 1,
            },
          });
        });
      });
    });

    // 高相关连线（≥0.65）
    const lines: { coords: [[number, number], [number, number]] }[] = [];
    for (let i = 0; i < labels.length; i++) {
      for (let j = i + 1; j < labels.length; j++) {
        const corr = matrix[i]?.[j] ?? 0;
        if (corr < 0.65) continue;
        const a = stockPos.get(labels[i]);
        const b = stockPos.get(labels[j]);
        if (a && b) lines.push({ coords: [a, b] });
      }
    }

    // 象限底色 + 角标（当前季度 + 风格敞口 + 簇数）
    const markAreaData = ORDER.map((cat) => {
      const q = QUADRANT[cat];
      const hex = colorMap[cat];
      const isCurrent = currentCategory === cat;
      const exp = exposure[cat];
      const nClu = clusterCount[cat];
      const nCrowd = crowdedCount[cat];
      const x0 = q.sx > 0 ? halfW : 0;
      const x1 = q.sx > 0 ? plotW : halfW;
      const y0 = q.sy > 0 ? 0 : halfH;
      const y1 = q.sy > 0 ? halfH : plotH;
      return [
        {
          xAxis: x0,
          yAxis: y0,
          itemStyle: {
            color: rgba(hex, p.isDark ? (isCurrent ? 0.13 : 0.045) : isCurrent ? 0.11 : 0.04),
          },
          label: {
            show: true,
            position: q.pos,
            distance: 8,
            formatter: `{t|${isCurrent ? '● 当前 · ' : ''}${q.season}  ${q.title}}\n{s|敞口 ${exp.toFixed(1)}% · ${nClu} 簇}{r|${nCrowd > 0 ? ` · 超限 ${nCrowd}` : ''}}`,
            rich: {
              t: { color: hex, fontSize: 11, fontWeight: 'bold', lineHeight: 15, align: q.sx > 0 ? 'right' : 'left' },
              s: { color: p.secondary, fontSize: 10, lineHeight: 14, align: q.sx > 0 ? 'right' : 'left' },
              r: { color: p.red, fontSize: 10, fontWeight: 'bold', lineHeight: 14, align: q.sx > 0 ? 'right' : 'left' },
            },
          },
        },
        { xAxis: x1, yAxis: y1 },
      ];
    });

    return {
      tooltip: {
        backgroundColor: p.elevated,
        borderColor: p.border,
        textStyle: { color: p.text, fontSize: 12 },
        formatter: (params: unknown) => {
          const d = params as { dataType?: string; data?: Record<string, unknown> };
          if (d.dataType === 'edge') return '';
          const data = d.data ?? {};
          if (data.cluster) {
            const c = data.cluster as Record<string, unknown>;
            const flags: string[] = [];
            if (c.crowded) flags.push('拥挤/超限');
            if (c.drift) flags.push('风格漂移');
            return `<strong>${String(c.name)}</strong>  ${Number(c.weightPct).toFixed(1)}%${
              c.capPct ? ` / 上限 ${c.capPct}%` : ''
            }${flags.length ? `<br/><span style="color:#E36B72">${flags.join(' · ')}</span>` : ''}<br/>${String(
              c.members ?? '',
            )}${c.feature ? `<br/>${String(c.feature)}` : ''}`;
          }
          if (!data.ticker) return '';
          const extra = [data.clusterName, data.categoryLabel].filter(Boolean).join(' · ');
          return `<strong>${String(data.name)}</strong> (${String(data.ticker)})<br/>占股票仓位 ${Number(data.normPct).toFixed(1)}%（占总盘 ${Number(data.weightPct).toFixed(1)}%）${
            extra ? `<br/>${extra}` : ''
          }`;
        },
      },
      grid: { left: PAD_L, right: PAD_R, top: PAD_T, bottom: PAD_B },
      xAxis: {
        type: 'value',
        min: 0,
        max: plotW,
        name: '增长 →',
        nameLocation: 'middle',
        nameGap: 8,
        nameTextStyle: { color: p.muted, fontSize: 10 },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { show: false },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: plotH,
        inverse: true,
        name: '↑ 通胀',
        nameLocation: 'end',
        nameGap: 4,
        nameTextStyle: { color: p.muted, fontSize: 10, align: 'left' },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { show: false },
      },
      series: [
        {
          type: 'scatter',
          silent: true,
          z: 2,
          tooltip: { show: false },
          symbol: 'circle',
          data: ringData as never,
        },
        {
          type: 'scatter',
          z: 4,
          symbol: 'circle',
          symbolSize: 1,
          itemStyle: { color: 'transparent' },
          labelLayout: { hideOverlap: false },
          data: clusterLabels as never,
        },
        {
          type: 'scatter',
          z: 5,
          label: {
            show: true,
            position: 'inside',
            silent: true,
            color: '#FFFFFF',
            fontSize: 8.5,
            fontWeight: 600,
            overflow: 'none',
            width: 60,
            textShadowColor: 'rgba(8, 15, 25, 0.55)',
            textShadowBlur: 3,
            formatter: (pr: unknown) => {
              const d = (pr as { data?: Record<string, unknown> }).data ?? {};
              return String(d.ticker ?? '');
            },
          },
          labelLayout: { hideOverlap: true },
          labelLine: { show: false },
          data: scatterData,
          markArea: { silent: true, data: markAreaData as never },
          markLine: {
            silent: true,
            symbol: ['none', 'none'],
            label: { show: false },
            lineStyle: { color: p.muted, width: 1, opacity: 0.35, type: 'dashed' },
            data: [{ xAxis: halfW }, { yAxis: halfH }],
          },
        },
        {
          type: 'lines',
          coordinateSystem: 'cartesian2d',
          silent: true,
          z: 3,
          lineStyle: { color: p.red, width: 1, opacity: 0.28, curveness: 0.1 },
          data: lines,
        },
      ],
    } as EChartsOption;
  }, [nodes, clusters, labels, matrix, currentCategory, theme, width, height]);

  return (
    <div ref={wrapRef} style={{ width: '100%' }}>
      <EChartBox option={option} height={height} />
    </div>
  );
}
