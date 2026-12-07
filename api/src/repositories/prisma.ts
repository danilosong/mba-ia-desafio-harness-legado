import { PrismaClient } from '@prisma/client'
import { env } from '../config/env'
import { databaseUrl } from '../config/database'

export const prisma = new PrismaClient({
  datasources: { db: { url: databaseUrl } },
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
})
