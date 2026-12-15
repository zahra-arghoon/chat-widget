const timeFmt = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' });
const dateFmt = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long' });
const dateYearFmt = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long', year: 'numeric' });

export const formatTime = (iso: string) => timeFmt.format(new Date(iso));

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function sameDay(a: string, b: string) {
  return dayKey(new Date(a)) === dayKey(new Date(b));
}

export function formatDay(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (dayKey(d) === dayKey(today)) return 'امروز';
  if (dayKey(d) === dayKey(yesterday)) return 'دیروز';
  return d.getFullYear() === today.getFullYear() ? dateFmt.format(d) : dateYearFmt.format(d);
}

/** Converts Persian and Arabic-Indic digits to ASCII digits. */
export function normalizeDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660));
}

export const toFaDigits = (n: number) => n.toLocaleString('fa-IR');

/* ---------- colour helpers ---------- */

function parseHex(hex: string): [number, number, number] | null {
  const m = hex.trim().replace('#', '');
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

const toHex = (rgb: number[]) =>
  `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;

export function shade(hex: string, amount: number) {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  return toHex(rgb.map((v) => (amount < 0 ? v * (1 + amount) : v + (255 - v) * amount)));
}

function luminance(hex: string) {
  const rgb = parseHex(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** White or near-black text, whichever reads better on the colour. */
export function onColor(hex: string) {
  return luminance(hex) > 0.42 ? '#17181B' : '#FFFFFF';
}

export function safeColor(hex: string | undefined, fallback = '#0E7C66') {
  return hex && parseHex(hex) ? hex : fallback;
}

export function withAlpha(hex: string, alpha: number) {
  const rgb = parseHex(hex);
  return rgb ? `rgba(${rgb.join(',')},${alpha})` : hex;
}
