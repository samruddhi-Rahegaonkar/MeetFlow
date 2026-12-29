import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': resolve(root, 'src') }
  },
  server: {
    host: '0.0.0.0',
    port: Number(process.env.VITE_PORT || 5173),
    strictPort: true,
    proxy: {
      '/api': { target: process.env.VITE_API_PROXY_TARGET || `http://localhost:${process.env.PORT || 3001}`, changeOrigin: true },
      '/socket.io': { target: process.env.VITE_API_PROXY_TARGET || `http://localhost:${process.env.PORT || 3001}`, ws: true }
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
