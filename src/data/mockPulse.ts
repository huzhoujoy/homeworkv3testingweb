export interface ChainNode {
  id: string;
  label: string;
  stage: 0 | 1 | 2 | 3; // 0: Demand driver, 1: Platform/System, 2: Core Component, 3: Bottleneck Material/Module
  demand: string;
  supply: string;
  price: string;
  marginTrend: 'up' | 'down' | 'flat';
  revision: number; // %
  symbols: string[];
}

export interface ChainEdge {
  from: string;
  to: string;
  confidence: 'confirmed' | 'inferred';
  note: string;
}

export const AI_SUPPLY_CHAIN_NODES: ChainNode[] = [
  { id: 'capex', label: '云厂商资本开支', stage: 0, demand: '大幅上修', supply: '集中投放', price: '—', marginTrend: 'up', revision: 11.4, symbols: ['MSFT', 'AMZN', 'META', 'GOOGL'] },
  { id: 'server', label: 'AI服务器机柜', stage: 1, demand: '强劲', supply: '紧平衡', price: '+6%', marginTrend: 'up', revision: 8.6, symbols: ['NVDA', '002475.SZ'] },
  { id: 'gpu', label: 'GPU / 定制ASIC', stage: 2, demand: '供不应求', supply: '受限', price: '坚挺', marginTrend: 'up', revision: 8.4, symbols: ['NVDA', 'AVGO', '688041.SH'] },
  { id: 'network', label: '高速互连网络', stage: 2, demand: '加速', supply: '偏紧', price: '+9%', marginTrend: 'up', revision: 9.2, symbols: ['300308.SZ', 'AVGO', '002475.SZ'] },
  { id: 'hbm', label: 'HBM存储芯片', stage: 3, demand: '高增', supply: '分化', price: '+14%', marginTrend: 'flat', revision: -2.4, symbols: ['MU'] },
  { id: 'cowos', label: '先进封装/光刻', stage: 3, demand: '满载', supply: '刚性', price: '+8%', marginTrend: 'up', revision: 6.4, symbols: ['TSM', 'ASML', '002371.SZ'] },
  { id: 'optical', label: '800G/1.6T光模块', stage: 3, demand: '爆发', supply: '紧缺', price: '+5%', marginTrend: 'up', revision: 9.6, symbols: ['300308.SZ'] },
  { id: 'pcb', label: '高速PCB与铜缆', stage: 3, demand: '放量', supply: '扩张', price: '+3%', marginTrend: 'up', revision: 4.6, symbols: ['002475.SZ'] },
];

export const AI_SUPPLY_CHAIN_EDGES: ChainEdge[] = [
  { from: 'capex', to: 'server', confidence: 'confirmed', note: '四大云厂商2027年CapEx指引超预期' },
  { from: 'server', to: 'gpu', confidence: 'confirmed', note: 'Blackwell Ultra机柜放量带动单机价值上升' },
  { from: 'server', to: 'network', confidence: 'confirmed', note: '万卡集群推动以太网/光交换配比提升' },
  { from: 'gpu', to: 'hbm', confidence: 'confirmed', note: '单卡HBM容量倍增，但传统存储仍拖累MU' },
  { from: 'gpu', to: 'cowos', confidence: 'confirmed', note: 'CoWoS与2nm先进制程产能利用率持续满载' },
  { from: 'network', to: 'optical', confidence: 'confirmed', note: '北美云厂商上调1.6T光模块采购计划' },
  { from: 'network', to: 'pcb', confidence: 'inferred', note: '铜缆与背板方案渗透率仍在爬坡验证期' },
];

export interface NewsClusterEvent {
  id: string;
  title: string;
  topic: string;
  ageHours: number;
  disclosedAt: string;
  direction: 'positive' | 'negative' | 'mixed';
  affectedCount: number;
  importance: number; // 1..100
  confirmed: boolean;
  source: string;
  chainNodeIds: string[];
  impacts: {
    target: string;
    symbol?: string;
    direction: 'positive' | 'negative';
    mechanism: string;
    confidence: 'confirmed' | 'inferred';
  }[];
}

