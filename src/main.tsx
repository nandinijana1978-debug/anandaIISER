import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import {FirebaseProvider} from './components/FirebaseProvider.tsx';
import {NsicgpConfigProvider} from './components/NsicgpConfigProvider.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <FirebaseProvider>
      <NsicgpConfigProvider>
        <App />
      </NsicgpConfigProvider>
    </FirebaseProvider>
  </ErrorBoundary>
);
