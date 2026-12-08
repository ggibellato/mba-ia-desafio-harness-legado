import { Prisma, PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

// A seed roda a cada subida, no mesmo banco: cada registro é procurado antes de ser
// criado, e tudo acontece numa transação (se falhar no meio, nada fica pela metade).

// Contas: o e-mail é a chave única. Nome, papel e senha voltam ao combinado a cada
// rodada, para as contas da seed sempre entrarem.
async function conta(
  tx: Prisma.TransactionClient,
  dados: { name: string; email: string; passwordHash: string; role: 'admin' | 'agent' | 'customer' },
) {
  const { email, ...resto } = dados
  return tx.user.upsert({ where: { email }, update: resto, create: dados })
}

// Chamados não têm chave única: o chamado da seed é reconhecido pelo título e pelo
// cliente. Se já existe, fica como está (pode ter sido atendido desde então).
async function chamado(tx: Prisma.TransactionClient, dados: Prisma.TicketUncheckedCreateInput) {
  const existente = await tx.ticket.findFirst({ where: { title: dados.title, customerId: dados.customerId } })
  return existente ?? tx.ticket.create({ data: dados })
}

async function main() {
  const [senhaAdmin, senhaAgente, senhaCliente] = await Promise.all([
    bcrypt.hash('Admin@123', 10),
    bcrypt.hash('Agente@123', 10),
    bcrypt.hash('Cliente@123', 10),
  ])

  const { admin, agent, customer } = await prisma.$transaction(async (tx) => {
    const admin = await conta(tx, { name: 'Admin', email: 'admin@balcao.dev', passwordHash: senhaAdmin, role: 'admin' })
    const agent = await conta(tx, {
      name: 'Ana Atendente',
      email: 'agente@balcao.dev',
      passwordHash: senhaAgente,
      role: 'agent',
    })
    const customer = await conta(tx, {
      name: 'Carlos Cliente',
      email: 'cliente@balcao.dev',
      passwordHash: senhaCliente,
      role: 'customer',
    })

    await chamado(tx, {
      title: 'Não consigo emitir a segunda via do boleto',
      description: 'Quando clico em segunda via aparece uma tela em branco. Preciso pagar até sexta.',
      customerId: customer.id,
    })

    await chamado(tx, {
      title: 'Erro ao salvar o perfil',
      description: 'Ao alterar o telefone no perfil aparece a mensagem "erro inesperado".',
      status: 'in_progress',
      category: 'technical',
      priority: 'medium',
      triageStatus: 'done',
      customerId: customer.id,
      assigneeId: agent.id,
      replies: {
        create: [{ authorId: agent.id, body: 'Oi, Carlos! Já estamos olhando o problema.' }],
      },
    })

    await chamado(tx, {
      title: 'Dúvida sobre troca de senha',
      description: 'Qual o tamanho mínimo de senha que o sistema aceita?',
      status: 'resolved',
      category: 'account',
      priority: 'low',
      triageStatus: 'done',
      customerId: customer.id,
      assigneeId: agent.id,
      replies: {
        create: [
          { authorId: agent.id, body: 'A senha precisa ter pelo menos 8 caracteres.' },
          { authorId: customer.id, body: 'Obrigado!' },
        ],
      },
    })

    return { admin, agent, customer }
  })

  console.log(`seed ok: ${admin.email}, ${agent.email}, ${customer.email}`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
