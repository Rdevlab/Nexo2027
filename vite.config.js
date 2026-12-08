import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { createRepositoryApi } from './server/repositoryApi.js'

export default defineConfig(({ mode }) => {
  const serverEnv = loadEnv(mode, process.cwd(), '')
  const handleRepositoryApi = createRepositoryApi(serverEnv)
  return {
    plugins: [
      react(),
      {
        name: 'database-api',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (!req.url?.startsWith('/api/')) return next()
            handleRepositoryApi(req, res).catch((error) => {
              if (!res.headersSent) {
                res.writeHead(500, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ message: error.message }))
              }
            })
          })
        },
      },
    ],
  }
})
