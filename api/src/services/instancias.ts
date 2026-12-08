// Os serviços montados com os repositórios do Prisma, para as rotas usarem. Fica fora
// das classes para que os testes unitários as usem com dublês, sem banco.
import { attachmentRepository } from '../repositories/attachment-repository'
import { healthRepository } from '../repositories/health-repository'
import { replyRepository } from '../repositories/reply-repository'
import { statsRepository } from '../repositories/stats-repository'
import { ticketRepository } from '../repositories/ticket-repository'
import { userRepository } from '../repositories/user-repository'
import { AttachmentService } from './attachment-service'
import { AuthService } from './auth-service'
import { HealthService } from './health-service'
import { StatsService } from './stats-service'
import { SuggestionService } from './suggestion-service'
import { TicketService } from './ticket-service'

export const ticketService = new TicketService(ticketRepository, replyRepository)
export const attachmentService = new AttachmentService(attachmentRepository, ticketService)
export const authService = new AuthService(userRepository)
export const healthService = new HealthService(healthRepository)
export const statsService = new StatsService(statsRepository)
export const suggestionService = new SuggestionService(ticketService, userRepository)
