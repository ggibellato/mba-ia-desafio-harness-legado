import { prisma } from './prisma'

// Quantos chamados há para cada valor de um campo (null: ainda sem triagem).
type Contagem<Valor> = { valor: Valor; total: number }

export interface StatsRepository {
  contarPorCampo(): Promise<{
    status: Contagem<string>[]
    category: Contagem<string | null>[]
    priority: Contagem<string | null>[]
  }>
}

export const statsRepository: StatsRepository = {
  async contarPorCampo() {
    const [statusRows, categoryRows, priorityRows] = await Promise.all([
      prisma.ticket.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.ticket.groupBy({ by: ['category'], _count: { _all: true } }),
      prisma.ticket.groupBy({ by: ['priority'], _count: { _all: true } }),
    ])
    return {
      status: statusRows.map((row) => ({ valor: row.status, total: row._count._all })),
      category: categoryRows.map((row) => ({ valor: row.category, total: row._count._all })),
      priority: priorityRows.map((row) => ({ valor: row.priority, total: row._count._all })),
    }
  },
}
