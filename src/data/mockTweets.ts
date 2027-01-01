import type { TodayDirection } from '../types/investment';

/**
 * 「推特/X」频道资讯（演示 Mock 数据，作者均为虚构财经博主，落在近 24h 窗口内：
 * (2026-12-29T09:00Z, 2026-12-30T09:00Z]）。
 * content 为推文原文，note 为中文要点；tickers 命中持仓时会打「持仓」标记。
 */
export interface TweetItem {
  id: string;
  timeIso: string;
  author: string;
  handle: string;
  verified?: boolean;
  content: string;
  note: string;
  tickers: string[];
  direction: TodayDirection;
  likes: number;
  reposts: number;
}

export const MOCK_TWEETS: TweetItem[] = [
  {
    id: 'tw-01',
    timeIso: '2026-12-30T08:41:00Z',
    author: 'Semiconductor Scout',
    handle: '@semicap_scout',
    verified: true,
    content:
      'Channel checks: HBM4 qualification at the top 2 memory makers is tracking ahead of plan. Gross margin mix for memory is the highest I have seen in a decade. $MU $TSM',
    note: '产业链调研：HBM4 认证进度快于预期，存储毛利率处于十年高位，利好 MU / TSM。',
    tickers: ['MU', 'TSM'],
    direction: 'positive',
    likes: 1840,
    reposts: 412,
  },
  {
    id: 'tw-02',
    timeIso: '2026-12-30T07:55:00Z',
    author: 'AI CapEx Tracker',
    handle: '@aicapex',
    verified: true,
    content:
      'The 4 hyperscalers guided 2027 AI capex up again. Our floor is +22% YoY. Every $1 of GPU spend still pulls ~$3 of networking, power and cooling. $NVDA $AVGO $300308.SZ',
    note: '四大云厂商 2027 AI 资本开支指引再度上调，每 1 美元 GPU 支出约拉动 3 美元网络/电力/冷却配套。',
    tickers: ['NVDA', 'AVGO', '300308.SZ'],
    direction: 'positive',
    likes: 3210,
    reposts: 845,
  },
  {
    id: 'tw-03',
    timeIso: '2026-12-30T05:20:00Z',
    author: 'Macro Bellwether',
    handle: '@macro_bellwether',
    content:
      'PCE print was hotter than expected on services. Markets are pricing fewer cuts next year, but the long end is stable. Rotation into cyclicals > growth today. $META $AMZN',
    note: '核心 PCE 服务项超预期，市场下调明年降息预期，但长端稳定，资金偏向周期股。',
    tickers: ['META', 'AMZN'],
    direction: 'pending',
    likes: 962,
    reposts: 188,
  },
  {
    id: 'tw-04',
    timeIso: '2026-12-30T03:10:00Z',
    author: 'China ADR Pulse',
    handle: '@cn_adr_pulse',
    content:
      'Northbound flows turned positive at the close. Liquor and home appliances get year-end restocking orders. Kweichow Moutai distributors say Jan pre-orders are solid. $600519.SH $000333.SZ',
    note: '北向尾盘转净流入，白酒/家电年底补库，茅台经销商反映 1 月打款节奏稳健。',
    tickers: ['600519.SH', '000333.SZ'],
    direction: 'positive',
    likes: 540,
    reposts: 96,
  },
  {
    id: 'tw-05',
    timeIso: '2026-12-30T01:35:00Z',
    author: 'Semi Bear Case',
    handle: '@semibearcase',
    content:
      'Remember: orders are not shipments. HBM lead times are extending but customers have double-ordered before. Watch the Q1 sell-through data. $MU',
    note: '提醒：订单≠出货，HBM 交期拉长但客户有过重复下单历史，等 Q1 实际去化数据。',
    tickers: ['MU'],
    direction: 'negative',
    likes: 715,
    reposts: 142,
  },
  {
    id: 'tw-06',
    timeIso: '2026-12-29T23:50:00Z',
    author: 'Power & Compute',
    handle: '@power_compute',
    content:
      'Data center power interconnection queues in PJM are still 2-3 years long. Turbine and grid equipment names are the real bottleneck trade. $BRK.B $600900.SH',
    note: '数据中心并网排队仍在 2-3 年，燃气轮机/电网设备才是真正的瓶颈交易。',
    tickers: ['BRK.B', '600900.SH'],
    direction: 'neutral',
    likes: 488,
    reposts: 77,
  },
  {
    id: 'tw-07',
    timeIso: '2026-12-29T20:25:00Z',
    author: 'Domestic Compute Watch',
    handle: '@domestic_compute',
    content:
      'Export rule headline is a near-term overhang for the supply chain but orders for domestic AI chips are accelerating. 688256.SH prints are worth a look.',
    note: '出口新规给供应链带来短期压力，但国产 AI 芯片订单在加速，关注 688256.SH。',
    tickers: ['688256.SH'],
    direction: 'pending',
    likes: 1205,
    reposts: 308,
  },
  {
    id: 'tw-08',
    timeIso: '2026-12-29T17:05:00Z',
    author: 'Earnings Whisperer',
    handle: '@earnings_whisper',
    content:
      'Cloud backlog commentary from last week still points to a reacceleration in Q1. TSM CoWoS capacity is the best proxy. $TSM $NVDA',
    note: '上周云业务积压订单语音仍指向 Q1 再加速，台积电 CoWoS 产能是最好的代理变量。',
    tickers: ['TSM', 'NVDA'],
    direction: 'positive',
    likes: 1526,
    reposts: 355,
  },
  {
    id: 'tw-09',
    timeIso: '2026-12-29T13:30:00Z',
    author: 'Gold & Macro',
    handle: '@gold_macro',
    content:
      'Gold above $2,700 with real yields falling. Safe-haven bid is real, plus continued central bank buying. $601899.SH is a beneficiary.',
    note: '金价站上 2700 美元且实际利率回落，避险与央行购金延续，601899.SH 受益。',
    tickers: ['601899.SH'],
    direction: 'positive',
    likes: 634,
    reposts: 118,
  },
];
