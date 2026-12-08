# Registro de incidentes

Erros reais dos agentes usados neste trabalho e a mudança no harness que impede cada um de se repetir. Todos com o Claude Code (Claude Opus 5.5), em dezembro de 2026.

## 1. A subida improvisada deixou só a API no ar, sem aviso

**O que aconteceu:** seguindo o README antigo (seis passos, três terminais), o agente improvisou a subida encadeando três processos em segundo plano com `&&` e um caminho relativo para o arquivo de PID. O caminho falhou no meio da cadeia, os comandos seguintes não rodaram e **só a API subiu**. Nada avisou que o worker e o front tinham ficado de fora: a falha só apareceu depois, com o chamado parado em "Em triagem".

**Mudança no harness:** `npm run up` (`harness/up.mjs`) sobe banco, API, worker e front num comando só, a partir de um clone limpo. Ele espera a API e o front responderem, confere que o worker continua vivo e, se algum processo morre, sai com erro mostrando o fim do log dele. No fim, informa os endereços da cópia.

**Commit:** `bceff6d`

## 2. A derrubada deixou o worker e o front órfãos

**O que aconteceu:** para derrubar o que tinha subido à mão, o agente matou o grupo de processos do shell que iniciou cada parte. Só que o `npm run` põe o script dele noutro grupo de processos: **o worker e o Vite continuaram vivos**, com o Vite ainda ocupando a porta 5173. Um worker órfão continua triando chamados de uma cópia que todos acham que está desligada.

**Mudança no harness:** `npm run down` (`harness/down.mjs`) encerra a **árvore inteira** de cada processo que a subida da cópia iniciou (pai e todos os descendentes, pelo PID gravado em `.balcao/pids/`), espera as portas ficarem livres e só para o Postgres compartilhado se nenhuma outra cópia estiver conectada. A subida usa o mesmo encerramento quando reinicia os processos.

**Commit:** `574a304`

## 3. A configuração do lint deixava passar leituras do ambiente (G5)

**O que aconteceu:** a primeira regra de G5 escrita pelo agente reconhecia `process.env.X`, a desestruturação e o acesso por colchete, mas **deixava passar** `const p = process; p.env.X`, `Reflect.get(process, 'env')` e `const m = import.meta; m.env`. Um `import * as proc from 'node:process'` era pego, mas classificado como G2, porque a separação das regras olhava só o começo da mensagem e o ESLint põe a mensagem configurada depois do texto dele. Os gates passariam com uma violação da G5 escrita de outro jeito.

**Mudança no harness:** `eslint.config.mjs` proíbe `process` e `import.meta` "soltos" (fora de um acesso direto por ponto), o `require` do módulo `process` e qualquer import de `env`, padrão ou namespace dele; o orquestrador separa a G5 por "contém [G5]". Erro pego plantando formas alternativas antes do commit, que já entrou com a correção.

**Commit:** `c4479ee`

## 4. Uma opção do dependency-cruiser cegou três regras sem nenhum erro (G4, G6, G7)

**O que aconteceu:** ao configurar o dependency-cruiser, o agente pôs `node_modules` em `exclude`, achando que só evitaria analisar as dependências por dentro. A opção também **apaga do resultado as dependências que apontam para lá**: todo import de pacote do npm sumiu, e G4 (`@prisma/client` em `http/`), G6 (`express` e `multer` em `services/`) e G7 (`openai` fora de `integrations/`) passaram a não acusar nada, sem nenhum erro ou aviso. Foi percebido porque o `openai` de uma rota e o `express` de um serviço, que existiam no código, não apareceram na lista.

**Mudança no harness:** `.dependency-cruiser.cjs` usa só `doNotFollow` para `node_modules` (não entra, mas mantém a dependência), com um comentário explicando por que nunca pôr `node_modules` no `exclude`. Erro pego antes do commit, que já entrou com a correção.

**Commit:** `84c8f07`

## 5. A correção que identificava o processo pelo `ps` deixou a cópia inteira órfã no WSL

**O que aconteceu:** a derrubada confiava só no PID gravado, e uma revisão apontou o risco: depois de reiniciar a máquina, o mesmo PID pode ser de outro programa, que seria encerrado. Para conferir que o processo ainda era o da subida, o agente passou a gravar o início dele como o `ps -o lstart` informa. No Linux, esse valor é recalculado pelo relógio de parede, e no WSL o relógio é ajustado a cada sincronização com o Windows: a API iniciada às 17:57:57 passou a constar como 17:57:59. Na subida seguinte, o início não bateu, **nada foi encerrado**, API, worker e Vite ficaram órfãos e a nova API subiu noutra porta. Foi percebido porque a derrubada acusou conexões "de outras cópias" com nenhuma outra no ar.

**Mudança no harness:** `harness/sistema.mjs` identifica o processo pelo `starttime` de `/proc/<pid>/stat` (ticks desde o boot, que não dependem do relógio) no Linux e só usa o `lstart` do `ps` no macOS, onde ele é gravado no próprio processo. Subida e derrubada só encerram a árvore quando PID e início batem. Erro pego no teste da correção, antes do commit, que já entrou com a forma certa.

**Commit:** `72adbac`
