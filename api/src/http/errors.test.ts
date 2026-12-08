import { describe, expect, it } from 'vitest'
import { STATUS_DO_ERRO } from './errors'

// O status de cada erro de regra de negócio é o que a API sempre respondeu.
describe('STATUS_DO_ERRO', () => {
  it('traduz cada código para o status de antes', () => {
    expect(STATUS_DO_ERRO).toEqual({
      not_found: 404,
      forbidden: 403,
      validation_error: 422,
      invalid_transition: 409,
      file_too_large: 413,
      unsupported_type: 415,
    })
  })
})
