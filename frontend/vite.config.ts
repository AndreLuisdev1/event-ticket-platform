import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), {
    name: 'cinepass-revision',
    transformIndexHtml() {
      const revision = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || ''
      return [{ tag: 'meta', attrs: { name: 'cinepass-revision', content: /^[0-9a-f]{40}$/.test(revision) ? revision : '' }, injectTo: 'head' }]
    },
  }],
})
