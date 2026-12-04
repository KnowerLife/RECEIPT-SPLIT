import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.ico',
        'favicon-16.png',
        'favicon-32.png',
        'icon.svg',
        'safari-pinned-tab.svg',
        'apple-touch-icon.png',
        'icon-192.png',
        'icon-512.png',
        'icon-maskable-512.png',
        'mstile-150x150.png',
        'browserconfig.xml',
        'tableau.json',
        'tableau.png',
        'og-image.png',
        'robots.txt',
        'sitemap.xml',
      ],
      manifest: {
        id: './',
        name: 'RECEIPT-SPLIT — разделить чек',
        short_name: 'RECEIPT-SPLIT',
        description:
          'Бесплатный сервис для разделения чека между друзьями: импорт фото, PDF, QR или OFD, расчёт переводов и экспорт.',
        lang: 'ru',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait-primary',
        background_color: '#efe8dd',
        theme_color: '#1f1a17',
        categories: ['finance', 'utilities', 'productivity'],
        icons: [
          { src: './icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: './icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: './icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          { src: './icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,xml,json}'],
        navigateFallbackDenylist: [/^\/.+/],
      },
    }),
  ],
  base: './',
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
    include: ['tests/unit/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'node_modules/**', 'dist/**'],
  },
});
