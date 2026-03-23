import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path  from 'path'

export default defineConfig({
  // @vitejs/plugin-react handles JSX via esbuild — no extra options needed
  plugins: [react()],

  // Tell esbuild directly — avoids the plugin passing "jsx" to rollup input options
  esbuild: {
    jsx: 'automatic',
  },

  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },

  server: {
    port:         3000,
    host:         true,
    strictPort:   true,
    allowedHosts: 'all',
    cors:         true,
    proxy: {
      '/hf':  { target: 'http://localhost:4000', changeOrigin: true },
      '/img': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },

  build: {
    target: 'es2020',
  },

  preview: { host: true, port: 3000 },
})
