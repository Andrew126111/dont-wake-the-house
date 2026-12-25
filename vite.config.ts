import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative paths, so the build works from a GitHub Pages sub-folder
  build: { target: 'es2022', chunkSizeWarningLimit: 1100 },
});
