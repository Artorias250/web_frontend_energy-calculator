import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const pages = mode === 'pages';
  const base = pages ? (env.PAGES_BASE || '/web_frontend_energy-calculator/') : '/';
  if (!base.startsWith('/') || !base.endsWith('/')) throw new Error('PAGES_BASE должен начинаться и заканчиваться /');
  return {
    base,
    plugins: [react(), VitePWA({
      strategies: 'injectManifest', srcDir: 'src', filename: 'sw.js',
      registerType: 'autoUpdate', injectRegister: null,
      devOptions: { enabled: false },
      manifest: {
        id: base, name: 'Приборы — каталог электроприборов', short_name: 'Приборы',
        description: 'Каталог и лента электроприборов с фильтром мощности', lang: 'ru',
        start_url: pages ? `${base}#/appliances-catalog` : base,
        scope: base, display: 'standalone', orientation: 'any',
        background_color: '#eff4f9', theme_color: '#3498db',
        icons: [
          { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: `${base}icons/maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,png,svg,mp4,webmanifest}'],
        // Самое большое mock-видео ~7,6 МиБ. Все demo-медиа доступны офлайн.
        maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
      },
    })],
    build: { outDir: pages ? 'dist-pages' : 'dist' },
    server: {
      host: '127.0.0.1', port: 5173, strictPort: true,
      proxy: {
        '/api': { target: env.API_TARGET || 'http://127.0.0.1:3000', changeOrigin: true },
        '/s3': { target: env.S3_TARGET || 'http://127.0.0.1:9000', changeOrigin: true,
          rewrite: path => path.replace(/^\/s3/, '') },
      },
    },
    preview: { host: '127.0.0.1', port: pages ? 4174 : 4173, strictPort: true },
    define: { __PAGES_MODE__: JSON.stringify(pages) },
  };
});
