export type MerrillSeasonKey = 'recovery' | 'overheat' | 'stagflation' | 'recession';

export type BucketKey = '1' | '2' | '3' | '4';

export interface SolarTermMeta {
  index: number; // 0..23 starting from 立春
  name: string;
  season: MerrillSeasonKey;
  angleDeg: number; // clock angle in degrees: 0 = 12 o'clock (top), clockwise
  isMajor: boolean; // 四立 (立春/立夏/立秋/立冬) & 二分二至 (春分/夏至/秋分/冬至)
  kind: 'start' | 'equinox_solstice' | 'regular';
  approxDate: string;
  macroNote: string;
  styleTilt: string;
}

export interface MerrillSeasonMeta {
  key: MerrillSeasonKey;
  label: string; // e.g. 过热期(夏)
  shortLabel: string; // e.g. 过热
  chineseSeason: string; // 春/夏/秋/冬
  startAngleDeg: number; // clockwise from 12 o'clock
  endAngleDeg: number;
  midAngleDeg: number;
  bucketKey: BucketKey;
  assetOrder: string;
  summary: string;
}

export interface XBucketMeta {
  key: BucketKey;
  label: string;
  season: MerrillSeasonKey;
  shortDesc: string;
  styleHint: string;
}

/**
 * Clock orientation (clockwise from 12 o'clock = 0°):
 * - 复苏期(春): 270° → 360° (9:00 → 12:00, top-left), 立春 270°, 春分 315°
 * - 过热期(夏): 0° → 90° (12:00 → 3:00, top-right), 立夏 0°, 夏至 45°
 * - 滞胀期(秋): 90° → 180° (3:00 → 6:00, bottom-right), 立秋 90°, 秋分 135°
 * - 衰退期(冬): 180° → 270° (6:00 → 9:00, bottom-left), 立冬 180°, 冬至 225°
 */
export const MERRILL_SEASONS: MerrillSeasonMeta[] = [
  {
    key: 'recovery',
    label: '复苏期(春)',
    shortLabel: '复苏',
    chineseSeason: '春',
    startAngleDeg: 270,
    endAngleDeg: 360,
    midAngleDeg: 315,
    bucketKey: '1',
    assetOrder: '股票 > 债券 > 商品 > 现金',
    summary: '盈利预期企稳回升，通胀温和，风险偏好修复初期。',
  },
  {
    key: 'overheat',
    label: '过热期(夏)',
    shortLabel: '过热',
    chineseSeason: '夏',
    startAngleDeg: 0,
    endAngleDeg: 90,
    midAngleDeg: 45,
    bucketKey: '4',
    assetOrder: '商品 > 股票 > 现金 > 债券',
    summary: '需求与资本开支强劲，通胀与利率上行压力积聚，动量占优但需防拥挤。',
  },
  {
    key: 'stagflation',
    label: '滞胀期(秋)',
    shortLabel: '滞胀',
    chineseSeason: '秋',
    startAngleDeg: 90,
    endAngleDeg: 180,
    midAngleDeg: 135,
    bucketKey: '3',
    assetOrder: '现金 > 商品 > 债券 > 股票',
    summary: '增长边际放缓而成本与通胀粘性犹存，防守与现金流资产相对抗跌。',
  },
  {
    key: 'recession',
    label: '衰退期(冬)',
    shortLabel: '衰退',
    chineseSeason: '冬',
    startAngleDeg: 180,
    endAngleDeg: 270,
    midAngleDeg: 225,
    bucketKey: '2',
    assetOrder: '债券 > 现金 > 股票 > 商品',
    summary: '增长与盈利预期同步下修，通胀回落，长久期与高质量防御领先。',
  },
];

export const X_BUCKETS: XBucketMeta[] = [
  {
    key: '1',
    label: '桶 1',
    season: 'recovery',
    shortDesc: '早周期复苏',
    styleHint: '可选消费 · 早期科技 · 小盘修复',
  },
  {
    key: '2',
    label: '桶 2',
    season: 'recession',
    shortDesc: '防御/去杠杆',
    styleHint: '长债 · 必选消费 · 高股息',
  },
  {
    key: '3',
    label: '桶 3',
    season: 'stagflation',
    shortDesc: '滞胀/接棒候选',
    styleHint: '能源资源 · 公用事业 · 自由现金流',
  },
  {
    key: '4',
    label: '桶 4',
    season: 'overheat',
    shortDesc: '过热/动量主导',
    styleHint: '算力基建 · 工业周期 · 高景气成长',
  },
];

