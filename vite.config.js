import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use the official React Vite plugin. Do not mix classic JSX and automatic JSX settings.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
    watch: {
      ignored: [
        '**/backend/.venv/**',
        '**/backend/private_media/**',
        '**/backend/.nltk_data/**',
        '**/backend/db.sqlite3',
        '**/backend/.local-admin-credentials.txt',
      ],
    },
    proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true } },
  },
  preview: { host: '127.0.0.1', port: 4173 },
});
