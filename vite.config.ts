import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(() => {
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
        proxy: {
          '/wifi-api': {
            target: 'http://127.0.0.1:5000',
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/wifi-api/, ''),
            configure: (proxy) => {
              proxy.on('error', (_err, _req, res: any) => {
                // Bridge is optional — quietly report disconnected instead of spamming ECONNREFUSED
                if (res && !res.headersSent) {
                  res.writeHead(200, { 'Content-Type': 'application/json' });
                  res.end(JSON.stringify({ relic: { connected: false } }));
                }
              });
            },
          },
        },
      },
      plugins: [react()],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
