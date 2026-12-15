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
