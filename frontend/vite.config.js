import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173, // must match CLIENT_URL in backend/.env (CORS)
    proxy: {
      // In development, /api/* is forwarded to the Express backend,
      // so the browser sees one origin and there are no CORS issues.
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
