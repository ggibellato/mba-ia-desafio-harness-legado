// Ajudantes de sistema usados pelos comandos do ambiente: rodar comandos, portas,
// processos em segundo plano. Só a biblioteca padrão do Node (Linux e macOS).
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { pastas, raiz } from './copia.mjs'

export class Falha extends Error {}

export function passo(texto) {
  console.log(`\n▶ ${texto}`)
}

// Roda um comando até o fim, mostrando a saída; falha alto se ele falhar.
export function rodar(comando, args, { cwd = raiz, env = process.env, silencioso = false } = {}) {
  const r = spawnSync(comando, args, { cwd, env, stdio: silencioso ? 'pipe' : 'inherit', encoding: 'utf8' })
  if (r.error) throw new Falha(`não foi possível rodar ${comando}: ${r.error.message}`)
  if (r.status !== 0) {
    const detalhe = silencioso ? `\n${(r.stderr || r.stdout || '').trim()}` : ''
    throw new Falha(`${comando} ${args.join(' ')} terminou com código ${r.status}${detalhe}`)
  }
  return (r.stdout || '').trim()
}

// A porta está livre se der para ouvir nela agora (em todas as interfaces, como a API).
export function portaLivre(porta) {
  return new Promise((ok) => {
    const servidor = createServer()
    servidor.once('error', () => ok(false))
    servidor.listen(porta, () => servidor.close(() => ok(true)))
  })
}

// A porta preferida, se estiver livre; senão, uma que o sistema escolher.
export async function escolherPorta(preferida, evitar = []) {
  if (preferida && !evitar.includes(preferida) && (await portaLivre(preferida))) return preferida
  for (;;) {
    const porta = await new Promise((ok, erro) => {
      const servidor = createServer()
      servidor.once('error', erro)
      servidor.listen(0, () => {
        const { port } = servidor.address()
        servidor.close(() => ok(port))
      })
    })
    if (!evitar.includes(porta)) return porta
  }
}

const arquivoPid = (nome) => join(pastas.pids, `${nome}.pid`)
export const arquivoLog = (nome) => join(pastas.logs, `${nome}.log`)

// Quando o processo começou. Junto com o PID, identifica o processo: depois de reiniciar
// a máquina, o mesmo PID pode ser de outro programa. No Linux, o starttime de
// /proc/<pid>/stat (ticks desde o boot): o `ps -o lstart` de lá é recalculado pelo relógio
// de parede e muda quando ele é ajustado (no WSL, a cada sincronização com o Windows).
// No macOS, sem /proc, o lstart é gravado no próprio processo.
function inicioDe(pid) {
  if (existsSync('/proc/self/stat')) {
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, 'utf8')
      // Depois do ")" que fecha o nome do comando, o starttime é o 20º campo.
      return stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19]
    } catch {
      return null // o processo já terminou
    }
  }
  const r = spawnSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8' })
  return r.status === 0 ? r.stdout.trim() : null
}

// O PID gravado, só se ainda for o processo que a subida iniciou (mesmo PID e mesmo
// início); senão, null, e nada é encerrado.
export function pidGravado(nome) {
  if (!existsSync(arquivoPid(nome))) return null
  const [pid, inicio] = readFileSync(arquivoPid(nome), 'utf8').split('\n').map((l) => l.trim())
  const numero = Number(pid) || null
  return numero && inicio && inicioDe(numero) === inicio ? numero : null
}

export function vivo(pid) {
  if (!pid) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (erro) {
    return erro.code === 'EPERM'
  }
}

// Inicia em segundo plano, numa sessão própria (o PID gravado é o líder dela), com a
// saída no log do processo. O comando de derrubar usa esse PID.
export function iniciar(nome, comando, args, { cwd, env }) {
  const log = openSync(arquivoLog(nome), 'a')
  writeFileSync(log, `\n===== ${new Date().toISOString()} ${comando} ${args.join(' ')} =====\n`)
  const filho = spawn(comando, args, { cwd, env, detached: true, stdio: ['ignore', log, log] })
  filho.unref()
  writeFileSync(arquivoPid(nome), `${filho.pid}\n${inicioDe(filho.pid)}\n`)
  return filho.pid
}

