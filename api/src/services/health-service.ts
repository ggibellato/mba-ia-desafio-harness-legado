import { HealthRepository } from '../repositories/health-repository'

export class HealthService {
  constructor(private banco: HealthRepository) {}

  // Lança se o banco não responder.
  verificarBanco() {
    return this.banco.ping()
  }
}
