import assert from 'node:assert/strict';
import test from 'node:test';
import { INSTITUTIONAL_FLOW_RECORDS } from '../data/mockPulse';
import { FLOW_INSIDER_RECORDS } from '../data/mockFlowInsider';
import {
  build13FSankeyModel,
  buildInsiderSankeyModel,
  layoutSankey3Col,
  normalizePrimaryRole,
  split13FRecordByThemes,
  USD_CNY_RATE,
} from './flowSankey';

test('13F ratio inversion: Atlas ($10M/$1B = 1%) > Beacon ($5M/$100M = 5%) flips across metric modes while locking node order', () => {
  const pair = INSTITUTIONAL_FLOW_RECORDS.filter(
    (r) => r.institution === 'Atlas 长线私募' || r.institution === 'Beacon 精选基金',
  );
  assert.equal(pair.length, 2);

  const amtModel = build13FSankeyModel(pair, { metricMode: 'amount' });
  const ratioModel = build13FSankeyModel(pair, {
    metricMode: 'ratio',
    lockedColumnOrder: amtModel.columnOrder,
  });

  const amtAtlas = amtModel.links.find((l) => l.colFrom === 0 && l.sourceId.includes('Atlas'))!;
  const amtBeacon = amtModel.links.find((l) => l.colFrom === 0 && l.sourceId.includes('Beacon'))!;
  assert.equal(amtAtlas.value, 10);
  assert.equal(amtBeacon.value, 5);
  assert.ok(amtAtlas.value > amtBeacon.value, 'In amount mode Atlas must be thicker than Beacon');

  const ratioAtlas = ratioModel.links.find((l) => l.colFrom === 0 && l.sourceId.includes('Atlas'))!;
  const ratioBeacon = ratioModel.links.find((l) => l.colFrom === 0 && l.sourceId.includes('Beacon'))!;
  assert.ok(Math.abs(ratioAtlas.value - 1) < 1e-6);
  assert.ok(Math.abs(ratioBeacon.value - 5) < 1e-6);
  assert.ok(ratioBeacon.value > ratioAtlas.value, 'In ratio mode Beacon must be thicker than Atlas');

  // Verify exact node vertical order is locked across switch
  assert.deepEqual(ratioModel.columnOrder, amtModel.columnOrder);

  // Verify layout ribbon thickness actually flips
  const amtLayout = layoutSankey3Col(amtModel, 900, 360);
  const ratioLayout = layoutSankey3Col(ratioModel, 900, 360);
  const laA = amtLayout.links.find((l) => l.colFrom === 0 && l.sourceId.includes('Atlas'))!;
  const laB = amtLayout.links.find((l) => l.colFrom === 0 && l.sourceId.includes('Beacon'))!;
  const lrA = ratioLayout.links.find((l) => l.colFrom === 0 && l.sourceId.includes('Atlas'))!;
  const lrB = ratioLayout.links.find((l) => l.colFrom === 0 && l.sourceId.includes('Beacon'))!;
  assert.ok(laA.thickness > laB.thickness, 'Amount layout: Atlas ribbon > Beacon ribbon');
  assert.ok(lrB.thickness > lrA.thickness, 'Ratio layout: Beacon ribbon > Atlas ribbon');
});

test('13F ratio denominator stays full prior portfolio even when filtering by theme', () => {
  const full = build13FSankeyModel(INSTITUTIONAL_FLOW_RECORDS, { metricMode: 'ratio' });
  const filtered = build13FSankeyModel(INSTITUTIONAL_FLOW_RECORDS, {
    metricMode: 'ratio',
    themeFilter: 'AI算力基建',
  });

  // Atlas only holds TSM under AI算力基建; denominator must remain $1,000M (1%)
  const atlasFull = full.links.find((l) => l.colFrom === 0 && l.sourceId.includes('Atlas'))!;
  const atlasFilt = filtered.links.find((l) => l.colFrom === 0 && l.sourceId.includes('Atlas'))!;
  assert.ok(Math.abs(atlasFull.value - 1) < 1e-6);
  assert.ok(Math.abs(atlasFilt.value - 1) < 1e-6);

  // Coatue holds NVDA across 2 themes (0.7 / 0.3) + TSM + 300308.SZ under AI算力基建.
  // Its ratio on AI算力基建 must still divide by Coatue's full $18,200M prior portfolio!
  const expectedCoatueAiM = 420 * 0.7 + 310 + 185;
  const expectedCoatuePct = (expectedCoatueAiM / 18200) * 100;
  const coatueFilt = filtered.links.find(
    (l) => l.colFrom === 0 && l.sourceId.includes('Coatue') && l.targetId.includes('AI算力基建'),
  )!;
  assert.ok(Math.abs(coatueFilt.value - expectedCoatuePct) < 1e-6);
});

