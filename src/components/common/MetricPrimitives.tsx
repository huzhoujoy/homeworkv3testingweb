import { AlertCircle, Clock, Inbox, Loader2, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { getDirectionColorClass, getDirectionHex } from '../../utils/calculations';

interface MetricCellProps {
  value: string;
  subText?: string;
  deltaValue?: number | null;
  deltaLabel?: string;
  colorValueByDelta?: boolean;
  align?: 'left' | 'right';
  highlight?: boolean;
  onClick?: () => void;
  title?: string;
}

export function MetricCell({
  value,
  subText,
  deltaValue,
  deltaLabel,
  colorValueByDelta = false,
  align = 'right',
  highlight = false,
  onClick,
  title,
}: MetricCellProps) {
  const conv = useAppStore((s) => s.colorConvention);
  const deltaColor = deltaValue !== undefined ? getDirectionColorClass(deltaValue, conv) : 'text-[var(--text-secondary)]';
  const alignClass = align === 'right' ? 'items-end text-right' : 'items-start text-left';

  const content = (
    <div className={`flex flex-col leading-tight ${alignClass}`} title={title}>
      <div
        className={`flex items-center gap-0.5 font-mono-num text-[13px] ${highlight ? 'font-semibold' : 'font-medium'} ${
          colorValueByDelta && deltaValue !== undefined ? deltaColor : 'text-[var(--text-primary)]'
        }`}
      >
        <span>{value}</span>
      </div>
      {(deltaLabel || subText) && (
        <div
          className={`flex items-center gap-0.5 font-mono-num text-[11px] mt-0.5 whitespace-nowrap ${
            deltaLabel ? deltaColor : 'text-[var(--text-muted)]'
          }`}
        >
          {deltaValue !== undefined && deltaValue !== null && deltaValue !== 0 && deltaLabel && (
            deltaValue > 0 ? <ArrowUpRight className="w-2.5 h-2.5 shrink-0" /> : <ArrowDownRight className="w-2.5 h-2.5 shrink-0" />
          )}
          {deltaValue === 0 && deltaLabel && <Minus className="w-2.5 h-2.5 shrink-0" />}
          <span>{deltaLabel ?? subText}</span>
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        className="w-full rounded px-1 py-0.5 -mx-1 hover:bg-[var(--accent-subtle)] transition-colors cursor-pointer"
        title={title}
      >
        {content}
      </button>
    );
  }
  return content;
}

interface SparklineCellProps {
  data: number[];
  width?: number;
  height?: number;
  positive?: boolean;
  label?: string;
}

export function SparklineCell({ data, width = 68, height = 22, positive, label }: SparklineCellProps) {
  const conv = useAppStore((s) => s.colorConvention);
  const theme = useAppStore((s) => s.theme);
  if (!data || data.length < 2) {
    return <span className="text-xs text-[var(--text-muted)]">—</span>;
  }
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * (width - 2) + 1;
    const y = height - 2 - ((v - min) / span) * (height - 4);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const isUp = positive !== undefined ? positive : data[data.length - 1] >= data[0];
  const color = getDirectionHex(isUp, conv, theme === 'dark');
  const lastX = (width - 1).toFixed(1);
  const lastY = (height - 2 - ((data[data.length - 1] - min) / span) * (height - 4)).toFixed(1);

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="inline-block overflow-visible"
      aria-label={label ?? '趋势迷你图'}
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts.join(' ')}
      />
      <circle cx={lastX} cy={lastY} r="2" fill={color} />
    </svg>
  );
}

interface DataFreshnessProps {
  updatedAt: string;
  lagNote?: string;
  isMock?: boolean;
  status?: 'normal' | 'stale' | 'insufficient' | 'uncovered' | 'abnormal';
}

export function DataFreshness({ updatedAt, lagNote, isMock = true, status = 'normal' }: DataFreshnessProps) {
  const statusLabel =
    status === 'stale'
      ? '数据过期'
      : status === 'insufficient'
        ? '样本不足'
        : status === 'uncovered'
          ? '暂未覆盖'
          : status === 'abnormal'
            ? '信号异动'
            : null;

  return (
    <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] whitespace-nowrap">
      <Clock className="w-3 h-3 shrink-0" />
      <span className="font-mono-num">{updatedAt}</span>
      {lagNote && (
        <>
          <span aria-hidden="true">·</span>
          <span className="text-[var(--sig-warn)]">{lagNote}</span>
        </>
      )}
      {statusLabel && (
        <>
          <span aria-hidden="true">·</span>
          <span className={status === 'abnormal' || status === 'stale' ? 'text-[var(--sig-warn)] font-medium' : ''}>
            {statusLabel}
          </span>
        </>
      )}
      {isMock && (
        <>
          <span aria-hidden="true">·</span>
          <span>演示数据(Mock)</span>
        </>
      )}
    </div>
  );
}

export interface TabOption<T extends string> {
  key: T;
  label: string;
  count?: number;
}

interface TabBarProps<T extends string> {
  tabs: TabOption<T>[];
  active: T;
  onChange: (key: T) => void;
  ariaLabel?: string;
  compact?: boolean;
}

export function TabBar<T extends string>({ tabs, active, onChange, ariaLabel, compact = false }: TabBarProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border-subtle)]"
    >
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(tab.key)}
            className={`relative whitespace-nowrap shrink-0 px-3 ${compact ? 'py-1.5 text-[12px]' : 'py-2 text-[13px]'} font-medium transition-colors cursor-pointer ${
              isActive
                ? 'text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className={`ml-1.5 font-mono-num text-[11px] ${isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`}>
                {tab.count}
              </span>
            )}
            {isActive && (
              <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[var(--accent)] rounded-t" />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function LoadingState({ message = '正在加载研究数据…' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-[var(--text-secondary)] gap-2">
      <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
      <span className="text-[13px]">{message}</span>
    </div>
  );
}

export function EmptyState({
  title = '当前条件下暂无显著变化',
  description = '可以尝试切换时间窗口、市场范围或筛选条件。',
  actionLabel,
  onAction,
}: {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <Inbox className="w-6 h-6 text-[var(--text-muted)] mb-2" />
      <p className="text-[13px] font-medium text-[var(--text-primary)]">{title}</p>
      <p className="text-[12px] text-[var(--text-secondary)] mt-1 max-w-md">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-3 px-3 py-1.5 text-[12px] font-medium rounded border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({ message = '数据接口请求失败，请稍后重试。', onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <AlertCircle className="w-6 h-6 text-[var(--sig-red)] mb-2" />
      <p className="text-[13px] font-medium text-[var(--text-primary)]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 px-3 py-1.5 text-[12px] font-medium rounded border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          重新加载
        </button>
      )}
    </div>
  );
}
