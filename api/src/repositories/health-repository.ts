import { prisma } from './prisma'

export interface HealthRepository {
  // Falha (lança) se o banco não responder.
  ping(): Promise<void>
}

export const healthRepository: HealthRepository = {
  async ping() {
    await prisma.$queryRaw`SELECT 1`
  },
}
