import { realpathSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // On Windows a terminal opened at d:\ instead of D:\ makes Vite bundle every module twice,
  // which breaks React context. The native real path always has the same casing.
  root: realpathSync.native(process.cwd()),
  plugins: [react()],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
