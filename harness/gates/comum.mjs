// O que as regras dos gates compartilham: rodar uma ferramenta mostrando a saída e
// escrever caminhos a partir da raiz do repositório (o formato da lista final).
import { spawnSync } from 'node:child_process'
import { isAbsolute, join, relative, sep } from 'node:path'
import { raiz } from '../copia.mjs'

// Roda até o fim, sem falhar: quem interpreta o código de saída é a regra.
// Com silencioso, a saída só é devolvida (para um relatório que a regra mesma interpreta).
// stdout vem também separado: um relatório em JSON se lê só dele, porque qualquer aviso
// no stderr (do Node, por exemplo) quebraria o JSON.
export function executar(comando, args, { cwd = raiz, silencioso = false } = {}) {
  const r = spawnSync(comando, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const saida = `${r.stdout ?? ''}${r.stderr ?? ''}`
  if (saida.trim() && !silencioso) console.log(saida.trimEnd())
  return { codigo: r.error ? -1 : r.status, saida: r.error ? String(r.error) : saida, stdout: r.stdout ?? '' }
}

// Caminho a partir da raiz, com "/" (igual no Linux e no macOS).
export function daRaiz(caminho, base = raiz) {
  const absoluto = isAbsolute(caminho) ? caminho : join(base, caminho)
  return relative(raiz, absoluto).split(sep).join('/')
}

export const pacotes = { api: join(raiz, 'api'), web: join(raiz, 'web') }
