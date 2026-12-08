import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  // WEB_PORT vem do ambiente com que o dev server é iniciado (padrão 5173).
  const { WEB_PORT } = loadEnv(mode, false, 'WEB_')

  return {
    plugins: [react()],
    server: {
      port: Number(WEB_PORT) || 5173,
      strictPort: true,
    },
  }
})
