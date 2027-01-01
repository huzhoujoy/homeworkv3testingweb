import { useEffect, useMemo, useRef, useState } from 'react';
import { BadgeCheck, ChevronDown, ChevronUp, Heart, RefreshCw, Repeat2, Sparkles } from 'lucide-react';
import { filterMacroByMarket, MACRO_REGION_LABELS, type MacroNewsItem } from '../../data/mockMacroNews';
import { MOCK_TWEETS } from '../../data/mockTweets';
import type { TodayEvent } from '../../types/investment';
import { fmtRelativeTime } from '../../utils/today';
import { NewsItemsTree } from './TodayCoreSections';
import { buildAiDigest, buildAiMacroDigest, buildAiThemeDigests } from './aiNewsDigest';

/**
 * 「资讯」下的频道配置：
 * 精选（AI 总结）/ 财经（资讯聚类）/ 宏观（宏观资讯）/ 推特/X（推特动态）。
 * 以后要加新频道，在这里追加一项即可。
 */
export type NewsChannelId = 'pick' | 'finance' | 'macro' | 'x';

export const NEWS_CHANNELS: { id: NewsChannelId; label: string; hint: string }[] = [
  { id: 'pick', label: '精选', hint: 'AI 通读近24小时资讯，按主线分别生成总结，可重新生成' },
  { id: 'finance', label: '财经', hint: '财经资讯原始聚类（主题 → 子类别 → 新闻）' },
  { id: 'macro', label: '宏观', hint: '宏观资讯：央行流动性、通胀数据、汇率大宗、政策监管' },
  { id: 'x', label: '推特/X', hint: '推特 / X 上的财经动态（演示数据）' },
];

