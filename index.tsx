import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error("Root element not found");

const root = ReactDOM.createRoot(rootElement);
root.render(
  // StrictMode removed to prevent double-firing of camera init logic during dev
  // In production, StrictMode is fine but with webcam streams it can be annoying in React 18 dev.
  <App />
);