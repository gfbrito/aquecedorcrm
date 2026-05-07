import { Router } from 'express';
import { 
  requestExport, 
  getExportStatus, 
  downloadExport 
} from '../controllers/settings.controller.js';

const router = Router();

// LGPD Export Flow
router.post('/lgpd/export', requestExport);
router.get('/lgpd/export/:jobId/status', getExportStatus);
router.get('/lgpd/export/:jobId/download', downloadExport);

export default router;
