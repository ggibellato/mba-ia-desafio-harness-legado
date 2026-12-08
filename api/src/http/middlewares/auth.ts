import { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { appConfig } from '../../config/app'
import { CurrentUser } from '../../domain/ticket'
import { HttpError } from '../errors'

// O usuário autenticado fica na requisição (requireAuth o preenche).
declare module 'express-serve-static-core' {
  interface Request {
    user?: CurrentUser
  }
}

const secret = appConfig.JWT_SECRET

export function signToken(user: { id: string; role: string }) {
  return jwt.sign({ sub: user.id, role: user.role }, secret, { expiresIn: '8h' })
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'unauthorized', message: 'Token ausente' })
  }
  try {
    // Os tokens válidos são os emitidos por signToken, sempre com sub e role.
    const { sub, role } = jwt.verify(header.slice(7), secret) as jwt.JwtPayload
    req.user = { id: sub as string, role }
    next()
  } catch {
    return res.status(401).json({ error: 'unauthorized', message: 'Token inválido' })
  }
}

// O usuário de uma rota protegida por requireAuth.
export function currentUser(req: Request): CurrentUser {
  if (!req.user) throw new HttpError(401, 'unauthorized', 'Token ausente')
  return req.user
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user
    if (!user || !roles.includes(user.role)) {
      return res.status(403).json({ error: 'forbidden', message: 'Sem permissão' })
    }
    next()
  }
}
