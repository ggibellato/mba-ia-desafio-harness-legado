# Balcão

Central de chamados. Clientes abrem chamados, uma IA faz a triagem (categoria e prioridade) em segundo plano, atendentes assumem, respondem e resolvem, e o admin acompanha as estatísticas.

- `api/`: API em Express + Prisma e o worker de triagem.
- `web/`: front em React + Vite.
- `blackbox/`: testes caixa-preta da API.

## Pré-requisitos

- Node.js 22 ou superior
- Docker com `docker compose`

## Como subir

Siga os passos na ordem. Cada parte roda em um terminal separado.

**1.** Na raiz do projeto, suba o banco (Postgres 16 na porta 5432, banco `balcao`, usuário e senha `balcao`):

```bash
docker compose up -d
```

**2.** Instale as dependências da API e crie o `.env`:

```bash
cd api && npm install && cp .env.example .env
```

**3.** Ainda dentro de `api/`, rode as migrations e a seed:

```bash
npx prisma migrate deploy && npm run seed
```

**4.** Ainda dentro de `api/`, suba a API (porta 4000):

```bash
npm run dev
```

**5.** Em outro terminal, a partir da raiz, suba o worker de triagem:

```bash
cd api && npm run worker
```

**6.** Em outro terminal, a partir da raiz, suba o front (porta 5173):

```bash
cd web && npm install && npm run dev
```

Abra http://localhost:5173.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## IA

Por padrão a API usa o modo fake (`AI_MODE=fake` no `.env`), que classifica os chamados por palavras-chave e não precisa de chave nenhuma. Para usar a OpenAI, coloque `AI_MODE=openai` e preencha `OPENAI_API_KEY`.

## Testes

**Unitários**, dentro de `api/` (não precisam de banco):

```bash
npm test
```

**Integração**, dentro de `api/`. Eles usam um banco separado, `balcao_test`, que precisa ser criado e migrado na mão antes da primeira vez. Com o banco do passo 1 no ar, a partir da raiz:

```bash
docker compose exec db psql -U balcao -c "CREATE DATABASE balcao_test"
cd api
DATABASE_URL=postgresql://balcao:balcao@localhost:5432/balcao_test npx prisma migrate deploy
npm run test:integration
```

**Caixa-preta**, com a API e o worker no ar (passos 4 e 5), a partir da raiz:

```bash
cd blackbox && npm install && npm test
```

## Problemas comuns

- **Porta 4000 ocupada**: tem outra API rodando. Descubra o processo com `lsof -i :4000` e mate com `kill -9 <pid>`.
- **Porta 5173 ocupada**: o Vite não troca de porta sozinho. Mate o processo que está nela, do mesmo jeito.
- **Porta 5432 ocupada**: provavelmente tem um Postgres instalado na máquina. Pare ele (`sudo service postgresql stop`) antes do passo 1.
- **A seed falha com "Unique constraint failed"**: a seed já rodou nesse banco. Para começar do zero, rode `docker compose down -v` e volte ao passo 1.
- **Chamado fica "Em triagem" para sempre**: o worker não está rodando. Veja o passo 5.
- **Erro de CORS no navegador**: abra o front em `http://localhost:5173`, e não em `127.0.0.1`.
- **Os anexos sumiram**: eles ficam em `/tmp/balcao/uploads`, que é apagado quando a máquina reinicia.

## Como rodar (subida em um comando)

> Rascunho: esta seção substitui "Pré-requisitos" e "Como subir" na reescrita do README.

Pré-requisitos: Linux ou macOS, Docker (com Compose), Git e Node.js LTS (22 ou mais novo).

```bash
npm run up
```

Na raiz de qualquer cópia (o clone ou uma worktree), sem nenhum passo antes. A subida instala as dependências da raiz (as ferramentas dos gates), de `api/` e de `web/` como estão nos lockfiles, sobe o Postgres compartilhado e cria a base da cópia, aplica as migrations, carrega a seed e deixa API, worker e front no ar. No fim, informa:

- `API` e `Front`: os endereços desta cópia;
- `Banco`: a URL da base desta cópia;
- `Anexos`: a pasta onde a API grava os anexos;
- `Logs`: a pasta com o log de cada processo.

A subida também ativa o hook de pre-commit (ver "Gates"). Rodar de novo sem derrubar antes é seguro: os processos desta cópia que estiverem no ar são reiniciados, nas mesmas portas, para rodarem o código e a configuração de agora, e a seed não duplica nada. Portas, PIDs, logs e anexos ficam em `.balcao/`, dentro da cópia e fora do Git.