test('13F multi-theme stocks split without double-counting', () => {
  const nvdaRec = INSTITUTIONAL_FLOW_RECORDS.find((r) => r.id === '13f-coatue-nvda')!;
  const parts = split13FRecordByThemes(nvdaRec);
  assert.equal(parts.length, 2);
  const sumM = parts.reduce((acc, p) => acc + p.estChangeM, 0);
  const sumW = parts.reduce((acc, p) => acc + p.weight, 0);
  assert.ok(Math.abs(sumM - nvdaRec.estChangeM) < 1e-6);
  assert.ok(Math.abs(sumW - 1) < 1e-6);
});

test('13F missing comparable prior report is marked missing and never fabricated as new/exit', () => {
  const model = build13FSankeyModel(INSTITUTIONAL_FLOW_RECORDS, { metricMode: 'amount' });
  const novaLink = model.links.find((l) => l.sourceId.includes('Nova'));
  assert.ok(novaLink, 'Nova link must remain visible as missing-report marker');
  assert.equal(novaLink.direction, 'missing');
  assert.equal(novaLink.value, 0);
  assert.ok(novaLink.tooltipLines.some((tl) => tl.value.includes('缺少可比报告')));
});

test('13F dual-direction path renders two separate inflow/outflow bands with net in tooltip', () => {
  const model = build13FSankeyModel(INSTITUTIONAL_FLOW_RECORDS, { metricMode: 'amount' });
  const nvdaIn = model.links.find(
    (l) => l.colFrom === 1 && l.sourceId.includes('AI算力基建') && l.targetId === 'stock:NVDA' && l.direction === 'inflow',
  );
  const nvdaOut = model.links.find(
    (l) => l.colFrom === 1 && l.sourceId.includes('AI算力基建') && l.targetId === 'stock:NVDA' && l.direction === 'outflow',
  );
  assert.ok(nvdaIn && nvdaOut, 'AI算力基建 -> NVDA must have two separate inflow and outflow ribbons');
  assert.equal(nvdaIn.hasDualBand, true);
  assert.equal(nvdaOut.hasDualBand, true);
  assert.ok(nvdaIn.tooltipLines.some((tl) => tl.label === '同路径净额'));
});

test('Insider primary role deduplication picks single highest-priority role', () => {
  assert.equal(normalizePrimaryRole('CEO / 董事'), 'CEO');
  assert.equal(normalizePrimaryRole('CFO / 财务总监'), 'CFO');
  assert.equal(normalizePrimaryRole('董事长 / 董事'), '董事');
  assert.equal(normalizePrimaryRole('独立董事'), '董事');
  assert.equal(normalizePrimaryRole('VP / 其他高管'), '其他高管');
});

