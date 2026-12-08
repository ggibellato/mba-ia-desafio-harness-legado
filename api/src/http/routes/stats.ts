import { Router } from 'express'
import { statsService } from '../../services/instancias'
import { requireAuth, requireRole } from '../middlewares/auth'

const router = Router()

router.get('/', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    res.json(await statsService.resumo())
  } catch (err) {
    next(err)
  }
})

export default router
