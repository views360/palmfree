import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// The site is served from https://<username>.github.io/palmfree/
// If you add a custom domain later, change base to '/'.
export default defineConfig({
  base: '/palmfree/',
  plugins: [react(), tailwindcss()],
})
