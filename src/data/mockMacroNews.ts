import type { TodayDirection } from '../types/investment';

/**
 * 宏观资讯（演示 Mock 数据，全部落在近 24h 窗口内：(2026-12-29T09:00Z, 2026-12-30T09:00Z]）。
 * direction 含义：对风险资产（股票）偏多 = positive / 偏空 = negative / 中性或待确认 = neutral / pending。
 */
export interface MacroNewsItem {
  id: string;
  timeIso: string;
  region: 'US' | 'CN' | 'GLOBAL';
  category: '央行与流动性' | '通胀与数据' | '汇率与大宗' | '政策与监管';
  title: string;
  summary: string;
  impact: string;
  direction: TodayDirection;
  sourceName: string;
}

export const MACRO_REGION_LABELS: Record<MacroNewsItem['region'], string> = {
  US: '美国',
  CN: '中国',
  GLOBAL: '全球',
};

export const MOCK_MACRO_NEWS: MacroNewsItem[] = [
  {
    id: 'macro-us-fomc-minutes',
    timeIso: '2026-12-30T08:52:00Z',
    region: 'US',
    category: '央行与流动性',
    title: '美联储12月会议纪要偏鸽：多数官员认为通胀回落趋势已稳固',
    summary: '纪要显示多数与会者认为若数据延续当前趋势，2027年降息节奏可能快于季度点阵图的中位数路径。',
    impact: '利好成长股估值与长久期资产，美债利率曲线趋于陡峭。',
    direction: 'positive',
    sourceName: '美联储会议纪要（演示）',
  },
  {
    id: 'macro-cn-pmi-dec',
    timeIso: '2026-12-30T08:20:00Z',
    region: 'CN',
    category: '通胀与数据',
    title: '国内12月官方制造业PMI回升至50.3，重返扩张区间',
    summary: '新订单与新出口订单分项双双回升，生产分项持平，原材料库存分项小幅去化。',
    impact: '顺周期与出口链情绪修复，市场对盈利底部确认的预期升温。',
    direction: 'positive',
    sourceName: '国家统计局（演示）',
  },
  {
    id: 'macro-us-pce-nov',
    timeIso: '2026-12-30T07:30:00Z',
    region: 'US',
    category: '通胀与数据',
    title: '美国11月核心PCE同比+2.9%，略高于市场预期的2.8%',
    summary: '服务通胀粘性再度显现，住房以外核心服务环比抬升，商品通胀继续温和回落。',
    impact: '削弱快速降息预期，对高估值成长板块形成短期压制。',
    direction: 'negative',
    sourceName: '美国商务部（演示）',
  },
  {
    id: 'macro-cn-mlf',
    timeIso: '2026-12-30T06:10:00Z',
    region: 'CN',
    category: '央行与流动性',
    title: '央行开展3000亿元MLF净投放，跨年流动性保持宽松',
    summary: '本月MLF等量续作基础上净投放3000亿元，7天逆回购利率维持不变。',
    impact: '跨年资金面平稳，利好券商与高股息板块的估值修复。',
    direction: 'positive',
    sourceName: '中国人民银行（演示）',
  },
  {
    id: 'macro-fx-dollar',
    timeIso: '2026-12-30T04:40:00Z',
    region: 'GLOBAL',
    category: '汇率与大宗',
    title: '美元指数站上106关口，离岸人民币一度跌破7.30',
    summary: '美国就业数据韧性叠加欧洲经济放缓，美元对主要货币走强，北向资金小幅流出。',
    impact: '外资敏感型板块承压，出口链相对受益。',
    direction: 'negative',
    sourceName: '外汇市场快讯（演示）',
  },
  {
    id: 'macro-gold-high',
    timeIso: '2026-12-30T02:05:00Z',
    region: 'GLOBAL',
    category: '汇率与大宗',
    title: 'COMEX黄金突破2700美元/盎司，创阶段新高',
    summary: '降息预期与实际利率回落共振，央行购金需求延续，黄金ETF连续三日净流入。',
    impact: '利好黄金及有色板块，避险情绪有所升温。',
    direction: 'positive',
    sourceName: '商品市场快讯（演示）',
  },
  {
    id: 'macro-oil-opec',
    timeIso: '2026-12-29T22:15:00Z',
    region: 'GLOBAL',
    category: '汇率与大宗',
    title: '布伦特原油维持窄幅震荡，OPEC+维持现有产量计划',
    summary: 'OPEC+会议决定维持当前减产安排至2027年一季度末，市场反应平淡。',
    impact: '油气产业链缺乏明显催化，化工板块成本端压力可控。',
    direction: 'neutral',
    sourceName: '能源市场快讯（演示）',
  },
  {
    id: 'macro-us-chip-rule',
    timeIso: '2026-12-29T18:30:00Z',
    region: 'US',
    category: '政策与监管',
    title: '美国商务部拟进一步收紧对华AI芯片出口许可范围',
    summary: '新规草案涉及先进制程AI加速卡与HBM配套设备，具体细则仍待公示。',
    impact: '国产算力替代链受益，海外算力供应链短期不确定性上升。',
    direction: 'pending',
    sourceName: '海外媒体快讯（演示）',
  },
  {
    id: 'macro-cn-consumption',
    timeIso: '2026-12-29T15:10:00Z',
    region: 'CN',
    category: '政策与监管',
    title: '国常会部署扩大内需举措，重点支持以旧换新与新型消费',
    summary: '会议提出扩大服务消费与耐用品以旧换新补贴范围，具体资金规模待细则落地。',
    impact: '消费电子、家电与汽车板块的政策预期升温。',
    direction: 'positive',
    sourceName: '国务院常务会议（演示）',
  },
  {
    id: 'macro-us-yield',
    timeIso: '2026-12-29T12:40:00Z',
    region: 'US',
    category: '央行与流动性',
    title: '10年期美债收益率在4.20%附近震荡，市场等待非农数据指引',
    summary: '收益率全周波动不大，2年期与10年期利差小幅走阔。',
    impact: '全球风险资产估值锚保持稳定，等待就业数据进一步确认方向。',
    direction: 'neutral',
    sourceName: '美债市场快讯（演示）',
  },
];

/** 按当前市场过滤宏观资讯：美股视图看美国+全球，A股视图看中国+全球，全市场看全部。 */
export function filterMacroByMarket(market: 'ALL' | 'US' | 'CN'): MacroNewsItem[] {
  const sorted = [...MOCK_MACRO_NEWS].sort((a, b) => b.timeIso.localeCompare(a.timeIso));
  if (market === 'ALL') return sorted;
  return sorted.filter((m) => m.region === market || m.region === 'GLOBAL');
}
