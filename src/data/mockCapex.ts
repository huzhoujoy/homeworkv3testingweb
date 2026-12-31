import type { StockMarket } from '../types/investment';

/**
 * Raw quarterly CapEx & Revenue disclosure record.
 * Supports EITHER standalone quarterly values OR YTD cumulative values
 * (converted to standalone quarter before YoY comparison in src/utils/capex.ts).
 * All monetary values are in original currency millions (USD M or CNY M).
 */
export interface QuarterlyCapexRecord {
  symbol: string;
  name: string;
  market: StockMarket;
  currency: 'USD' | 'CNY';
  sector: string;
  reportPeriod: string; // e.g. '2026Q3'
  disclosedAt: string;

  /** 'standalone' = direct single-quarter disclosure; 'ytd' = cumulative year-to-date disclosure */
  basis: 'standalone' | 'ytd';
  /** Quarter index within fiscal year (1..4). Used for YTD -> standalone conversion. */
  quarterOfYear: 1 | 2 | 3 | 4;

  // Standalone fields (used when basis === 'standalone')
  capexCurrM?: number | null;
  capexPrevYearM?: number | null;
  revCurrM?: number | null;
  revPrevYearM?: number | null;

  // YTD cumulative fields (used when basis === 'ytd'; e.g. 9M vs 6M -> Q3 standalone)
  ytdCapexCurrM?: number | null;
  ytdCapexPrevQuarterM?: number | null;
  ytdCapexPrevYearCurrM?: number | null;
  ytdCapexPrevYearPrevQuarterM?: number | null;
  ytdRevCurrM?: number | null;
  ytdRevPrevQuarterM?: number | null;
  ytdRevPrevYearCurrM?: number | null;
  ytdRevPrevYearPrevQuarterM?: number | null;

  /** Trailing 4 quarters (TTM) CapEx and Revenue (in original currency M) */
  ttmCapexM: number | null;
  ttmRevM: number | null;

  note?: string;
}

export const CAPEX_REPORT_PERIOD = '2026Q3';

