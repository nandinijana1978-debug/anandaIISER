import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import {FirebaseProvider} from './components/FirebaseProvider.tsx';
import {NsicgpConfigProvider} from './components/NsicgpConfigProvider.tsx';
import './index.css';

if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) {
      const scriptUrl = reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '';
      if (scriptUrl.includes('/dev-dist/') || scriptUrl.endsWith('/sw.js')) {
        void reg.unregister();
      }
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <FirebaseProvider>
      <NsicgpConfigProvider>
        <App />
      </NsicgpConfigProvider>
    </FirebaseProvider>
  </ErrorBoundary>
);
