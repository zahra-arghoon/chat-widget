const timeFmt = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' });
const dateFmt = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long' });
const dateYearFmt = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('fa-IR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const shortDateFmt = new Intl.DateTimeFormat('fa-IR', { month: 'short', day: 'numeric' });
const rtf = new Intl.RelativeTimeFormat('fa', { numeric: 'auto' });

export const fa = (n: number) => n.toLocaleString('fa-IR');
export const formatTime = (iso: string) => timeFmt.format(new Date(iso));
export const formatDateTime = (iso?: string | null) => (iso ? dateTimeFmt.format(new Date(iso)) : '—');

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
export const sameDay = (a: string, b: string) => dayKey(new Date(a)) === dayKey(new Date(b));

export function formatDay(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (dayKey(d) === dayKey(today)) return 'امروز';
  if (dayKey(d) === dayKey(y)) return 'دیروز';
  return d.getFullYear() === today.getFullYear() ? dateFmt.format(d) : dateYearFmt.format(d);
}

/** Compact time for list rows: "۱۴:۲۰" today, "دیروز", or "۳ آذر". */
export function formatListTime(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const today = new Date();
  if (dayKey(d) === dayKey(today)) return timeFmt.format(d);
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (dayKey(d) === dayKey(y)) return 'دیروز';
  return shortDateFmt.format(d);
}

export function formatRelative(iso?: string | null) {
  if (!iso) return '—';
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 45) return 'همین حالا';
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
  return dateYearFmt.format(new Date(iso));
}

/** 4320 → "۱ ساعت و ۱۲ دقیقه" */
export function formatDuration(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const parts: string[] = [];
  if (days) parts.push(`${fa(days)} روز`);
  if (hours) parts.push(`${fa(hours)} ساعت`);
  if (minutes && !days) parts.push(`${fa(minutes)} دقیقه`);
  if (!parts.length) return 'کمتر از یک دقیقه';
  return parts.join(' و ');
}

export function displayName(p?: { name?: string | null; email?: string | null; publicId?: string } | null, fallback = 'بازدیدکننده') {
  if (!p) return fallback;
  return p.name?.trim() || p.email?.trim() || (p.publicId ? `${fallback} ${p.publicId.slice(0, 5).toUpperCase()}` : fallback);
}

export function initials(name: string) {
  const parts = name.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '؟';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const AVATAR_COLORS = [
  ['#E3F2EE', '#0E6B58'],
  ['#E8EEFB', '#2F4FA8'],
  ['#FBEDE4', '#A3471B'],
  ['#F3E8FA', '#7A3BA3'],
  ['#FDF3D6', '#8A6100'],
  ['#E6F4FA', '#17708F'],
  ['#FBE7EE', '#A8264F'],
  ['#ECEFE3', '#4D6B1F'],
];

export function avatarColors(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function parseDevice(ua?: string | null) {
  if (!ua) return null;
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : null;
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : null;
  return [browser, os].filter(Boolean).join(' · ') || null;
}

export const siteColor = (color?: string | null) => (color && /^#[0-9a-f]{6}$/i.test(color) ? color : '#0E7C66');
