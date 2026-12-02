import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import App from './App'
import { AppProvider } from './lib/store'

async function mount() {
  if (window.RTWAccount && !(await window.RTWAccount.start())) return
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <AppProvider><App /></AppProvider>
    </React.StrictMode>,
  )
}
void mount()
