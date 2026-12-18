import { observeEdits } from './updates/runtime'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './app/App'
import './style.css'
import './terminal.css'
import { watchDevice } from './data/mobile'
import { isNative } from './platform'

if (isNative()) {
  observeEdits()
  document.documentElement.classList.add('native')
} else if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js')
}
const queryClient = new QueryClient()
function start() {
  createRoot(document.getElementById('root')!).render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  )
}
if (isNative()) void watchDevice().catch(console.warn).finally(start)
else start()
