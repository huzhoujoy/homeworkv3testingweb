import type { StockMarket } from '../types/investment';

export type InsiderEventKind =
  | '主动买入'
  | '主动卖出'
  | '股权授予'
  | '期权行权'
  | '赠与'
  | '代扣税'
  | '10b5-1计划'
  | '解禁';

export interface FlowInsiderRecord {
  id: string;
  symbol: string;
  stockName: string;
  market: StockMarket;
  currency: 'USD' | 'CNY';
  date: string;
  person: string;
  /** Raw disclosed role(s), may contain multiple roles separated by "/" */
  rawRole: string;
  eventKind: InsiderEventKind;
  /** Shares traded (positive magnitude). Null only if undisclosed. */
  shares: number | null;
  /** Disclosed transaction price in original currency. Null when price is missing. */
  unitPrice: number | null;
  /** Disclosed total transaction amount in original currency (takes precedence over unitPrice * shares). Null if undisclosed. */
  disclosedAmount: number | null;
  note?: string;
}

/**
 * Rich mock dataset for the 3-column Insider Transaction Sankey (身份 -> 交易人 -> 个股).
 *
 * Includes explicit acceptance-test cases:
 * 1. INTC single-stock inversion:
 *    - CEO (Pat G.): 8,000 shares, $200,000 ($25.00/sh) -> wider in 按金额
 *    - CFO (David Z.): 10,000 shares, $155,000 ($15.50/sh) -> wider in 按份额（股数）
 *    - Plus active sell (董事 Lip-Bu T., 6,000 shares, $132,000) -> red & green together
 * 2. MSFT dual-direction same-trader path:
 *    - 董事 Sarah M. has both an active buy AND an active sell -> two separate parallel ribbons
 * 3. Missing price record:
 *    - NVDA 其他高管 (Chris M.): 5,000 shares, unitPrice: null, disclosedAmount: null
 *      -> appears in 按份额（股数）, shown as 数据缺失 in 按金额
 * 4. Cross-market CNY records converted with repo FX rate USD/CNY = 7.2 (retaining original currency in tooltip).
 * 5. Non-active events (股权授予, 期权行权, 赠与, 代扣税, 10b5-1计划, 解禁) hidden by default active-only filter.
 */
