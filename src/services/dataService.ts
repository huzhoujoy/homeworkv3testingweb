import { ALL_EVENTS, ALL_INSIDER_TRANSACTIONS, MOCK_STOCKS } from '../data/mockStocks';
import { MOCK_MARKET_REGIME } from '../data/mockMarket';
import {
  ASSET_ALLOCATION_SUMMARY,
  CORR_LABELS,
  DEFAULT_CONSTRAINTS,
  MOCK_PORTFOLIO_ALERTS,
  MOCK_PORTFOLIO_HOLDINGS,
  PORTFOLIO_RISK_FACTORS,
  PORTFOLIO_TOTAL_VALUE_USD,
  getCorrelationMatrixByWindow,
} from '../data/mockPortfolio';
import type {
  EventItem,
  InsiderTransaction,
  MarketRegimeData,
  MarketType,
  PortfolioAlert,
  PortfolioHolding,
  StockRecord,
  TimeWindow,
} from '../types/investment';
import { filterByMarket } from '../utils/calculations';

/**
 * Replaceable data interface layer for HomeworkV2.
 * Swap mock implementations with real backend REST/GraphQL endpoints when ready.
 */
export const dataService = {
  dataSourceMode: 'MOCK' as 'MOCK' | 'LIVE',
  lastSyncDate: '2026-12-30',
  lastSyncTime: '06:00 CST',

  getStocks(market: MarketType = 'ALL'): StockRecord[] {
    return filterByMarket(MOCK_STOCKS, market);
  },

  getStockBySymbol(symbol: string): StockRecord | undefined {
    return MOCK_STOCKS.find((s) => s.symbol === symbol);
  },

  getEvents(market: MarketType = 'ALL'): EventItem[] {
    return filterByMarket(ALL_EVENTS, market);
  },

  getInsiderTransactions(market: MarketType = 'ALL'): InsiderTransaction[] {
    return filterByMarket(ALL_INSIDER_TRANSACTIONS, market);
  },

  getMarketRegime(): MarketRegimeData {
    return MOCK_MARKET_REGIME;
  },

  getPortfolioHoldings(market: MarketType = 'ALL'): PortfolioHolding[] {
    return filterByMarket(MOCK_PORTFOLIO_HOLDINGS, market);
  },

  getPortfolioSummary() {
    return {
      totalEquityUSD: PORTFOLIO_TOTAL_VALUE_USD,
      constraints: DEFAULT_CONSTRAINTS,
      allocation: ASSET_ALLOCATION_SUMMARY,
      riskFactors: PORTFOLIO_RISK_FACTORS,
      corrLabels: CORR_LABELS,
    };
  },

  getCorrelationMatrix(window: TimeWindow): number[][] {
    return getCorrelationMatrixByWindow(window);
  },

  getPortfolioAlerts(market: MarketType = 'ALL'): PortfolioAlert[] {
    return filterByMarket(MOCK_PORTFOLIO_ALERTS, market);
  },
};
