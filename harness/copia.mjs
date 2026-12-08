// O que identifica uma cópia do repositório (o clone ou uma worktree) e o que ela
// guarda localmente. Tudo fica em .balcao/, ignorado pelo Git.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)))
export const pastaLocal = join(raiz, '.balcao')
export const pastas = {
  logs: join(pastaLocal, 'logs'),
  pids: join(pastaLocal, 'pids'),
  anexos: join(pastaLocal, 'anexos'),
}
const arquivoConfig = join(pastaLocal, 'config.json')

export function prepararPastas() {
  for (const pasta of Object.values(pastas)) mkdirSync(pasta, { recursive: true })
}

// Configuração gravada na primeira subida e reusada nas seguintes.
export function lerConfig() {
  return existsSync(arquivoConfig) ? JSON.parse(readFileSync(arquivoConfig, 'utf8')) : {}
}

export function gravarConfig(config) {
  writeFileSync(arquivoConfig, JSON.stringify(config, null, 2) + '\n')
}

// Nome da base desta cópia: legível (nome da pasta) e único (hash do caminho).
export function nomeDaBase() {
  const pasta = basename(raiz).toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 30)
  const hash = createHash('sha256').update(raiz).digest('hex').slice(0, 8)
  return `balcao_${pasta}_${hash}`
}