test('Insider default view excludes non-active events; INTC inversion flips CEO vs CFO thickness cleanly', () => {
  const amtModel = buildInsiderSankeyModel(FLOW_INSIDER_RECORDS, {
    metricMode: 'amount',
    stockFilter: 'INTC',
    includeNonActive: false,
  });
  const sharesModel = buildInsiderSankeyModel(FLOW_INSIDER_RECORDS, {
    metricMode: 'shares',
    stockFilter: 'INTC',
    includeNonActive: false,
    lockedColumnOrder: amtModel.columnOrder,
  });

  // Non-active grant must be excluded by default
  assert.ok(
    !amtModel.links.some((l) => l.tooltipLines.some((tl) => tl.value.includes('股权授予'))),
    'Default insider view must exclude 股权授予',
  );

  // Node order locked across toggle
  assert.deepEqual(sharesModel.columnOrder, amtModel.columnOrder);

  // CEO ($200K / 8,000 sh) vs CFO ($155K / 10,000 sh)
  const amtCeo = amtModel.links.find((l) => l.colFrom === 0 && l.sourceId === 'role:CEO' && l.direction === 'inflow')!;
  const amtCfo = amtModel.links.find((l) => l.colFrom === 0 && l.sourceId === 'role:CFO' && l.direction === 'inflow')!;
  assert.equal(amtCeo.value, 200000);
  assert.equal(amtCfo.value, 155000);
  assert.ok(amtCeo.value > amtCfo.value);

  const shCeo = sharesModel.links.find((l) => l.colFrom === 0 && l.sourceId === 'role:CEO' && l.direction === 'inflow')!;
  const shCfo = sharesModel.links.find((l) => l.colFrom === 0 && l.sourceId === 'role:CFO' && l.direction === 'inflow')!;
  assert.equal(shCeo.value, 8000);
  assert.equal(shCfo.value, 10000);
  assert.ok(shCfo.value > shCeo.value);

  // Role share % of same-direction trades on INTC: 8000 / 18000 = 44.4%
  const pctLine = shCeo.tooltipLines.find((tl) => tl.label === '同方向占比');
  assert.ok(pctLine && pctLine.value.includes('44.4%'), `Expected 44.4% in tooltip, got: ${pctLine?.value}`);

  // Also check active sell exists simultaneously (red + green together)
  assert.ok(amtModel.links.some((l) => l.direction === 'outflow'));

  // Verify layout ribbon heights flip cleanly
  const amtLayout = layoutSankey3Col(amtModel, 800, 320);
  const shLayout = layoutSankey3Col(sharesModel, 800, 320);
  const laCeo = amtLayout.links.find((l) => l.colFrom === 0 && l.sourceId === 'role:CEO' && l.direction === 'inflow')!;
  const laCfo = amtLayout.links.find((l) => l.colFrom === 0 && l.sourceId === 'role:CFO' && l.direction === 'inflow')!;
  const lsCeo = shLayout.links.find((l) => l.colFrom === 0 && l.sourceId === 'role:CEO' && l.direction === 'inflow')!;
  const lsCfo = shLayout.links.find((l) => l.colFrom === 0 && l.sourceId === 'role:CFO' && l.direction === 'inflow')!;
  assert.ok(laCeo.thickness > laCfo.thickness, 'Amount layout: CEO ribbon > CFO ribbon');
  assert.ok(lsCfo.thickness > lsCeo.thickness, 'Shares layout: CFO ribbon > CEO ribbon');
});

test('Insider same-person dual direction (MSFT Sarah M.) draws two separate parallel ribbons with net in tooltip', () => {
  const model = buildInsiderSankeyModel(FLOW_INSIDER_RECORDS, {
    metricMode: 'amount',
    stockFilter: 'MSFT',
    includeNonActive: false,
  });
  const buy = model.links.find((l) => l.colFrom === 1 && l.sourceId.includes('Sarah M.') && l.direction === 'inflow');
  const sell = model.links.find((l) => l.colFrom === 1 && l.sourceId.includes('Sarah M.') && l.direction === 'outflow');
  assert.ok(buy && sell, 'Sarah M. -> MSFT must draw two separate ribbons');
  assert.equal(buy.hasDualBand, true);
  assert.equal(sell.hasDualBand, true);
  assert.ok(buy.tooltipLines.some((tl) => tl.label === '同路径净额'));
});

test('Insider missing price is marked 数据缺失 in amount view and keeps full shares in shares view; CNY converted at 7.2', () => {
  const nvdaAmt = buildInsiderSankeyModel(FLOW_INSIDER_RECORDS, {
    metricMode: 'amount',
    stockFilter: 'NVDA',
    includeNonActive: false,
  });
  const nvdaSh = buildInsiderSankeyModel(FLOW_INSIDER_RECORDS, {
    metricMode: 'shares',
    stockFilter: 'NVDA',
    includeNonActive: false,
  });

  const chrisAmt = nvdaAmt.links.find((l) => l.colFrom === 1 && l.sourceId.includes('Chris M.'))!;
  assert.equal(chrisAmt.direction, 'missing');
  assert.ok(chrisAmt.tooltipLines.some((tl) => tl.value === '数据缺失'));

  const chrisSh = nvdaSh.links.find((l) => l.colFrom === 1 && l.sourceId.includes('Chris M.'))!;
  assert.equal(chrisSh.direction, 'inflow');
  assert.equal(chrisSh.value, 5000);

  // Check cross-currency FX conversion (USD/CNY = 7.2) on 300308.SZ
  const cnAmt = buildInsiderSankeyModel(FLOW_INSIDER_RECORDS, {
    metricMode: 'amount',
    stockFilter: '300308.SZ',
    includeNonActive: false,
  });
  const buy300308 = cnAmt.links.find((l) => l.colFrom === 1 && l.direction === 'inflow')!;
  assert.ok(Math.abs(buy300308.value - 3160000 / USD_CNY_RATE) < 1e-2);
  assert.ok(buy300308.tooltipLines.some((tl) => tl.label === '原币金额' && tl.value.includes('¥')));
});
