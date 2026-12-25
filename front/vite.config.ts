import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  server: { proxy: { '/api': 'http://127.0.0.1:3000' } },
  preview: { proxy: { '/api': 'http://127.0.0.1:3000' } },
  plugins: [
    react(),
    VitePWA({
      injectRegister: 'script',
      manifest: {
        id: '/',
        name: '악기·보컬 연습실',
        short_name: '연습실',
        lang: 'ko',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#f5f3ea',
        theme_color: '#174d44',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{html,js,css}'],
        navigateFallbackDenylist: [/^\/api(?:\/|\?|$)/],
      },
    }),
  ],
})
