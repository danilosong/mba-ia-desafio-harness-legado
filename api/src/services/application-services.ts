import { attachmentRepository } from '../repositories/attachment-repository'
import { healthRepository } from '../repositories/health-repository'
import { replyRepository } from '../repositories/reply-repository'
import { ticketRepository } from '../repositories/ticket-repository'
import { userRepository } from '../repositories/user-repository'
import { AttachmentService } from './attachment-service'
import { AuthService } from './auth-service'
import { TicketService } from './ticket-service'
import { suggestReply } from '../integrations/ai-client'
import { ApplicationError } from '../domain/errors'
import { CurrentUser } from '../domain/ticket'

export const ticketService = new TicketService(ticketRepository, replyRepository)
export const attachmentService = new AttachmentService(attachmentRepository, ticketService)
export const authService = new AuthService(userRepository)

export const healthService = { check: () => healthRepository.ping() }
export const statsService = { get: () => ticketRepository.stats() }
export const authMeService = {
  async get(userId: string) {
    const user = await userRepository.findById(userId)
    if (!user) throw new ApplicationError(401, 'unauthorized', 'Usuário não encontrado')
    return { id: user.id, name: user.name, email: user.email, role: user.role }
  },
}
export const replySuggestionService = {
  async suggest(user: CurrentUser, ticketId: string) {
    if (user.role === 'customer') throw new ApplicationError(403, 'forbidden', 'Só atendentes e admins podem pedir sugestão')
    const ticket = await ticketService.getById(user, ticketId)
    const customer = await userRepository.findById(ticket.customerId)
    const customerName = customer ? customer.name : 'cliente'
    return suggestReply({ customerName, title: ticket.title, description: ticket.description })
  },
}
