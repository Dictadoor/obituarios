import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base so the bundle works from GitHub Pages project paths and subfolders.
export default defineConfig({
  plugins: [react()],
  base: './',
})
