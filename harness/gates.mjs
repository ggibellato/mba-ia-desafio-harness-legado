// npm run gates [ID...]: roda todas as regras (ou só as pedidas), sem parar na
// primeira que falhar, e termina com a lista das violações, uma por linha:
// "ID arquivo" (dependência sem uso traz também o nome dela). Sai 1 se houver alguma.
import { g1 } from './gates/g1-tipos.mjs'
import { g2, g5 } from './gates/g2-g5-lint.mjs'
import { g3 } from './gates/g3-testes.mjs'
import { g4, g6, g7, g8, g9, r1, r2 } from './gates/g4-g9-dependencias.mjs'
import { g10 } from './gates/g10-codigo-morto.mjs'

const regras = [g1, g2, g3, g4, g5, g6, g7, g8, g9, g10, r1, r2]

const pedidas = process.argv.slice(2).map((id) => id.toUpperCase())
const desconhecidas = pedidas.filter((id) => !regras.some((r) => r.id === id))
if (desconhecidas.length > 0) {
  console.error(`Regra desconhecida: ${desconhecidas.join(', ')}. Existem: ${regras.map((r) => r.id).join(', ')}`)
  process.exit(2)
}
const escolhidas = pedidas.length > 0 ? regras.filter((r) => pedidas.includes(r.id)) : regras

const linhas = new Set()
for (const regra of escolhidas) {
  console.log(`\n===== ${regra.id}: ${regra.titulo} =====`)
  let violacoes
  try {
    violacoes = await regra.verificar()
  } catch (erro) {
    // A ferramenta quebrou: a regra conta como falha, e as outras continuam.
    console.error(erro.stack ?? String(erro))
    violacoes = [{ arquivo: '.' }]
  }
  for (const { arquivo, extra } of violacoes) linhas.add([regra.id, arquivo, extra].filter(Boolean).join(' '))
  console.log(`----- ${regra.id}: ${violacoes.length === 0 ? 'ok' : `${violacoes.length} violação(ões)`}`)
}

// G1 a G10 primeiro, depois as regras próprias (R1, R2…).
const ordem = (linha) => Number(linha.match(/^G(\d+)/)?.[1] ?? 100 + Number(linha.match(/^R(\d+)/)?.[1] ?? 0))
const lista = [...linhas].sort((a, b) => ordem(a) - ordem(b) || a.localeCompare(b))
if (lista.length === 0) {
  console.log(`\nGates ok (${escolhidas.map((r) => r.id).join(', ')}): nenhuma violação.`)
} else {
  console.log(`\nViolações (${lista.length}):`)
  for (const linha of lista) console.log(linha)
  process.exitCode = 1
}
