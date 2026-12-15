export const styles = `
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; }

.root {
  --brand: #0E7C66;
  --brand-dark: #0A5C4C;
  --on-brand: #fff;
  --brand-soft: rgba(14,124,102,.1);
  --bg: #F6F5F2;
  --surface: #fff;
  --border: #E7E4DE;
  --text: #17181B;
  --text-2: #5B5E66;
  --text-3: #8C8F96;
  --danger: #BE123C;
  --shadow: 0 24px 64px rgba(23,24,27,.18), 0 2px 8px rgba(23,24,27,.06);
  --ease: cubic-bezier(.2,.8,.2,1);
  position: fixed;
  bottom: 20px;
  z-index: 2147483646;
  font-family: "Vazirmatn Variable", Vazirmatn, Tahoma, system-ui, sans-serif;
  font-size: 14px;
  line-height: 1.65;
  color: var(--text);
  direction: rtl;
  -webkit-font-smoothing: antialiased;
}
.root.right { right: 20px; }
.root.left { left: 20px; }

button { font: inherit; color: inherit; cursor: pointer; border: 0; background: none; padding: 0; }
button:focus-visible, textarea:focus-visible, input:focus-visible, a:focus-visible {
  outline: 2px solid var(--brand); outline-offset: 2px;
}
button:disabled { cursor: default; }

/* ---------- launcher ---------- */
.launcher {
  position: relative;
  width: 60px; height: 60px;
  border-radius: 50%;
  background: linear-gradient(145deg, var(--brand), var(--brand-dark));
  color: var(--on-brand);
  display: grid; place-items: center;
  box-shadow: 0 10px 28px rgba(23,24,27,.22), inset 0 1px 0 rgba(255,255,255,.18);
  transition: transform .2s var(--ease), box-shadow .2s var(--ease);
}
.right .launcher { margin-left: auto; }
.launcher:hover { transform: translateY(-2px) scale(1.04); box-shadow: 0 14px 34px rgba(23,24,27,.26); }
.launcher:active { transform: scale(.96); }
.launcher .ic { position: absolute; display: grid; transition: transform .28s var(--ease), opacity .2s; }
.launcher .ic-close { opacity: 0; transform: rotate(-90deg) scale(.5); }
.launcher.is-open .ic-chat { opacity: 0; transform: rotate(90deg) scale(.5); }
.launcher.is-open .ic-close { opacity: 1; transform: none; }
.badge {
  position: absolute; top: -2px; right: -2px;
  min-width: 22px; height: 22px; padding: 0 6px;
  border-radius: 999px; background: #E11D48; color: #fff;
  font-size: 12px; font-weight: 700; line-height: 22px; text-align: center;
  border: 2px solid #fff;
  animation: pop .3s var(--ease);
}
.left .badge { right: auto; left: -2px; }

/* ---------- teaser ---------- */
.teaser {
  position: absolute; bottom: 74px;
  width: max-content; max-width: 260px;
  background: var(--surface); color: var(--text);
  padding: 12px 16px 12px 36px;
  border-radius: 18px;
  box-shadow: 0 12px 32px rgba(23,24,27,.16);
  border: 1px solid var(--border);
  font-size: 14px; text-align: start;
  animation: rise .35s var(--ease);
  cursor: pointer;
}
.right .teaser { right: 0; border-bottom-right-radius: 6px; }
.left .teaser { left: 0; border-bottom-left-radius: 6px; padding: 12px 36px 12px 16px; }
.teaser-close {
  position: absolute; top: 8px; left: 8px;
  width: 22px; height: 22px; border-radius: 50%;
  display: grid; place-items: center; color: var(--text-3);
}
.left .teaser-close { left: auto; right: 8px; }
.teaser-close:hover { background: var(--bg); color: var(--text); }

/* ---------- panel ---------- */
.panel {
  position: absolute; bottom: 76px;
  width: min(384px, calc(100vw - 32px));
  height: min(660px, calc(100vh - 116px));
  display: flex; flex-direction: column;
  background: var(--bg);
  border-radius: 24px;
  overflow: hidden;
  box-shadow: var(--shadow);
  border: 1px solid rgba(23,24,27,.06);
  animation: open .26s var(--ease);
}
.right .panel { right: 0; transform-origin: bottom right; }
.left .panel { left: 0; transform-origin: bottom left; }

.header {
  position: relative;
  padding: 18px 18px 20px;
  background:
    radial-gradient(120% 140% at 100% 0%, rgba(255,255,255,.16), transparent 55%),
    linear-gradient(160deg, var(--brand), var(--brand-dark));
  color: var(--on-brand);
  flex-shrink: 0;
}
.header-row { display: flex; align-items: center; gap: 12px; }
.brand-avatar {
  position: relative;
  width: 44px; height: 44px; border-radius: 14px;
  display: grid; place-items: center;
  background: rgba(255,255,255,.18);
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.22);
  font-weight: 800; font-size: 18px;
  flex-shrink: 0;
}
.brand-avatar .dot {
  position: absolute; bottom: -2px; left: -2px;
  width: 12px; height: 12px; border-radius: 50%;
  background: #22C55E; border: 2px solid var(--brand-dark);
}
.brand-avatar .dot.off { background: #F59E0B; }
.header-text { flex: 1; min-width: 0; }
.title { font-weight: 750; font-size: 16px; line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.subtitle { font-size: 12.5px; opacity: .86; }
.icon-btn {
  width: 34px; height: 34px; border-radius: 10px;
  display: grid; place-items: center;
  color: inherit; opacity: .9;
  transition: background .15s, opacity .15s;
}
.icon-btn:hover { background: rgba(255,255,255,.16); opacity: 1; }

.conn {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 6px 12px; font-size: 12px;
  background: #FEF3C7; color: #92400E;
}
.conn .spin { width: 10px; height: 10px; border-radius: 50%; border: 2px solid currentColor; border-top-color: transparent; animation: spin .8s linear infinite; }

.banner {
  display: flex; align-items: flex-start; gap: 8px;
  margin: 10px 12px 0; padding: 10px 12px;
  border-radius: 12px; background: #FFE4E6; color: #9F1239;
  font-size: 13px;
}
.banner span { flex: 1; }
.banner button { display: grid; color: inherit; opacity: .7; }

/* ---------- messages ---------- */
.scroller { position: relative; flex: 1; min-height: 0; }
.messages {
  height: 100%;
  overflow-y: auto;
  padding: 16px 14px 8px;
  scroll-behavior: smooth;
  overscroll-behavior: contain;
}
.messages::-webkit-scrollbar { width: 6px; }
.messages::-webkit-scrollbar-thumb { background: rgba(23,24,27,.14); border-radius: 6px; }

.day {
  display: flex; justify-content: center; margin: 10px 0 12px;
}
.day span {
  font-size: 11.5px; color: var(--text-3);
  background: rgba(23,24,27,.05); padding: 2px 10px; border-radius: 999px;
}

.row { display: flex; align-items: flex-end; gap: 8px; margin-top: 2px; }
.row.first { margin-top: 12px; }
.row.mine { justify-content: flex-end; }
.row-avatar { width: 28px; height: 28px; flex-shrink: 0; }
.row-avatar > div {
  width: 28px; height: 28px; border-radius: 9px;
  display: grid; place-items: center;
  background: linear-gradient(145deg, var(--brand), var(--brand-dark));
  color: var(--on-brand); font-size: 12px; font-weight: 800;
}
.stack { display: flex; flex-direction: column; max-width: 78%; min-width: 0; }
.row.mine .stack { align-items: flex-end; }

.bubble {
  position: relative;
  padding: 9px 13px 7px;
  border-radius: 18px;
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: 0 1px 1px rgba(23,24,27,.03);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 14px;
}
.row:not(.mine) .bubble { border-top-right-radius: 6px; border-bottom-right-radius: 6px; }
.row:not(.mine).first .bubble { border-top-right-radius: 18px; }
.row.mine .bubble {
  background: var(--brand); color: var(--on-brand); border-color: transparent;
  border-top-left-radius: 6px; border-bottom-left-radius: 6px;
}
.row.mine.first .bubble { border-top-left-radius: 18px; }
.bubble a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }
.bubble.deleted { background: transparent; border: 1px dashed var(--border); color: var(--text-3); font-style: italic; box-shadow: none; }
.row.mine .bubble.deleted { color: var(--text-3); background: transparent; border-color: var(--border); }
.bubble.failed { opacity: .75; }
.bubble.pending { opacity: .85; }

.meta {
  display: flex; align-items: center; gap: 4px;
  margin-top: 2px; font-size: 11px; line-height: 1.4;
  color: var(--text-3);
  justify-content: flex-end;
}
.row.mine .bubble .meta { color: color-mix(in srgb, var(--on-brand) 72%, transparent); }
.meta .read { color: var(--on-brand); }
.row.mine .bubble.deleted .meta { color: var(--text-3); }

.failed-note {
  display: flex; align-items: center; gap: 6px; margin-top: 4px;
  color: var(--danger); font-size: 12px;
}
.failed-note button { color: var(--danger); font-weight: 700; display: inline-flex; gap: 4px; align-items: center; }

/* message action menu */
.actions-wrap { position: relative; display: flex; align-items: center; gap: 4px; }
.row.mine .actions-wrap { flex-direction: row-reverse; }
.more {
  width: 26px; height: 26px; border-radius: 8px;
  display: grid; place-items: center; color: var(--text-3);
  opacity: 0; transition: opacity .15s, background .15s;
}
.actions-wrap:hover .more, .actions-wrap:focus-within .more, .more[aria-expanded="true"] { opacity: 1; }
.more:hover { background: rgba(23,24,27,.06); color: var(--text); }
@media (hover: none) { .more { opacity: .7; } }
.menu {
  position: absolute; bottom: calc(100% + 4px); left: 0; z-index: 5;
  min-width: 140px; padding: 4px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
  box-shadow: 0 12px 32px rgba(23,24,27,.14);
  animation: pop .16s var(--ease);
}
.menu button {
  width: 100%; display: flex; align-items: center; gap: 8px;
  padding: 8px 10px; border-radius: 8px; font-size: 13px; text-align: start;
}
.menu button:hover, .menu button:focus-visible { background: var(--bg); outline: none; }
.menu button.danger { color: var(--danger); }
.menu .confirm { padding: 8px 10px 6px; font-size: 12.5px; color: var(--text-2); }
.menu .confirm-row { display: flex; gap: 4px; padding: 0 4px 4px; }
.menu .confirm-row button { justify-content: center; }
.menu .confirm-row .danger { background: #FFE4E6; }

.edit-box { display: flex; flex-direction: column; gap: 6px; min-width: 220px; }
.edit-box textarea {
  width: 100%; resize: none; border: 0; outline: none; background: rgba(255,255,255,.16);
  color: inherit; font: inherit; border-radius: 10px; padding: 6px 8px; min-height: 40px;
}
.edit-actions { display: flex; gap: 6px; justify-content: flex-end; }
.edit-actions button { font-size: 12px; padding: 3px 10px; border-radius: 999px; background: rgba(255,255,255,.2); color: inherit; }
.edit-actions button.save { background: var(--on-brand); color: var(--brand); font-weight: 700; }

.new-pill {
  position: absolute; bottom: 10px; left: 50%; transform: translateX(-50%);
  display: inline-flex; align-items: center; gap: 6px;
  padding: 6px 12px; border-radius: 999px;
  background: var(--text); color: #fff; font-size: 12.5px;
  box-shadow: 0 8px 20px rgba(23,24,27,.22);
  animation: rise .2s var(--ease);
}

/* ---------- quick replies ---------- */
.quick { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; padding: 12px 0 4px; }
.chip {
  padding: 7px 13px; border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--brand) 40%, transparent);
  color: var(--brand-dark); background: var(--surface);
  font-size: 13px; transition: background .15s, transform .15s;
  animation: rise .3s var(--ease) both;
}
.chip:hover { background: var(--brand-soft); transform: translateY(-1px); }

/* ---------- prechat ---------- */
.prechat {
  margin: 12px 0 4px 36px;
  padding: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 18px;
  box-shadow: 0 6px 20px rgba(23,24,27,.05);
  animation: rise .3s var(--ease);
}
.prechat h3 { margin: 0 0 4px; font-size: 14.5px; font-weight: 750; }
.prechat p { margin: 0 0 12px; color: var(--text-2); font-size: 13px; }
.field { display: block; margin-bottom: 10px; }
.field span { display: block; font-size: 12.5px; color: var(--text-2); margin-bottom: 4px; font-weight: 600; }
.field input {
  width: 100%; height: 42px; padding: 0 12px;
  border-radius: 12px; border: 1px solid var(--border); background: var(--bg);
  font: inherit; color: var(--text); transition: border-color .15s, box-shadow .15s, background .15s;
}
.field input:focus { outline: none; border-color: var(--brand); background: #fff; box-shadow: 0 0 0 3px var(--brand-soft); }
.field input[dir="ltr"] { text-align: right; }
.field.invalid input { border-color: var(--danger); }
.field em { display: block; font-style: normal; color: var(--danger); font-size: 12px; margin-top: 4px; }
.primary {
  width: 100%; height: 44px; border-radius: 12px;
  background: var(--brand); color: var(--on-brand);
  font-weight: 700; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  transition: filter .15s, transform .1s;
}
.primary:hover:not(:disabled) { filter: brightness(1.06); }
.primary:active:not(:disabled) { transform: scale(.99); }
.primary:disabled { opacity: .6; }
.btn-spin { width: 16px; height: 16px; border-radius: 50%; border: 2px solid currentColor; border-top-color: transparent; animation: spin .7s linear infinite; }

/* ---------- composer ---------- */
.composer {
  position: relative;
  flex-shrink: 0;
  padding: 10px 12px 8px;
  background: var(--surface);
  border-top: 1px solid var(--border);
}
.composer-box {
  display: flex; align-items: flex-end; gap: 6px;
  padding: 6px 6px 6px 6px;
  border: 1px solid var(--border); border-radius: 16px; background: var(--bg);
  transition: border-color .15s, box-shadow .15s, background .15s;
}
.composer-box:focus-within { border-color: var(--brand); background: #fff; box-shadow: 0 0 0 3px var(--brand-soft); }
.composer textarea {
  flex: 1; resize: none; border: 0; outline: none; background: transparent;
  font: inherit; color: var(--text); line-height: 1.6;
  padding: 6px 6px; max-height: 120px; min-height: 34px;
}
.composer textarea::placeholder { color: var(--text-3); }
.tool {
  width: 34px; height: 34px; border-radius: 10px;
  display: grid; place-items: center; color: var(--text-3); flex-shrink: 0;
  transition: background .15s, color .15s;
}
.tool:hover, .tool[aria-expanded="true"] { background: rgba(23,24,27,.06); color: var(--text); }
.send {
  width: 36px; height: 36px; border-radius: 12px; flex-shrink: 0;
  display: grid; place-items: center;
  background: var(--brand); color: var(--on-brand);
  transition: transform .15s var(--ease), opacity .15s, background .15s;
}
.send:disabled { background: rgba(23,24,27,.08); color: var(--text-3); }
.send:not(:disabled):hover { transform: scale(1.06); }
.emoji-pop {
  position: absolute; bottom: calc(100% - 2px); right: 12px; left: 12px;
  display: grid; grid-template-columns: repeat(8, 1fr); gap: 2px;
  padding: 8px; background: var(--surface);
  border: 1px solid var(--border); border-radius: 16px;
  box-shadow: 0 12px 32px rgba(23,24,27,.14);
  animation: pop .16s var(--ease);
}
.emoji-pop button { height: 36px; border-radius: 10px; font-size: 20px; font-family: "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif; }
.emoji-pop button:hover { background: var(--bg); }
.footer { text-align: center; font-size: 11px; color: var(--text-3); padding-top: 6px; }
.footer b { font-weight: 700; color: var(--text-2); }

.loading { flex: 1; display: grid; place-items: center; color: var(--text-3); }
.loading .spin { width: 22px; height: 22px; border-radius: 50%; border: 2.5px solid var(--border); border-top-color: var(--brand); animation: spin .8s linear infinite; }

.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

@keyframes open { from { opacity: 0; transform: translateY(12px) scale(.96); } to { opacity: 1; transform: none; } }
@keyframes rise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@keyframes pop { from { opacity: 0; transform: scale(.9); } to { opacity: 1; transform: none; } }
@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 480px) {
  .root { bottom: 16px; }
  .root.right { right: 16px; }
  .root.left { left: 16px; }
  .panel {
    position: fixed; inset: 0; width: 100vw; height: 100dvh; border-radius: 0; border: 0;
    padding-bottom: env(safe-area-inset-bottom);
  }
  .header { padding-top: calc(16px + env(safe-area-inset-top)); }
  .root.is-open .launcher { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
}
`;