Para derrubar a cópia:

```bash
npm run down
```

Encerra a API, o worker e o front desta cópia, inclusive os processos filhos, e nada de outra cópia. O Postgres compartilhado só é parado se nenhuma outra cópia estiver conectada a ele, e nunca com o volume: a base desta cópia continua lá para a próxima subida. Rodar com nada no ar não dá erro.

## Gates

> Rascunho: as regras entram aqui à medida que forem ligadas.

```bash
npm run gates          # todas as regras
npm run gates G1 G3    # só as regras pedidas
```

Roda todas as regras sem parar na primeira que falhar e termina com a lista das violações, uma por linha, no formato `ID arquivo` (ex.: `G1 api/src/services/prazo.ts`), com o caminho a partir da raiz do repositório. Sai com código diferente de zero se houver qualquer violação. Antes da lista, aparece a saída de cada ferramenta, para ver o detalhe.

| Regra | O que exige | Ferramenta |
|---|---|---|
| G1 | Zero erro de tipo em `api/` e em `web/` | `tsc --noEmit` com o `tsconfig.json` de cada pacote |
| G2 | Lint sem erro e sem warning em `api/` e em `web/` | ESLint 10 + typescript-eslint (conjuntos recomendados: variável e import sem uso, `any` explícito e o resto); qualquer mensagem, inclusive warning, vira violação |
| G3 | Os testes unitários da API (`api/src/**/*.test.ts`) rodam e passam | `vitest run` em `api/`; cada arquivo de teste que falha vira uma linha |
| G4 | Nada em `api/src/http/` importa `@prisma/client` nem módulo de `api/src/repositories/` | dependency-cruiser (`.dependency-cruiser.cjs`) |
| G5 | `process.env` só em `api/src/config/`; `import.meta.env` só em `web/src/config/` | ESLint (`no-restricted-syntax` e `no-restricted-imports`): acesso direto, desestruturação, colchete, `process`/`import.meta` guardado numa variável ou passado adiante, `require` e import do módulo `process`; as pastas `config/` são a exceção que define a regra |
| G6 | Nada em `api/src/services/` importa `express`, `multer` ou módulo de `api/src/http/`, inclusive só de tipo | dependency-cruiser |
| G7 | O pacote `openai` só é importado em `api/src/integrations/` | dependency-cruiser |
| G8 | Nada em `web/` importa arquivos de `api/`, inclusive só de tipo | dependency-cruiser |
| G9 | Nenhum import circular em `api/src/` nem em `web/src/`; cada arquivo do ciclo vira uma linha | dependency-cruiser |
| G10 | Nenhum arquivo sem uso, export sem uso (inclusive de tipo) ou dependência declarada sem uso em `api/` e em `web/` | knip (`knip.json`: `api/` e `web/` como áreas, com as entradas declaradas — API, worker, seed, testes e `web/src/main.tsx`); a linha de dependência traz o `package.json` e o nome (`G10 api/package.json lodash`) |
| R1 | Teste unitário não carrega o banco: nenhum `api/src/**/*.test.ts` importa, em tempo de execução, repositório, `api/src/config/env.ts`, `api/src/services/instancias.ts` nem `@prisma/client` (`import type` pode) | dependency-cruiser (regra própria) |
| R2 | O worker continua um processo separado: nada fora de `api/src/jobs/` importa o worker, e o worker não importa `api/src/http/` | dependency-cruiser (regra própria) |

O dependency-cruiser roda com `tsPreCompilationDeps: true`: sem isso, os imports que o TypeScript apaga ao compilar (`import type`, `import { type X }`) ficam invisíveis, e G6 e G8 deixariam passar os imports só de tipo. Ele também vê `require`, `import()` dinâmico e reexport, e reconhece um pacote pelo subcaminho (`@prisma/client/runtime/...`, `openai/resources/...`).

As ferramentas dos gates ficam no `package.json` da raiz, com lockfile próprio, e a configuração de cada uma cobre `api/` e `web/` juntos (`eslint.config.mjs`, `.dependency-cruiser.cjs`, `knip.json`). Comentários de supressão (`eslint-disable`) não têm efeito: a configuração desliga a leitura deles e acusa cada um. A única flexibilização é a convenção de parâmetro com `_` na frente (exigido pela assinatura, sem uso, como o quarto parâmetro do middleware de erro do Express); variável e import sem uso continuam proibidos.