const RAW_SOLAR_TERMS: Omit<SolarTermMeta, 'index' | 'angleDeg' | 'isMajor' | 'kind'>[] = [
  // 春 · 复苏期 (270° → 345°)
  { name: '立春', season: 'recovery', approxDate: '02-04', macroNote: '春季开启，经济动能尝试脱离底部区间。', styleTilt: '关注早周期试探性修复' },
  { name: '雨水', season: 'recovery', approxDate: '02-19', macroNote: '流动性环境边际改善，信用利差开始收窄。', styleTilt: '优质成长与利率敏感资产' },
  { name: '惊蛰', season: 'recovery', approxDate: '03-05', macroNote: '盈利修正广度拐点渐现，交易量逐步放大。', styleTilt: '景气反转与订单弹性' },
  { name: '春分', season: 'recovery', approxDate: '03-20', macroNote: '复苏期中枢，增长与通胀均衡最有利于权益估值扩张。', styleTilt: '核心股票资产占优' },
  { name: '清明', season: 'recovery', approxDate: '04-04', macroNote: '财报季验证复苏成色，分化开始取代普涨。', styleTilt: 'EPS 兑现度高的龙头' },
  { name: '谷雨', season: 'recovery', approxDate: '04-20', macroNote: '复苏后段向扩产与补库过渡，上游价格出现弹性。', styleTilt: '中游制造与工业复苏' },
  // 夏 · 过热期 (0° → 75°)
  { name: '立夏', season: 'overheat', approxDate: '05-05', macroNote: '过热期开启，产能利用率提升，资本开支提速。', styleTilt: '算力/工业/资源共振' },
  { name: '小满', season: 'overheat', approxDate: '05-21', macroNote: '需求旺盛且盈利预测持续上修，风险情绪偏热。', styleTilt: '高 Beta 动量与成长龙头' },
  { name: '芒种', season: 'overheat', approxDate: '06-05', macroNote: '拥挤度抬升，长端利率对高估值边际敏感。', styleTilt: '业绩强兑现 + 控制追高' },
  { name: '夏至', season: 'overheat', approxDate: '06-21', macroNote: '过热期顶点，价格与预期剪刀差接近高位区间。', styleTilt: '留意桶 4 → 桶 3 接棒信号' },
  { name: '小暑', season: 'overheat', approxDate: '07-07', macroNote: '高基数效应显现，通胀粘性考验央行政策空间。', styleTilt: '资源品、实物资产对冲' },
  { name: '大暑', season: 'overheat', approxDate: '07-22', macroNote: '过热尾声，波动率抬头，资金开始寻找防御出口。', styleTilt: '逐步降低高杠杆弹性' },
  // 秋 · 滞胀期 (90° → 165°)
  { name: '立秋', season: 'stagflation', approxDate: '08-07', macroNote: '滞胀期开启，增长斜率放缓但成本压力尚未消退。', styleTilt: '现金流与定价权资产' },
  { name: '处暑', season: 'stagflation', approxDate: '08-23', macroNote: '盈利预期上修比率回落，市场对指引下修更敏感。', styleTilt: '能源、公用事业相对占优' },
  { name: '白露', season: 'stagflation', approxDate: '09-07', macroNote: '高估值板块承压，防御型红利开始吸引配置资金。', styleTilt: '低波动、高股息防御' },
  { name: '秋分', season: 'stagflation', approxDate: '09-23', macroNote: '滞胀期中枢，权益性价比偏弱，现金期权价值凸显。', styleTilt: '维持现金与短久期仓位' },
  { name: '寒露', season: 'stagflation', approxDate: '10-08', macroNote: '需求冷却向中上游传导，通胀预期开始松动。', styleTilt: '精选逆周期独立逻辑' },
  { name: '霜降', season: 'stagflation', approxDate: '10-23', macroNote: '滞胀向衰退过渡，债市吸引力渐显。', styleTilt: '观察利率拐点与债强股弱' },
  // 冬 · 衰退期 (180° → 255°)
  { name: '立冬', season: 'recession', approxDate: '11-07', macroNote: '衰退期开启，增长与盈利预测同步承压。', styleTilt: '长久期国债与必需消费' },
  { name: '小雪', season: 'recession', approxDate: '11-22', macroNote: '去库存加速，企业资本开支趋于保守。', styleTilt: '高现金储备龙头防御' },
  { name: '大雪', season: 'recession', approxDate: '12-07', macroNote: '政策托底预期升温，信用与流动性分层显著。', styleTilt: '回避高债务敏感标的' },
  { name: '冬至', season: 'recession', approxDate: '12-21', macroNote: '衰退极值附近，悲观预期充分定价，长线赔率累积。', styleTilt: '分批研究错杀高质量资产' },
  { name: '小寒', season: 'recession', approxDate: '01-05', macroNote: '通胀大幅回落，货币政策转向宽松预期增强。', styleTilt: '关注贴现率敏感优质成长' },
  { name: '大寒', season: 'recession', approxDate: '01-20', macroNote: '寒极生春，市场开始前瞻下一轮盈利见底复苏。', styleTilt: '准备向复苏桶 1 切换' },
];

