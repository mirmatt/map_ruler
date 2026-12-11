import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative asset URLs so the build works under a subpath (GitHub Pages serves /map_ruler/).
  base: './',
  plugins: [react(), tailwindcss()],
})
