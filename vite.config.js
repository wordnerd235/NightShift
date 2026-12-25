import { defineConfig } from 'vite';
// relative base so the build works from any GitHub Pages path; output goes to docs/
export default defineConfig({ base: './', build: { outDir: 'docs', emptyOutDir: true, chunkSizeWarningLimit: 1500 }, server: { port: 5173 } });