export const NEWS_CLUSTER_EVENTS: NewsClusterEvent[] = [
  {
    id: 'ev-ai-capex',
    title: '北美云厂商上调2027年AI资本开支指引',
    topic: 'AI资本开支',
    ageHours: 6,
    disclosedAt: '2026-12-30 01:20',
    direction: 'positive',
    affectedCount: 9,
    importance: 95,
    confirmed: true,
    source: '合并4份财报电话会与供应链纪要（已去重）',
    chainNodeIds: ['capex', 'server', 'gpu', 'network', 'cowos', 'optical'],
    impacts: [
      { target: 'GPU / AI算力', symbol: 'NVDA', direction: 'positive', mechanism: '机柜订单能见度延伸至2027Q4', confidence: 'confirmed' },
      { target: '先进制程代工', symbol: 'TSM', direction: 'positive', mechanism: 'N2与CoWoS产能满载议价权提升', confidence: 'confirmed' },
      { target: '800G/1.6T光模块', symbol: '300308.SZ', direction: 'positive', mechanism: '核心客户加单上修明年收入预期12%', confidence: 'confirmed' },
      { target: '高速铜缆互连', symbol: '002475.SZ', direction: 'positive', mechanism: '切入北美服务器机柜内部互连供应链', confidence: 'inferred' },
    ],
  },
  {
    id: 'ev-memory-price',
    title: '传统存储价格走弱而HBM3E紧缺分化加剧',
    topic: '存储供给',
    ageHours: 19,
    disclosedAt: '2026-12-29 12:10',
    direction: 'mixed',
    affectedCount: 6,
    importance: 82,
    confirmed: true,
    source: 'DRAM现货追踪与渠道调研（去重3条）',
    chainNodeIds: ['hbm', 'gpu', 'server'],
    impacts: [
      { target: '传统存储厂商', symbol: 'MU', direction: 'negative', mechanism: 'PC/手机补库结束拖累整体毛利率指引', confidence: 'confirmed' },
      { target: '消费电子终端', symbol: '002475.SZ', direction: 'positive', mechanism: '通用存储成本回落有望缓解BOM压力', confidence: 'inferred' },
      { target: 'AI服务器厂商', symbol: 'NVDA', direction: 'negative', mechanism: '高端HBM3E单价上涨压制部分机柜成本', confidence: 'inferred' },
    ],
  },
  {
    id: 'ev-power-grid',
    title: '数据中心并网排队拉长，电力与储能设备景气抬升',
    topic: '数据中心电力',
    ageHours: 42,
    disclosedAt: '2026-12-28 15:00',
    direction: 'positive',
    affectedCount: 5,
    importance: 74,
    confirmed: true,
    source: '公用事业监管披露与行业周报',
    chainNodeIds: ['capex', 'server'],
    impacts: [
      { target: '储能与动力电池', symbol: '300750.SZ', direction: 'positive', mechanism: '海外电网侧与AIDC备电储能订单提速', confidence: 'confirmed' },
      { target: '水电稳定现金流', symbol: '600900.SH', direction: 'positive', mechanism: '高可靠基荷电源稀缺价值重估', confidence: 'inferred' },
      { target: '工业自动化/电气', symbol: '300124.SZ', direction: 'positive', mechanism: '配电与变频控制需求边际回暖', confidence: 'inferred' },
    ],
  },
  {
    id: 'ev-pharma-policy',
    title: '创新药支付与BD出海催化，CXO订单见底企稳',
    topic: '医保与创新药',
    ageHours: 78,
    disclosedAt: '2026-12-27 08:30',
    direction: 'positive',
    affectedCount: 4,
    importance: 68,
    confirmed: true,
    source: '药监/医保动态与海外临床读出',
    chainNodeIds: [],
    impacts: [
      { target: '国内创新药龙头', symbol: '600276.SH', direction: 'positive', mechanism: '创新药收入占比过半，BD首付款兑现', confidence: 'confirmed' },
      { target: 'CXO研发外包', symbol: '603259.SH', direction: 'positive', mechanism: '海外投融资复苏带来在手订单企稳', confidence: 'confirmed' },
      { target: 'GLP-1全球龙头', symbol: 'LLY', direction: 'positive', mechanism: '口服新数据读出临近带来预期差修复', confidence: 'inferred' },
    ],
  },
  {
    id: 'ev-solar-supply',
    title: '光伏组件低价出清周期拉长，产能利用率承压',
    topic: '原材料与供给过剩',
    ageHours: 140,
    disclosedAt: '2026-12-24 11:00',
    direction: 'negative',
    affectedCount: 3,
    importance: 64,
    confirmed: true,
    source: '硅料/组件排产统计（月度更新）',
    chainNodeIds: [],
    impacts: [
      { target: '光伏一体化龙头', symbol: '601012.SH', direction: 'negative', mechanism: '价格低于全成本，现金流与ROIC持续承压', confidence: 'confirmed' },
      { target: '传统晶圆代工', symbol: 'INTC', direction: 'negative', mechanism: '资本开支高企叠加产能利用率低位', confidence: 'inferred' },
    ],
  },
];

