import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base so the built app works at any address (Vercel, Netlify, GitHub Pages subfolder).
export default defineConfig({
  base: './',
  plugins: [react()],
})