export function caudaDoLog(nome, linhas = 15) {
  if (!existsSync(arquivoLog(nome))) return ''
  return readFileSync(arquivoLog(nome), 'utf8').trimEnd().split('\n').slice(-linhas).join('\n')
}

export async function responde(url) {
  try {
    const resposta = await fetch(url, { signal: AbortSignal.timeout(2000) })
    return resposta.ok
  } catch {
    return false
  }
}

// Espera a URL responder enquanto o processo estiver vivo; falha alto se ele morrer.
export async function esperarResponder(nome, pid, url, limiteMs = 120_000) {
  const fim = Date.now() + limiteMs
  while (Date.now() < fim) {
    if (await responde(url)) return
    if (!vivo(pid)) throw new Falha(`${nome} terminou antes de responder em ${url}:\n${caudaDoLog(nome)}`)
    await new Promise((ok) => setTimeout(ok, 500))
  }
  throw new Falha(`${nome} não respondeu em ${url} em ${limiteMs / 1000} s:\n${caudaDoLog(nome)}`)
}

// Para processo sem porta (o worker): ele precisa continuar vivo depois de iniciar.
export async function continuaVivo(nome, pid, esperaMs = 5000) {
  await new Promise((ok) => setTimeout(ok, esperaMs))
  if (!vivo(pid)) throw new Falha(`${nome} terminou logo depois de iniciar:\n${caudaDoLog(nome)}`)
}

// O processo e todos os seus descendentes, pela relação de pai e filho (`ps` igual no
// Linux e no macOS). Pegar só o grupo não basta: o `npm run` põe o script noutro grupo.
function arvore(raizPid) {
  const pares = spawnSync('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8' })
    .stdout.trim()
    .split('\n')
    .map((linha) => linha.trim().split(/\s+/).map(Number))
  const achados = [raizPid]
  for (let i = 0; i < achados.length; i++) {
    for (const [pid, ppid] of pares) if (ppid === achados[i] && !achados.includes(pid)) achados.push(pid)
  }
  return achados
}

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms))

// Encerra o processo gravado desta cópia e seus descendentes (TERM, depois KILL) e
// espera a porta dele ficar livre, para a próxima subida usar a mesma.
export async function encerrar(nome, porta) {
  const pid = pidGravado(nome)
  if (vivo(pid)) {
    const pids = arvore(pid)
    for (const sinal of ['SIGTERM', 'SIGKILL']) {
      for (const p of pids) {
        try {
          process.kill(p, sinal)
        } catch {
          // já terminou
        }
      }
      const fim = Date.now() + 10_000
      while (Date.now() < fim && pids.some(vivo)) await esperar(200)
      if (!pids.some(vivo)) break
    }
    if (pids.some(vivo)) throw new Falha(`não foi possível encerrar ${nome} (PIDs ${pids.filter(vivo).join(', ')})`)
    console.log(`  ${nome}: encerrado (PID ${pid})`)
  }
  rmSync(arquivoPid(nome), { force: true })
  if (porta) {
    const fim = Date.now() + 10_000
    while (Date.now() < fim && !(await portaLivre(porta))) await esperar(200)
  }
}

// Os processos desta cópia (API, worker e front), de uma subida anterior.
export async function encerrarProcessos(config) {
  await encerrar('front', config.portaFront)
  await encerrar('worker')
  await encerrar('api', config.portaApi)
}

// docker compose do Postgres compartilhado (o projeto tem nome fixo no docker-compose.yml).
export const compose = (...args) => rodar('docker', ['compose', ...args], { silencioso: true })
