import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In sviluppo tutte le chiamate /api vanno al backend unico (login compreso)
const backendTarget = process.env.VITE_BACKEND_TARGET ?? 'http://localhost:8080';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true,
      },
    },
  },
});
