// G4, G6, G7, G8, G9, R1 e R2 (camadas, imports só de tipo, ciclos e regras próprias), numa única rodada do
// dependency-cruiser (.dependency-cruiser.cjs na raiz). O nome de cada regra começa
// com o ID; num ciclo, cada arquivo envolvido vira uma linha.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { executar } from './comum.mjs'

let rodada

function cruzar() {
  if (rodada) return rodada
  const pasta = mkdtempSync(join(tmpdir(), 'balcao-depcruise-'))
  const relatorio = join(pasta, 'depcruise.json')
  try {
    const { codigo } = executar('npx', [
      'depcruise', 'api', 'web',
      '--config', '.dependency-cruiser.cjs',
      '--output-type', 'json',
      '--output-to', relatorio,
    ])
    let violacoes = null
    try {
      violacoes = JSON.parse(readFileSync(relatorio, 'utf8')).summary.violations
    } catch {
      // sem relatório: a ferramenta nem chegou a analisar
    }
    for (const v of violacoes ?? []) {
      const ciclo = v.cycle ? ` (ciclo: ${v.cycle.map((c) => c.name ?? c).join(' → ')})` : ''
      console.log(`${v.rule.name}: ${v.from} → ${v.to}${ciclo}`)
    }
    rodada = { violacoes: violacoes ?? [], quebrou: violacoes === null || (codigo !== 0 && violacoes.length === 0) }
    return rodada
  } finally {
    rmSync(pasta, { recursive: true, force: true })
  }
}

function regra(id, titulo) {
  return {
    id,
    titulo,
    verificar() {
      const { violacoes, quebrou } = cruzar()
      if (quebrou) return [{ arquivo: '.dependency-cruiser.cjs' }]
      const arquivos = new Set()
      for (const v of violacoes.filter((v) => v.rule.name.startsWith(`${id}-`))) {
        arquivos.add(v.from)
        for (const membro of v.cycle ?? []) {
          const nome = membro.name ?? membro
          if (/^(api|web)\/src\//.test(nome)) arquivos.add(nome)
        }
      }
      return [...arquivos].map((arquivo) => ({ arquivo }))
    },
  }
}

export const g4 = regra('G4', 'api/src/http/ sem @prisma/client nem api/src/repositories/ (dependency-cruiser)')
export const g6 = regra('G6', 'api/src/services/ sem express, multer nem api/src/http/, inclusive só de tipo (dependency-cruiser)')
export const g7 = regra('G7', 'openai só em api/src/integrations/ (dependency-cruiser)')
export const g8 = regra('G8', 'web/ sem imports de api/, inclusive só de tipo (dependency-cruiser)')
export const g9 = regra('G9', 'Nenhum import circular em api/src/ nem em web/src/ (dependency-cruiser)')
export const r1 = regra('R1', 'Teste unitário não carrega o banco (dependency-cruiser)')
export const r2 = regra('R2', 'O worker continua um processo separado da API (dependency-cruiser)')