export const QUARTERLY_CAPEX_RECORDS: QuarterlyCapexRecord[] = [
  // ---- 互联网平台 (massive AI CapEx acceleration above y = x) ----
  {
    symbol: 'META', name: 'Meta Platforms', market: 'US', currency: 'USD', sector: '互联网平台',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-29', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 14800, capexPrevYearM: 9200, revCurrM: 48600, revPrevYearM: 40600,
    ttmCapexM: 52400, ttmRevM: 184200, note: 'AI集群与数据中心建设提速',
  },
  {
    symbol: 'GOOGL', name: 'Alphabet', market: 'US', currency: 'USD', sector: '互联网平台',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-28', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 17200, capexPrevYearM: 13100, revCurrM: 97400, revPrevYearM: 88300,
    ttmCapexM: 64100, ttmRevM: 374500, note: 'TPU/服务器与云基础设施投放',
  },
  {
    symbol: 'AMZN', name: '亚马逊', market: 'US', currency: 'USD', sector: '互联网平台',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-30', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 25600, capexPrevYearM: 21300, revCurrM: 178500, revPrevYearM: 158900,
    ttmCapexM: 96800, ttmRevM: 682000, note: 'AWS算力资本开支维持高位',
  },

  // ---- 软件与云 (mixed US + CN with YTD conversion on 688111.SH) ----
  {
    symbol: 'MSFT', name: '微软', market: 'US', currency: 'USD', sector: '软件与云',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-29', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 19400, capexPrevYearM: 14900, revCurrM: 76200, revPrevYearM: 65600,
    ttmCapexM: 71600, ttmRevM: 289400, note: 'Azure与Copilot算力扩容',
  },
  {
    symbol: '688111.SH', name: '金山办公', market: 'CN', currency: 'CNY', sector: '软件与云',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-28', basis: 'ytd', quarterOfYear: 3,
    // 9M - 6M = Q3 standalone! Current: 460 - 290 = 170M; PrevYear: 390 - 250 = 140M
    ytdCapexCurrM: 460, ytdCapexPrevQuarterM: 290,
    ytdCapexPrevYearCurrM: 390, ytdCapexPrevYearPrevQuarterM: 250,
    ytdRevCurrM: 4480, ytdRevPrevQuarterM: 2890,
    ytdRevPrevYearCurrM: 3760, ytdRevPrevYearPrevQuarterM: 2430,
    ttmCapexM: 620, ttmRevM: 5980, note: 'A股三季报披露年初至今累计值，已自动换算单季度',
  },

  // ---- 半导体 (8 stocks: includes YTD conversion + 1 zero-prior-year non-comparable stock!) ----
  {
    symbol: 'NVDA', name: '英伟达', market: 'US', currency: 'USD', sector: '半导体',
    reportPeriod: '2026Q3', disclosedAt: '2026-11-19', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 1240, capexPrevYearM: 810, revCurrM: 49200, revPrevYearM: 35100,
    ttmCapexM: 4120, ttmRevM: 178600, note: '轻资产设计模式，营收增速显著高于资本开支',
  },
  {
    symbol: 'TSM', name: '台积电', market: 'US', currency: 'USD', sector: '半导体',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-16', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 9400, capexPrevYearM: 6400, revCurrM: 30200, revPrevYearM: 23500,
    ttmCapexM: 35600, ttmRevM: 112400, note: 'N2先进制程与CoWoS扩产提速',
  },
  {
    symbol: 'AVGO', name: '博通', market: 'US', currency: 'USD', sector: '半导体',
    reportPeriod: '2026Q3', disclosedAt: '2026-12-04', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 195, capexPrevYearM: 160, revCurrM: 15800, revPrevYearM: 13100,
    ttmCapexM: 710, ttmRevM: 59400,
  },
  {
    symbol: 'ARM', name: 'Arm Holdings', market: 'US', currency: 'USD', sector: '半导体',
    reportPeriod: '2026Q3', disclosedAt: '2026-11-05', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 62, capexPrevYearM: 50, revCurrM: 1090, revPrevYearM: 844,
    ttmCapexM: 215, ttmRevM: 4210,
  },
  {
    symbol: 'INTC', name: '英特尔', market: 'US', currency: 'USD', sector: '半导体',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-29', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 4100, capexPrevYearM: 6400, revCurrM: 12900, revPrevYearM: 13300,
    ttmCapexM: 19800, ttmRevM: 51800, note: '严控晶圆厂资本开支以修复自由现金流',
  },
  {
    symbol: '688041.SH', name: '海光信息', market: 'CN', currency: 'CNY', sector: '半导体',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-26', basis: 'ytd', quarterOfYear: 3,
    // Q3 = 9M - 6M: CapEx 920 - 580 = 340M vs 640 - 410 = 230M
    ytdCapexCurrM: 920, ytdCapexPrevQuarterM: 580,
    ytdCapexPrevYearCurrM: 640, ytdCapexPrevYearPrevQuarterM: 410,
    ytdRevCurrM: 8420, ytdRevPrevQuarterM: 5300,
    ytdRevPrevYearCurrM: 6140, ytdRevPrevYearPrevQuarterM: 3820,
    ttmCapexM: 1180, ttmRevM: 11400, note: '三季报年初至今累计值换算单季度',
  },
  {
    symbol: '688981.SH', name: '中芯国际', market: 'CN', currency: 'CNY', sector: '半导体',
    reportPeriod: '2026Q3', disclosedAt: '2026-11-08', basis: 'ytd', quarterOfYear: 3,
    // Q3 = 9M - 6M: CapEx 39600 - 27100 = 12500M vs 43800 - 29400 = 14400M (pullback!)
    ytdCapexCurrM: 39600, ytdCapexPrevQuarterM: 27100,
    ytdCapexPrevYearCurrM: 43800, ytdCapexPrevYearPrevQuarterM: 29400,
    ytdRevCurrM: 47200, ytdRevPrevQuarterM: 30400,
    ytdRevPrevYearCurrM: 41900, ytdRevPrevYearPrevQuarterM: 27000,
    ttmCapexM: 53200, ttmRevM: 62800, note: '三季报年初至今累计值换算单季度；扩产节奏趋稳',
  },
  {
    symbol: '688256.SH', name: '寒武纪', market: 'CN', currency: 'CNY', sector: '半导体',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-30', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 185, capexPrevYearM: 0, revCurrM: 1240, revPrevYearM: 120,
    ttmCapexM: 420, ttmRevM: 3680, note: '去年同期资本开支为零，明细保留增减金额，同比增速标记「不可比」',
  },

  // ---- 半导体设备 ----
  {
    symbol: 'ASML', name: '阿斯麦', market: 'US', currency: 'USD', sector: '半导体设备',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-15', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 540, capexPrevYearM: 465, revCurrM: 8820, revPrevYearM: 8040,
    ttmCapexM: 2140, ttmRevM: 34200,
  },
  {
    symbol: '002371.SZ', name: '北方华创', market: 'CN', currency: 'CNY', sector: '半导体设备',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-29', basis: 'ytd', quarterOfYear: 3,
    ytdCapexCurrM: 2450, ytdCapexPrevQuarterM: 1560,
    ytdCapexPrevYearCurrM: 1920, ytdCapexPrevYearPrevQuarterM: 1210,
    ytdRevCurrM: 25600, ytdRevPrevQuarterM: 15900,
    ytdRevPrevYearCurrM: 20350, ytdRevPrevYearPrevQuarterM: 12650,
    ttmCapexM: 3180, ttmRevM: 33400, note: '三季报年初至今累计值换算单季度',
  },

  // ---- 半导体存储 ----
  {
    symbol: 'MU', name: '美光科技', market: 'US', currency: 'USD', sector: '半导体存储',
    reportPeriod: '2026Q3', disclosedAt: '2026-09-25', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 3250, capexPrevYearM: 2450, revCurrM: 8950, revPrevYearM: 7750,
    ttmCapexM: 11800, ttmRevM: 34200, note: 'HBM3E/HBM4封装与前道产能投入增加',
  },

  // ---- 光模块 ----
  {
    symbol: '300308.SZ', name: '中际旭创', market: 'CN', currency: 'CNY', sector: '光模块',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-24', basis: 'ytd', quarterOfYear: 3,
    ytdCapexCurrM: 2680, ytdCapexPrevQuarterM: 1720,
    ytdCapexPrevYearCurrM: 1620, ytdCapexPrevYearPrevQuarterM: 1020,
    ytdRevCurrM: 24100, ytdRevPrevQuarterM: 14900,
    ytdRevPrevYearCurrM: 17310, ytdRevPrevYearPrevQuarterM: 10790,
    ttmCapexM: 3420, ttmRevM: 32100, note: '800G/1.6T光模块产线扩张（YTD换算单季）',
  },

  // ---- 创新药 ----
  {
    symbol: 'LLY', name: '礼来', market: 'US', currency: 'USD', sector: '创新药',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-30', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 2050, capexPrevYearM: 1420, revCurrM: 14200, revPrevYearM: 11440,
    ttmCapexM: 7450, ttmRevM: 52800, note: 'GLP-1原料药与灌装基地持续扩容',
  },
  {
    symbol: '600276.SH', name: '恒瑞医药', market: 'CN', currency: 'CNY', sector: '创新药',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-25', basis: 'ytd', quarterOfYear: 3,
    ytdCapexCurrM: 1210, ytdCapexPrevQuarterM: 790,
    ytdCapexPrevYearCurrM: 1380, ytdCapexPrevYearPrevQuarterM: 900,
    ytdRevCurrM: 22400, ytdRevPrevQuarterM: 14600,
    ytdRevPrevYearCurrM: 20190, ytdRevPrevYearPrevQuarterM: 13200,
    ttmCapexM: 1620, ttmRevM: 29800, note: '资本开支收敛（YTD换算单季）',
  },

  // ---- 动力与储能电池 (CapEx discipline / pullback) ----
  {
    symbol: '300750.SZ', name: '宁德时代', market: 'CN', currency: 'CNY', sector: '动力与储能电池',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-21', basis: 'ytd', quarterOfYear: 3,
    ytdCapexCurrM: 19800, ytdCapexPrevQuarterM: 13400,
    ytdCapexPrevYearCurrM: 25600, ytdCapexPrevYearPrevQuarterM: 17100,
    ytdRevCurrM: 289400, ytdRevPrevQuarterM: 186000,
    ytdRevPrevYearCurrM: 259000, ytdRevPrevYearPrevQuarterM: 166700,
    ttmCapexM: 27400, ttmRevM: 388200, note: '国内产能收缩、聚焦海外与储能高回报项目（YTD换算单季）',
  },

  // ---- 光伏新能源 (deep CapEx cut) ----
  {
    symbol: '601012.SH', name: '隆基绿能', market: 'CN', currency: 'CNY', sector: '光伏新能源',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-30', basis: 'ytd', quarterOfYear: 3,
    ytdCapexCurrM: 2850, ytdCapexPrevQuarterM: 2050,
    ytdCapexPrevYearCurrM: 5400, ytdCapexPrevYearPrevQuarterM: 3750,
    ytdRevCurrM: 51200, ytdRevPrevQuarterM: 34200,
    ytdRevPrevYearCurrM: 58590, ytdRevPrevYearPrevQuarterM: 38530,
    ttmCapexM: 4120, ttmRevM: 69400, note: '供给过剩出清，大幅削减新增扩产开支（YTD换算单季）',
  },

  // ---- CXO研发外包 ----
  {
    symbol: '603259.SH', name: '药明康德', market: 'CN', currency: 'CNY', sector: 'CXO研发外包',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-28', basis: 'ytd', quarterOfYear: 3,
    ytdCapexCurrM: 2540, ytdCapexPrevQuarterM: 1710,
    ytdCapexPrevYearCurrM: 3120, ytdCapexPrevYearPrevQuarterM: 2040,
    ytdRevCurrM: 29800, ytdRevPrevQuarterM: 19200,
    ytdRevPrevYearCurrM: 27700, ytdRevPrevYearPrevQuarterM: 17240,
    ttmCapexM: 3480, ttmRevM: 39900, note: '资本开支强度下行，自由现金流改善',
  },

  // ---- 消费服务 ----
  {
    symbol: 'BKNG', name: 'Booking', market: 'US', currency: 'USD', sector: '消费服务',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-30', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 132, capexPrevYearM: 120, revCurrM: 8620, revPrevYearM: 7990,
    ttmCapexM: 470, ttmRevM: 25100,
  },
  {
    symbol: 'NFLX', name: '奈飞', market: 'US', currency: 'USD', sector: '消费服务',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-17', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 145, capexPrevYearM: 128, revCurrM: 11250, revPrevYearM: 9825,
    ttmCapexM: 520, ttmRevM: 42800,
  },

  // ---- 必选消费 ----
  {
    symbol: 'COST', name: '开市客', market: 'US', currency: 'USD', sector: '必选消费',
    reportPeriod: '2026Q3', disclosedAt: '2026-09-26', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 1420, capexPrevYearM: 1280, revCurrM: 66800, revPrevYearM: 62150,
    ttmCapexM: 5350, ttmRevM: 268400,
  },

  // ---- 新能源汽车 ----
  {
    symbol: '002594.SZ', name: '比亚迪', market: 'CN', currency: 'CNY', sector: '新能源汽车',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-30', basis: 'ytd', quarterOfYear: 3,
    ytdCapexCurrM: 72400, ytdCapexPrevQuarterM: 46800,
    ytdCapexPrevYearCurrM: 68100, ytdCapexPrevYearPrevQuarterM: 44600,
    ytdRevCurrM: 598000, ytdRevPrevQuarterM: 375000,
    ytdRevPrevYearCurrM: 502250, ytdRevPrevYearPrevQuarterM: 301130,
    ttmCapexM: 96800, ttmRevM: 814000, note: '海外工厂与智驾研发产线投入（YTD换算单季）',
  },

  // ---- 白酒消费 ----
  {
    symbol: '600519.SH', name: '贵州茅台', market: 'CN', currency: 'CNY', sector: '白酒消费',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-25', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 1120, capexPrevYearM: 1280, revCurrM: 41800, revPrevYearM: 39670,
    ttmCapexM: 4420, ttmRevM: 174200,
  },
  {
    symbol: '000858.SZ', name: '五粮液', market: 'CN', currency: 'CNY', sector: '白酒消费',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-29', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 640, capexPrevYearM: 760, revCurrM: 18400, revPrevYearM: 17270,
    ttmCapexM: 2560, ttmRevM: 88900,
  },

  // ---- 公用事业 ----
  {
    symbol: '600900.SH', name: '长江电力', market: 'CN', currency: 'CNY', sector: '公用事业',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-29', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 2150, capexPrevYearM: 2480, revCurrM: 32900, revPrevYearM: 31520,
    ttmCapexM: 8620, ttmRevM: 87400,
  },

  // ---- 消费电子与互连 ----
  {
    symbol: '002475.SZ', name: '立讯精密', market: 'CN', currency: 'CNY', sector: '消费电子与互连',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-26', basis: 'ytd', quarterOfYear: 3,
    ytdCapexCurrM: 9400, ytdCapexPrevQuarterM: 6100,
    ytdCapexPrevYearCurrM: 7850, ytdCapexPrevYearPrevQuarterM: 5050,
    ytdRevCurrM: 198600, ytdRevPrevQuarterM: 121000,
    ytdRevPrevYearCurrM: 177180, ytdRevPrevYearPrevQuarterM: 103600,
    ttmCapexM: 12150, ttmRevM: 274200,
  },

  // ---- 有色金属 ----
  {
    symbol: '601899.SH', name: '紫金矿业', market: 'CN', currency: 'CNY', sector: '有色金属',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-22', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 6950, capexPrevYearM: 6180, revCurrM: 84200, revPrevYearM: 79980,
    ttmCapexM: 26800, ttmRevM: 318600,
  },

  // ---- 工业自动化 ----
  {
    symbol: '300124.SZ', name: '汇川技术', market: 'CN', currency: 'CNY', sector: '工业自动化',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-28', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 620, capexPrevYearM: 740, revCurrM: 10850, revPrevYearM: 9210,
    ttmCapexM: 2480, ttmRevM: 40200,
  },

  // ---- 家电消费 ----
  {
    symbol: '000333.SZ', name: '美的集团', market: 'CN', currency: 'CNY', sector: '家电消费',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-30', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 1780, capexPrevYearM: 1620, revCurrM: 106400, revPrevYearM: 101700,
    ttmCapexM: 6840, ttmRevM: 418600,
  },

  // ---- 软件与EDA ----
  {
    symbol: 'SNPS', name: '新思科技', market: 'US', currency: 'USD', sector: '软件与EDA',
    reportPeriod: '2026Q3', disclosedAt: '2026-12-03', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 112, capexPrevYearM: 96, revCurrM: 1840, revPrevYearM: 1595,
    ttmCapexM: 415, ttmRevM: 6820,
  },

  // ---- 金融 ----
  {
    symbol: 'BRK.B', name: '伯克希尔', market: 'US', currency: 'USD', sector: '综合金融',
    reportPeriod: '2026Q3', disclosedAt: '2026-11-02', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 5120, capexPrevYearM: 4680, revCurrM: 97400, revPrevYearM: 92990,
    ttmCapexM: 19400, ttmRevM: 379200,
  },
  {
    symbol: '600036.SH', name: '招商银行', market: 'CN', currency: 'CNY', sector: '银行',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-29', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 1480, capexPrevYearM: 1620, revCurrM: 81400, revPrevYearM: 79600,
    ttmCapexM: 5840, ttmRevM: 332800,
  },
  {
    symbol: '300059.SZ', name: '东方财富', market: 'CN', currency: 'CNY', sector: '非银金融科技',
    reportPeriod: '2026Q3', disclosedAt: '2026-10-25', basis: 'standalone', quarterOfYear: 3,
    capexCurrM: 210, capexPrevYearM: 175, revCurrM: 3120, revPrevYearM: 2360,
    ttmCapexM: 740, ttmRevM: 10940,
  },
];
