import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5174,
    proxy: {
      '/matchmake': { target: 'http://localhost:2568', changeOrigin: true },
      '/health': { target: 'http://localhost:2568', changeOrigin: true }
    }
  },
  build: { target: 'es2022', sourcemap: true }
});
