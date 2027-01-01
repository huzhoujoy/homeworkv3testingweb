import type { TodayEvent } from '../../types/investment';
import type { MacroNewsItem } from '../../data/mockMacroNews';

/**
 * 「AI 精选」摘要生成器（前端演示实现）：
 * 读取当前 24h 资讯池（财经事件 + 宏观资讯），按不同视角归纳成结构化摘要；
 * 每次「重新生成」会切换视角并重读一遍资讯池，得到不一样的归纳版本。
 */
export type DigestTone = 'positive' | 'negative' | 'neutral' | 'pending';

export interface DigestPoint {
  tag: string;
  tone: DigestTone;
  title: string;
  detail: string;
  symbols?: string[];
}

export interface AiDigest {
  styleLabel: string;
  headline: string;
  lead: string;
  points: DigestPoint[];
  watch: string;
}

interface ThemeStat {
  theme: string;
  items: TodayEvent[];
  pos: number;
  neg: number;
  other: number;
  symbols: string[];
  latest: TodayEvent;
  weight: number;
}

const GENERATOR_STYLES = ['要闻速览', '多空对照', '个股与资金'] as const;

function toneFromCounts(pos: number, neg: number): DigestTone {
  if (pos > neg) return 'positive';
  if (neg > pos) return 'negative';
  return 'neutral';
}

function themeStats(events: TodayEvent[]): ThemeStat[] {
  const byTheme = new Map<string, TodayEvent[]>();
  for (const ev of events) {
    const theme = ev.themes?.[0] || ev.sectors?.[0] || '其他资讯';
    const arr = byTheme.get(theme) ?? [];
    arr.push(ev);
    byTheme.set(theme, arr);
  }
  const out: ThemeStat[] = [];
  for (const [theme, items] of byTheme.entries()) {
    const pos = items.filter((i) => i.direction === 'positive').length;
    const neg = items.filter((i) => i.direction === 'negative').length;
    const latest = [...items].sort((a, b) => b.effectiveTimeIso.localeCompare(a.effectiveTimeIso))[0];
    out.push({
      theme,
      items,
      pos,
      neg,
      other: items.length - pos - neg,
      symbols: Array.from(new Set(items.flatMap((i) => i.symbols))).slice(0, 4),
      latest,
      weight: items.reduce((acc, i) => acc + i.importance, 0),
    });
  }
  return out.sort((a, b) => b.items.length - a.items.length || b.weight - a.weight);
}

function macroPointOf(macroItems: MacroNewsItem[]): DigestPoint | null {
  const top = macroItems[0];
  if (!top) return null;
  return {
    tag: '宏观',
    tone: top.direction,
    title: top.title,
    detail: `${top.summary}${top.impact ? ` ${top.impact}` : ''}`,
  };
}

