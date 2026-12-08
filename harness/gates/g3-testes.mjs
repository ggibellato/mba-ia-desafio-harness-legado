// G3: os testes unitários da API (api/src/**/*.test.ts) rodam e passam (vitest).
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { daRaiz, executar, pacotes } from './comum.mjs'

export const g3 = {
  id: 'G3',
  titulo: 'Testes unitários da API rodam e passam (vitest)',
  verificar() {
    const pasta = mkdtempSync(join(tmpdir(), 'balcao-g3-'))
    const relatorio = join(pasta, 'vitest.json')
    try {
      const { codigo } = executar(
        'npx',
        ['vitest', 'run', '--reporter=default', '--reporter=json', `--outputFile.json=${relatorio}`],
        { cwd: pacotes.api },
      )
      let arquivos = []
      try {
        const { testResults } = JSON.parse(readFileSync(relatorio, 'utf8'))
        arquivos = testResults.filter((t) => t.status !== 'passed').map((t) => daRaiz(t.name))
      } catch {
        // sem relatório: o vitest nem chegou a rodar
      }
      if (codigo !== 0 && arquivos.length === 0) arquivos = ['api']
      return arquivos.map((arquivo) => ({ arquivo }))
    } finally {
      rmSync(pasta, { recursive: true, force: true })
    }
  },
}
