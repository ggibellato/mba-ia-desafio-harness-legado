// npm run down: encerra tudo que a subida desta cópia iniciou. O Postgres é
// compartilhado entre as cópias: só é parado se nenhuma outra o estiver usando, e
// nunca com -v (a base desta cópia fica para a próxima subida).
import { lerConfig } from './copia.mjs'
import { compose, encerrarProcessos, Falha, passo } from './sistema.mjs'

// Conexões de clientes abertas agora (a desta consulta não conta). Toda cópia no ar
// mantém conexões: o /api/health consulta o banco e o worker o consulta a cada ciclo.
function conexoesDeOutros() {
  const sql = "select count(*) from pg_stat_activity where backend_type = 'client backend' and pid <> pg_backend_pid()"
  return Number(compose('exec', '-T', 'db', 'psql', '-U', 'balcao', '-d', 'postgres', '-tAc', sql))
}

async function main() {
  passo('Encerrando API, worker e front desta cópia')
  await encerrarProcessos(lerConfig())

  if (!compose('ps', '--status', 'running', '-q', 'db')) {
    console.log('\nCópia derrubada. O Postgres compartilhado já estava parado.')
    return
  }
  const outras = conexoesDeOutros()
  if (outras > 0) {
    console.log(`\nCópia derrubada. O Postgres continua no ar: ${outras} conexão(ões) de outras cópias ou ferramentas.`)
    return
  }
  passo('Nenhuma outra cópia usa o Postgres: parando o container (os dados ficam no volume)')
  compose('stop', 'db')
  console.log('\nCópia derrubada e Postgres parado.')
}

main().catch((erro) => {
  console.error(`\n✘ A derrubada falhou: ${erro instanceof Falha ? erro.message : erro.stack}`)
  process.exit(1)
})
