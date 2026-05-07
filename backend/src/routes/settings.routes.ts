import { Router } from 'express';
import { 
  getSettings, 
  updateSettings
} from '../controllers/settings.controller.js';
import { auditRead } from '../middlewares/audit-read.middleware.js';

const router = Router();

router.get('/', auditRead('tenant_settings'), getSettings);
router.patch('/', updateSettings);

export default router;