export const FLOW_INSIDER_RECORDS: FlowInsiderRecord[] = [
  // ---- INTC (featured single-stock inversion & dual-direction demo) ----
  {
    id: 'ins-intc-ceo-buy',
    symbol: 'INTC',
    stockName: '英特尔',
    market: 'US',
    currency: 'USD',
    date: '2026-10-14',
    person: 'Pat G.',
    rawRole: 'CEO / 董事',
    eventKind: '主动买入',
    shares: 8000,
    unitPrice: 25.0,
    disclosedAmount: 200000,
    note: '公开市场主动买入（按金额口径高于 CFO，按股数口径低于 CFO）',
  },
  {
    id: 'ins-intc-cfo-buy',
    symbol: 'INTC',
    stockName: '英特尔',
    market: 'US',
    currency: 'USD',
    date: '2026-12-10',
    person: 'David Z.',
    rawRole: 'CFO',
    eventKind: '主动买入',
    shares: 10000,
    unitPrice: 15.5,
    disclosedAmount: 155000,
    note: '回调区间公开市场买入（股数高于 CEO，金额低于 CEO）',
  },
  {
    id: 'ins-intc-dir-sell',
    symbol: 'INTC',
    stockName: '英特尔',
    market: 'US',
    currency: 'USD',
    date: '2026-11-22',
    person: 'Lip-Bu T.',
    rawRole: '董事',
    eventKind: '主动卖出',
    shares: 6000,
    unitPrice: 22.0,
    disclosedAmount: 132000,
    note: '同标的同报告期主动减持，与买入形成独立红绿双流带',
  },
  {
    id: 'ins-intc-grant',
    symbol: 'INTC',
    stockName: '英特尔',
    market: 'US',
    currency: 'USD',
    date: '2026-11-01',
    person: 'David Z.',
    rawRole: 'CFO',
    eventKind: '股权授予',
    shares: 45000,
    unitPrice: 0,
    disclosedAmount: 0,
    note: 'RSU 常规股权授予，非主动买入',
  },

  // ---- NVDA (active buy/sell + missing price + non-active 10b5-1 & tax withholding) ----
  {
    id: 'ins-nvda-ceo-sell',
    symbol: 'NVDA',
    stockName: '英伟达',
    market: 'US',
    currency: 'USD',
    date: '2026-12-18',
    person: 'Jensen H.',
    rawRole: 'CEO / 总裁',
    eventKind: '主动卖出',
    shares: 3200,
    unitPrice: 139.0,
    disclosedAmount: 444800,
    note: '主动卖出部分个人持股',
  },
  {
    id: 'ins-nvda-dir-buy',
    symbol: 'NVDA',
    stockName: '英伟达',
    market: 'US',
    currency: 'USD',
    date: '2026-12-08',
    person: 'Harvey J.',
    rawRole: '独立董事',
    eventKind: '主动买入',
    shares: 1800,
    unitPrice: 136.5,
    disclosedAmount: null, // calculated from unitPrice * shares
    note: '按单价 × 股数估算金额',
  },
  {
    id: 'ins-nvda-vp-missing',
    symbol: 'NVDA',
    stockName: '英伟达',
    market: 'US',
    currency: 'USD',
    date: '2026-12-12',
    person: 'Chris M.',
    rawRole: 'VP / 其他高管',
    eventKind: '主动买入',
    shares: 5000,
    unitPrice: null,
    disclosedAmount: null,
    note: '披露未列示成交单价，按金额口径标记为数据缺失',
  },
  {
    id: 'ins-nvda-10b5',
    symbol: 'NVDA',
    stockName: '英伟达',
    market: 'US',
    currency: 'USD',
    date: '2026-11-18',
    person: 'Colette K.',
    rawRole: 'CFO',
    eventKind: '10b5-1计划',
    shares: 12000,
    unitPrice: 141.0,
    disclosedAmount: 1692000,
    note: '预设 10b5-1 交易计划减持',
  },
  {
    id: 'ins-nvda-tax',
    symbol: 'NVDA',
    stockName: '英伟达',
    market: 'US',
    currency: 'USD',
    date: '2026-11-25',
    person: 'Colette K.',
    rawRole: 'CFO',
    eventKind: '代扣税',
    shares: 4200,
    unitPrice: 138.0,
    disclosedAmount: 579600,
    note: 'RSU 归属代扣税自动卖出',
  },

  // ---- MSFT (same person dual-direction buy + sell on exact same path!) ----
  {
    id: 'ins-msft-dir-buy',
    symbol: 'MSFT',
    stockName: '微软',
    market: 'US',
    currency: 'USD',
    date: '2026-12-03',
    person: 'Sarah M.',
    rawRole: '董事',
    eventKind: '主动买入',
    shares: 900,
    unitPrice: 425.0,
    disclosedAmount: 382500,
    note: '同交易人同标的既有买入也有卖出，两条独立流带展示',
  },
  {
    id: 'ins-msft-dir-sell',
    symbol: 'MSFT',
    stockName: '微软',
    market: 'US',
    currency: 'USD',
    date: '2026-12-20',
    person: 'Sarah M.',
    rawRole: '董事',
    eventKind: '主动卖出',
    shares: 550,
    unitPrice: 432.0,
    disclosedAmount: 237600,
    note: '同交易人同标的区间再平衡减持',
  },
  {
    id: 'ins-msft-gift',
    symbol: 'MSFT',
    stockName: '微软',
    market: 'US',
    currency: 'USD',
    date: '2026-11-12',
    person: 'Satya N.',
    rawRole: 'CEO',
    eventKind: '赠与',
    shares: 15000,
    unitPrice: null,
    disclosedAmount: null,
    note: '慈善基金会股权赠与',
  },

  // ---- META (option exercise non-active + active sell) ----
  {
    id: 'ins-meta-ceo-sell',
    symbol: 'META',
    stockName: 'Meta',
    market: 'US',
    currency: 'USD',
    date: '2026-12-09',
    person: 'Mark Z.',
    rawRole: 'CEO / 董事长',
    eventKind: '主动卖出',
    shares: 1100,
    unitPrice: 596.0,
    disclosedAmount: 655600,
    note: '个人账户公开市场减持',
  },
  {
    id: 'ins-meta-cfo-opt',
    symbol: 'META',
    stockName: 'Meta',
    market: 'US',
    currency: 'USD',
    date: '2026-11-29',
    person: 'Susan L.',
    rawRole: 'CFO',
    eventKind: '期权行权',
    shares: 3500,
    unitPrice: 185.0,
    disclosedAmount: 647500,
    note: '到期期权行权，非二级市场主动增持',
  },

  // ---- A-share CNY records (normalized at USD/CNY = 7.2; tooltip keeps CNY original) ----
  {
    id: 'ins-300308-chair-buy',
    symbol: '300308.SZ',
    stockName: '中际旭创',
    market: 'CN',
    currency: 'CNY',
    date: '2026-12-16',
    person: '王伟',
    rawRole: '董事长 / 董事',
    eventKind: '主动买入',
    shares: 25000,
    unitPrice: 126.4,
    disclosedAmount: 3160000,
    note: 'A股高管竞价增持（原币 CNY，汇总按 7.2 折算 USD）',
  },
  {
    id: 'ins-300308-cfo-sell',
    symbol: '300308.SZ',
    stockName: '中际旭创',
    market: 'CN',
    currency: 'CNY',
    date: '2026-12-21',
    person: '王晓东',
    rawRole: 'CFO / 财务总监',
    eventKind: '主动卖出',
    shares: 12000,
    unitPrice: 130.0,
    disclosedAmount: 1560000,
    note: 'A股高管竞价减持（原币 CNY，汇总按 7.2 折算 USD）',
  },
  {
    id: 'ins-002475-vp-buy',
    symbol: '002475.SZ',
    stockName: '立讯精密',
    market: 'CN',
    currency: 'CNY',
    date: '2026-12-14',
    person: '王来胜',
    rawRole: '董事 / 副董事长',
    eventKind: '主动买入',
    shares: 45000,
    unitPrice: 40.8,
    disclosedAmount: 1836000,
    note: 'A股大宗/竞价增持（原币 CNY，汇总按 7.2 折算 USD）',
  },
  {
    id: 'ins-600519-exec-buy',
    symbol: '600519.SH',
    stockName: '贵州茅台',
    market: 'CN',
    currency: 'CNY',
    date: '2026-12-05',
    person: '陈华',
    rawRole: '其他高管 / 副总经理',
    eventKind: '主动买入',
    shares: 1500,
    unitPrice: 1510.0,
    disclosedAmount: 2265000,
    note: 'A股高管主动增持（原币 CNY，汇总按 7.2 折算 USD）',
  },
  {
    id: 'ins-688041-unlock',
    symbol: '688041.SH',
    stockName: '海光信息',
    market: 'CN',
    currency: 'CNY',
    date: '2026-12-28',
    person: '员工持股平台',
    rawRole: '其他高管',
    eventKind: '解禁',
    shares: 180000,
    unitPrice: 132.4,
    disclosedAmount: 23832000,
    note: '限售股解禁流通（非主动交易）',
  },
];
