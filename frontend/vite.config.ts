import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: {
        name: 'DeutschQuest — Học tiếng Đức A1–B2 & Ausbildung',
        short_name: 'DeutschQuest',
        description: 'Sổ tay học tiếng Đức offline-first dành cho người Việt hướng tới Ausbildung tại Đức.',
        theme_color: '#1b6b63',
        background_color: '#f8f6f0',
        display: 'standalone',
        lang: 'vi',
        start_url: '/',
      },
      workbox: {
        // Cache ONLY public app shell static assets (never private API data or auth tokens)
        globPatterns: ['**/*.{js,css,html,svg,ico,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Private backend API MUST NEVER be cached in Service Worker
            urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
            handler: 'NetworkOnly',
          },
          {
            // Firebase Auth / Token / Emulator endpoints MUST NEVER be cached
            urlPattern: ({ url }) =>
              url.hostname.includes('identitytoolkit.googleapis.com') ||
              url.hostname.includes('securetoken.googleapis.com') ||
              url.hostname.includes('firestore.googleapis.com') ||
              url.port === '9099' ||
              url.port === '8080',
            handler: 'NetworkOnly',
          },
          {
            // Public static dictionary packages only
            urlPattern: ({ url }) => url.pathname.startsWith('/packs/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'deutschquest-public-packs-v1',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion': ['motion'],
          'vendor-ui': ['lucide-react', '@radix-ui/react-dialog', '@radix-ui/react-slot', 'class-variance-authority'],
          'vendor-firebase': ['firebase/app', 'firebase/auth'],
          'vendor-data': ['dexie', 'axios', '@tanstack/react-query', 'zustand', 'zod', 'react-hook-form'],
        },
      },
    },
  },
});
