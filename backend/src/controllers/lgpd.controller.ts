import logger from '../utils/logger.js';
import { Request, Response } from 'express';
import { LGPDExportModel } from '../models/lgpdExport.model.js';
import { Queue } from 'bullmq';
import { redisConfig } from '../config/redis.js';
import auditService from '../services/audit.service.js';
import path from 'path';
import fs from 'fs';

const lgpdQueue = new Queue('lgpd.export', { connection: redisConfig });

/**
 * POST /lgpd/export
 * Creates a new LGPD data export job for the tenant.
 */
export async function requestExport(req: Request, res: Response) {
  try {
    const tenantId = req.tenantId!;
    const userId = req.user?.id;

    const job = await LGPDExportModel.create({ tenant_id: tenantId, requested_by: userId });

    // Enqueue the actual export work
    await lgpdQueue.add('process_export', { jobId: job.id, tenantId }, {
      attempts: 2,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 50,
      removeOnFail: 100,
    });

    auditService.logAction({
      tenantId,
      userId,
      action: 'request_lgpd_export',
      resource: 'lgpd_export',
      entityId: job.id,
      ipAddress: req.ip as string,
      userAgent: req.get('user-agent') as string,
    });

    return res.status(201).json({
      data: { id: job.id, status: job.status },
      message: 'Exportação iniciada. Você será notificado quando estiver pronta.',
    });
  } catch (err) {
    logger.error(err, '[LGPD] Request export error');
    return res.status(500).json({ error: 'Erro ao solicitar exportação' });
  }
}

/**
 * GET /lgpd/export/:id
 * Returns the status of a LGPD export job.
 * When completed, returns a download_url.
 */
export async function getExportStatus(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId!;

    const job = await LGPDExportModel.findById(id, tenantId);
    if (!job) return res.status(404).json({ error: 'Job de exportação não encontrado' });

    const response: Record<string, unknown> = {
      id: job.id,
      status: job.status,
      created_at: job.created_at,
      expires_at: job.expires_at,
    };

    if (job.status === 'completed' && job.file_path) {
      response.download_url = `/lgpd/export/${job.id}/download`;
    }
    if (job.status === 'failed') {
      response.error_message = job.error_message;
    }

    return res.json({ data: response });
  } catch (err) {
    logger.error(err, '[LGPD] Get status error');
    return res.status(500).json({ error: 'Erro ao buscar status da exportação' });
  }
}

/**
 * GET /lgpd/export/:id/download
 * Streams the generated ZIP file to the client.
 */
export async function downloadExport(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId!;

    const job = await LGPDExportModel.findById(id, tenantId);
    if (!job) return res.status(404).json({ error: 'Job não encontrado' });
    if (job.status !== 'completed' || !job.file_path) {
      return res.status(400).json({ error: 'Exportação ainda não está pronta' });
    }
    if (!fs.existsSync(job.file_path)) {
      return res.status(410).json({ error: 'Arquivo expirado ou removido' });
    }

    const fileName = path.basename(job.file_path);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="lgpd_export_${fileName}"`);
    fs.createReadStream(job.file_path).pipe(res);
  } catch (err) {
    logger.error(err, '[LGPD] Download error');
    return res.status(500).json({ error: 'Erro ao baixar exportação' });
  }
}

export default { requestExport, getExportStatus, downloadExport };