const START_INDICES = new Set([0, 6, 12, 18]);
const EQUINOX_SOLSTICE_INDICES = new Set([3, 9, 15, 21]);

export const SOLAR_TERMS: SolarTermMeta[] = RAW_SOLAR_TERMS.map((item, index) => {
  const angleDeg = (270 + index * 15) % 360;
  const kind: SolarTermMeta['kind'] = START_INDICES.has(index)
    ? 'start'
    : EQUINOX_SOLSTICE_INDICES.has(index)
      ? 'equinox_solstice'
      : 'regular';
  return {
    ...item,
    index,
    angleDeg,
    kind,
    isMajor: kind !== 'regular',
  };
});

export function getSeasonMeta(key: MerrillSeasonKey): MerrillSeasonMeta {
  return MERRILL_SEASONS.find((s) => s.key === key) ?? MERRILL_SEASONS[0];
}

export function getSolarTermByName(name: string): SolarTermMeta {
  return SOLAR_TERMS.find((t) => t.name === name) ?? SOLAR_TERMS[6];
}

export function getBucketMeta(key: BucketKey): XBucketMeta {
  return X_BUCKETS.find((b) => b.key === key) ?? X_BUCKETS[0];
}

export function normalizeXRatios(ratios: Record<BucketKey, number>): Record<BucketKey, number> {
  const keys: BucketKey[] = ['1', '2', '3', '4'];
  const clamped = keys.reduce(
    (acc, k) => {
      const v = Number.isFinite(ratios[k]) ? Math.max(0, ratios[k]) : 0;
      acc[k] = v;
      return acc;
    },
    {} as Record<BucketKey, number>,
  );
  const total = keys.reduce((sum, k) => sum + clamped[k], 0);
  if (total <= 0) {
    return { '1': 0, '2': 0, '3': 0, '4': 0 };
  }
  return {
    '1': clamped['1'] / total,
    '2': clamped['2'] / total,
    '3': clamped['3'] / total,
    '4': clamped['4'] / total,
  };
}

/**
 * Compute clockwise sweep angle from 0° (12 o'clock top) to (x, y) coordinates.
 */
export function polarPoint(cx: number, cy: number, radius: number, angleDeg: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: Number((cx + radius * Math.cos(rad)).toFixed(3)),
    y: Number((cy + radius * Math.sin(rad)).toFixed(3)),
  };
}

/**
 * Describe a clockwise SVG arc path between startDeg and endDeg (handles wrap-around).
 */
export function describeArcPath(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number,
): string {
  const delta = ((endDeg - startDeg) % 360 + 360) % 360 || 360;
  const clampedEnd = delta >= 359.9 ? startDeg + 359.9 : startDeg + delta;
  const start = polarPoint(cx, cy, radius, startDeg);
  const end = polarPoint(cx, cy, radius, clampedEnd);
  const largeArc = delta > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

/**
 * Describe a clockwise donut-ring sector path between innerR and outerR.
 */
export function describeSectorPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
): string {
  const delta = ((endDeg - startDeg) % 360 + 360) % 360;
  if (delta <= 0.01) return '';
  const safeDelta = Math.min(delta, 359.9);
  const endAngle = startDeg + safeDelta;
  const outerStart = polarPoint(cx, cy, outerR, startDeg);
  const outerEnd = polarPoint(cx, cy, outerR, endAngle);
  const innerEnd = polarPoint(cx, cy, innerR, endAngle);
  const innerStart = polarPoint(cx, cy, innerR, startDeg);
  const largeArc = safeDelta > 180 ? 1 : 0;
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
    'Z',
  ].join(' ');
}

/**
 * Returns the clockwise angular span across a season given progress in [0, 1].
 */
export function getSeasonProgressAngle(season: MerrillSeasonKey, progress01: number): number {
  const meta = getSeasonMeta(season);
  const p = Math.max(0, Math.min(1, progress01));
  return (meta.startAngleDeg + 90 * p) % 360;
}

/**
 * Map a season progress in [0, 1] to the active solar term within that season (6 terms per season).
 */
export function getSolarTermAtSeasonProgress(season: MerrillSeasonKey, progress01: number): SolarTermMeta {
  const terms = SOLAR_TERMS.filter((t) => t.season === season);
  const p = Math.max(0, Math.min(0.9999, progress01));
  const idx = Math.floor(p * terms.length);
  return terms[idx] ?? terms[0];
}