export interface ThemeSplit {
  theme: string;
  weight: number;
}

export interface FlowRecord {
  id?: string;
  institution: string;
  instType: '对冲基金' | '主动管理' | '主权与养老' | '重点跟踪';
  theme: string;
  symbol: string;
  action: '新建仓' | '增持' | '减持' | '清仓' | '无法判断';
  estChangeM: number; // split/price-adjusted estimated holding change in USD millions (unsigned magnitude)
  period: string;
  disclosedAt: string;
  lagDays: number;
  priorPortfolioM?: number | null;
  hasComparablePrior?: boolean;
  shareDelta?: number | null;
  refPrice?: number | null;
  themeSplits?: ThemeSplit[];
}

export const INSTITUTIONAL_FLOW_RECORDS: FlowRecord[] = [
  // Hedge funds
  {
    id: '13f-coatue-nvda',
    institution: 'Coatue 对冲基金',
    instType: '对冲基金',
    theme: 'AI算力基建',
    symbol: 'NVDA',
    action: '增持',
    estChangeM: 420,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 18200,
    hasComparablePrior: true,
    shareDelta: 3034682,
    refPrice: 138.4,
    themeSplits: [
      { theme: 'AI算力基建', weight: 0.7 },
      { theme: 'AI应用与云', weight: 0.3 },
    ],
  },
  {
    id: '13f-coatue-tsm',
    institution: 'Coatue 对冲基金',
    instType: '对冲基金',
    theme: 'AI算力基建',
    symbol: 'TSM',
    action: '增持',
    estChangeM: 310,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 18200,
    hasComparablePrior: true,
    shareDelta: 1575203,
    refPrice: 196.8,
  },
  {
    id: '13f-coatue-300308',
    institution: 'Coatue 对冲基金',
    instType: '对冲基金',
    theme: 'AI算力基建',
    symbol: '300308.SZ',
    action: '增持',
    estChangeM: 185,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 18200,
    hasComparablePrior: true,
    shareDelta: 10358476,
    refPrice: 17.86,
  },
  {
    id: '13f-coatue-mu',
    institution: 'Coatue 对冲基金',
    instType: '对冲基金',
    theme: '半导体周期',
    symbol: 'MU',
    action: '减持',
    estChangeM: 220,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 18200,
    hasComparablePrior: true,
    shareDelta: -2282158,
    refPrice: 96.4,
  },
  {
    id: '13f-tiger-meta',
    institution: 'Tiger Global',
    instType: '对冲基金',
    theme: 'AI应用与云',
    symbol: 'META',
    action: '增持',
    estChangeM: 290,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 14500,
    hasComparablePrior: true,
    shareDelta: 484788,
    refPrice: 598.2,
  },
  {
    id: '13f-tiger-amzn',
    institution: 'Tiger Global',
    instType: '对冲基金',
    theme: 'AI应用与云',
    symbol: 'AMZN',
    action: '增持',
    estChangeM: 240,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 14500,
    hasComparablePrior: true,
    shareDelta: 1120448,
    refPrice: 214.2,
  },
  {
    id: '13f-tiger-intc',
    institution: 'Tiger Global',
    instType: '对冲基金',
    theme: '半导体周期',
    symbol: 'INTC',
    action: '清仓',
    estChangeM: 165,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 14500,
    hasComparablePrior: true,
    shareDelta: -7638889,
    refPrice: 21.6,
  },
  // Explicit dual-direction demo on same (theme -> stock): Tiger trims NVDA while others add
  {
    id: '13f-tiger-nvda-sell',
    institution: 'Tiger Global',
    instType: '对冲基金',
    theme: 'AI算力基建',
    symbol: 'NVDA',
    action: '减持',
    estChangeM: 160,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 14500,
    hasComparablePrior: true,
    shareDelta: -1156069,
    refPrice: 138.4,
    themeSplits: [
      { theme: 'AI算力基建', weight: 0.7 },
      { theme: 'AI应用与云', weight: 0.3 },
    ],
  },
  // Active managers
  {
    id: '13f-fidelity-nvda',
    institution: 'Fidelity 主动管理',
    instType: '主动管理',
    theme: 'AI算力基建',
    symbol: 'NVDA',
    action: '增持',
    estChangeM: 580,
    period: '2026Q3',
    disclosedAt: '2026-11-15',
    lagDays: 45,
    priorPortfolioM: 64000,
    hasComparablePrior: true,
    shareDelta: 4190751,
    refPrice: 138.4,
    themeSplits: [
      { theme: 'AI算力基建', weight: 0.7 },
      { theme: 'AI应用与云', weight: 0.3 },
    ],
  },
  {
    id: '13f-fidelity-asml',
    institution: 'Fidelity 主动管理',
    instType: '主动管理',
    theme: 'AI算力基建',
    symbol: 'ASML',
    action: '新建仓',
    estChangeM: 260,
    period: '2026Q3',
    disclosedAt: '2026-11-15',
    lagDays: 45,
    priorPortfolioM: 64000,
    hasComparablePrior: true,
    shareDelta: 359116,
    refPrice: 724.0,
  },
  {
    id: '13f-fidelity-lly',
    institution: 'Fidelity 主动管理',
    instType: '主动管理',
    theme: '创新医疗',
    symbol: 'LLY',
    action: '增持',
    estChangeM: 320,
    period: '2026Q3',
    disclosedAt: '2026-11-15',
    lagDays: 45,
    priorPortfolioM: 64000,
    hasComparablePrior: true,
    shareDelta: 403836,
    refPrice: 792.4,
  },
  {
    id: '13f-fidelity-avgo',
    institution: 'Fidelity 主动管理',
    instType: '主动管理',
    theme: '半导体周期',
    symbol: 'AVGO',
    action: '减持',
    estChangeM: 195,
    period: '2026Q3',
    disclosedAt: '2026-11-15',
    lagDays: 45,
    priorPortfolioM: 64000,
    hasComparablePrior: true,
    shareDelta: -880361,
    refPrice: 221.5,
  },
  {
    id: '13f-bg-googl',
    institution: 'Baillie Gifford',
    instType: '主动管理',
    theme: 'AI应用与云',
    symbol: 'GOOGL',
    action: '增持',
    estChangeM: 270,
    period: '2026Q3',
    disclosedAt: '2026-11-15',
    lagDays: 45,
    priorPortfolioM: 9600,
    hasComparablePrior: true,
    shareDelta: 1462622,
    refPrice: 184.6,
  },
  {
    id: '13f-bg-bkng',
    institution: 'Baillie Gifford',
    instType: '主动管理',
    theme: '高股东回报',
    symbol: 'BKNG',
    action: '增持',
    estChangeM: 215,
    period: '2026Q3',
    disclosedAt: '2026-11-15',
    lagDays: 45,
    priorPortfolioM: 9600,
    hasComparablePrior: true,
    shareDelta: 43699,
    refPrice: 4920.0,
  },
  {
    id: '13f-bg-601012',
    institution: 'Baillie Gifford',
    instType: '主动管理',
    theme: '新能源出清',
    symbol: '601012.SH',
    action: '清仓',
    estChangeM: 140,
    period: '2026Q3',
    disclosedAt: '2026-11-15',
    lagDays: 45,
    priorPortfolioM: 9600,
    hasComparablePrior: true,
    shareDelta: -48000000,
    refPrice: 2.92,
  },
  // Sovereign / Pension
  {
    id: '13f-nbim-msft',
    institution: '挪威主权/养老',
    instType: '主权与养老',
    theme: '高股东回报',
    symbol: 'MSFT',
    action: '增持',
    estChangeM: 460,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 52000,
    hasComparablePrior: true,
    shareDelta: 1073512,
    refPrice: 428.5,
  },
  {
    id: '13f-nbim-600519',
    institution: '挪威主权/养老',
    instType: '主权与养老',
    theme: '高股东回报',
    symbol: '600519.SH',
    action: '增持',
    estChangeM: 190,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 52000,
    hasComparablePrior: true,
    shareDelta: 901186,
    refPrice: 210.83,
  },
  {
    id: '13f-nbim-600900',
    institution: '挪威主权/养老',
    instType: '主权与养老',
    theme: '防御与公用',
    symbol: '600900.SH',
    action: '新建仓',
    estChangeM: 155,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 52000,
    hasComparablePrior: true,
    shareDelta: 38750000,
    refPrice: 4.0,
  },
  {
    id: '13f-nbim-cost',
    institution: '挪威主权/养老',
    instType: '主权与养老',
    theme: '高股东回报',
    symbol: 'COST',
    action: '减持',
    estChangeM: 170,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 52000,
    hasComparablePrior: true,
    shareDelta: -179325,
    refPrice: 948.0,
  },
  // Tracked Endowment / Value
  {
    id: '13f-yale-600276',
    institution: '耶鲁/高瓴跟踪池',
    instType: '重点跟踪',
    theme: '创新医疗',
    symbol: '600276.SH',
    action: '新建仓',
    estChangeM: 175,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 4800,
    hasComparablePrior: true,
    shareDelta: 26923077,
    refPrice: 6.5,
  },
  {
    id: '13f-yale-002475',
    institution: '耶鲁/高瓴跟踪池',
    instType: '重点跟踪',
    theme: 'AI算力基建',
    symbol: '002475.SZ',
    action: '增持',
    estChangeM: 210,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 4800,
    hasComparablePrior: true,
    shareDelta: 36713287,
    refPrice: 5.72,
  },
  {
    id: '13f-yale-brkb',
    institution: '耶鲁/高瓴跟踪池',
    instType: '重点跟踪',
    theme: '防御与公用',
    symbol: 'BRK.B',
    action: '增持',
    estChangeM: 230,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 4800,
    hasComparablePrior: true,
    shareDelta: 497297,
    refPrice: 462.5,
  },
  {
    id: '13f-yale-300750',
    institution: '耶鲁/高瓴跟踪池',
    instType: '重点跟踪',
    theme: '新能源出清',
    symbol: '300750.SZ',
    action: '增持',
    estChangeM: 195,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 4800,
    hasComparablePrior: true,
    shareDelta: 5230687,
    refPrice: 37.28,
  },
  // Explicit Ratio-Inversion Pair:
  // Atlas ($10M / $1,000M = 1.00%) vs Beacon ($5M / $100M = 5.00%) -> wider ribbon flips between modes!
  {
    id: '13f-atlas-tsm',
    institution: 'Atlas 长线私募',
    instType: '主动管理',
    theme: 'AI算力基建',
    symbol: 'TSM',
    action: '增持',
    estChangeM: 10,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 1000,
    hasComparablePrior: true,
    shareDelta: 50813,
    refPrice: 196.8,
  },
  {
    id: '13f-beacon-tsm',
    institution: 'Beacon 精选基金',
    instType: '对冲基金',
    theme: 'AI算力基建',
    symbol: 'TSM',
    action: '增持',
    estChangeM: 5,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: 100,
    hasComparablePrior: true,
    shareDelta: 25407,
    refPrice: 196.8,
  },
  // Missing comparable prior report (must NOT fabricate 新建仓 / 清仓)
  {
    id: '13f-nova-nvda-missing',
    institution: 'Nova 量化新锐',
    instType: '对冲基金',
    theme: 'AI算力基建',
    symbol: 'NVDA',
    action: '无法判断',
    estChangeM: 0,
    period: '2026Q3',
    disclosedAt: '2026-11-14',
    lagDays: 46,
    priorPortfolioM: null,
    hasComparablePrior: false,
    shareDelta: null,
    refPrice: 138.4,
  },
];

export interface SectorMigration {
  from: string;
  to: string;
  estShiftM: number;
  entity: string;
  note: string;
}

export const SECTOR_MIGRATIONS: SectorMigration[] = [
  { from: '传统半导体存储', to: 'AI算力基建', estShiftM: 220, entity: 'Coatue 对冲基金', note: '同一组合内减持传统存储、加仓先进代工与光模块' },
  { from: '传统晶圆代工', to: 'AI应用与云', estShiftM: 165, entity: 'Tiger Global', note: '清仓落后产能标的，集中配置云广告与电商现金流' },
  { from: '高估值必选消费', to: '防御与公用', estShiftM: 155, entity: '挪威主权/养老', note: '减配高估值零售，增配稳定红利水电资产' },
  { from: '光伏过剩环节', to: '储能与创新药', estShiftM: 140, entity: '耶鲁/高瓴跟踪池', note: '切换至现金流改善更明确的储能龙头与出海药企' },
];
