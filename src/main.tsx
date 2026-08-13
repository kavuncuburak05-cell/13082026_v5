import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const originalFetch = window.fetch;
window.fetch = async (...args) => {
  try {
    return await originalFetch(...args);
  } catch (error) {
    if (error instanceof TypeError && args[0]?.toString().includes('sentry.io')) {
      return new Response(null, { status: 200 });
    }
    throw error;
  }
};

createRoot(document.getElementById('root')!).render(
  <App />
);
