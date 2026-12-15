# Goftino — design system & UX brief

This file is the shared source of truth for the dashboard (`dashboard/`) and the
embeddable widget (`widget/`). Both are rebuilt on the existing stack
(React 19 + Vite + TypeScript + socket.io-client) against the existing NestJS API
in `backend/`. No CSS framework: hand-written CSS with custom properties.

## Language & direction
- UI language is Persian (`fa`), `dir="rtl"` everywhere. All copy is Persian.
- Font: Vazirmatn, bundled with `@fontsource-variable/vazirmatn` (no CDN).
- Numbers, times and dates go through `Intl` with locale `fa-IR`
  (e.g. `new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' })`).
- Relative times ("۲ دقیقه پیش", "دیروز") through `Intl.RelativeTimeFormat('fa')`.

## Visual language
Calm, warm, precise. A tool people sit in for eight hours: low noise, clear hierarchy,
colour reserved for meaning.

Tokens (light):
- `--bg: #F6F5F2` app background (warm paper)
- `--surface: #FFFFFF`, `--surface-2: #FBFAF8`, `--hover: #F1EFEA`
- `--border: #E7E4DE`, `--border-strong: #D6D2CA`
- `--text: #17181B`, `--text-2: #5B5E66`, `--text-3: #8C8F96`
- `--accent: #0E7C66` (deep emerald), `--accent-hover: #0A6855`,
  `--accent-soft: #E3F2EE`, `--accent-contrast: #FFFFFF`
- `--warn: #B45309`, `--warn-soft: #FEF3C7` (needs answer / waiting)
- `--danger: #C2410C` … use `#BE123C` for destructive, `--danger-soft: #FFE4E6`
- `--note: #FFF7DB`, `--note-border: #F2DF9B` (internal notes)
- `--online: #16A34A`, `--away: #F59E0B`, `--offline: #A1A1AA`
- Radius: 8 (controls), 12 (cards), 16 (panels), 999 (pills)
- Shadow: `0 1px 2px rgba(23,24,27,.04), 0 4px 16px rgba(23,24,27,.06)`;
  overlay shadow `0 24px 64px rgba(23,24,27,.18)`
- Spacing scale 4/8/12/16/20/24/32. Base font 14px, line-height 1.6.
Dark theme: same token names under `[data-theme="dark"]`
(`--bg #0F1012`, `--surface #17181B`, `--surface-2 #1C1D21`, `--hover #232429`,
`--border #2A2C31`, `--text #ECEDEF`, `--text-2 #A4A7AE`, `--text-3 #6F727A`,
`--accent #2BB596`, `--accent-soft #12302A`, `--note #2A2513`).
Default follows `prefers-color-scheme`; a toggle in the UI overrides and persists.

Motion: 120–200ms ease-out for hover/press, 220ms for panels; respect
`prefers-reduced-motion`. Icons: one consistent inline-SVG set (1.75 stroke,
24 grid, `currentColor`) in a single `icons.tsx` file. No emoji as UI icons.

## Interaction rules (apply to both apps)
- Never use `window.prompt`, `window.alert` or `window.confirm`. Use in-app
  modals/popovers and toasts.
- Every async action shows progress (button spinner/disabled) and reports the
  result as a toast; errors are readable Persian text, not raw codes.
- Destructive actions confirm in a modal; the most dangerous (delete site)
  requires typing the site name.
- People are picked from lists (site members), never by typing user IDs.
- Empty states have a short line of guidance and, where it fits, the next action.
- Keyboard: Enter sends, Shift+Enter new line, Esc closes overlays, visible focus rings.

## widgetSettings (free JSON on the site config)
Both apps share this shape, stored in `config.widgetSettings`:
```ts
type WidgetSettings = {
  title?: string;          // header title, default: site name
  subtitle?: string;       // default: "معمولاً در چند دقیقه پاسخ می‌دهیم"
  position?: 'right' | 'left';  // default 'right' (physical screen side)
  quickReplies?: string[]; // chips shown before the first message
  teaser?: string;         // bubble next to the launcher, '' = off
};
```
