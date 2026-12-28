import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '');
  return {
    plugins: [react(), tailwindcss()],
    // Small files stay files: the site's content policy does not allow fonts inside the stylesheet
    build: { assetsInlineLimit: 0 },
    server: {
      port: Number(env.VITE_PORT) || 5173,
      // The API answers on the site's own address in development too, as it does in production
      proxy: {
        '/socket.io': { target: env.VITE_PROXY_TARGET || 'http://localhost:5000', ws: true },
        '/api': { target: env.VITE_PROXY_TARGET || 'http://localhost:5000', changeOrigin: true },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: './src/test/setup.js',
      css: false,
      restoreMocks: true,
      // The first test that opens a page also loads its code
      testTimeout: 15_000,
    },
  };
});
