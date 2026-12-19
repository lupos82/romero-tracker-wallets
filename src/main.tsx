import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import App from './App'
import { AppProvider } from './lib/store'

declare global {
  interface Window {
    /** Cuenta opcional (Google o correo) definida en public/account-sync.js. */
    RTWAccount?: { start(): Promise<boolean> | boolean; readonly mode: string; readonly uid?: string | null; getItem(k: string): string | null; setItem(k: string, v: string): void; clear(): void }
  }
}

// Copia de la app para abrirla sin conexión (solo en HTTPS o en local).
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}) })
}

// Primero se resuelve la sesión (invitado o cuenta) y después se pinta la app.
Promise.resolve(window.RTWAccount ? window.RTWAccount.start() : true).then(ready => {
  if (!ready) return
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <AppProvider><App /></AppProvider>
    </React.StrictMode>,
  )
})
