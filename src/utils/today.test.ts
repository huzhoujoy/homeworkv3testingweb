import test from 'node:test';
import assert from 'node:assert/strict';
import { MOCK_TODAY_EVENTS, TODAY_AS_OF_ISO, TODAY_DEFAULT_LAST_VISIT_ISO } from '../data/mockToday';
import { MOCK_STOCKS } from '../data/mockStocks';
import {
  aggregateTodayEventsByCluster,
  buildTodayHoldingCards,
  buildTodaySectorGroups,
  buildTodayTopFive,
  countTodayByCategoryTab,
  filterEventsByCategoryTab,
  filterTodayEvents,
  getEventCategoryTab,
  getTodayFreshnessTier,
  groupEventsByInvestmentLogic,
} from './today';

const holdings = new Set(MOCK_STOCKS.filter((s) => s.currentWeightPct > 0).map((s) => s.symbol));

test('strict 24h rolling window excludes >24h events', () => {
  const res24 = filterTodayEvents(MOCK_TODAY_EVENTS, {
    window: '24h',
    lastVisitIso: TODAY_DEFAULT_LAST_VISIT_ISO,
    readIds: [],
    onlyNew: false,
    onlyUnread: false,
    onlyMajor: false,
    scope: 'ALL',
    direction: 'ALL',
    watchlist: [],
    holdingSymbols: holdings,
  });
  assert.ok(res24.every((e) => !e.id.startsWith('td-old-')));

  const res7d = filterTodayEvents(MOCK_TODAY_EVENTS, {
    window: '7d',
    lastVisitIso: TODAY_DEFAULT_LAST_VISIT_ISO,
    readIds: [],
    onlyNew: false,
    onlyUnread: false,
    onlyMajor: false,
    scope: 'ALL',
    direction: 'ALL',
    watchlist: [],
    holdingSymbols: holdings,
  });
  assert.ok(res7d.some((e) => e.id === 'td-old-solar-48h'));
  assert.ok(res7d.some((e) => e.id === 'td-old-msft-72h'));
});

test('since_last window returns only events newer than lastVisitIso', () => {
  const sinceLast = filterTodayEvents(MOCK_TODAY_EVENTS, {
    window: 'since_last',
    lastVisitIso: TODAY_DEFAULT_LAST_VISIT_ISO,
    readIds: [],
    onlyNew: false,
    onlyUnread: false,
    onlyMajor: false,
    scope: 'ALL',
    direction: 'ALL',
    watchlist: [],
    holdingSymbols: holdings,
  });
  const cutoff = Date.parse(TODAY_DEFAULT_LAST_VISIT_ISO);
  assert.ok(sinceLast.length > 0);
  assert.ok(sinceLast.every((e) => Date.parse(e.effectiveTimeIso) > cutoff));
});

test('cross-source aggregation merges cl-ai-capex into a single cluster without duplicate counting', () => {
  const res24 = filterTodayEvents(MOCK_TODAY_EVENTS, {
    window: '24h',
    lastVisitIso: TODAY_DEFAULT_LAST_VISIT_ISO,
    readIds: [],
    onlyNew: false,
    onlyUnread: false,
    onlyMajor: false,
    scope: 'ALL',
    direction: 'ALL',
    watchlist: [],
    holdingSymbols: holdings,
  });
  const agg = aggregateTodayEventsByCluster(res24, [], 'importance');
  const aiCluster = agg.find((c) => c.clusterId === 'cl-ai-capex');
  assert.ok(aiCluster);
  assert.equal(aiCluster.items.length, 5);
  assert.equal(aiCluster.independentSignalCount, 5);
  assert.ok(aiCluster.totalReposts >= 20);
  assert.equal(buildTodayTopFive(res24, []).length, 5);
});

test('empty13F toggle hides 13F disclosures rather than filling old quarters', () => {
  const empty = filterTodayEvents(MOCK_TODAY_EVENTS, {
    window: '24h',
    lastVisitIso: TODAY_DEFAULT_LAST_VISIT_ISO,
    readIds: [],
    onlyNew: false,
    onlyUnread: false,
    onlyMajor: false,
    scope: 'ALL',
    direction: 'ALL',
    watchlist: [],
    holdingSymbols: holdings,
    empty13F: true,
  });
  assert.equal(empty.filter((e) => e.sourceType === '13f').length, 0);
});

