import { z } from 'zod'

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  JWT_SECRET: z.string().default('dev-secret'),
  AI_MODE: z.string().default('fake'),
  OPENAI_API_KEY: z.string().optional(),
  UPLOAD_DIR: z.string().default('/tmp/balcao/uploads'),
  TRIAGE_INTERVAL_MS: z.coerce.number().default(2000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
})

export function parseEnv(source: NodeJS.ProcessEnv) {
  const normalized = Object.fromEntries(
    Object.entries(source).map(([key, value]) => [key, value === '' ? undefined : value]),
  )
  return schema.parse(normalized)
}

export const env = parseEnv(process.env)
