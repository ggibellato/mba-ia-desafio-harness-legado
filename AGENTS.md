# AGENTS.md

Índice para agentes no Balcão (central de chamados: API Express + Prisma, worker de triagem e front React + Vite). O detalhe está nos arquivos indicados no fim.

## Ambiente (cada cópia ou worktree é isolada)

- Subir: `npm run up` na raiz, sem nenhum passo antes. Instala, sobe o Postgres compartilhado, cria a base da cópia, migra, semeia e deixa API, worker e front no ar. No fim informa API, front, banco, anexos e logs **desta cópia**: use esses endereços (não suponha 4000/5173).
- Subir de novo sem derrubar é seguro: reinicia os processos da cópia nas mesmas portas.
- Derrubar: `npm run down` (só esta cópia; o Postgres só para se nenhuma outra cópia o usa).
- Nunca mate processo pela porta (`kill -9`): pode ser de outra cópia. Use `npm run down`.
- Portas, PIDs, logs e anexos da cópia ficam em `.balcao/` (fora do Git).
- A IA roda em modo fake por padrão, sem chave. `[falha-ia]` no título simula falha da triagem.

## Gates

- `npm run gates` roda todas as regras sem parar na primeira falha e termina com uma linha `ID arquivo` por violação; sai 1 se houver alguma.
- `npm run gates G1 G2` roda só as regras pedidas.
- O hook `.githooks/pre-commit` roda os gates antes de cada commit (o `npm run up` o ativa).
- Corrija a violação: nunca suprima (`eslint-disable`, `@ts-ignore`) nem exclua arquivo da verificação.
- As regras (G1 a G10, R1 e R2) e a ferramenta de cada uma: `README.md`, seção "Gates". Configurações: `eslint.config.mjs`, `.dependency-cruiser.cjs`, `knip.json` e `harness/gates/`.

## Testes

- Unitários da API, sem banco: `cd api && npm test`. Ficam ao lado do código (`api/src/**/*.test.ts`) e usam dublês das interfaces de `api/src/repositories/`, importadas com `import type`.
- Caixa-preta (o contrato da API): `cd blackbox && npm ci` uma vez, depois `cd blackbox && API_URL=<API informada pelo npm run up> npm test`.
- Não altere `blackbox/` nem `kit-gates/`.

## Contas da seed

- admin: `admin@balcao.dev` / `Admin@123`
- atendente: `agente@balcao.dev` / `Agente@123`
- cliente: `cliente@balcao.dev` / `Cliente@123`

## Camadas da API

- `api/src/http/` (rotas e middlewares) traduz HTTP para chamadas de serviço; não importa `@prisma/client` nem `api/src/repositories/`.
- `api/src/services/` tem as regras; não conhece `express`, `multer` nem `api/src/http/`. Erro de regra é `DomainError` (`api/src/domain/errors.ts`); o status HTTP de cada código fica em `api/src/http/errors.ts`.
- `api/src/repositories/` fala com o banco (Prisma). Os serviços são montados com eles em `api/src/services/instancias.ts`.
- `api/src/integrations/` é o único lugar que importa `openai`.
- `api/src/config/` é o único lugar que lê `process.env`; no front, `web/src/config/` é o único que lê `import.meta.env`.
- `api/src/jobs/triage-worker.ts` roda num processo separado: nada o importa, e ele não importa `api/src/http/`.
- Sem imports circulares; nada em `web/` importa de `api/`.

## Onde está o detalhe

- `README.md`: como rodar, os gates (com as regras próprias e os exemplos de violação) e as decisões.
- `harness/`: os scripts de subir, derrubar e rodar os gates.
- `docs/incidentes.md`: erros de agente já cometidos aqui e o que mudou no harness por causa de cada um.
- `api/prisma/schema.prisma` e `api/prisma/seed.ts`: o modelo e a seed (idempotente).