export function buildAiDigest(
  financeEvents: TodayEvent[],
  macroItems: MacroNewsItem[],
  attempt: number,
  nameOf?: (symbol: string) => string,
): AiDigest {
  const events = [...financeEvents].sort((a, b) => b.importance - a.importance);
  const themes = themeStats(events);

  const pos = events.filter((e) => e.direction === 'positive').length;
  const neg = events.filter((e) => e.direction === 'negative').length;
  const pending = events.filter((e) => e.direction === 'pending').length;
  const neutral = events.length - pos - neg - pending;
  const mood = pos > neg ? '整体情绪偏多' : neg > pos ? '整体情绪偏空' : '多空大致均衡';

  const worstEvent =
    events.find((e) => e.direction === 'negative') ?? events.find((e) => e.direction === 'pending');
  const riskMacro = macroItems.find((m) => m.direction === 'negative' || m.direction === 'pending');
  const watch = worstEvent
    ? `需留意：${worstEvent.title}`
    : riskMacro
      ? `需留意：${riskMacro.title}`
      : '当前资讯池暂无明显风险线索。';

  const style = ((attempt % GENERATOR_STYLES.length) + GENERATOR_STYLES.length) % GENERATOR_STYLES.length;

  if (style === 0) {
    // —— 视角一：要闻速览（按资讯密度挑主线）——
    const top = themes[0];
    const points: DigestPoint[] = themes.slice(0, 3).map((t, i) => ({
      tag: i === 0 ? '主线' : '题材',
      tone: toneFromCounts(t.pos, t.neg),
      title: `${t.theme} · ${t.items.length} 条资讯`,
      detail: `最新：${t.latest.title}。${t.latest.summary}`,
      symbols: t.symbols,
    }));
    const mp = macroPointOf(macroItems);
    if (mp) points.push(mp);

    return {
      styleLabel: '要闻速览',
      headline: top ? `今日主线：${top.theme}（${top.items.length} 条资讯）` : '近24小时暂无财经资讯',
      lead: `近 24 小时：${pos} 条利多、${neg} 条利空、${neutral + pending} 条中性或待确认，${mood}${
        top ? `，主线集中在「${top.theme}」` : ''
      }。`,
      points,
      watch,
    };
  }

  if (style === 1) {
    // —— 视角二：多空对照（按方向拆分）——
    const bull = themes.filter((t) => t.pos > t.neg)[0];
    const bear = themes.filter((t) => t.neg > t.pos)[0];
    const points: DigestPoint[] = [];

    if (bull) {
      points.push({
        tag: '利多',
        tone: 'positive',
        title: `${bull.theme} · ${bull.pos} 条偏多`,
        detail: `最新：${bull.latest.title}。${bull.latest.summary}`,
        symbols: bull.symbols,
      });
    }
    if (bear) {
      points.push({
        tag: '利空',
        tone: 'negative',
        title: `${bear.theme} · ${bear.neg} 条偏空`,
        detail: `最新：${bear.latest.title}。${bear.latest.summary}`,
        symbols: bear.symbols,
      });
    }
    const pendingEvent = events.find((e) => e.direction === 'pending');
    if (pendingEvent) {
      points.push({
        tag: '待确认',
        tone: 'pending',
        title: pendingEvent.title,
        detail: pendingEvent.summary,
        symbols: pendingEvent.symbols.slice(0, 3),
      });
    }
    const mp = macroPointOf(macroItems);
    if (mp) points.push(mp);

    return {
      styleLabel: '多空对照',
      headline: `多空对照：${pos} 条偏多 vs ${neg} 条偏空`,
      lead: `按方向重新归了一遍：${mood}。${
        bull && bear ? `最明显的对立主线是「${bull.theme}」（偏多）与「${bear.theme}」（偏空）。` : ''
      }`,
      points,
      watch,
    };
  }

  // —— 视角三：个股与资金（按被提及标的聚合）——
  const symMap = new Map<string, { n: number; pos: number; neg: number; latest: TodayEvent }>();
  for (const ev of events) {
    for (const sym of ev.symbols) {
      const cur = symMap.get(sym) ?? { n: 0, pos: 0, neg: 0, latest: ev };
      cur.n += 1;
      if (ev.direction === 'positive') cur.pos += 1;
      if (ev.direction === 'negative') cur.neg += 1;
      if (ev.effectiveTimeIso > cur.latest.effectiveTimeIso) cur.latest = ev;
      symMap.set(sym, cur);
    }
  }
  const topSyms = [...symMap.entries()]
    .sort((a, b) => b[1].n - a[1].n || b[1].pos - a[1].pos)
    .slice(0, 3);

  const points: DigestPoint[] = topSyms.map(([sym, s]) => {
    const nm = nameOf ? nameOf(sym) : sym;
    return {
      tag: '个股',
      tone: toneFromCounts(s.pos, s.neg),
      title: `${nm} · 被提及 ${s.n} 次`,
      detail: `偏多 ${s.pos} / 偏空 ${s.neg}；最新：${s.latest.title}。`,
      symbols: [sym],
    };
  });

  const flowEvents = events.filter((e) => e.sourceType === '13f' || e.sourceType === 'form4');
  if (flowEvents.length > 0) {
    const buys = flowEvents.filter((e) => e.direction === 'positive').length;
    const sells = flowEvents.filter((e) => e.direction === 'negative').length;
    const latest = [...flowEvents].sort((a, b) =>
      b.effectiveTimeIso.localeCompare(a.effectiveTimeIso),
    )[0];
    points.push({
      tag: '资金动向',
      tone: toneFromCounts(buys, sells),
      title: `机构与内部人动向 ${flowEvents.length} 条`,
      detail: `偏增持/买入 ${buys} 条、偏减持/卖出 ${sells} 条；最新：${latest.title}。`,
      symbols: Array.from(new Set(flowEvents.flatMap((e) => e.symbols))).slice(0, 4),
    });
  }
  const mp = macroPointOf(macroItems);
  if (mp) points.push(mp);

  const firstSym = topSyms[0];
  return {
    styleLabel: '个股与资金',
    headline: firstSym
      ? `被提及最多：${nameOf ? nameOf(firstSym[0]) : firstSym[0]}（${firstSym[1].n} 条资讯）`
      : '近24小时暂无财经资讯',
    lead: '归纳被提及最多的标的与机构动向，并叠加了宏观资讯。',
    points,
    watch,
  };
}

