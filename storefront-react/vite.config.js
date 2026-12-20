import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      'Referrer-Policy': 'no-referrer-when-downgrade',
    },
    proxy: {
      '/api': {
        target: process.env.API_PROXY_TARGET || loadEnv(mode, process.cwd(), 'API_PROXY_TARGET').API_PROXY_TARGET || 'http://127.0.0.1:5000',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('error', (_error, _request, response) => {
            if (typeof response?.writeHead !== 'function' || response.headersSent || response.writableEnded || response.destroyed) return;
            response.writeHead(502, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            response.end(JSON.stringify({
              success: false,
              error: 'BackendUnavailable',
              message: 'Vite could not reach the Yasha API. Check the backend terminal and verify /api/ready, then retry.',
            }));
          });
        },
      },
    },
  },
}));
