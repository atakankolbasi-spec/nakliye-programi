import { defineConfig } from 'vitest/config'

// Gerçek Supabase projesine bağlanan duman testi. Yalnızca elle çalıştırılır: npm run canli
export default defineConfig({ test: { include: ['canli/**/*.test.ts'], testTimeout: 60_000, hookTimeout: 60_000, fileParallelism: false } })
