import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import {
  SEASON_CATEGORY_LABEL,
  type ClusterMode,
  type ClusterSwapSuggestion,
  type EvaluatedClusterRow,
} from '../../types/clusters';
import type { StockMarket } from '../../types/investment';
import { buildDerivedClustersBundle } from '../../services/clusterService';
import { useAppStore } from '../../store/useAppStore';
import {
  CROWDING_ALERT_THRESHOLD,
  DEFAULT_MAX_CLUSTER_CAP_PCT,
  EFFECTIVE_BETS_LOW_THRESHOLD,
  HIGH_CORR_THRESHOLD,
  STRESS_RISK_CONTRIB_THRESHOLD,
  computeEffectiveBets,
  countVolumeSignals,
  evaluateAndSortClusterRows,
  findLowestCorrReplacement,
  formatDisplayTicker,
  getHighCorrelationPairs,
} from '../../utils/clusterQuant';

const MODE_OPTIONS: { key: ClusterMode; label: string }[] = [
  { key: 'hybrid', label: '混合' },
  { key: 'return', label: '收益序列' },
  { key: 'fundamental', label: '基本面' },
];

interface AssetClustersRiskPanelProps {
  onJumpToAllocation?: () => void;
}

export function AssetClustersRiskPanel({
  onJumpToAllocation,
}: AssetClustersRiskPanelProps) {
  const storeMarket = useAppStore((s) => s.market);
  const market: StockMarket = storeMarket === 'CN' ? 'CN' : 'US';
  const openStockDetail = useAppStore((s) => s.openStockDetail);

  const [mode, setMode] = useState<ClusterMode>('hybrid');
  const [openSwapClusterId, setOpenSwapClusterId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const openPopoverRef = useRef<HTMLDivElement | null>(null);

  // Close open swap suggestion popover whenever market or mode changes
  useEffect(() => {
    setOpenSwapClusterId(null);
    setErrorMessage(null);
  }, [market, mode]);

  // Close popover on outside click or Escape key without blocking header clicks
  useEffect(() => {
    if (!openSwapClusterId) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (openPopoverRef.current && target && !openPopoverRef.current.contains(target)) {
        // Ignore click on the toggle button itself so it toggles cleanly
        if ((target as Element).closest?.('[data-swap-toggle="true"]')) return;
        setOpenSwapClusterId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenSwapClusterId(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openSwapClusterId]);

  const bundle = useMemo(() => {
    try {
      return buildDerivedClustersBundle(market, mode);
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : '聚类计算失败',
        response: null,
        hierarchy: null,
      };
    }
  }, [market, mode]);

  const displayError =
    errorMessage ?? ('error' in bundle && bundle.error ? bundle.error : null);

  const response = 'response' in bundle ? bundle.response : null;
  const hierarchy = 'hierarchy' in bundle ? bundle.hierarchy : undefined;

  const rows: EvaluatedClusterRow[] = useMemo(() => {
    if (!response) return [];
    return evaluateAndSortClusterRows(
      response.clusters,
      hierarchy ?? undefined,
      response.driftItems,
    );
  }, [response, hierarchy]);

  const maxCapPct =
    rows[0]?.maxClusterCapPct ??
    hierarchy?.maxClusterCapPct ??
    DEFAULT_MAX_CLUSTER_CAP_PCT;

  const showStressLossCol = useMemo(
    () => rows.some((r) => typeof r.cluster.stressLoss20Pct === 'number'),
    [rows],
  );

  const effectiveBets = useMemo(
    () =>
      response
        ? computeEffectiveBets(
            response.clusters,
            hierarchy ?? undefined,
            response.effectiveBets,
          )
        : 0,
    [response, hierarchy],
  );

  const crowdedCount = useMemo(
    () => rows.filter((r) => r.isCrowded).length,
    [rows],
  );

  const driftItems = response?.driftItems ?? [];
  const volumeSignalCount = useMemo(
    () => countVolumeSignals(hierarchy ?? undefined),
    [hierarchy],
  );

  const highCorrPairs = useMemo(
    () => (response ? getHighCorrelationPairs(response.correlations, 5) : []),
    [response],
  );

  const swapSuggestionByCluster = useMemo(() => {
    const map = new Map<string, ClusterSwapSuggestion | null>();
    if (!response) return map;
    for (const r of rows) {
      if (r.isCrowded) {
        map.set(
          r.cluster.clusterId,
          findLowestCorrReplacement(
            r.cluster.clusterId,
            response.clusters,
            response.correlations,
            hierarchy ?? undefined,
            response.points,
          ),
        );
      }
    }
    return map;
  }, [response, hierarchy, rows]);

  const isLowEffectiveBets = effectiveBets < EFFECTIVE_BETS_LOW_THRESHOLD;

  const renderSwapContent = (suggestion: ClusterSwapSuggestion | null) => {
    if (!suggestion) {
      return (
        <div className="text-[11.5px] text-[var(--text-muted)] py-1">
          暂无可用的低相关替补簇
        </div>
      );
    }

    return (
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] text-[var(--text-muted)]">最低相关替补簇</div>
            <div className="flex items-baseline gap-1.5 mt-0.5 flex-wrap">
              <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                {suggestion.targetClusterName}
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                {SEASON_CATEGORY_LABEL[suggestion.targetCategory]}
              </span>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono-num text-[12px] font-semibold text-[var(--sig-green)]">
              ρ = {suggestion.corr.toFixed(2)}
            </div>
            {suggestion.usedDefaultCorr && (
              <div className="text-[9.5px] text-[var(--text-muted)]">默认估算</div>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-[10.5px] text-[var(--text-muted)]">
            {suggestion.candidates[0]?.source === 'hierarchy_pass'
              ? '优先推荐（审计通过 · 无红线）'
              : '替补簇候选标的'}
          </div>
          {suggestion.candidates.length === 0 ? (
            <div className="text-[11px] text-[var(--text-muted)]">该簇暂无可选标的</div>
          ) : (
            <div className="grid grid-cols-1 gap-1.5">
              {suggestion.candidates.map((cand) => (
                <button
                  key={cand.ticker}
                  type="button"
                  onClick={() => {
                    setOpenSwapClusterId(null);
                    openStockDetail(cand.ticker);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[var(--bg-panel)] hover:bg-[var(--accent-subtle)] text-left transition-colors cursor-pointer group"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num text-[11.5px] font-semibold text-[var(--accent)]">
                        {formatDisplayTicker(cand.ticker, market)}
                      </span>
                      <span className="text-[11.5px] text-[var(--text-primary)] truncate">
                        {cand.name}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {cand.weightPct > 0 && (
                      <span className="font-mono-num text-[10.5px] text-[var(--text-muted)]">
                        当前 {cand.weightPct.toFixed(1)}%
                      </span>
                    )}
                    <ArrowUpRight className="w-3.5 h-3.5 text-[var(--accent)] opacity-70 group-hover:opacity-100" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label="资产聚类与风控分析"
      className="terminal-panel px-4 py-3.5 space-y-3"
    >
      {/* Header Row: Title, Mode Switch & Honest Data Origin Note */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
          <h2 className="text-[14.5px] font-semibold text-[var(--text-primary)] tracking-tight">
            资产聚类与风控分析
          </h2>
          <span className="text-[11.5px] text-[var(--text-muted)]">
            {market === 'US' ? '美股' : 'A股'} · 组合风险集中度、隐性抱团与风格漂移诊断
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span
            className="hidden sm:inline text-[10.5px] text-[var(--text-muted)] whitespace-nowrap"
            title={response?.noticeText}
          >
            {response?.dataOrigin === 'live_api'
              ? '实时接口 /api/macro/clusters'
              : '前端计算演示 · 未接入后端接口'}
          </span>

          <div
            role="group"
            aria-label="聚类模式切换"
            className="flex items-center p-0.5 rounded-md bg-[var(--bg-elevated)]"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = mode === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMode(opt.key)}
                  className={`px-2 py-0.5 text-[11px] rounded-[4px] transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Error Notice */}
      {displayError && (
        <div
          role="alert"
          className="flex items-center gap-2 px-3 py-2 rounded-md bg-[var(--sig-red-bg)] text-[var(--sig-red)] text-[12px]"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{displayError}</span>
        </div>
      )}

      {/* 1. US Timing Guide Strip (US Market Only) */}
      {market === 'US' && !displayError && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5 rounded-md bg-[var(--bg-elevated)]/70 text-[11.5px] text-[var(--text-secondary)]">
          <span className="font-medium text-[var(--text-primary)] shrink-0">择时：</span>
          <span className="whitespace-nowrap">
            1. 个股放量{' '}
            <strong className="font-mono-num text-[var(--text-primary)]">
              ({volumeSignalCount} 只)
            </strong>
          </span>
          <ArrowRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
          <span className="whitespace-nowrap">
            2. 风格漂移{' '}
            <strong
              className={`font-mono-num ${
                driftItems.length > 0 ? 'text-[var(--sig-warn)]' : 'text-[var(--text-primary)]'
              }`}
            >
              ({driftItems.length} 只)
            </strong>
          </span>
          <ArrowRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
          <span className="whitespace-nowrap">
            3. 换仓推演（下方簇级换仓建议与
            {onJumpToAllocation ? (
              <button
                type="button"
                onClick={onJumpToAllocation}
                className="text-[var(--accent)] hover:underline cursor-pointer"
              >
                凯利风控页
              </button>
            ) : (
              '凯利风控页'
            )}
            ）
          </span>
        </div>
      )}

      {/* 2. Single-line Portfolio Concentration Diagnostic Summary Strip */}
      {!displayError && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px] py-0.5">
          <div className="flex items-baseline gap-2">
            <span className="text-[var(--text-muted)]">有效独立押注</span>
            <span className="font-mono-num font-semibold text-[var(--text-primary)]">
              {effectiveBets} 簇
            </span>
            <span
              className={`text-[11px] font-medium ${
                isLowEffectiveBets ? 'text-[var(--sig-warn)]' : 'text-[var(--sig-green)]'
              }`}
            >
              {isLowEffectiveBets ? '偏低' : '健康'}
            </span>
          </div>

          <span className="hidden sm:inline h-3.5 w-[1px] bg-[var(--border-strong)]" aria-hidden="true" />

          <div className="flex items-baseline gap-2">
            <span className="text-[var(--text-muted)]">拥挤/超限</span>
            <span
              className={`font-mono-num font-semibold ${
                crowdedCount > 0 ? 'text-[var(--sig-red)]' : 'text-[var(--text-primary)]'
              }`}
            >
              {crowdedCount} 簇
            </span>
          </div>

          <span className="hidden sm:inline h-3.5 w-[1px] bg-[var(--border-strong)]" aria-hidden="true" />

          <div className="flex items-baseline gap-2">
            <span className="text-[var(--text-muted)]">风格漂移</span>
            <span
              className={`font-mono-num font-semibold ${
                driftItems.length > 0 ? 'text-[var(--sig-warn)]' : 'text-[var(--text-primary)]'
              }`}
            >
              {driftItems.length} 只
            </span>
          </div>
        </div>
      )}

      {/* 3. Core Module: Cluster Risk Concentration Table (Responsive Dual Layout) */}
      {!displayError && (
        <div className="space-y-2 pt-0.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[12.5px] font-semibold text-[var(--text-primary)] font-mono-num">
              聚类风险集中度（单簇上限 {maxCapPct}%）
            </h3>
            <span className="hidden sm:inline text-[10.5px] text-[var(--text-muted)]">
              悬停簇名查看特征 · 按资金权重与极端压力风险降序
            </span>
          </div>

          {rows.length === 0 ? (
            <div className="py-6 text-center text-[12px] text-[var(--text-muted)] bg-[var(--bg-elevated)]/40 rounded-md">
              当前市场暂无聚类数据（后端 /api/macro/clusters 暂未返回 clusters）
            </div>
          ) : (
            <>
              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-visible">
                <table className="w-full text-[12.5px] border-collapse">
                  <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 pr-3 text-left font-medium">聚类簇</th>
                      <th className="py-2 px-2 text-left font-medium w-[76px]">大类</th>
                      <th className="py-2 px-3 text-left font-medium w-[190px]">资金权重</th>
                      <th className="py-2 px-3 text-right font-medium w-[186px]">
                        风险贡献 / 拥挤度
                      </th>
                      {showStressLossCol && (
                        <th className="py-2 px-3 text-right font-medium w-[132px]">
                          极端回撤拖累
                        </th>
                      )}
                      <th className="py-2 pl-3 text-right font-medium w-[210px]">
                        状态 / 操作
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {rows.map((row) => {
                      const {
                        cluster,
                        weightPct,
                        maxClusterCapPct,
                        isOverCap,
                        isCrowded,
                        hasStyleDrift,
                        usesRiskContrib,
                      } = row;
                      const barRatio = Math.max(
                        0,
                        Math.min(100, (weightPct / Math.max(1, maxClusterCapPct)) * 100),
                      );
                      const isStressHigh =
                        typeof cluster.stressRiskContribPct === 'number' &&
                        cluster.stressRiskContribPct > STRESS_RISK_CONTRIB_THRESHOLD;
                      const isCrowdScoreHigh =
                        cluster.crowdingScore >= CROWDING_ALERT_THRESHOLD;
                      const isSwapOpen = openSwapClusterId === cluster.clusterId;
                      const swapSuggestion = swapSuggestionByCluster.get(cluster.clusterId) ?? null;

                      return (
                        <tr
                          key={cluster.clusterId}
                          className="hover:bg-[var(--bg-hover)]/45 transition-colors"
                        >
                          <td className="py-2.5 pr-3">
                            <span
                              title={cluster.featureSummary}
                              className="font-medium text-[var(--text-primary)] cursor-help"
                            >
                              {cluster.name}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-[12px] text-[var(--text-secondary)]">
                            {SEASON_CATEGORY_LABEL[cluster.dominantCategory]}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2.5">
                              <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    isOverCap
                                      ? 'bg-[var(--sig-red)]'
                                      : isCrowded
                                        ? 'bg-[var(--sig-warn)]'
                                        : 'bg-[var(--accent)]/80'
                                  }`}
                                  style={{ width: `${barRatio}%` }}
                                />
                              </div>
                              <span
                                className={`font-mono-num text-[12px] w-[42px] text-right ${
                                  isOverCap
                                    ? 'text-[var(--sig-red)] font-semibold'
                                    : 'text-[var(--text-primary)]'
                                }`}
                              >
                                {weightPct.toFixed(1)}%
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num text-[12px]">
                            {usesRiskContrib ? (
                              <span className="whitespace-nowrap">
                                <span className="text-[var(--text-secondary)]">
                                  常规 {cluster.normalRiskContribPct!.toFixed(0)}%
                                </span>
                                <span className="mx-1.5 text-[var(--text-muted)]">/</span>
                                <span
                                  className={
                                    isStressHigh
                                      ? 'text-[var(--sig-red)] font-semibold'
                                      : 'text-[var(--text-primary)]'
                                  }
                                >
                                  极端 {cluster.stressRiskContribPct!.toFixed(0)}%
                                </span>
                              </span>
                            ) : (
                              <span
                                className={
                                  isCrowdScoreHigh
                                    ? 'text-[var(--sig-red)] font-semibold'
                                    : 'text-[var(--text-primary)]'
                                }
                              >
                                {cluster.crowdingScore}/100
                              </span>
                            )}
                          </td>
                          {showStressLossCol && (
                            <td className="py-2.5 px-3 text-right font-mono-num text-[12px] whitespace-nowrap">
                              {typeof cluster.stressLoss20Pct === 'number' ? (
                                <span
                                  className={
                                    cluster.stressLoss20Pct > 0
                                      ? 'text-[var(--sig-red)]'
                                      : 'text-[var(--text-muted)]'
                                  }
                                >
                                  跌20%拖累 {cluster.stressLoss20Pct.toFixed(1)}%
                                </span>
                              ) : (
                                <span className="text-[var(--text-muted)]">—</span>
                              )}
                            </td>
                          )}
                          <td className="py-2.5 pl-3 text-right relative">
                            <div className="inline-flex items-center justify-end gap-2.5 whitespace-nowrap">
                              {!isCrowded && !hasStyleDrift && (
                                <span className="text-[11.5px] text-[var(--text-muted)]">
                                  正常
                                </span>
                              )}
                              {isCrowded && (
                                <span className="text-[11.5px] font-medium text-[var(--sig-red)]">
                                  拥挤超限
                                </span>
                              )}
                              {hasStyleDrift && (
                                <span className="text-[11.5px] font-medium text-[var(--sig-warn)]">
                                  含漂移标的
                                </span>
                              )}
                              {isCrowded && (
                                <button
                                  type="button"
                                  data-swap-toggle="true"
                                  aria-expanded={isSwapOpen}
                                  onClick={() =>
                                    setOpenSwapClusterId(isSwapOpen ? null : cluster.clusterId)
                                  }
                                  className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[var(--accent)] hover:opacity-80 cursor-pointer"
                                >
                                  <span>换仓建议</span>
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            {isSwapOpen && (
                              <div
                                ref={openPopoverRef}
                                role="dialog"
                                aria-label={`${cluster.name} 低相关换仓建议`}
                                className="absolute right-0 top-full mt-1.5 w-[296px] max-w-[90vw] terminal-elevated border border-[var(--border-strong)] z-40 p-3 text-left"
                                style={{ boxShadow: 'var(--shadow-popover)' }}
                              >
                                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5 mb-2">
                                  <span className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate">
                                    {cluster.name} · 换仓建议
                                  </span>
                                  <button
                                    type="button"
                                    aria-label="关闭换仓建议"
                                    onClick={() => setOpenSwapClusterId(null)}
                                    className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                {renderSwapContent(swapSuggestion)}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List (< md) */}
              <div className="md:hidden space-y-2">
                {rows.map((row) => {
                  const {
                    cluster,
                    weightPct,
                    maxClusterCapPct,
                    isOverCap,
                    isCrowded,
                    hasStyleDrift,
                    usesRiskContrib,
                  } = row;
                  const barRatio = Math.max(
                    0,
                    Math.min(100, (weightPct / Math.max(1, maxClusterCapPct)) * 100),
                  );
                  const isStressHigh =
                    typeof cluster.stressRiskContribPct === 'number' &&
                    cluster.stressRiskContribPct > STRESS_RISK_CONTRIB_THRESHOLD;
                  const isCrowdScoreHigh =
                    cluster.crowdingScore >= CROWDING_ALERT_THRESHOLD;
                  const isSwapOpen = openSwapClusterId === cluster.clusterId;
                  const swapSuggestion = swapSuggestionByCluster.get(cluster.clusterId) ?? null;

                  return (
                    <div
                      key={cluster.clusterId}
                      className="rounded-md bg-[var(--bg-elevated)]/65 p-3 space-y-2"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                            {cluster.name}
                          </span>
                          <span className="ml-2 text-[11px] text-[var(--text-muted)]">
                            {SEASON_CATEGORY_LABEL[cluster.dominantCategory]}
                          </span>
                        </div>
                        <span
                          className={`font-mono-num text-[12.5px] font-semibold ${
                            isOverCap ? 'text-[var(--sig-red)]' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {weightPct.toFixed(1)}%
                        </span>
                      </div>

                      <div className="h-1.5 rounded-full bg-[var(--bg-panel)] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isOverCap
                              ? 'bg-[var(--sig-red)]'
                              : isCrowded
                                ? 'bg-[var(--sig-warn)]'
                                : 'bg-[var(--accent)]/80'
                          }`}
                          style={{ width: `${barRatio}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11.5px] font-mono-num">
                        <div>
                          {usesRiskContrib ? (
                            <>
                              <span className="text-[var(--text-secondary)]">
                                常规 {cluster.normalRiskContribPct!.toFixed(0)}%
                              </span>
                              <span className="mx-1 text-[var(--text-muted)]">/</span>
                              <span
                                className={
                                  isStressHigh
                                    ? 'text-[var(--sig-red)] font-semibold'
                                    : 'text-[var(--text-primary)]'
                                }
                              >
                                极端 {cluster.stressRiskContribPct!.toFixed(0)}%
                              </span>
                            </>
                          ) : (
                            <span
                              className={
                                isCrowdScoreHigh
                                  ? 'text-[var(--sig-red)] font-semibold'
                                  : 'text-[var(--text-primary)]'
                              }
                            >
                              拥挤度 {cluster.crowdingScore}/100
                            </span>
                          )}
                        </div>
                        {typeof cluster.stressLoss20Pct === 'number' && (
                          <span
                            className={
                              cluster.stressLoss20Pct > 0
                                ? 'text-[var(--sig-red)]'
                                : 'text-[var(--text-muted)]'
                            }
                          >
                            跌20%拖累 {cluster.stressLoss20Pct.toFixed(1)}%
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5 text-[11.5px]">
                        <div className="flex items-center gap-2">
                          {!isCrowded && !hasStyleDrift && (
                            <span className="text-[var(--text-muted)]">正常</span>
                          )}
                          {isCrowded && (
                            <span className="text-[var(--sig-red)] font-medium">拥挤超限</span>
                          )}
                          {hasStyleDrift && (
                            <span className="text-[var(--sig-warn)] font-medium">含漂移标的</span>
                          )}
                        </div>

                        {isCrowded && (
                          <button
                            type="button"
                            aria-expanded={isSwapOpen}
                            onClick={() =>
                              setOpenSwapClusterId(isSwapOpen ? null : cluster.clusterId)
                            }
                            className="inline-flex items-center gap-0.5 text-[var(--accent)] font-medium cursor-pointer"
                          >
                            <span>换仓建议</span>
                            {isSwapOpen ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      {isSwapOpen && (
                        <div className="pt-2 mt-1 border-t border-[var(--border-subtle)]">
                          {renderSwapContent(swapSuggestion)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* 4. Bottom Dual-Column Anomaly Inspection Cards */}
      {!displayError && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {/* Left: High Correlation Linkage Warning */}
          <div className="terminal-elevated px-3.5 py-3 flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[12.5px] font-semibold text-[var(--text-primary)] font-mono-num">
                高相关联动预警 (ρ≥{HIGH_CORR_THRESHOLD.toFixed(2)})
              </h3>
              <span className="text-[10.5px] text-[var(--text-muted)] font-mono-num">
                Top {highCorrPairs.length}
              </span>
            </div>

            {highCorrPairs.length === 0 ? (
              <div className="flex items-center gap-2 py-2.5 text-[12px] text-[var(--sig-green)]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>跨簇相关性健康，无隐性抱团</span>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {highCorrPairs.map((pair) => {
                  const isHigh = pair.corr >= HIGH_CORR_THRESHOLD;
                  const isSpike = pair.delta20d >= 0.15;
                  return (
                    <div
                      key={`${pair.clusterA}-${pair.clusterB}`}
                      className="py-1.5 flex items-center justify-between gap-2 text-[12px]"
                    >
                      <span className="text-[var(--text-primary)] truncate">
                        {pair.clusterA}
                        <span className="mx-1.5 text-[var(--text-muted)]">↔</span>
                        {pair.clusterB}
                      </span>
                      <div className="flex items-center gap-2 shrink-0 font-mono-num">
                        <span
                          className={
                            isHigh
                              ? 'text-[var(--sig-red)] font-semibold'
                              : 'text-[var(--text-primary)]'
                          }
                        >
                          ρ = {pair.corr.toFixed(2)}
                        </span>
                        {isSpike && (
                          <span className="text-[11px] text-[var(--sig-warn)] font-medium">
                            ↗+{pair.delta20d.toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Style Drift Inspection */}
          <div className="terminal-elevated px-3.5 py-3 flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                风格漂移排查
              </h3>
              <span className="text-[10.5px] text-[var(--text-muted)] font-mono-num">
                {driftItems.length} 只
              </span>
            </div>

            {driftItems.length === 0 ? (
              <div className="flex items-center gap-2 py-2.5 text-[12px] text-[var(--sig-green)]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>当前持仓与候选池未检测到显著风格漂移</span>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {driftItems.map((item) => {
                  const drift = item.styleDrift;
                  return (
                    <button
                      key={item.ticker}
                      type="button"
                      onClick={() => openStockDetail(item.ticker)}
                      className="w-full py-1.5 text-left hover:bg-[var(--bg-hover)]/50 rounded-sm px-1 -mx-1 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                          <span className="font-mono-num font-semibold text-[var(--accent)]">
                            {formatDisplayTicker(item.ticker, market)}
                          </span>
                          {drift && (
                            <span className="text-[11px] font-medium text-[var(--sig-warn)] whitespace-nowrap">
                              [{SEASON_CATEGORY_LABEL[drift.expectedCategory]} →{' '}
                              {SEASON_CATEGORY_LABEL[drift.actualClusterCategory]}]
                            </span>
                          )}
                          <span className="text-[var(--text-primary)] truncate">
                            {item.name}
                          </span>
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent)] shrink-0" />
                      </div>
                      {drift?.note && (
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug line-clamp-2">
                          {drift.note}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
