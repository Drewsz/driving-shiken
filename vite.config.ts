import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };

// Deploy path, e.g. "/driving-shiken/" for GitHub Pages project sites. Must start and end with "/".
const base = (() => {
  let b = process.env.BASE_PATH || '/';
  if (!b.startsWith('/')) b = `/${b}`;
  if (!b.endsWith('/')) b = `${b}/`;
  return b;
})();

/** Today's date in Japan as YYYYMMDD. */
function tokyoDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return parts.replaceAll('-', '');
}

/** "YYYYMMDD-<sha of all question files>" — the hash changes whenever any question changes. */
function dataVersion(): string {
  const dir = join(root, 'src/data/questions');
  const hash = createHash('sha256');
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  for (const f of files) {
    hash.update(f);
    hash.update('\0');
    hash.update(readFileSync(join(dir, f)));
    hash.update('\0');
  }
  return `${tokyoDate()}-${hash.digest('hex').slice(0, 7)}`;
}

/** Identifies the exact build: commit sha on CI, "local" otherwise. */
const buildId = `${tokyoDate()}-${(process.env.GITHUB_SHA ?? 'local').slice(0, 7)}`;

const PRECACHE_BUDGET_BYTES = 20 * 1024 * 1024;

/**
 * After the service worker is written, total the size of every precached file and warn if it passes the budget.
 * Runs after vite-plugin-pwa (closeBundle is sequential and this plugin is ordered "post").
 */
function precacheBudget(): Plugin {
  let outDir = 'dist';
  return {
    name: 'precache-budget',
    apply: 'build',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
    },
    closeBundle: {
      order: 'post',
      sequential: true,
      handler() {
        const sw = join(outDir, 'sw.js');
        if (!existsSync(sw)) {
          console.warn('\n[precache-budget] dist/sw.js not found; skipping precache size check');
          return;
        }
        const urls = [...readFileSync(sw, 'utf8').matchAll(/url:"([^"]+)"/g)].map((m) => decodeURIComponent(m[1]));
        let total = 0;
        let missing = 0;
        for (const u of new Set(urls)) {
          const f = join(outDir, u);
          if (existsSync(f)) total += statSync(f).size;
          else missing++;
        }
        const mb = (total / 1024 / 1024).toFixed(2);
        console.log(`\n[precache-budget] ${urls.length} precached files, ${mb} MB${missing ? ` (${missing} not found in dist)` : ''}`);
        if (total > PRECACHE_BUDGET_BYTES) {
          console.warn(`\x1b[33m[precache-budget] WARNING: precache is ${mb} MB, over the 20 MB budget. Shrink images or split the bank.\x1b[0m`);
        }
      },
    },
  };
}

export default defineConfig({
  base,
  build: {
    // The whole question bank is bundled into the app on purpose (it must work offline); don't warn about it.
    chunkSizeWarningLimit: 4000,
  },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __DATA_VERSION__: JSON.stringify(dataVersion()),
    __BUILD_ID__: JSON.stringify(buildId),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false, // registered from React via useRegisterSW
      // Icons are matched by globPatterns below; don't add them a second time.
      includeManifestIcons: false,
      manifest: {
        name: '本免学科 練習',
        short_name: '本免学科',
        description: '普通免許の本免学科試験の練習 (オフライン対応) — offline practice for the Japanese driving written test',
        lang: 'ja',
        start_url: './',
        scope: './',
        id: './',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#1f4fa3',
        background_color: '#f6f7f9',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell, the bundled question bank, every sign/scene image and the icons.
        // manifest.webmanifest is precached too: vite-plugin-pwa always adds it itself, so it is not globbed
        // here (globbing it as well would list it twice).
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
    precacheBudget(),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