Para conferir os gates com o kit do enunciado: `bash kit-gates/verificar.sh . "npm run gates"` (exige `git status` limpo).

### Regras próprias

**R1 — teste unitário não carrega o banco.**
Motivação: os testes unitários da API rodam sem banco e sem `.env` (é assim que a G3 roda em qualquer máquina). Importar um repositório carrega o cliente do Prisma e o `config/env.ts`, que exige `DATABASE_URL`: numa máquina sem a variável o teste quebra por um motivo que não tem nada a ver com ele, e numa máquina com a variável ele fala com um banco de verdade sem ninguém perceber. Foi por isso que a configuração por cópia ficou separada do `env.ts` e que a montagem dos serviços com os repositórios do Prisma ficou em `services/instancias.ts`, fora das classes. Os testes usam dublês das interfaces dos repositórios, importadas com `import type`.
Exemplo de violação: `harness/violacoes/R1-teste-unitario-com-banco.patch` (um teste que usa o `ticketRepository` de verdade).

**R2 — o worker continua um processo separado.**
Motivação: o enunciado fixa o worker como processo separado da API. O arquivo do worker inicia o loop de triagem ao ser carregado, então qualquer import dele na API (ou em algo que a API carrega) poria a triagem para rodar dentro do processo da API, duplicando o trabalho do worker de verdade. E o worker não depende da camada http, que é da API.
Exemplo de violação: `harness/violacoes/R2-api-importa-worker.patch` (uma rota que importa o worker).

Para aplicar um exemplo, conferir que os gates falham e desfazer:

```bash
git apply harness/violacoes/R1-teste-unitario-com-banco.patch
npm run gates            # falha, com a linha "R1 api/src/services/exemplo-r1.test.ts"
git apply -R harness/violacoes/R1-teste-unitario-com-banco.patch
```

O mesmo vale para `R2-api-importa-worker.patch` (linha `R2 api/src/http/routes/exemplo-r2.ts`). Os exemplos ficam em `harness/violacoes/`, fora de `api/src` e `web/src`, e só viram código enquanto estão aplicados.

### Hook de pre-commit

Antes de cada commit, o hook `.githooks/pre-commit` roda `npm run gates` (tipos, lint e as demais regras) e bloqueia o commit se houver violação. O `npm run up` o ativa (`git config core.hooksPath .githooks`), sem nenhum passo extra. Como essa configuração fica no repositório, ela vale também para as worktrees, e o caminho relativo aponta para o `.githooks/` de cada cópia.

## Incidentes

Os erros de agente encontrados neste trabalho e a mudança no harness que impede cada um estão em [docs/incidentes.md](docs/incidentes.md).

## Decisões

> Rascunho: esta seção será fechada junto com a reescrita do README.

### Isolamento das cópias

Cada cópia do repositório (o clone principal ou uma worktree) roda com recursos próprios, para que várias rodem ao mesmo tempo sem dividir porta, banco, anexos nem worker (enunciado, requisito 1).

- **Banco:** um único Postgres 18, compartilhado, num projeto do Docker Compose próprio dele, com uma base de dados por cópia. Assim só um Postgres fica rodando, e os dados de uma cópia nunca aparecem na outra. A primeira subida inicia o Postgres. Derrubar uma cópia encerra os processos dela e só para o Postgres se nenhuma outra cópia estiver usando, então derrubar a última deixa tudo parado.
- **Portas:** na primeira subida, a cópia procura portas livres para a API e o front e as grava no seu arquivo de configuração local, ignorado pelo Git. As subidas seguintes reusam as mesmas portas. O Postgres compartilhado também ocupa uma porta livre escolhida quando ele inicia, e cada cópia descobre essa porta pelo container em execução. Uma porta já ocupada por outro programa (um Postgres local na 5432, por exemplo) não impede a subida.
- **Front → API:** a URL da API da cópia é entregue ao front pela configuração do dev server, lida num único módulo de `web/src/config/`. A API aceita como origem do CORS o endereço do front da mesma cópia, também vindo da configuração. Nenhuma resposta da API muda.
- **Anexos:** numa pasta dentro da própria cópia, ignorada pelo Git. Os anexos sobrevivem a reiniciar a máquina e somem junto com a worktree.
