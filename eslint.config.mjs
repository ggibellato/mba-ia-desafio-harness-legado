// ESLint dos gates G2 (lint sem erro nem warning) e G5 (ambiente lido só em config/).
// As mensagens da G5 trazem "[G5]": é assim que o orquestrador separa as duas regras.
import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

const arquivosDaApi = ['api/**/*.ts', 'api/**/*.mts']
const arquivosDoFront = ['web/**/*.ts', 'web/**/*.tsx']

const lerAmbiente = (onde, como) => `[G5] ${como} fora de ${onde}: leia a configuração pelo módulo de ${onde}.`

export default defineConfig(
  { ignores: ['**/node_modules/**', '**/dist/**'] },

  {
    // Comentários de supressão não valem: a violação é corrigida, não escondida.
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
  },

  // G2: os conjuntos recomendados (variável e import sem uso, any explícito e o resto).
  {
    files: [...arquivosDaApi, ...arquivosDoFront],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    rules: {
      // Parâmetro com "_" na frente é o que a assinatura exige, mas não se usa (ex.: o
      // middleware de erro do Express precisa dos quatro). Variável e import sem uso continuam proibidos.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },

  // G5 na API: process.env só em api/src/config/ (a exceção que define a regra).
  {
    files: ['api/src/**/*.ts'],
    ignores: ['api/src/config/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        // process.env, process.env.X, const { X } = process.env, process['env']
        { selector: "MemberExpression[object.name='process'][property.name='env']", message: lerAmbiente('api/src/config/', 'process.env') },
        { selector: "MemberExpression[object.name='process'][property.value='env']", message: lerAmbiente('api/src/config/', 'process.env') },
        // globalThis.process.env
        { selector: "MemberExpression[object.property.name='process'][property.name='env']", message: lerAmbiente('api/src/config/', 'process.env') },
        // const { env } = process
        { selector: "VariableDeclarator[init.name='process'] > ObjectPattern > Property[key.name='env']", message: lerAmbiente('api/src/config/', 'process.env') },
        // process solto (guardado numa variável, passado adiante: const p = process; Reflect.get(process, 'env')).
        // Não conta como uso o nome "process" de chave de objeto, de tipo ou de classe ({ process: 'x' }).
        {
          selector:
            "Identifier[name='process']:not(MemberExpression > .object, MemberExpression[computed=false] > .property, " +
            'Property[computed=false][shorthand=false] > .key, TSPropertySignature[computed=false] > .key, ' +
            'PropertyDefinition[computed=false] > .key)',
          message: lerAmbiente('api/src/config/', 'process fora de um acesso direto'),
        },
        // require('process') / require('node:process')
        { selector: "CallExpression[callee.name='require'][arguments.0.value=/^(node:)?process$/]", message: lerAmbiente('api/src/config/', 'require do módulo process') },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            // import { env } / import process from / import * as p from 'process' e 'node:process'
            { name: 'process', importNames: ['env', 'default'], message: lerAmbiente('api/src/config/', 'env do módulo process') },
            { name: 'node:process', importNames: ['env', 'default'], message: lerAmbiente('api/src/config/', 'env do módulo process') },
          ],
        },
      ],
    },
  },

  // G5 no front: import.meta.env só em web/src/config/.
  {
    files: ['web/src/**/*.ts', 'web/src/**/*.tsx'],
    ignores: ['web/src/config/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        // import.meta.env, import.meta.env.X, import.meta['env']
        { selector: "MemberExpression[object.type='MetaProperty'][property.name='env']", message: lerAmbiente('web/src/config/', 'import.meta.env') },
        { selector: "MemberExpression[object.type='MetaProperty'][property.value='env']", message: lerAmbiente('web/src/config/', 'import.meta.env') },
        // const { env } = import.meta
        { selector: "VariableDeclarator[init.type='MetaProperty'] > ObjectPattern > Property[key.name='env']", message: lerAmbiente('web/src/config/', 'import.meta.env') },
        // import.meta solto (const m = import.meta; m.env)
        { selector: ":not(MemberExpression) > MetaProperty[meta.name='import']", message: lerAmbiente('web/src/config/', 'import.meta fora de um acesso direto') },
      ],
    },
  },
)
