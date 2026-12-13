import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig({
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      manifest: {
        id: '/',
        name: 'Pace · Personal planner',
        short_name: 'Pace',
        description: 'Your personal tasks, time blocks and focus sessions',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#f8f8f3',
        theme_color: '#244f40',
        icons: [
          { src: '/pace-192.png', sizes: '192x192', type: 'image/png' },
          {
            src: '/pace-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,png,ico,woff2}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          supabase: ['@supabase/supabase-js'],
          validation: ['zod', 'rrule'],
        },
      },
    },
  },
})
