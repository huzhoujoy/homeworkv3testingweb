import { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';

interface CorrelationMatrixTableProps {
  labels: string[];
  matrix: number[][];
}

const DARK_STOPS = ['#1B3A4B', '#18222F', '#324861', '#6E5B32', '#9C4249'];
const LIGHT_STOPS = ['#D6EAF8', '#F1F5F9', '#CBD5E1', '#F6D394', '#E5989B'];
const MIN = -0.2;
const MAX = 1;

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function colorAt(value: number, stops: string[]): string {
  const t = Math.max(0, Math.min(1, (value - MIN) / (MAX - MIN)));
  const scaled = t * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(scaled));
  const f = scaled - i;
  const a = hexToRgb(stops[i]);
  const b = hexToRgb(stops[i + 1]);
  const mix = a.map((c, k) => Math.round(c + (b[k] - c) * f));
  return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`;
}

/** 相关性矩阵表格视图（与热力图同一色阶） */
export function CorrelationMatrixTable({ labels, matrix }: CorrelationMatrixTableProps) {
  const theme = useAppStore((s) => s.theme);
  const stops = theme === 'dark' ? DARK_STOPS : LIGHT_STOPS;
  const rows = useMemo(
    () =>
      labels.map((label, i) => ({
        label,
        values: labels.map((_, j) => matrix[i]?.[j] ?? 0),
      })),
    [labels, matrix],
  );

  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-[2px] text-[11px] font-mono-num">
        <thead>
          <tr>
            <th className="sticky left-0 bg-[var(--bg-panel)] text-left font-normal text-[var(--text-muted)] pr-2" />
            {labels.map((l) => (
              <th
                key={l}
                className="px-1.5 py-1 font-normal text-[var(--text-secondary)] whitespace-nowrap text-center"
              >
                {l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th className="sticky left-0 bg-[var(--bg-panel)] text-left font-normal text-[var(--text-secondary)] pr-2 whitespace-nowrap">
                {r.label}
              </th>
              {r.values.map((v, j) => (
                <td
                  key={j}
                  className="px-1.5 py-[5px] text-center text-[var(--text-primary)] rounded-[2px] min-w-[46px]"
                  style={{ backgroundColor: colorAt(v, stops) }}
                >
                  {v.toFixed(2)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
