import { defineConfig, loadEnv } from "vite";
import type { PluginOption } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { visualizer } from "rollup-plugin-visualizer";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '');

  // Some shells export VITE_* as empty strings. Vite gives process env precedence
  // over .env files, so we only backfill when variables are missing/empty.
  if (!process.env.VITE_SUPABASE_URL && env.VITE_SUPABASE_URL) {
    process.env.VITE_SUPABASE_URL = env.VITE_SUPABASE_URL;
  }

  if (!process.env.VITE_SUPABASE_PUBLISHABLE_KEY && env.VITE_SUPABASE_PUBLISHABLE_KEY) {
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  }

  return {
    server: {
      host: "::",
      port: 8080,
    },
    plugins: [
      react(),
      {
        name: 'public-social-preview-config',
        apply: 'build',
        generateBundle() {
          const url = process.env.VITE_SUPABASE_URL;
          const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
          // The same public anonymous credential is already bundled into the SPA.
          if (!url || !key || key.startsWith('sb_secret_')) return;
          if (!key.startsWith('sb_publishable_')) {
            try {
              if (JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role !== 'anon') return;
            } catch { return; }
          }
          this.emitFile({ type: 'asset', fileName: 'social-public-config.json', source: JSON.stringify({ url, key }) });
        },
      } as PluginOption,
      command === 'build' && (visualizer({
        open: false,
        brotliSize: true,
        filename: 'dist/stats.html',
      }) as PluginOption),
      VitePWA({
        // Let the browser activate a waiting update after all existing clients close.
        registerType: 'prompt',
        injectRegister: false,
        // Cloudflare Access preview origins require credentials for manifest reads.
        useCredentials: true,
        manifest: {
          name: 'Tube O2',
          short_name: 'Tube O2',
          description: 'Cultural video curation platform with human curators',
          theme_color: '#1a1a1a',
          background_color: '#ffffff',
          display: 'standalone',
          scope: '/',
          start_url: '/',
          lang: 'pt',
          shortcuts: [
            {
              "name": "Vídeos",
              "short_name": "Vídeos",
              "description": "Explorar o catálogo de vídeos",
              "url": "/videos",
              "icons": [
                {
                  "src": "/pwa-192x192.png",
                  "sizes": "192x192",
                  "type": "image/png"
                }
              ]
            },
            {
              "name": "TV Tube",
              "short_name": "TV Tube",
              "description": "Explorar programas e séries",
              "url": "/tv-tube",
              "icons": [
                {
                  "src": "/pwa-192x192.png",
                  "sizes": "192x192",
                  "type": "image/png"
                }
              ]
            },
            {
              "name": "Filmes",
              "short_name": "Filmes",
              "description": "Explorar o catálogo de cinema",
              "url": "/tv-tube?view=films",
              "icons": [
                {
                  "src": "/pwa-192x192.png",
                  "sizes": "192x192",
                  "type": "image/png"
                }
              ]
            },
            {
              "name": "Favoritos",
              "short_name": "Favoritos",
              "description": "Abrir os teus favoritos",
              "url": "/favorites",
              "icons": [
                {
                  "src": "/pwa-192x192.png",
                  "sizes": "192x192",
                  "type": "image/png"
                }
              ]
            }
          ],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          skipWaiting: false,
          clientsClaim: true,
          navigateFallback: '/index.html',
          globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,gif,webp,woff,woff2,ttf,eot}'],
          // Keep every application route and WOFF2 font available offline, but
          // do not pre-download duplicate legacy fonts or the institutional
          // downloadable brand pack, which is not the Tube O2 application UI.
          globIgnores: [
            '**/node_modules/**/*',
            'assets/space-grotesk-*.woff',
            'brand/o2t/**',
            'social-preview-default.png',
            'social-preview-replay.png',
            'stats.html',
            // Legacy PNG remains available online; the SVG is the offline fallback.
            'placeholder.png',
          ],
          // Never persist authenticated API responses in a shared browser cache.
          importScripts: ['purge-legacy-api-cache.js'],
        },
      }),
    ].filter((plugin): plugin is PluginOption => Boolean(plugin)),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      manifest: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            // Keep dynamically imported locales in independent chunks.

            if (!id.includes('node_modules')) return undefined;

            if (id.includes('/react-dom/') || id.includes('/react/')) return 'react-core';
            if (id.includes('react-router') || id.includes('@remix-run/router')) return 'router';
            if (id.includes('@tanstack/react-query')) return 'query';
            if (id.includes('@supabase/')) return 'supabase';
            if (id.includes('i18next') || id.includes('react-i18next')) return 'i18n';
            // Let the bundler partition UI primitives and icons by actual route usage.
            // A single package-wide chunk would eagerly pull in lazy-route modules
            // when the app shell imports even one primitive.
            if (id.includes('zod')) return 'zod';

            return undefined;
          },
        },
      },
    },
  };
});
