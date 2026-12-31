import { useState } from 'react';
import { Columns3, Check } from 'lucide-react';

export interface ColumnOption {
  key: string;
  label: string;
  group: string;
  locked?: boolean;
}

interface ColumnSettingsProps {
  options: ColumnOption[];
  visibleKeys: string[];
  onChange: (nextKeys: string[]) => void;
  onReset?: () => void;
}

export function ColumnSettings({ options, visibleKeys, onChange, onReset }: ColumnSettingsProps) {
  const [open, setOpen] = useState(false);

  const toggle = (key: string) => {
    if (visibleKeys.includes(key)) {
      onChange(visibleKeys.filter((k) => k !== key));
    } else {
      onChange([...visibleKeys, key]);
    }
  };

  const groups = Array.from(new Set(options.map((o) => o.group)));

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-2.5 py-1 text-[12px] rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Columns3 className="w-3.5 h-3.5" />
        <span>列设置</span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">{visibleKeys.length}</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-label="表格列显示配置"
            className="absolute right-0 top-9 w-[280px] terminal-elevated z-40 overflow-hidden"
            style={{ boxShadow: 'var(--shadow-popover)' }}
          >
            <div className="px-3 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <span className="text-[12px] font-semibold text-[var(--text-primary)]">自定义显示字段</span>
              {onReset && (
                <button
                  type="button"
                  onClick={onReset}
                  className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                >
                  恢复默认
                </button>
              )}
            </div>
            <div className="max-h-[340px] overflow-y-auto p-2 space-y-2.5">
              {groups.map((group) => (
                <div key={group}>
                  <div className="px-1.5 pb-1 text-[11px] font-medium text-[var(--text-muted)]">
                    {group}
                  </div>
                  <div className="space-y-0.5">
                    {options
                      .filter((o) => o.group === group)
                      .map((opt) => {
                        const checked = visibleKeys.includes(opt.key);
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={opt.locked}
                            onClick={() => toggle(opt.key)}
                            className={`w-full flex items-center justify-between px-2 py-1 rounded text-[12px] text-left transition-colors ${
                              opt.locked
                                ? 'text-[var(--text-muted)] cursor-not-allowed'
                                : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {checked && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                          </button>
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
