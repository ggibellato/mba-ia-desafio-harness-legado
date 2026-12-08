# Balcão

Central de chamados. Clientes abrem chamados, uma IA faz a triagem (categoria e prioridade) em segundo plano, atendentes assumem, respondem e resolvem, e o admin acompanha as estatísticas.

- `api/`: API em Express + Prisma e o worker de triagem (processo separado).
- `web/`: front em React + Vite.
- `blackbox/`: testes caixa-preta da API (o contrato).
- `harness/`: os comandos do ambiente e dos gates.
- `docs/`: o registro de incidentes.
- `kit-gates/`: kit que testa os gates.

Para agentes, o ponto de entrada é o [AGENTS.md](AGENTS.md).

## Como rodar

### Pré-requisitos

Linux ou macOS, Docker (com Compose), Git e Node.js LTS (22.13 ou mais novo). Nada mais: o resto roda em container ou é instalado pela subida.

### Subir

Na raiz de qualquer cópia (o clone ou uma worktree), sem nenhum passo antes:

```bash
npm run up
```

A subida instala as dependências da raiz (as ferramentas dos gates), de `api/` e de `web/` como estão nos lockfiles, sobe o Postgres compartilhado e cria a base da cópia, aplica as migrations, carrega a seed e deixa API, worker e front no ar, esperando cada um responder. Também ativa o hook de pre-commit (ver "Gates"). No fim, informa:

- `API` e `Front`: os endereços desta cópia (abra o `Front` no navegador);
- `Banco`: a URL da base desta cópia;
- `Anexos`: a pasta onde a API grava os anexos;
- `Logs`: a pasta com o log de cada processo (API, worker e front).

Rodar de novo sem derrubar antes é seguro: os processos desta cópia que estiverem no ar são reiniciados, nas mesmas portas, para rodarem o código e a configuração de agora, e a seed não duplica nada. Portas, PIDs, logs e anexos ficam em `.balcao/`, dentro da cópia e fora do Git; a configuração da API fica em `api/.env`, também fora do Git, gerado pela subida.

A IA roda em modo fake por padrão: classifica os chamados por palavras-chave e não precisa de chave nenhuma. Para usar a OpenAI, ponha `AI_MODE=openai` e `OPENAI_API_KEY` no `api/.env` e suba de novo (a subida preserva essas chaves). Um chamado com `[falha-ia]` no título simula uma falha da triagem.

### Derrubar

```bash
npm run down
```

Encerra a API, o worker e o front desta cópia, inclusive os processos filhos, e nada de outra cópia. O Postgres compartilhado só é parado se nenhuma outra cópia estiver conectada a ele, e nunca com o volume: a base desta cópia continua lá para a próxima subida. Rodar com nada no ar não dá erro.

Derrubar uma cópia enquanto outra está subindo pode parar o Postgres no meio dessa subida, se ela estiver entre dois passos sem conexão aberta. A subida da outra cópia então falha mostrando o erro; rodar `npm run up` nela de novo resolve.

### Rodar os gates

```bash
npm run gates
```

Roda todas as regras e termina com a lista das violações (detalhes em "Gates", abaixo).

### Testes

**Unitários** da API, ao lado do código (`api/src/**/*.test.ts`), sem banco:

```bash
cd api && npm test
```

**Caixa-preta**, com a cópia no ar, apontando para a API que a subida informou:

```bash
cd blackbox && npm ci && API_URL=<API informada pelo npm run up> npm test
```

**Integração** (`api/test/integration/`), numa base separada da cópia. A subida grava a URL dela em `DATABASE_URL_TEST`, no `api/.env`: é a base da cópia com `_test` no fim. Com a cópia no ar, crie e migre essa base uma vez e rode os testes:

```bash
docker compose exec db psql -U balcao -d postgres -c 'CREATE DATABASE "<base da cópia>_test"'
cd api && DATABASE_URL="$(grep '^DATABASE_URL_TEST=' .env | cut -d= -f2-)" npx prisma migrate deploy
cd api && npm run test:integration
```

### Problemas comuns

- **Porta ocupada por outro programa** (um Postgres local na 5432, outra aplicação na 4000): a subida escolhe outra porta livre e informa. Não mate processo pela porta: ele pode ser de outra cópia.
- **Chamado parado em "Em triagem"**: veja o log do worker na pasta `Logs` informada pela subida e suba de novo (`npm run up`).
- **Erro de CORS no navegador**: abra o front pelo endereço `Front` que a subida informou.
- **Começar do zero numa cópia**: `npm run down` e `npm run up` mantêm os dados; a seed é idempotente. Não é preciso apagar o volume do Postgres (ele guarda as bases de todas as cópias).

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

A seed roda a cada subida e reconhece o que já existe: as contas são atualizadas pelo e-mail (nome, papel e senha voltam a esses valores) e os chamados de exemplo só são criados se faltarem.

## Gates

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

Para conferir os gates com o kit do repositório base (planta uma violação de cada regra, roda os gates e desfaz): `bash kit-gates/verificar.sh . "npm run gates"` (exige `git status` limpo).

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

O hook confere os arquivos como estão no disco, não só o que foi para o stage. Para ele valer sobre o commit, faça `git add` do arquivo inteiro: com stage parcial (`git add -p`, ou uma correção feita depois do `git add`), o que é verificado pode não ser o que é gravado.

## Decisões

### Isolamento das cópias