export function NewsChannelBar({
  value,
  onChange,
}: {
  value: NewsChannelId;
  onChange: (v: NewsChannelId) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="资讯频道"
      className="flex items-center gap-5 border-b border-[var(--border-subtle)]"
    >
      {NEWS_CHANNELS.map((ch) => {
        const active = ch.id === value;
        return (
          <button
            key={ch.id}
            type="button"
            role="tab"
            aria-selected={active}
            title={ch.hint}
            onClick={() => onChange(ch.id)}
            className={`relative pb-1.5 text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
              active
                ? 'text-[var(--text-primary)] font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {ch.label}
            {active && <span className="absolute left-0 right-0 bottom-0 h-[1.5px] bg-[var(--text-primary)]" />}
          </button>
        );
      })}
    </div>
  );
}

function clockNow(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function dirBadge(d: TodayEvent['direction']): { label: string; cls: string } {
  if (d === 'positive') return { label: '利多', cls: 'text-[var(--sig-green)]' };
  if (d === 'negative') return { label: '利空', cls: 'text-[var(--sig-red)]' };
  if (d === 'pending') return { label: '待确认', cls: 'text-[var(--sig-warn)]' };
  return { label: '中性', cls: 'text-[var(--text-muted)]' };
}

function ThinkingLines({ label }: { label: string }) {
  return (
    <div className="space-y-2 py-1">
      <div className="flex items-center gap-2 text-[11.5px] text-[var(--text-muted)]">
        <Sparkles className="w-3.5 h-3.5 animate-pulse text-[var(--accent)]" />
        {label}
      </div>
      <div className="h-3.5 w-2/3 rounded bg-[var(--bg-elevated)] animate-pulse" />
      <div className="h-3 w-full rounded bg-[var(--bg-elevated)] animate-pulse" />
      <div className="h-3 w-5/6 rounded bg-[var(--bg-elevated)] animate-pulse" />
    </div>
  );
}

/** 宏观资讯明细列表（聚合卡片展开后 / 宏观频道共用） */
export function MacroItemRows({ items }: { items: MacroNewsItem[] }) {
  const [openItems, setOpenItems] = useState<Set<string>>(() => new Set());

  const toggleItem = (id: string) => {
    setOpenItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="divide-y divide-[var(--border-subtle)]">
      {items.map((m) => {
        const dt = dirBadge(m.direction);
        const open = openItems.has(m.id);
        return (
          <div key={m.id} className="px-3.5 py-1.5">
            <div className="rounded bg-[var(--bg-elevated)]/35 px-2.5 py-1.5 hover:bg-[var(--bg-elevated)]/80 transition-colors">
              <div className="flex items-center justify-between gap-3">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleItem(m.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleItem(m.id);
                    }
                  }}
                  title={`${m.title}\n${m.summary}\n${m.impact}`}
                  className="min-w-0 flex-1 cursor-pointer flex flex-wrap items-center gap-x-2 gap-y-1"
                >
                  <span className="px-1.5 py-0 rounded bg-[var(--bg-panel)] text-[10px] text-[var(--text-muted)] shrink-0">
                    {m.category}
                  </span>
                  <span className="px-1.5 py-0 rounded bg-[var(--bg-panel)] text-[10px] text-[var(--text-muted)] shrink-0">
                    {MACRO_REGION_LABELS[m.region]}
                  </span>
                  <span className={`text-[10.5px] font-medium shrink-0 ${dt.cls}`}>{dt.label}</span>
                  <span className="text-[12px] font-medium text-[var(--text-primary)] truncate">{m.title}</span>
                  <span className="ml-auto text-[10.5px] font-mono-num text-[var(--text-muted)] shrink-0">
                    {fmtRelativeTime(m.timeIso)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => toggleItem(m.id)}
                  title={open ? '收起' : '展开解读'}
                  aria-label={open ? '收起详情' : '展开详情'}
                  className="shrink-0 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {open && (
                <div className="mt-1.5 pt-1.5 border-t border-[var(--border-subtle)] space-y-1 text-[11px]">
                  <p className="text-[var(--text-secondary)] leading-relaxed">{m.summary}</p>
                  <p className="text-[var(--text-primary)] leading-relaxed">
                    <span className="text-[var(--text-muted)]">影响：</span>
                    {m.impact}
                  </p>
                  <div className="text-[10.5px] text-[var(--text-muted)]">{m.sourceName}</div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** 资讯 · 宏观 频道 */
export function MacroNewsSection({ market }: { market: 'ALL' | 'US' | 'CN' }) {
  const items = useMemo(() => filterMacroByMarket(market), [market]);

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2
          className="text-[14px] font-semibold text-[var(--text-primary)] cursor-default"
          title="宏观资讯：央行与流动性、通胀与数据、汇率与大宗、政策与监管；点击条目展开摘要与影响。"
        >
          宏观
        </h2>
        <span className="text-[11px] text-[var(--text-muted)] font-mono-num">{items.length} 条</span>
      </div>
      {items.length === 0 ? (
        <div className="terminal-panel py-8 text-center text-[12px] text-[var(--text-muted)]">
          暂无宏观资讯
        </div>
      ) : (
        <div className="terminal-panel overflow-hidden">
          <MacroItemRows items={items} />
        </div>
      )}
    </section>
  );
}

/** 资讯 · 推特/X 频道：推特上的财经动态（演示数据），命中持仓的标的会打「持仓」标记 */
export function TweetsSection({
  holdingSymbols,
  onOpenStock,
}: {
  holdingSymbols?: Set<string>;
  onOpenStock: (symbol: string) => void;
}) {
  const items = useMemo(() => [...MOCK_TWEETS].sort((a, b) => b.timeIso.localeCompare(a.timeIso)), []);

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2
          className="text-[14px] font-semibold text-[var(--text-primary)] cursor-default"
          title="推特 / X 上的财经博主动态（演示数据）；含持仓相关标的的推文会打「持仓」标记，点击代码可看个股详情。"
        >
          推特/X
        </h2>
        <span className="text-[11px] text-[var(--text-muted)] font-mono-num">{items.length} 条</span>
      </div>
      <div className="space-y-2">
        {items.map((t) => {
          const dt = dirBadge(t.direction);
          const hitHolding = holdingSymbols && t.tickers.some((s) => holdingSymbols.has(s));
          return (
            <article key={t.id} className="terminal-panel px-3.5 py-2.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--text-secondary)] shrink-0">
                    {t.author.slice(0, 1)}
                  </span>
                  <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">{t.author}</span>
                  {t.verified && (
                    <BadgeCheck className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-label="认证账号" />
                  )}
                  <span className="text-[11px] text-[var(--text-muted)] truncate">{t.handle}</span>
                  <span className="text-[10.5px] font-mono-num text-[var(--text-muted)] shrink-0">
                    · {fmtRelativeTime(t.timeIso)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {hitHolding && (
                    <span
                      title="推文中包含持仓标的"
                      className="px-1 py-0 rounded bg-[var(--accent)]/10 text-[var(--accent)] text-[10px] font-medium"
                    >
                      持仓
                    </span>
                  )}
                  <span className={`text-[10.5px] font-medium ${dt.cls}`}>{dt.label}</span>
                </div>
              </div>

              <p className="text-[12.5px] text-[var(--text-primary)] leading-relaxed">{t.content}</p>
              <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                <span className="text-[var(--text-muted)]">要点：</span>
                {t.note}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {t.tickers.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => onOpenStock(sym)}
                      className={`px-1.5 py-0.5 rounded bg-[var(--bg-panel)] font-mono-num text-[11px] text-[var(--accent)] hover:underline cursor-pointer ${
                        holdingSymbols?.has(sym) ? 'ring-1 ring-[var(--accent)]/30' : ''
                      }`}
                    >
                      {sym}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 text-[10.5px] font-mono-num text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Repeat2 className="w-3 h-3" /> {t.reposts}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Heart className="w-3 h-3" /> {t.likes}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/**
 * 资讯 · 精选：AI 通读当前资讯后，按主线（如 AI算力基建、半导体周期）分别生成一条总结，
 * 每张总结卡片都是聚合体：折叠看 AI 总结，展开后是「子类别 → 具体新闻」列表（与「财经」一致，支持归档）。
 * 右上角「重新生成」让 AI 换一个视角重读一遍。
 */
export function AiDigestSection({
  events,
  market,
  nameOf,
  holdingSymbols,
  onOpenStock,
}: {
  events: TodayEvent[];
  market: 'ALL' | 'US' | 'CN';
  nameOf: (symbol: string) => string;
  holdingSymbols?: Set<string>;
  onOpenStock: (symbol: string) => void;
}) {
  const financeEvents = useMemo(() => events.filter((e) => e.sourceType !== 'volume'), [events]);
  const macroItems = useMemo(() => filterMacroByMarket(market), [market]);

  const [attempt, setAttempt] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [generatedAt, setGeneratedAt] = useState(() => clockNow());
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const overall = useMemo(
    () => buildAiDigest(financeEvents, macroItems, attempt, nameOf),
    [financeEvents, macroItems, attempt, nameOf],
  );
  const themeDigests = useMemo(
    () => buildAiThemeDigests(financeEvents, attempt),
    [financeEvents, attempt],
  );
  const macroDigest = useMemo(
    () => buildAiMacroDigest(macroItems, attempt),
    [macroItems, attempt],
  );

  const MACRO_KEY = '__macro__';

  const regenerate = () => {
    if (generating) return;
    setGenerating(true);
    timerRef.current = window.setTimeout(() => {
      setAttempt((a) => a + 1);
      setGeneratedAt(clockNow());
      setGenerating(false);
      timerRef.current = null;
    }, 800);
  };

  const toggle = (key: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAll = () => setCollapsed(new Set());
  const collapseAll = () =>
    setCollapsed(
      new Set([
        ...themeDigests.map((d) => d.theme),
        ...(macroDigest ? [MACRO_KEY] : []),
      ]),
    );

  return (
    <section className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          className="text-[14px] font-semibold text-[var(--text-primary)] cursor-default"
          title="AI 会通读近24小时的财经与宏观资讯，按主线（如 AI算力基建、半导体周期）分别生成总结；每张卡片都能展开看原始资讯（可归档），点「重新生成」会让 AI 换一个视角重读一遍。"
        >
          AI 精选
        </h2>
        <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
          <span className="font-mono-num hidden sm:inline">
            {generatedAt} 生成
          </span>
          <button
            type="button"
            onClick={expandAll}
            title="展开全部总结卡片"
            className="hover:text-[var(--accent)] cursor-pointer transition-colors"
          >
            展开
          </button>
          <button
            type="button"
            onClick={collapseAll}
            title="收起全部总结卡片"
            className="hover:text-[var(--accent)] cursor-pointer transition-colors"
          >
            收起
          </button>
          <button
            type="button"
            onClick={regenerate}
            disabled={generating}
            title="让 AI 重新阅读当前资讯，换一个视角生成新的总结"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-default"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
            {generating ? '生成中…' : '重新生成'}
          </button>
        </div>
      </div>

      {/* AI 总览 */}
      <div className="terminal-panel p-3.5 space-y-1.5">
        {generating ? (
          <ThinkingLines label="AI 正在重新阅读并按主线总结…" />
        ) : (
          <>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="px-1.5 py-0.5 rounded bg-[var(--accent)]/10 text-[var(--accent)] font-medium">
                AI 总览
              </span>
              <span className="text-[var(--text-muted)]">
                {overall.styleLabel} · 第 {attempt + 1} 版
              </span>
            </div>
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
              {overall.headline}
            </h3>
            <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">{overall.lead}</p>
            <p className="text-[11.5px] text-[var(--text-muted)]">{overall.watch}</p>
          </>
        )}
      </div>

      {/* 各主线的 AI 总结（可展开为新闻列表） */}
      {themeDigests.length === 0 && !macroDigest ? (
        <div className="terminal-panel py-8 text-center text-[12px] text-[var(--text-muted)]">
          近24小时暂无资讯
        </div>
      ) : (
        <div className="space-y-2.5">
          {themeDigests.map((d) => {
            const isCollapsed = collapsed.has(d.theme);
            return (
              <div key={d.theme} className="terminal-panel overflow-hidden">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggle(d.theme)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggle(d.theme);
                    }
                  }}
                  title={`${d.theme}：${d.items.length} 条资讯（点击${isCollapsed ? '展开' : '收起'}明细）`}
                  className="px-3.5 py-2 bg-[var(--bg-elevated)]/60 hover:bg-[var(--bg-hover)]/50 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[13px] font-semibold text-[var(--text-primary)]">{d.theme}</span>
                      <span className="px-1.5 py-0.5 rounded text-[10.5px] font-mono-num bg-[var(--bg-panel)] text-[var(--text-secondary)]">
                        {d.items.length}
                      </span>
                      <span className="flex items-center gap-1.5 text-[11px] font-mono-num">
                        {d.pos > 0 && (
                          <span className="text-[var(--sig-green)]" title={`利多 ${d.pos} 条`}>
                            +{d.pos}
                          </span>
                        )}
                        {d.neg > 0 && (
                          <span className="text-[var(--sig-red)]" title={`利空 ${d.neg} 条`}>
                            −{d.neg}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 text-[var(--text-muted)]">
                      <span className="text-[10px]">AI 总结</span>
                      {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                    </div>
                  </div>
                  <p className="mt-1 text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                    {generating ? '…' : d.summary}
                  </p>
                </div>

                {!isCollapsed && (
                  <div className="border-t border-[var(--border-subtle)]">
                    <NewsItemsTree
                      items={d.items}
                      holdingSymbols={holdingSymbols}
                      onOpenStock={onOpenStock}
                    />
                  </div>
                )}
              </div>
            );
          })}

          {macroDigest && (
            <div className="terminal-panel overflow-hidden">
              <div
                role="button"
                tabIndex={0}
                onClick={() => toggle(MACRO_KEY)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggle(MACRO_KEY);
                  }
                }}
                title={`宏观：${macroItems.length} 条资讯（点击${collapsed.has(MACRO_KEY) ? '展开' : '收起'}明细）`}
                className="px-3.5 py-2 bg-[var(--bg-elevated)]/60 hover:bg-[var(--bg-hover)]/50 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[13px] font-semibold text-[var(--text-primary)]">宏观</span>
                    <span className="px-1.5 py-0.5 rounded text-[10.5px] font-mono-num bg-[var(--bg-panel)] text-[var(--text-secondary)]">
                      {macroItems.length}
                    </span>
                    <span className="flex items-center gap-1.5 text-[11px] font-mono-num">
                      {macroDigest.pos > 0 && (
                        <span className="text-[var(--sig-green)]" title={`偏多 ${macroDigest.pos} 条`}>
                          +{macroDigest.pos}
                        </span>
                      )}
                      {macroDigest.neg > 0 && (
                        <span className="text-[var(--sig-red)]" title={`偏空 ${macroDigest.neg} 条`}>
                          −{macroDigest.neg}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-[var(--text-muted)]">
                    <span className="text-[10px]">AI 总结</span>
                    {collapsed.has(MACRO_KEY) ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronUp className="w-4 h-4" />
                    )}
                  </div>
                </div>
                <p className="mt-1 text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                  {generating ? '…' : macroDigest.summary}
                </p>
              </div>

              {!collapsed.has(MACRO_KEY) && (
                <div className="border-t border-[var(--border-subtle)]">
                  <MacroItemRows items={macroItems} />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
