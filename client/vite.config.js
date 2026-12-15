import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  if (command === 'serve' && mode !== 'test' && !env.DEV_API_PROXY_TARGET) {
    throw new Error('DEV_API_PROXY_TARGET is not set. Copy client/.env.example to client/.env.');
  }

  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: env.DEV_API_PROXY_TARGET
        ? { '/api': { target: env.DEV_API_PROXY_TARGET, changeOrigin: false } }
        : undefined,
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.js'],
      css: false,
      restoreMocks: true,
      testTimeout: 15000,
    },
  };
});
