/**
 * กราฟ SVG ล้วน (ไม่มี animation) — ใช้ในเอกสาร PDF และสไลด์ เพื่อให้ส่งออกเป็นภาพได้คมชัดและตรงกับที่เห็น
 */
import { num } from '@/lib/format';

export interface BarSeries { key: string; label: string; color: string }

export function GroupedBarsSvg({
  data, series, width = 900, height = 420, font = 'Kanit', fontSize = 16, max,
}: {
  data: Array<{ label: string } & Record<string, number | string>>;
  series: BarSeries[];
  width?: number;
  height?: number;
  font?: string;
  fontSize?: number;
  max?: number;
}) {
  const padL = 56, padR = 16, padT = 36, padB = 74;
  const w = width - padL - padR, h = height - padT - padB;
  const vmax = max ?? Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
  const nice = niceMax(vmax);
  const gw = w / Math.max(1, data.length);
  const bw = Math.min(46, (gw * 0.78) / series.length);
  const ticks = 4;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ fontFamily: font }}>
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const v = (nice / ticks) * i;
        const y = padT + h - (v / nice) * h;
        return (
          <g key={i}>
            <line x1={padL} x2={padL + w} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray={i ? '4 4' : undefined} />
            <text x={padL - 8} y={y + 5} textAnchor="end" fontSize={fontSize * 0.8} fill="#64748b">{num(v)}</text>
          </g>
        );
      })}
      {data.map((d, gi) => {
        const gx = padL + gi * gw + (gw - bw * series.length) / 2;
        return (
          <g key={gi}>
            {series.map((s, si) => {
              const v = Number(d[s.key]) || 0;
              const bh = (v / nice) * h;
              const x = gx + si * bw;
              return (
                <g key={s.key}>
                  <rect x={x + 2} y={padT + h - bh} width={bw - 4} height={Math.max(bh, 0.5)} rx={3} fill={s.color} />
                  <text x={x + bw / 2} y={padT + h - bh - 6} textAnchor="middle" fontSize={fontSize * 0.72} fontWeight={600} fill="#334155">{num(v)}</text>
                </g>
              );
            })}
            <text x={padL + gi * gw + gw / 2} y={padT + h + 26} textAnchor="middle" fontSize={fontSize} fontWeight={600} fill="#1e293b">{d.label}</text>
          </g>
        );
      })}
      <g transform={`translate(${padL}, ${height - 18})`}>
        {series.map((s, i) => {
          const x = i * ((w) / series.length);
          return (
            <g key={s.key} transform={`translate(${x},0)`}>
              <rect width={14} height={14} y={-12} rx={3} fill={s.color} />
              <text x={20} fontSize={fontSize * 0.8} fill="#334155">{s.label}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export function RadarSvg({
  axes, series, size = 420, font = 'Kanit', fontSize = 15,
}: {
  axes: string[];
  series: Array<{ label: string; color: string; values: number[]; dashed?: boolean; fillOpacity?: number }>;
  size?: number;
  font?: string;
  fontSize?: number;
}) {
  const cx = size / 2, cy = size / 2 + 6, r = size / 2 - 70;
  const n = axes.length;
  const pt = (i: number, v: number) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [cx + Math.cos(a) * r * (v / 100), cy + Math.sin(a) * r * (v / 100)];
  };
  const poly = (vals: number[]) => vals.map((v, i) => pt(i, Math.max(0, Math.min(100, v))).join(',')).join(' ');
  return (
    <svg width={size} height={size + 30} viewBox={`0 0 ${size} ${size + 30}`} style={{ fontFamily: font }}>
      {[25, 50, 75, 100].map((l) => (
        <polygon key={l} points={poly(Array(n).fill(l))} fill="none" stroke="#cbd5e1" strokeWidth={1} />
      ))}
      {axes.map((_, i) => {
        const [x, y] = pt(i, 100);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#e2e8f0" />;
      })}
      {[25, 50, 75, 100].map((l) => (
        <text key={l} x={cx + 4} y={cy - (r * l) / 100 + 4} fontSize={fontSize * 0.65} fill="#94a3b8">{l}</text>
      ))}
      {series.map((s) => (
        <g key={s.label}>
          <polygon points={poly(s.values)} fill={s.color} fillOpacity={s.fillOpacity ?? 0.22} stroke={s.color} strokeWidth={2.5} strokeDasharray={s.dashed ? '6 5' : undefined} />
          {s.values.map((v, i) => {
            const [x, y] = pt(i, Math.max(0, Math.min(100, v)));
            return <circle key={i} cx={x} cy={y} r={4} fill={s.color} />;
          })}
        </g>
      ))}
      {axes.map((a, i) => {
        const [x, y] = pt(i, 122);
        return <text key={a} x={x} y={y + 5} textAnchor="middle" fontSize={fontSize} fontWeight={600} fill="#1e293b">{a}</text>;
      })}
      <g transform={`translate(${size / 2 - (series.length * 170) / 2}, ${size + 18})`}>
        {series.map((s, i) => (
          <g key={s.label} transform={`translate(${i * 170},0)`}>
            <rect width={13} height={13} y={-11} rx={3} fill={s.color} />
            <text x={18} fontSize={fontSize * 0.78} fill="#334155">{s.label}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}

export function DonutSvg({
  parts, size = 260, thickness = 42, centerTop, centerBottom, font = 'Kanit',
}: {
  parts: Array<{ value: number; color: string }>;
  size?: number;
  thickness?: number;
  centerTop?: string;
  centerBottom?: string;
  font?: string;
}) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const r = size / 2 - thickness / 2 - 2;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ fontFamily: font }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eef2f7" strokeWidth={thickness} />
      {parts.filter((p) => p.value > 0).map((p, i) => {
        const len = (p.value / total) * c;
        const el = (
          <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={thickness}
            strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        );
        acc += len;
        return el;
      })}
      {centerTop && <text x="50%" y="48%" textAnchor="middle" fontSize={size * 0.15} fontWeight={700} fill="#0f172a">{centerTop}</text>}
      {centerBottom && <text x="50%" y="62%" textAnchor="middle" fontSize={size * 0.065} fill="#64748b">{centerBottom}</text>}
    </svg>
  );
}

export function HBar({ value, max, color, track = '#e2e8f0', height = 12 }: { value: number; max: number; color: string; track?: string; height?: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div style={{ height, background: track, borderRadius: height, overflow: 'hidden', width: '100%' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: height }} />
    </div>
  );
}

function niceMax(v: number) {
  if (v <= 0) return 10;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const m = v / p;
  const n = m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 4 ? 4 : m <= 5 ? 5 : 10;
  return n * p * (n * p < v * 1.08 ? 1.25 : 1);
}
