import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  server: { proxy: { '/api/v1': 'http://127.0.0.1:8000' } },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/main.tsx', import.meta.url)),
      name: 'EvolveOperations',
      formats: ['iife'],
      fileName: () => 'operations.js',
      cssFileName: 'operations'
    }
  },
  esbuild: { jsx: 'automatic' }
})
