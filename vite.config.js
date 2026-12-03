import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { resolve } from 'node:path';

// `vite build` -> PWA in dist/ : the game at / and the asset catalog at /asset-catalog/
// `vite build --mode single` -> one self-contained dist-single/index.html (game only)
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
    rollupOptions: mode === 'single' ? {} : { input: { main: resolve(import.meta.dirname, 'index.html'), catalog: resolve(import.meta.dirname, 'asset-catalog/index.html') } },
  },
}));
