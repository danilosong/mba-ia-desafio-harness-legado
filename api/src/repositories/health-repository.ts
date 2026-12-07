import { prisma } from './prisma'

export const healthRepository = {
  ping: () => prisma.$queryRaw`SELECT 1`,
}
