import { Router } from 'express'
import { requireAuth, requireRole } from '../middlewares/auth'
import { statsService } from '../../services/application-services'

const router = Router()

router.get('/', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    res.json(await statsService.get())
  } catch (err) {
    next(err)
  }
})

export default router