test('getTodayFreshnessTier classifies 0-15m, 15-60m, and >24h accurately', () => {
  const asOf = Date.parse(TODAY_AS_OF_ISO);
  assert.equal(getTodayFreshnessTier('2026-12-30T08:50:00Z', asOf), 'new_15m');
  assert.equal(getTodayFreshnessTier('2026-12-30T08:20:00Z', asOf), 'hot_1h');
  assert.equal(getTodayFreshnessTier('2026-12-30T07:00:00Z', asOf), 'fresh_4h');
  assert.equal(getTodayFreshnessTier('2026-12-28T09:00:00Z', asOf), 'expired');
});

test('buildTodayHoldingCards places logic-risk stocks ahead of routine updates', () => {
  const res24 = filterTodayEvents(MOCK_TODAY_EVENTS, {
    window: '24h',
    lastVisitIso: TODAY_DEFAULT_LAST_VISIT_ISO,
    readIds: [],
    onlyNew: false,
    onlyUnread: false,
    onlyMajor: false,
    scope: 'ALL',
    direction: 'ALL',
    watchlist: [],
    holdingSymbols: holdings,
  });
  const { active } = buildTodayHoldingCards(MOCK_STOCKS, res24, []);
  assert.ok(active.length > 0);
  for (let i = 1; i < active.length; i++) {
    assert.ok(active[i].priorityTier >= active[i - 1].priorityTier);
  }
});

test('6-tab categorization routes buyback to chips and keeps total consistent', () => {
  const res24 = filterTodayEvents(MOCK_TODAY_EVENTS, {
    window: '24h',
    lastVisitIso: TODAY_DEFAULT_LAST_VISIT_ISO,
    readIds: [],
    onlyNew: false,
    onlyUnread: false,
    onlyMajor: false,
    scope: 'ALL',
    direction: 'ALL',
    watchlist: [],
    holdingSymbols: holdings,
  });
  const counts = countTodayByCategoryTab(res24, []);
  const sumCats =
    counts.trade.total +
    counts.business.total +
    counts.expectation.total +
    counts.chips.total +
    counts.opinion.total;
  assert.equal(counts.all.total, sumCats);
  const bkng = res24.find((e) => e.id === 'td-fil-bkng-buyback');
  assert.ok(bkng);
  assert.equal(getEventCategoryTab(bkng), 'chips');
  assert.equal(filterEventsByCategoryTab(res24, 'opinion').length, counts.opinion.total);
});

test('buildTodaySectorGroups keeps every stock unique across the entire treemap', () => {
  const res24 = filterTodayEvents(MOCK_TODAY_EVENTS, {
    window: '24h',
    lastVisitIso: TODAY_DEFAULT_LAST_VISIT_ISO,
    readIds: [],
    onlyNew: false,
    onlyUnread: false,
    onlyMajor: false,
    scope: 'ALL',
    direction: 'ALL',
    watchlist: [],
    holdingSymbols: holdings,
  });
  const { groups } = buildTodaySectorGroups(res24, MOCK_STOCKS, []);
  const seen = new Set<string>();
  for (const g of groups) {
    for (const n of g.nodes) {
      assert.ok(!seen.has(n.symbol), `duplicate symbol ${n.symbol}`);
      seen.add(n.symbol);
    }
  }
  assert.ok(seen.size > 0);
});

test('groupEventsByInvestmentLogic buckets events into 4 logical groups', () => {
  const nvdaEvents = MOCK_TODAY_EVENTS.filter((e) => e.symbols.includes('NVDA'));
  const buckets = groupEventsByInvestmentLogic(nvdaEvents);
  assert.ok(buckets.growth.length >= 1);
  assert.ok(buckets.expectation.length >= 1);
  assert.ok(buckets.chips_sentiment.length >= 1);
});

