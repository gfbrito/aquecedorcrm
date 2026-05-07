import express from 'express';
import { requestExport, getExportStatus, downloadExport } from '../controllers/lgpd.controller.js';

const router = express.Router();

router.post('/export', requestExport);
router.get('/export/:id', getExportStatus);
router.get('/export/:id/download', downloadExport);

export default router;
