import { defineConfig, transformWithEsbuild } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  server: { port: 3000, strictPort: true },
  build: { outDir: 'build', target: 'es2022' },
  plugins: [
    {
      name: 'editor-jsx',
      enforce: 'pre',
      transform(code, id) {
        if (/\/src\/.*\.js$/.test(id)) {
          return transformWithEsbuild(code, id, { loader: 'jsx', jsx: 'automatic' })
        }
      },
    },
    react(),
    VitePWA({
      filename: 'service-worker.js',
      manifest: false,
      injectRegister: 'script',
      workbox: {
        globPatterns: ['**/*.{html,js,css,svg,gif,png,ico,ttf,woff,woff2,json}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
  optimizeDeps: {
    // Don't reload the editor to optimize a new dependency during the first export.
    include: ['pdf-lib', '@pdf-lib/fontkit', 'jspdf', 'html-to-image'],
    esbuildOptions: { loader: { '.js': 'jsx' } },
  },
})
