import { DEFAULT_CONSTRAINTS } from '../data/mockPortfolio';
import { dataService } from '../services/dataService';
import { useAppStore } from '../store/useAppStore';
import type { ColorConvention, MarketType, ThemeMode, TimeWindow } from '../types/investment';

export function SettingsPage() {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const conv = useAppStore((s) => s.colorConvention);
  const setConv = useAppStore((s) => s.setColorConvention);
  const market = useAppStore((s) => s.market);
  const setMarket = useAppStore((s) => s.setMarket);
  const timeWindow = useAppStore((s) => s.timeWindow);
  const setTimeWindow = useAppStore((s) => s.setTimeWindow);
  const constraints = useAppStore((s) => s.constraints);
  const updateConstraints = useAppStore((s) => s.updateConstraints);

  const constraintFields: { key: keyof typeof constraints; label: string; unit: string; min: number; max: number }[] = [
    { key: 'maxActiveHoldings', label: '主动持股数量上限', unit: '只', min: 3, max: 30 },
    { key: 'maxSingleStockPct', label: '单股最高仓位', unit: '%', min: 5, max: 40 },
    { key: 'maxSingleThemePct', label: '单一主题上限', unit: '%', min: 10, max: 60 },
    { key: 'maxTopTwoThemesPct', label: '前两主题合计上限', unit: '%', min: 20, max: 80 },
    { key: 'maxTopThreeThemesPct', label: '前三主题合计上限', unit: '%', min: 30, max: 95 },
    { key: 'targetMaxDrawdownPct', label: '目标最大回撤', unit: '%', min: 10, max: 60 },
  ];

  return (
    <div className="p-3 lg:p-4 space-y-3 max-w-[980px] mx-auto">
      <div className="flex items-baseline gap-2.5">
        <h1 className="text-[19px] font-semibold text-[var(--text-primary)] tracking-tight">系统管理 Settings</h1>
        <span className="text-[12px] text-[var(--text-muted)]">显示偏好、涨跌配色与组合风控约束</span>
      </div>

      {/* Display & Market Preferences */}
      <section className="terminal-panel p-4 space-y-4">
        <h2 className="text-[14px] font-semibold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
          界面与数据偏好
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-medium text-[var(--text-primary)]">主题模式</div>
              <div className="text-[11.5px] text-[var(--text-muted)]">默认专业深色终端，支持浅色模式</div>
            </div>
            <div className="flex p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              {([['dark', '深色'], ['light', '浅色']] as [ThemeMode, string][]).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTheme(k)}
                  className={`px-3 py-1 text-[12px] rounded-sm cursor-pointer ${
                    theme === k ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-medium text-[var(--text-primary)]">涨跌配色习惯</div>
              <div className="text-[11.5px] text-[var(--text-muted)]">全站数字与图表同步切换</div>
            </div>
            <div className="flex p-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              {([['green_up', '绿涨红跌'], ['red_up', '红涨绿跌']] as [ColorConvention, string][]).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setConv(k)}
                  className={`px-3 py-1 text-[12px] rounded-sm cursor-pointer ${
                    conv === k ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-medium text-[var(--text-primary)]">默认市场范围</div>
              <div className="text-[11.5px] text-[var(--text-muted)]">切换后所有表格同步过滤</div>
            </div>
            <select
              aria-label="默认市场范围"
              value={market}
              onChange={(e) => setMarket(e.target.value as MarketType)}
              className="px-2.5 py-1 text-[12px] rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
            >
              <option value="ALL">全部市场 (A股 + 美股)</option>
              <option value="US">美股市场</option>
              <option value="CN">A股市场</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-medium text-[var(--text-primary)]">默认时间窗口</div>
              <div className="text-[11.5px] text-[var(--text-muted)]">仅对适用高频数据生效，13F固定按季比较</div>
            </div>
            <select
              aria-label="默认时间窗口"
              value={timeWindow}
              onChange={(e) => setTimeWindow(e.target.value as TimeWindow)}
              className="px-2.5 py-1 text-[12px] font-mono-num rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
            >
              {(['1D', '7D', '30D', '90D', '180D', '1Y'] as TimeWindow[]).map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Risk Constraints */}
      <section className="terminal-panel p-4 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">组合风控约束参数</h2>
            <p className="text-[11.5px] text-[var(--text-muted)]">修改后即时同步至「我的组合」页超限预警</p>
          </div>
          <button
            type="button"
            onClick={() => updateConstraints(DEFAULT_CONSTRAINTS)}
            className="text-[12px] text-[var(--accent)] hover:underline cursor-pointer"
          >
            恢复默认参数
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {constraintFields.map((f) => (
            <label key={f.key} className="block space-y-1">
              <span className="text-[12px] text-[var(--text-secondary)]">{f.label}</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={f.min}
                  max={f.max}
                  value={constraints[f.key]}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    if (Number.isFinite(num)) {
                      updateConstraints({ [f.key]: Math.max(f.min, Math.min(f.max, num)) });
                    }
                  }}
                  className="w-full px-2.5 py-1.5 font-mono-num text-[13px] rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
                <span className="text-[12px] text-[var(--text-muted)] shrink-0">{f.unit}</span>
              </div>
            </label>
          ))}
        </div>
      </section>

      {/* Data Source & API Notice */}
      <section className="terminal-panel p-4 space-y-2">
        <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">数据源说明与接口状态</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px] pt-1">
          <div className="terminal-elevated p-3">
            <div className="text-[var(--text-muted)]">当前数据模式</div>
            <div className="text-[14px] font-semibold text-[var(--sig-warn)] mt-0.5">{dataService.dataSourceMode} 演示数据</div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1">
              全部32只A股/美股数据由统一数据层提供，真实公司名称仅作演示标的，不构成真实行情或投资建议。
            </p>
          </div>
          <div className="terminal-elevated p-3">
            <div className="text-[var(--text-muted)]">数据更新时间</div>
            <div className="font-mono-num text-[14px] font-semibold text-[var(--text-primary)] mt-0.5">
              {dataService.lastSyncDate} {dataService.lastSyncTime}
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1">
              13F与基金季报固定标记披露滞后期；缺失值统一显示「—」。
            </p>
          </div>
          <div className="terminal-elevated p-3">
            <div className="text-[var(--text-muted)]">后端接入层</div>
            <div className="font-mono-num text-[13px] font-semibold text-[var(--accent)] mt-0.5">
              src/services/dataService.ts
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1">
              已解耦为统一数据适配器接口，后续可直接替换为A股/美股真实后端生产API。
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
