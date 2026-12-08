// dependency-cruiser dos gates G4, G6, G7, G8, G9 e das regras próprias R1 e R2. O nome
// de cada regra começa com o ID: é assim que o orquestrador monta a lista final.

// Um pacote do npm, resolvido (dentro de node_modules, inclusive @types) ou não.
const pacote = (...nomes) => {
  const alternativas = nomes.map((n) => n.replace(/[.]/g, '\\.')).join('|')
  return `(^|/)node_modules/(@types/)?(${alternativas})(/|$)|^(${alternativas})(/|$)`
}

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'G4-http-sem-banco',
      comment: 'Nada em api/src/http/ importa @prisma/client nem módulo de api/src/repositories/.',
      severity: 'error',
      from: { path: '^api/src/http/' },
      to: { path: `${pacote('@prisma/client', '.prisma')}|^api/src/repositories/` },
    },
    {
      name: 'G6-servicos-sem-http',
      comment: 'Nada em api/src/services/ importa express, multer ou módulo de api/src/http/, inclusive só de tipo.',
      severity: 'error',
      from: { path: '^api/src/services/' },
      to: { path: `${pacote('express', 'multer')}|^api/src/http/` },
    },
    {
      name: 'G7-openai-so-em-integrations',
      comment: 'O pacote openai só é importado em api/src/integrations/.',
      severity: 'error',
      from: { path: '^(api|web)/', pathNot: '^api/src/integrations/' },
      to: { path: pacote('openai') },
    },
    {
      name: 'G8-front-sem-api',
      comment: 'Nada em web/ importa arquivos de api/, inclusive só de tipo.',
      severity: 'error',
      from: { path: '^web/' },
      to: { path: '^api/' },
    },
    {
      name: 'G9-sem-ciclos',
      comment: 'Nenhum import circular em api/src/ nem em web/src/.',
      severity: 'error',
      from: { path: '^(api|web)/src/' },
      to: { circular: true },
    },
    // Regras próprias (motivação e exemplo de violação no README, seção "Gates").
    {
      name: 'R1-teste-unitario-sem-banco',
      comment:
        'Teste unitário não carrega o banco: nada de repositório, config/env, services/instancias nem ' +
        '@prisma/client em tempo de execução (import type pode).',
      severity: 'error',
      from: { path: '^api/src/.+[.]test[.]ts$' },
      to: {
        path: `^api/src/(repositories/|config/env[.]ts$|services/instancias[.]ts$)|${pacote('@prisma/client', '.prisma')}`,
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'R2-worker-processo-separado',
      comment: 'Só o próprio worker fica em api/src/jobs/: nada de fora o importa, e ele não importa api/src/http/.',
      severity: 'error',
      from: { pathNot: '^api/src/jobs/' },
      to: { path: '^api/src/jobs/' },
    },
    {
      name: 'R2-worker-sem-http',
      comment: 'O worker não importa a camada http (a API e o worker são processos separados).',
      severity: 'error',
      from: { path: '^api/src/jobs/' },
      to: { path: '^api/src/http/' },
    },
  ],
  options: {
    // Sem isto, imports que o TypeScript apaga ao compilar (import type, import { type X })
    // ficam invisíveis, e G6 e G8 deixariam passar os imports só de tipo.
    tsPreCompilationDeps: true,
    // Não entra no node_modules, mas mantém as dependências que apontam para ele. Um
    // exclude de node_modules apagaria também essas dependências, e G4, G6 e G7 ficariam
    // cegas para os pacotes do npm.
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)dist/' },
    // api/ é CommonJS e web/ é ESM: resolve pelos campos "exports" com as duas condições.
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
}