/**
 * 每个主题一条 AI 总结（聚合卡片用）：
 * 主题 → AI 总结摘要 → 展开后是现有的「子类别 → 具体新闻」列表（可归档）。
 * 每次「重新生成」会切换归纳视角（结论先行 / 最新进展 / 催化类型），总结文案随之变化。
 */
export interface AiThemeDigest {
  theme: string;
  tone: DigestTone;
  summary: string;
  items: TodayEvent[];
  pos: number;
  neg: number;
}

export function buildAiThemeDigests(financeEvents: TodayEvent[], attempt: number): AiThemeDigest[] {
  const events = [...financeEvents].sort((a, b) => b.importance - a.importance);
  const themes = themeStats(events);
  const style = ((attempt % GENERATOR_STYLES.length) + GENERATOR_STYLES.length) % GENERATOR_STYLES.length;

  return themes.map((t) => {
    const top = t.items[0];
    const latest = t.latest;
    const bear = t.items.find((i) => i.direction === 'negative');
    const bull = t.items.find((i) => i.direction === 'positive');
    const tone = toneFromCounts(t.pos, t.neg);

    let summary: string;
    if (style === 0) {
      // 结论先行：方向 + 最重要催化 + 反向信号
      const dirWord = tone === 'positive' ? '偏多' : tone === 'negative' ? '偏空' : '多空均衡';
      summary = `${t.items.length} 条资讯${dirWord}（+${t.pos} / −${t.neg}）。最重要：${top.title}${
        bull && bear && bear.id !== top.id ? `；需留意：${bear.title}` : ''
      }。`;
    } else if (style === 1) {
      // 最新进展视角：最新一条 + 关键变化
      const delta = latest.deltaHighlight ? `（${latest.deltaHighlight}）` : '';
      const extra = bear && latest.direction !== 'negative' ? ` 反向信号：${bear.title}。` : '';
      summary = `最新进展：${latest.title}${delta}。${latest.summary}${extra}`;
    } else {
      // 聚合视角：催化类型 + 多空代表
      const tags = Array.from(new Set(t.items.map((i) => i.categoryTag).filter(Boolean))).slice(0, 3);
      const tagText = tags.length > 0 ? `主要集中在${tags.map((x) => `「${x}」`).join('、')}` : '催化类型较分散';
      const bullText = bull ? `偏多代表：${bull.title}` : '';
      const bearText = bear ? `偏空代表：${bear.title}` : '';
      summary = `AI 归纳：${t.items.length} 条资讯${tagText}${bullText ? `；${bullText}` : ''}${
        bearText ? `；${bearText}` : ''
      }。`;
    }

    return { theme: t.theme, tone, summary, items: t.items, pos: t.pos, neg: t.neg };
  });
}

/** 宏观资讯的 AI 总结（聚合卡片用） */
export interface AiMacroDigest {
  tone: DigestTone;
  summary: string;
  pos: number;
  neg: number;
}

export function buildAiMacroDigest(macroItems: MacroNewsItem[], attempt: number): AiMacroDigest | null {
  if (macroItems.length === 0) return null;
  const pos = macroItems.filter((m) => m.direction === 'positive').length;
  const neg = macroItems.filter((m) => m.direction === 'negative').length;
  const pending = macroItems.filter((m) => m.direction === 'pending').length;
  const tone = toneFromCounts(pos, neg);
  const latest = macroItems[0];
  const style = ((attempt % GENERATOR_STYLES.length) + GENERATOR_STYLES.length) % GENERATOR_STYLES.length;

  let summary: string;
  if (style === 0) {
    summary = `${macroItems.length} 条宏观资讯：偏多 ${pos} 条、偏空 ${neg} 条${
      pending > 0 ? `、待确认 ${pending} 条` : ''
    }。最新：${latest.title}。`;
  } else if (style === 1) {
    summary = `最新进展：${latest.title}。${latest.impact}`;
  } else {
    const cats = Array.from(new Set(macroItems.map((m) => m.category)));
    summary = `AI 归纳：${macroItems.length} 条宏观资讯覆盖${cats.map((c) => `「${c}」`).join('、')}，${
      tone === 'positive' ? '整体偏多' : tone === 'negative' ? '整体偏空' : '多空拉锯'
    }；最新：${latest.title}。`;
  }

  return { tone, summary, pos, neg };
}
