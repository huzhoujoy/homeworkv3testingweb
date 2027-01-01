import { useMemo, useState } from 'react';
import type { EventItem } from '../../types/investment';
import { useAppStore } from '../../store/useAppStore';
import { InteractiveFlowSankey } from '../charts/InteractiveFlowSankey';
import { buildEventSankeyModel } from '../../utils/eventSankey';

interface EventFlowSankeyProps {
  events: EventItem[];
  /** 个股 → 板块（主线） */
  sectorBySymbol: Map<string, string>;
  /** 个股 → 名称 */
  nameBySymbol: Map<string, string>;
  onOpenDetail: () => void;
  height?: number;
  minimal?: boolean;
}

/**
 * 图形视图 · 事件传导：事件类型 → 板块 → 个股，带宽 = 事件强度合计。
 * 点击任意个股/连线跳转表格视图查看明细。
 */
export function EventFlowSankey({
  events,
  sectorBySymbol,
  nameBySymbol,
  onOpenDetail,
  height = 430,
  minimal = false,
}: EventFlowSankeyProps) {
  const theme = useAppStore((s) => s.theme);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  const model = useMemo(
    () => buildEventSankeyModel(events, { sectorBySymbol, nameBySymbol }),
    [events, sectorBySymbol, nameBySymbol],
  );

  return (
    <InteractiveFlowSankey
      model={model}
      columnTitles={['事件类型', '板块（主线）', '个股']}
      isDark={theme === 'dark'}
      height={height}
      selectedNodeId={selectedNode}
      onSelectNode={setSelectedNode}
      onStockClick={() => onOpenDetail()}
      testId="portfolio-event-sankey"
      emptyText="当前筛选条件下暂无相关事件"
      inflowLegend="＋ 利多 / 正向"
      outflowLegend="－ 利空 / 负向"
      missingLegend="中性 / 待确认"
      minimal={minimal}
    />
  );
}
