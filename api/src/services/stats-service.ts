import { StatsRepository } from '../repositories/stats-repository'

export class StatsService {
  constructor(private stats: StatsRepository) {}

  // Contagem dos chamados por situação, categoria e prioridade (o que ainda não foi
  // triado conta como "untriaged").
  async resumo() {
    const contagens = await this.stats.contarPorCampo()

    const byStatus: Record<string, number> = { open: 0, in_progress: 0, resolved: 0 }
    contagens.status.forEach((row) => {
      byStatus[row.valor] = row.total
    })

    const byCategory: Record<string, number> = { billing: 0, technical: 0, account: 0, other: 0, untriaged: 0 }
    contagens.category.forEach((row) => {
      byCategory[row.valor || 'untriaged'] = row.total
    })

    const byPriority: Record<string, number> = { low: 0, medium: 0, high: 0, urgent: 0, untriaged: 0 }
    contagens.priority.forEach((row) => {
      byPriority[row.valor || 'untriaged'] = row.total
    })

    return { byStatus, byCategory, byPriority }
  }
}
