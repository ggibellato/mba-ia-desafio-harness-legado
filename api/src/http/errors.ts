import { NextFunction, Request, Response } from 'express'
import { DomainError, DomainErrorCode } from '../domain/errors'

// Status HTTP de cada erro de regra de negócio.
export const STATUS_DO_ERRO: Record<DomainErrorCode, number> = {
  not_found: 404,
  forbidden: 403,
  validation_error: 422,
  invalid_transition: 409,
  file_too_large: 413,
  unsupported_type: 415,
}

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next)
  }
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: 'not_found', message: 'Rota não encontrada' })
}

// O Express só trata como middleware de erro a função com os quatro parâmetros.
export function errorHandler(err: Error & { type?: string }, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.code, message: err.message })
  }
  if (err instanceof DomainError) {
    return res.status(STATUS_DO_ERRO[err.code]).json({ error: err.code, message: err.message })
  }
  if (err.name === 'MulterError') {
    return res.status(422).json({ error: 'validation_error', message: err.message })
  }
  // Erro do express.json() com corpo inválido.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'bad_request', message: 'JSON inválido' })
  }
  console.log('erro inesperado', err)
  res.status(500).json({ error: 'internal_error', message: 'Erro interno' })
}
