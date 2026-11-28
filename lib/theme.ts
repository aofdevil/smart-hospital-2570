/**
 * Theme engine — สร้างเฉดสี 50–950 จากสีหลัก (HEX) เดียว แล้ว inject เป็น CSS variables
 * ใช้ได้ทั้ง UI ระบบ, เอกสาร PDF และสไลด์ (แต่ละส่วนตั้งสีแยกกันได้)
 */

export type Shade = 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950;
export const SHADES: Shade[] = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
export type Palette = Record<Shade, string>;

export interface ThemeColors {
  primary: string; // สีหลัก (header, ปุ่ม)
  accent: string; // สีเน้น (คะแนนจำเป็น / เตือน)
  mint: string; // สีรอง (พื้นหลังอ่อน / กราฟ)
}

export const THEME_PRESETS: Array<{ key: string; name: string; colors: ThemeColors }> = [
  { key: 'moph', name: 'MOPH Green (กระทรวงสาธารณสุข)', colors: { primary: '#136c3a', accent: '#ea7a1c', mint: '#4fd1a5' } },
  { key: 'teal', name: 'Digital Health Teal', colors: { primary: '#0f766e', accent: '#f59e0b', mint: '#5eead4' } },
  { key: 'indigo', name: 'Smart Indigo', colors: { primary: '#4338ca', accent: '#f97316', mint: '#818cf8' } },
  { key: 'ocean', name: 'Hospital Blue', colors: { primary: '#1d4ed8', accent: '#f59e0b', mint: '#38bdf8' } },
  { key: 'royal', name: 'Royal Purple', colors: { primary: '#6d28d9', accent: '#eab308', mint: '#c084fc' } },
  { key: 'rose', name: 'Rose Care', colors: { primary: '#be123c', accent: '#0ea5e9', mint: '#fda4af' } },
  { key: 'slate', name: 'Executive Slate', colors: { primary: '#334155', accent: '#0d9488', mint: '#94a3b8' } },
];

export function normalizeHex(hex: string, fallback = '#136c3a') {
  const h = (hex || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) return '#' + h.split('').map((c) => c + c).join('').toLowerCase();
  if (/^[0-9a-f]{6}$/i.test(h)) return '#' + h.toLowerCase();
  return fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = normalizeHex(hex).slice(1);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgbToHex([r, g, b]: number[]) {
  return '#' + [r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
}
function mix(a: number[], b: number[], t: number) {
  return a.map((x, i) => x + (b[i] - x) * t);
}

/** base color ถูกวางไว้ที่เฉด 600 (โทนหลักของปุ่ม/หัวตาราง) */
export function buildPalette(base: string): Palette {
  const rgb = hexToRgb(base);
  const white = [255, 255, 255];
  const black = [8, 12, 20];
  const map: Record<Shade, number> = { 50: 0.94, 100: 0.86, 200: 0.72, 300: 0.55, 400: 0.33, 500: 0.15, 600: 0, 700: -0.16, 800: -0.32, 900: -0.48, 950: -0.64 };
  const out = {} as Palette;
  for (const s of SHADES) {
    const t = map[s];
    out[s] = rgbToHex(t >= 0 ? mix(rgb, white, t) : mix(rgb, black, -t));
  }
  return out;
}

export function paletteCssVars(prefix: string, base: string) {
  const p = buildPalette(base);
  return SHADES.map((s) => `--${prefix}-${s}: ${hexToRgb(p[s]).join(' ')};`).join(' ');
}

export function themeCss(c: ThemeColors, selector = ':root') {
  return `${selector}{${paletteCssVars('primary', c.primary)} ${paletteCssVars('accent', c.accent)} ${paletteCssVars('mint', c.mint)}}`;
}

/** palette สำเร็จรูปสำหรับใช้ในกราฟ/สไลด์ (ค่าจริง HEX) */
export function resolveTheme(c: ThemeColors) {
  return { primary: buildPalette(c.primary), accent: buildPalette(c.accent), mint: buildPalette(c.mint) };
}
export type ResolvedTheme = ReturnType<typeof resolveTheme>;

/** สีตัวอักษรที่อ่านง่ายบนพื้นสีที่กำหนด */
export function readableOn(hex: string) {
  const [r, g, b] = hexToRgb(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#0f172a' : '#ffffff';
}
