if (typeof window !== "undefined" && !window.storage) {
  window.storage = {
    async get(k) {
      const v = localStorage.getItem(k);
      return v ? { value: v } : null;
    },
    async set(k, v) { localStorage.setItem(k, v); },
    async delete(k) { localStorage.removeItem(k); },
    async list() { return { keys: Object.keys(localStorage) }; },
  };
}
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
