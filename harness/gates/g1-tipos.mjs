// G1: zero erro de tipo em api/ e em web/ (tsc de cada pacote, com o tsconfig dele).
import { daRaiz, executar, pacotes } from './comum.mjs'

export const g1 = {
  id: 'G1',
  titulo: 'Zero erro de tipo em api/ e em web/ (tsc)',
  verificar() {
    const violacoes = []
    for (const [nome, pasta] of Object.entries(pacotes)) {
      const { codigo, saida } = executar('npx', ['tsc', '--noEmit', '--pretty', 'false'], { cwd: pasta })
      if (codigo === 0) continue
      const arquivos = new Set()
      for (const linha of saida.split('\n')) {
        const comLocal = linha.match(/^(.+?)\(\d+,\d+\): error TS\d+/)
        if (comLocal) arquivos.add(daRaiz(comLocal[1], pasta))
        else if (/^error TS\d+/.test(linha)) arquivos.add(`${nome}/tsconfig.json`)
      }
      // Falhou sem dizer onde: a regra falha mesmo assim, apontando o pacote.
      if (arquivos.size === 0) arquivos.add(nome)
      for (const arquivo of arquivos) violacoes.push({ arquivo })
    }
    return violacoes
  },
}
