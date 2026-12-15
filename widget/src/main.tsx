import { createRoot } from 'react-dom/client';
import WidgetApp from './App';

function mount() {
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
