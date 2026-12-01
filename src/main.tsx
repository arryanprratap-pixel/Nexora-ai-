import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => {
      for (const reg of regs) {
        if (reg.active?.scriptURL.endsWith('/sw.js') || reg.waiting?.scriptURL.endsWith('/sw.js')) {
          reg.unregister().catch(() => {});
        }
      }
    })
    .catch(() => {});
}
