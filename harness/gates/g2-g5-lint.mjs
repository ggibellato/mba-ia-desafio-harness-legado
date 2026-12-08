// G2 (lint sem erro e sem warning em api/ e web/) e G5 (ambiente lido só em config/),
// numa única rodada do ESLint (eslint.config.mjs na raiz). Toda mensagem conta, inclusive
// warning: é o "sem warning" do enunciado. As da G5 trazem "[G5]".
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { daRaiz, executar } from './comum.mjs'

let rodada

function lint() {
  if (rodada) return rodada
  const pasta = mkdtempSync(join(tmpdir(), 'balcao-eslint-'))
  const relatorio = join(pasta, 'eslint.json')
  try {
    const { codigo, saida } = executar('npx', ['eslint', 'api', 'web', '--format', 'json', '--output-file', relatorio])
    let resultados = []
    try {
      resultados = JSON.parse(readFileSync(relatorio, 'utf8'))
    } catch {
      // sem relatório: o ESLint nem chegou a analisar (configuração quebrada, por exemplo)
    }
    const mensagens = resultados.flatMap((r) =>
      r.messages.map((m) => ({ arquivo: daRaiz(r.filePath), ...m })),
    )
    for (const m of mensagens) {
      console.log(`${m.arquivo}:${m.line ?? 0}:${m.column ?? 0} ${m.ruleId ?? 'eslint'} ${m.message}`)
    }
    const quebrou = codigo !== 0 && mensagens.length === 0
    if (quebrou && !saida.trim()) console.log(`ESLint terminou com código ${codigo} sem relatório.`)
    rodada = { mensagens, quebrou }
    return rodada
  } finally {
    rmSync(pasta, { recursive: true, force: true })
  }
}

// O ESLint às vezes põe a mensagem configurada depois do texto dele (imports restritos).
const daG5 = (m) => m.message.includes('[G5]')

function porArquivo(mensagens) {
  return [...new Set(mensagens.map((m) => m.arquivo))].map((arquivo) => ({ arquivo }))
}

export const g2 = {
  id: 'G2',
  titulo: 'Lint sem erro e sem warning em api/ e web/ (ESLint + typescript-eslint)',
  verificar() {
    const { mensagens, quebrou } = lint()
    if (quebrou) return [{ arquivo: 'eslint.config.mjs' }]
    return porArquivo(mensagens.filter((m) => !daG5(m)))
  },
}

export const g5 = {
  id: 'G5',
  titulo: 'process.env só em api/src/config/ e import.meta.env só em web/src/config/ (ESLint)',
  verificar() {
    const { mensagens, quebrou } = lint()
    if (quebrou) return [{ arquivo: 'eslint.config.mjs' }]
    return porArquivo(mensagens.filter(daG5))
  },
}
