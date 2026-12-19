import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Keep the existing REACT_APP_* variable names so .env.local and Vercel settings keep working.
  envPrefix: ['VITE_', 'REACT_APP_'],
  server: { port: 3000 },
  preview: { port: 3000 },
  build: {
    // Same output folder as Create React App, so the Vercel project needs no changes.
    outDir: 'build',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
});
