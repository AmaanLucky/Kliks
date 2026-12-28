import { realpathSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { pages, siteUrl } from './scripts/pages.mjs';

// On Windows a terminal opened at d:\ instead of D:\ makes Vite bundle every module twice,
// which breaks React context. The native real path always has the same casing.
const root = realpathSync.native(process.cwd());

export default defineConfig(({ mode }) => {
  const site = siteUrl(loadEnv(mode, root, 'VITE_'));
  return {
    root,
    plugins: [react(), pages(site)],
    // Gives the app the address with its default filled in.
    define: { 'import.meta.env.VITE_SITE_URL': JSON.stringify(site) },
    optimizeDeps: {
      exclude: ['lucide-react'],
    },
  };
});
