// Erros de regra de negócio. O serviço diz o que aconteceu (o código); a camada http
// decide o status da resposta (http/errors.ts).
export type DomainErrorCode =
  | 'not_found'
  | 'forbidden'
  | 'validation_error'
  | 'invalid_transition'
  | 'file_too_large'
  | 'unsupported_type'

export class DomainError extends Error {
  constructor(
    public code: DomainErrorCode,
    message: string,
  ) {
    super(message)
  }
}
