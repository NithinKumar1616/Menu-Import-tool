import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'

console.log('Main.tsx: Starting app render...');

try {
  const rootElement = document.getElementById('root');
  if (!rootElement) {
    throw new Error('Root element not found!');
  }

  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>
  );
  console.log('Main.tsx: App rendered successfully');
} catch (error) {
  console.error('Main.tsx: Fatal error:', error);
  document.body.innerHTML = `
    <div style="padding: 50px; text-align: center; background: #f0f0f0; min-height: 100vh;">
      <h1 style="color: red; font-size: 24px; margin-bottom: 20px;">Fatal Error</h1>
      <p style="color: #666; margin-bottom: 20px;">${String(error)}</p>
      <pre style="text-align: left; background: #fff; padding: 20px; border-radius: 5px; max-width: 800px; margin: 0 auto;">
        ${error instanceof Error ? error.stack : String(error)}
      </pre>
    </div>
  `;
}



