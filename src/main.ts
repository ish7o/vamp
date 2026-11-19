import './app.css'
import App from './App.svelte'
import { mount } from 'svelte'
import { APP_VERSION } from './storage/format.ts'

const app = mount(App, { target: document.getElementById('app')! })
export default app

// The dev server serves source modules at unhashed URLs, which the service worker's cache-first asset
// rule would hand back stale (old and new modules mixed). Only production builds get the worker; in dev
// any worker left from a build is removed along with its caches.
// The version in the script URL makes each release a new worker with its own caches.
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(APP_VERSION)}`).catch(() => {})
    })
  } else {
    navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {})
    window.caches?.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {})
  }
}

// Suppress double-tap zoom gestures while keeping text inputs editable
document.addEventListener(
  'dblclick',
  (e) => {
    const target = e.target as HTMLElement | null
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return
    }
    e.preventDefault()
  },
  { passive: false },
)

