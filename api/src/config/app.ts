import { z } from 'zod'

// Variável vazia conta como não informada, como no `process.env.X || padrão` de antes.
const opcional = <T extends z.ZodTypeAny>(tipo: T) =>
  z.preprocess((valor) => (valor === '' ? undefined : valor), tipo)

// Configuração lida do ambiente. Todo valor tem padrão (ou é opcional), para que a
// API, o worker e os testes unitários rodem sem nenhum arquivo de ambiente.
const schema = z.object({
  PORT: opcional(z.coerce.number().int().positive().default(4000)),
  CORS_ORIGIN: opcional(z.string().default('http://localhost:5173')),
  UPLOAD_DIR: opcional(z.string().default('/tmp/balcao/uploads')),
  TRIAGE_INTERVAL_MS: opcional(z.coerce.number().int().positive().default(2000)),
  JWT_SECRET: opcional(z.string().default('dev-secret')),
  // Qualquer valor diferente de "openai" mantém a IA em modo fake.
  AI_MODE: opcional(z.string().default('fake')),
  // Sem preprocess: a chave vai para o cliente da OpenAI exatamente como foi informada.
  OPENAI_API_KEY: z.string().optional(),
})

export const appConfig = schema.parse(process.env)
