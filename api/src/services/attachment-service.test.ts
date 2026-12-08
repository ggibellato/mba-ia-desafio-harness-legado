import { describe, expect, it } from 'vitest'
import { AttachmentService, UploadedFile } from './attachment-service'
import { CurrentUser, Ticket } from '../domain/ticket'
import { HttpError } from '../http/errors'
import { AttachmentRepository, NewAttachment } from '../repositories/attachment-repository'

const ticket: Ticket = {
  id: 't1',
  title: 'Chamado',
  description: 'Descrição do chamado',
  status: 'open',
  category: null,
  priority: null,
  triageStatus: 'pending',
  customerId: 'c1',
  assigneeId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const fakeTickets = {
  getById: async (user: CurrentUser, id: string) => {
    if (id !== ticket.id || (user.role === 'customer' && user.id !== ticket.customerId)) {
      throw new HttpError(404, 'not_found', 'Chamado não encontrado')
    }
    return ticket
  },
}

const fakeAttachments: AttachmentRepository = {
  create: async (data: NewAttachment) => ({ id: 'att1', createdAt: new Date(), ...data }),
  findById: async () => null,
}

const cliente: CurrentUser = { id: 'c1', role: 'customer' }

function arquivo(dados: Pick<UploadedFile, 'size' | 'mimetype' | 'originalname'>): UploadedFile {
  return { ...dados, buffer: Buffer.from('') }
}

describe('AttachmentService', () => {
  const service = new AttachmentService(fakeAttachments, fakeTickets)

  it('exige arquivo', async () => {
    await expect(service.upload(cliente, 't1', undefined)).rejects.toMatchObject({ status: 422 })
  })

  it('recusa arquivo maior que 5 MB', async () => {
    const file = arquivo({ size: 5 * 1024 * 1024 + 1, mimetype: 'text/plain', originalname: 'a.txt' })
    await expect(service.upload(cliente, 't1', file)).rejects.toMatchObject({ status: 413, code: 'file_too_large' })
  })

  it('recusa tipo não suportado', async () => {
    const file = arquivo({ size: 10, mimetype: 'image/gif', originalname: 'a.gif' })
    await expect(service.upload(cliente, 't1', file)).rejects.toMatchObject({ status: 415, code: 'unsupported_type' })
  })

  it('não deixa outro cliente enviar', async () => {
    await expect(service.upload({ id: 'c2', role: 'customer' }, 't1', undefined)).rejects.toMatchObject({ status: 404 })
  })
})