Cada cópia do repositório (o clone principal ou uma worktree) roda com recursos próprios, para que várias rodem ao mesmo tempo sem dividir porta, banco, anexos nem worker (enunciado, requisito 1).

- **Banco:** um único Postgres 18, compartilhado, num projeto do Docker Compose próprio dele, com uma base de dados por cópia. Assim só um Postgres fica rodando, e os dados de uma cópia nunca aparecem na outra. A primeira subida inicia o Postgres. Derrubar uma cópia encerra os processos dela e só para o Postgres se nenhuma outra cópia estiver usando, então derrubar a última deixa tudo parado.
- **Portas:** na primeira subida, a cópia procura portas livres para a API e o front e as grava no seu arquivo de configuração local, ignorado pelo Git. As subidas seguintes reusam as mesmas portas. O Postgres compartilhado também ocupa uma porta livre escolhida quando ele inicia, e cada cópia descobre essa porta pelo container em execução. Uma porta já ocupada por outro programa (um Postgres local na 5432, por exemplo) não impede a subida.
- **Front → API:** a URL da API da cópia é entregue ao front pela configuração do dev server, lida num único módulo de `web/src/config/`. A API aceita como origem do CORS o endereço do front da mesma cópia, também vindo da configuração. Nenhuma resposta da API muda.
- **Anexos:** numa pasta dentro da própria cópia, ignorada pelo Git. Os anexos sobrevivem a reiniciar a máquina e somem junto com a worktree.

### Subida repetível e seed idempotente

- **Segunda subida sem derrubar:** reinicia os processos da cópia nas mesmas portas, em vez de reaproveitar os que estão no ar. Assim, quem muda o código do worker (que não recarrega sozinho) e sobe de novo vê a mudança no ar; reaproveitar deixaria o código antigo rodando sem aviso. A subida espera as portas ficarem livres antes de subir de novo, para os endereços não mudarem.
- **Seed:** por registro, numa transação. As contas são reconhecidas pelo e-mail (a única chave única do modelo) e voltam ao combinado a cada subida, para as contas da seed sempre entrarem; os chamados de exemplo são reconhecidos pelo título e pelo cliente. Apagar e recriar também seria idempotente, mas apagaria os chamados criados entre uma subida e outra.
- **Comandos em Node.js**, sem dependência: rodam igual no Linux e no macOS (o macOS traz um bash antigo, sem `setsid`).

### Como as violações que já existiam foram corrigidas

As regras foram ligadas antes das correções, para a lista dos gates guiar o trabalho. Todas foram **corrigidas**, nunca suprimidas: não há comentário de supressão nem arquivo excluído da verificação (fora `api/src/config/` e `web/src/config/`, que definem a G5). A API responde igual: a caixa-preta do repositório base passa a cada correção.

- **G2 (lint):** os `any` viraram tipos — o usuário autenticado na requisição (declarado no tipo `Request` do Express), o chamado, a resposta e os detalhes (tipos do domínio), o erro no `catch` (`unknown`, conferido com `instanceof`).
- **G5 (ambiente):** `JWT_SECRET`, `AI_MODE` e `OPENAI_API_KEY` passaram para `api/src/config/app.ts`, com os padrões de antes; a URL da API do front, para `web/src/config/`.
- **G7 (`openai`):** a rota de sugestão de resposta tinha a própria chamada à OpenAI; passou a usar a integração, que ganhou o mesmo prompt e o mesmo retorno.
- **G4 e G6 (camadas):** os serviços lançam um erro de domínio (`DomainError`, com o código e sem status HTTP), e a camada http traduz cada código para o status de antes; o que as rotas faziam direto no banco (health, estatísticas, `/me`, sugestão) virou serviço com repositório; os serviços são montados com os repositórios do Prisma em `api/src/services/instancias.ts`, fora das classes, para os testes unitários continuarem sem banco; o serviço de anexos recebe o usuário e o arquivo em vez do `Request`.
- **G8 (front):** o front tem os próprios tipos do contrato HTTP, sem importar de `api/`.
- **G9 (ciclo):** a função de formatação usada só pela notificação saiu do serviço de chamados, quebrando o ciclo.
- **G10 (código morto):** saíram um arquivo, funções e as dependências `lodash` e `axios` sem uso (retiradas dos lockfiles sem reescrever as outras entradas); o que só o próprio arquivo usa deixou de ser exportado.

Os testes unitários que conferiam o status HTTP no erro lançado pelo serviço passaram a conferir o código do erro, e um teste novo fixa o status de cada código na camada http.

### O que mudou na documentação para agentes

- O `CLAUDE.md` antigo saiu de cena. Ele mandava, entre outras coisas, matar com `kill -9` o processo da porta (o que derruba a cópia vizinha), usar `any` para "não travar", rodar um `npm run migrate` que não existe, nunca rodar a seed duas vezes e apagar o volume quando ela falhasse. O que ele tentava garantir com texto virou mecânico: subida e derrubada em um comando, gates, hook.
- O [AGENTS.md](AGENTS.md) é um índice curto (no máximo 60 linhas): como subir, derrubar e rodar os gates, as contas da seed, as regras de camada e onde está o detalhe. Todo comando e caminho citado nele funciona num clone novo.
- O novo `CLAUDE.md` só importa o `AGENTS.md` (`@AGENTS.md`), para o conteúdo chegar à sessão do Claude Code sem depender de o agente ir ler.

## Incidentes

Os erros de agente encontrados neste trabalho e a mudança no harness que impede cada um estão em [docs/incidentes.md](docs/incidentes.md).
