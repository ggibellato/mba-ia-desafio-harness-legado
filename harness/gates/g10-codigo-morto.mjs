// G10: nenhum arquivo sem uso, export sem uso (inclusive de tipo) ou dependência
// declarada sem uso em api/ e web/ (knip, com as áreas e entradas em knip.json).
import { daRaiz, executar } from './comum.mjs'

// Tipos de problema do knip que são G10; os outros (pacote não listado, import não
// resolvido, export duplicado) não são desta regra.
const deArquivo = ['files', 'exports', 'types', 'namespaceMembers']
const deDependencia = ['dependencies', 'devDependencies', 'optionalPeerDependencies']

export const g10 = {
  id: 'G10',
  titulo: 'Nenhum arquivo, export (inclusive de tipo) ou dependência sem uso em api/ e web/ (knip)',
  verificar() {
    // O relatório legível vai para o log; o JSON, para a lista. Sem as dicas de configuração
    // do knip (ex.: entrada "redundante"), que não são violação e confundiam a leitura.
    executar('npx', ['knip', '--no-progress', '--no-config-hints'])
    const { codigo, saida, stdout } = executar('npx', ['knip', '--no-progress', '--reporter', 'json'], { silencioso: true })
    let issues
    try {
      issues = JSON.parse(stdout.slice(stdout.indexOf('{'))).issues
    } catch {
      console.log(`knip terminou com código ${codigo} sem relatório.\n${saida.trim()}`)
      return [{ arquivo: 'knip.json' }]
    }
    const violacoes = []
    for (const issue of issues) {
      const arquivo = daRaiz(issue.file)
      if (deArquivo.some((tipo) => issue[tipo]?.length)) violacoes.push({ arquivo })
      for (const tipo of deDependencia) {
        for (const { name } of issue[tipo] ?? []) violacoes.push({ arquivo, extra: name })
      }
    }
    return violacoes
  },
}
