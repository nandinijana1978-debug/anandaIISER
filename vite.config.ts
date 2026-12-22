import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const rootDir = import.meta.dirname;

export default defineConfig(() => {
  return {
    base: './',
    build: {
      target: 'es2020',
      minify: true,
      chunkSizeWarningLimit: 800,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('react') || id.includes('react-dom')) {
                return 'vendor-react';
              }
              if (id.includes('firebase') || id.includes('@firebase')) {
                return 'vendor-firebase';
              }
              return 'vendor-utils';
            }
          },
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      // Prepare dist for GitHub Pages and Firebase Hosting with SPA routing support
      {
        name: 'spa-dist-routing-and-nojekyll',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const distIndexHtml = path.resolve(distDir, 'index.html');
          const dist404Html = path.resolve(distDir, '404.html');
          const nojekyllSrc = path.resolve(rootDir, '.nojekyll');
          const nojekyllDist = path.resolve(distDir, '.nojekyll');

          // Copy index.html to 404.html in dist for client-side routing on GitHub Pages
          if (fs.existsSync(distIndexHtml)) {
            fs.copyFileSync(distIndexHtml, dist404Html);
          }
          // Ensure .nojekyll is present in dist
          if (fs.existsSync(nojekyllSrc)) {
            fs.copyFileSync(nojekyllSrc, nojekyllDist);
          } else {
            fs.writeFileSync(nojekyllDist, '');
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
