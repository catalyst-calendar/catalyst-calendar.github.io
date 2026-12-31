import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative paths so the build also works under /<repo-name>/ on GitHub Pages
  base: './',
  plugins: [react()],
})
