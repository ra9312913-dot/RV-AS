import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function oklabToRgba(Lraw: string, aRaw: string, bRaw: string, alphaRaw?: string): string {
  const L = Lraw.endsWith('%') ? parseFloat(Lraw) / 100 : parseFloat(Lraw);
  const a = parseFloat(aRaw);
  const b = parseFloat(bRaw);
  const alpha = alphaRaw !== undefined
    ? alphaRaw.endsWith('%')
      ? parseFloat(alphaRaw) / 100
      : parseFloat(alphaRaw)
    : 1;

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const toSrgb = (c: number) => {
    const clamped = Math.max(0, Math.min(1, c));
    const v =
      clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
    return Math.round(v * 255);
  };

  const r = toSrgb(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  const g = toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  const bl = toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);

  return alpha < 1 ? `rgba(${r},${g},${bl},${+alpha.toFixed(3)})` : `rgb(${r},${g},${bl})`;
}

function downlevelCssForAndroid81(css: string): string {
  // 1. Strip standalone `@layer a, b;` declarations
  let out = css.replace(/@layer\s+[^;{}]+;/g, '');

  // 2. Unwrap `@layer <name>{...}` blocks while preserving string literals
  while (/@layer\s+[^{]+\{/.test(out)) {
    const match = /@layer\s+[^{]+\{/.exec(out);
    if (!match) break;
    const start = match.index;
    const openBrace = start + match[0].length - 1;
    let depth = 1;
    let i = openBrace + 1;
    let inStr: string | null = null;
    while (i < out.length && depth > 0) {
      const ch = out[i];
      if (inStr) {
        if (ch === '\\') i++;
        else if (ch === inStr) inStr = null;
      } else {
        if (ch === '"' || ch === "'") inStr = ch;
        else if (ch === '{') depth++;
        else if (ch === '}') depth--;
      }
      i++;
    }
    const inner = out.slice(openBrace + 1, i - 1);
    out = out.slice(0, start) + inner + out.slice(i);
  }

  // 3. Convert Media Queries Level 4 range syntax `@media (width>=40rem)` -> `@media (min-width:40rem)`
  out = out
    .replace(/\(\s*width\s*>=\s*([^)]+)\)/g, '(min-width:$1)')
    .replace(/\(\s*width\s*<=\s*([^)]+)\)/g, '(max-width:$1)');

  // 4. Convert `oklab(...)` and `oklch(...)` colors to `rgb(...)` / `rgba(...)`
  out = out.replace(
    /oklab\(\s*([^\s/)]+)\s+([^\s/)]+)\s+([^\s/)]+)(?:\s*\/\s*([^)]+))?\s*\)/g,
    (_m, L, a, b, alpha) => oklabToRgba(L, a, b, alpha)
  );
  out = out.replace(
    /oklch\(\s*([^\s/)]+)\s+([^\s/)]+)\s+([^\s/)]+)(?:\s*\/\s*([^)]+))?\s*\)/g,
    (_m, L, C, H, alpha) => {
      const c = parseFloat(C);
      const rad = (parseFloat(H) * Math.PI) / 180;
      return oklabToRgba(L, String(c * Math.cos(rad)), String(c * Math.sin(rad)), alpha);
    }
  );

  // 5. Replace color-mix(in oklab, ...) with Chrome 61+ compatible rgba/hex fallbacks
  out = out.replace(
    /color-mix\(in\s+oklab,\s*#([0-9a-fA-F]{6})\s+(\d+(?:\.\d+)?)%,\s*transparent\)/g,
    (_m, hex, pct) => {
      const n = parseInt(hex, 16);
      const r = (n >> 16) & 255;
      const g = (n >> 8) & 255;
      const b = n & 255;
      return `rgba(${r},${g},${b},${+(parseFloat(pct) / 100).toFixed(3)})`;
    }
  );
  out = out.replace(
    /color-mix\(in\s+oklab,\s*currentcolor\s+50%,\s*transparent\)/gi,
    '#7b8b98'
  );

  // 6. Expand `inset:<val>` (Chrome < 87) and `scale:<val>` (Chrome < 104)
  out = out.replace(
    /(^|[;{\s])inset\s*:\s*([^;{}]+)/g,
    '$1top:$2;right:$2;bottom:$2;left:$2'
  );
  out = out.replace(
    /(^|[;{\s])scale\s*:\s*([^;{}]+)/g,
    '$1transform:scale($2)'
  );

  return out;
}

function android81CssCompat(): Plugin {
  return {
    name: 'android-81-css-compat',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const fileName of Object.keys(bundle)) {
        const asset = bundle[fileName];
        if (
          fileName.endsWith('.css') &&
          asset.type === 'asset' &&
          typeof asset.source === 'string'
        ) {
          asset.source = downlevelCssForAndroid81(asset.source);
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      android81CssCompat(),
      VitePWA({
        registerType: 'autoUpdate',
        useCredentials: true,
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'pdf.worker.min.js',
          'ort/ort-wasm-simd-threaded.wasm',
          'ort/ort-wasm-simd-threaded.mjs',
        ],
        manifest: {
          id: '/',
          name: 'Slate',
          short_name: 'Slate',
          description:
            'Slate — offline Android 8.1+ stylus notebooks with geometry tools, PDF textbooks, library, handwriting OCR, flashcards, Python Lab, and Novi AI.',
          theme_color: '#0c0c0c',
          background_color: '#ececea',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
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
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,woff,woff2,wasm}'],
          maximumFileSizeToCacheInBytes: 20 * 1024 * 1024,
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      // Compatible with Android 8.1 Oreo (API 27) Chrome 61+ and System WebView
      target: ['es2017', 'chrome61'],
      cssTarget: 'chrome61',
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        'onnxruntime-web/wasm': path.resolve(
          __dirname,
          'node_modules/onnxruntime-web/dist/ort.wasm.min.mjs'
        ),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
