// npm run up: sobe esta cópia do Balcão (banco migrado e semeado, API, worker e front)
// e informa os endereços. Pode ser rodado de novo sem derrubar antes: os processos
// desta cópia que estiverem no ar são reiniciados, para rodarem o código e a
// configuração de agora, nas mesmas portas.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gravarConfig, lerConfig, nomeDaBase, pastas, prepararPastas, raiz } from './copia.mjs'
import {
  compose,
  continuaVivo,
  encerrarProcessos,
  escolherPorta,
  esperarResponder,
  Falha,
  iniciar,
  passo,
  rodar,
} from './sistema.mjs'

const api = join(raiz, 'api')
const web = join(raiz, 'web')

// Raiz (ferramentas dos gates), api/ e web/, cada uma com o seu lockfile. O npm ci só
// roda se o lockfile mudou desde a última instalação completa (o hash dele fica gravado
// dentro do node_modules: apagar a pasta ou interromper o npm ci força reinstalar).
function instalarDependencias() {
  for (const pasta of [raiz, api, web]) {
    const hashDoLock = createHash('sha256').update(readFileSync(join(pasta, 'package-lock.json'))).digest('hex')
    const marca = join(pasta, 'node_modules', '.balcao-lockfile.sha256')
    if (existsSync(marca) && readFileSync(marca, 'utf8').trim() === hashDoLock) continue
    passo(`Instalando as dependências ${pasta === raiz ? 'da raiz' : `de ${pasta.slice(raiz.length + 1)}/`} (como está no lockfile)`)
    rodar('npm', ['ci'], { cwd: pasta })
    writeFileSync(marca, `${hashDoLock}\n`)
  }
}

// Portas: as gravadas na primeira subida (na primeira, 4000 e 5173 se estiverem
// livres). Se uma delas estiver ocupada por outro programa, outra é escolhida e gravada.
async function configurarCopia(config) {
  const portaApi = await escolherPorta(config.portaApi ?? 4000)
  const portaFront = await escolherPorta(config.portaFront ?? 5173, [portaApi])
  const novo = { portaApi, portaFront, base: config.base ?? nomeDaBase() }
  gravarConfig(novo)
  return novo
}

function subirPostgres(base) {
  passo('Subindo o Postgres compartilhado e esperando ficar pronto')
  rodar('docker', ['compose', 'up', '-d', '--wait', 'db'])
  const porta = compose('port', 'db', '5432').split(':').pop()
  const psql = (sql) => compose('exec', '-T', 'db', 'psql', '-U', 'balcao', '-d', 'postgres', '-tAc', sql)
  if (psql(`select 1 from pg_database where datname = '${base}'`) !== '1') {
    passo(`Criando a base ${base}`)
    psql(`create database "${base}"`)
  }
  return `postgresql://balcao:balcao@localhost:${porta}/${base}`
}

// api/.env: as chaves desta cópia são reescritas a cada subida (a porta do Postgres
// pode mudar); as demais ficam como estão, e as que faltarem vêm do .env.example.
function escreverEnvDaApi(valores) {
  const arquivo = join(api, '.env')
  const base = existsSync(arquivo) ? arquivo : join(api, '.env.example')
  const linhas = readFileSync(base, 'utf8').trimEnd().split('\n')
  const exemplo = readFileSync(join(api, '.env.example'), 'utf8').trimEnd().split('\n')
  const chave = (linha) => linha.split('=')[0].trim()
  for (const linha of exemplo) {
    if (linha.includes('=') && !linhas.some((l) => chave(l) === chave(linha))) linhas.push(linha)
  }
  for (const [nome, valor] of Object.entries(valores)) {
    const i = linhas.findIndex((l) => chave(l) === nome)
    if (i >= 0) linhas[i] = `${nome}=${valor}`
    else linhas.push(`${nome}=${valor}`)
  }
  writeFileSync(arquivo, linhas.join('\n') + '\n')
}

function prepararBanco(env) {
  passo('Gerando o cliente do Prisma, aplicando as migrations e carregando a seed')
  rodar('npx', ['prisma', 'generate'], { cwd: api, env, silencioso: true })
  rodar('npx', ['prisma', 'migrate', 'deploy'], { cwd: api, env })
  rodar('npm', ['run', 'seed'], { cwd: api, env })
}

// Inicia o processo e só segue quando ele responde (ou, sem porta, continua vivo).
async function subir(nome, comando, args, { cwd, env, url }) {
  const pid = iniciar(nome, comando, args, { cwd, env })
  if (url) await esperarResponder(nome, pid, url)
  else await continuaVivo(nome, pid)
  console.log(`  ${nome}: no ar (PID ${pid})`)
}

// O hook de pre-commit versionado em .githooks/ (roda os gates). O core.hooksPath fica na
// configuração do repositório, que as worktrees compartilham; o caminho relativo aponta
// para o .githooks/ de cada cópia. Se já havia outra pasta de hooks (local ou global), ela
// deixa de valer neste repositório: o aviso torna a troca visível.
function ativarHook() {
  if (!existsSync(join(raiz, '.git'))) return
  let anterior = ''
  try {
    anterior = rodar('git', ['config', '--get', 'core.hooksPath'], { silencioso: true })
  } catch {
    // sem core.hooksPath configurado (o git sai com código 1)
  }
  if (anterior && anterior !== '.githooks') {
    console.log(`\n⚠ core.hooksPath era ${anterior}; agora é .githooks (os hooks de ${anterior} não rodam mais neste repositório).`)
  }
  rodar('git', ['config', 'core.hooksPath', '.githooks'], { silencioso: true })
}

async function main() {
  prepararPastas()
  ativarHook()
  const anterior = lerConfig()
  passo('Encerrando os processos desta cópia que já estavam no ar')
  await encerrarProcessos(anterior)
  instalarDependencias()
  const { portaApi, portaFront, base } = await configurarCopia(anterior)
  const urlBanco = subirPostgres(base)
  const urlApi = `http://localhost:${portaApi}`
  const urlFront = `http://localhost:${portaFront}`

  const valoresApi = {
    DATABASE_URL: urlBanco,
    // Base dos testes de integração desta cópia, no mesmo Postgres (criada sob demanda; ver README).
    DATABASE_URL_TEST: `${urlBanco}_test`,
    PORT: String(portaApi),
    CORS_ORIGIN: urlFront,
    UPLOAD_DIR: pastas.anexos,
  }
  escreverEnvDaApi(valoresApi)
  const envApi = { ...process.env, ...valoresApi }
  prepararBanco(envApi)

  passo('Subindo API, worker e front')
  await subir('api', 'npm', ['run', 'dev'], { cwd: api, env: envApi, url: `${urlApi}/api/health` })
  await subir('worker', 'npm', ['run', 'worker'], { cwd: api, env: envApi })
  const envFront = { ...process.env, WEB_PORT: String(portaFront), VITE_API_URL: urlApi }
  await subir('front', 'npm', ['run', 'dev'], { cwd: web, env: envFront, url: urlFront })

  console.log(`
Balcão no ar (cópia em ${raiz})
  API:     ${urlApi}
  Front:   ${urlFront}
  Banco:   ${urlBanco}
  Anexos:  ${pastas.anexos}
  Logs:    ${pastas.logs}
  Hook:    pre-commit roda os gates (.githooks/pre-commit)`)
}

main().catch((erro) => {
  console.error(`\n✘ A subida falhou: ${erro instanceof Falha ? erro.message : erro.stack}`)
  process.exit(1)
})
