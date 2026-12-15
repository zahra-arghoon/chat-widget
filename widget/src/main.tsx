import { createRoot } from 'react-dom/client';
import fontCss from '@fontsource-variable/vazirmatn/index.css?inline';
import WidgetApp from './App';

/**
 * @font-face rules are ignored inside a shadow root, so the font is registered on
 * the host document once. Everything else lives in the shadow root.
 */
function registerFont() {
  if (document.getElementById('goftino-font')) return;
  const style = document.createElement('style');
  style.id = 'goftino-font';
  style.textContent = fontCss;
  document.head.appendChild(style);
}

function mount() {
  if (document.getElementById('goftino-widget-host')) return;
  registerFont();
  const host = document.createElement('div');
  host.id = 'goftino-widget-host';
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });
  const mountPoint = document.createElement('div');
  shadow.appendChild(mountPoint);

  createRoot(mountPoint).render(<WidgetApp />);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mount);
} else {
  mount();
}
