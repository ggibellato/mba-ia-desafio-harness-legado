import { DomainError } from '../domain/errors'
import { CurrentUser } from '../domain/ticket'
import { suggestReply } from '../integrations/ai-client'
import { UserRepository } from '../repositories/user-repository'
import { TicketService } from './ticket-service'

// Sugestão de resposta para um chamado, pedida por atendente ou admin.
export class SuggestionService {
  constructor(
    private tickets: Pick<TicketService, 'getById'>,
    private users: Pick<UserRepository, 'findById'>,
  ) {}

  async sugerir(user: CurrentUser, ticketId: string) {
    if (user.role === 'customer') {
      throw new DomainError('forbidden', 'Só atendentes e admins podem pedir sugestão')
    }
    const ticket = await this.tickets.getById(user, ticketId)
    const customer = await this.users.findById(ticket.customerId)
    const customerName = customer ? customer.name : 'cliente'
    return suggestReply({ customerName, title: ticket.title, description: ticket.description })
  }
}
