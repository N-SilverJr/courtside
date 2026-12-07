import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { VitePWA } from 'vite-plugin-pwa';

/** Same security headers as production (vercel.json), so previews and E2E run under the real CSP. */
const prodHeaders = Object.fromEntries(
  (JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as { headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }> }).headers
    .find((h) => h.source === '/(.*)')!
    .headers.map((h) => [h.key, h.value]),
);

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      injectRegister: false, // registered from src/components/pwa (update prompt)
      includeAssets: ['favicon.svg', 'favicon-64.png', 'apple-touch-icon.png'],
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Latin + Latin Extended cover player names (e.g. Dončić); other scripts load on demand.
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      manifest: {
        name: 'CourtSide — Basketball scores & stats',
        short_name: 'CourtSide',
        description: 'Live basketball scores, box scores, standings, teams, players and news.',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0B0F14',
        theme_color: '#0B0F14',
        categories: ['sports', 'news'],
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: '/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Scores', url: '/scores', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Favourites', url: '/favourites', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // Pre-bundle up front so a mid-session re-optimisation can't load two Reacts.
  optimizeDeps: {
    include: ['react', 'react-dom/client', 'react-router', '@tanstack/react-query', 'zustand', 'zustand/middleware', 'lucide-react', 'recharts'],
  },
  server: {
    port: 5173,
    // Dev only: forward /api to the Express server (override with API_PROXY_TARGET).
    proxy: { '/api': { target: process.env.API_PROXY_TARGET ?? 'http://localhost:4000', changeOrigin: true } },
  },
  preview: {
    port: 4173,
    headers: prodHeaders,
    proxy: { '/api': { target: process.env.API_PROXY_TARGET ?? 'http://localhost:4000', changeOrigin: true } },
  },
});
