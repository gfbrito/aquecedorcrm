import logger from '../utils/logger.js';
import { Request, Response } from 'express';
import auditService from '../services/audit.service.js';
import TenantModel from '../models/tenant.model.js';
import UserModel from '../models/user.model.js';
import NumberModel from '../models/number.model.js';
import ConversationModel from '../models/conversation.model.js';
import CampaignModel from '../models/campaign.model.js';
import MessageModel from '../models/message.model.js';
import LGPDExportModel from '../models/lgpdExport.model.js';
import { Queue } from 'bullmq';
import { redisConfig } from '../config/redis.js';
import fs from 'fs';
import path from 'path';

export async function getSettings(req: Request, res: Response) {
  try {
    const tenant = await TenantModel.findById(req.tenantId!);
    if (!tenant) {
      return res.status(404).json({ error: 'Tenant não encontrado' });
    }
    
    return res.json({ 
      data: { 
        ai_provider: tenant.ai_provider, 
        ai_token: tenant.ai_token_encrypted ? '******' : null 
      } 
    });
  } catch (err) {
    logger.error(err, '[Settings] Get error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function updateSettings(req: Request, res: Response) {
  try {
    const { ai_provider, ai_token } = req.body;
    
    const fields: any = {};
    if (ai_provider !== undefined) fields.ai_provider = ai_provider;
    if (ai_token !== undefined) fields.ai_token_encrypted = ai_token;

    if (Object.keys(fields).length === 0) {
      return res.status(400).json({ error: 'Nenhum campo enviado para atualizar' });
    }

    const tenant = await TenantModel.update(req.tenantId!, fields);
    if (!tenant) {
      return res.status(404).json({ error: 'Tenant não encontrado' });
    }

    // Audit log
    const auditChanges = { ...fields };
    if (auditChanges.ai_token_encrypted) auditChanges.ai_token_encrypted = '******'; // Sensitive data protection
    
    auditService.logAction({
      tenantId: req.tenantId!,
      userId: req.user?.id,
      action: 'update_settings',
      resource: 'tenant',
      entityId: req.tenantId!,
      changes: auditChanges,
      ipAddress: req.ip as string,
      userAgent: req.get('user-agent') as string,
    });
    
    return res.json({
      data: {
        ai_provider: tenant.ai_provider,
        ai_token: tenant.ai_token_encrypted ? '******' : null
      },
      message: 'Configurações atualizadas com sucesso'
    });
  } catch (err) {
    logger.error(err, '[Settings] Update error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

//LGPD Export Functions
export async function requestExport(req: Request, res: Response) {
  try {
    const tenantId = req.tenantId!;
    
    const job = await LGPDExportModel.create({
      tenant_id: tenantId,
      requested_by: req.user?.id
    });

    const exportQueue = new Queue('lgpd.export', { connection: redisConfig });
    await exportQueue.add('generate_export', { 
      jobId: job.id, 
      tenantId 
    });

    auditService.logAction({
      tenantId,
      userId: req.user?.id,
      action: 'request_lgpd_export',
      resource: 'tenant',
      entityId: job.id,
      ipAddress: req.ip as string,
      userAgent: req.get('user-agent') as string,
    });

    return res.status(202).json({
      message: 'Exportação solicitada. O processamento ocorrerá em background.',
      jobId: job.id
    });
  } catch (err) {
    logger.error(err, '[Settings] Request export error');
    return res.status(500).json({ error: 'Erro ao solicitar exportação' });
  }
}

export async function getExportStatus(req: Request, res: Response) {
  try {
    const jobId = req.params['jobId'] as string;
    const job = await LGPDExportModel.findById(jobId, req.tenantId!);
    
    if (!job) {
      return res.status(404).json({ error: 'Job não encontrado' });
    }

    return res.json({
      status: job.status,
      expires_at: job.expires_at,
      error: job.error_message
    });
  } catch (err) {
    logger.error(err, '[Settings] Get export status error');
    return res.status(500).json({ error: 'Erro ao consultar status' });
  }
}

export async function downloadExport(req: Request, res: Response) {
  try {
    const jobId = req.params['jobId'] as string;
    const job = await LGPDExportModel.findById(jobId, req.tenantId!);

    if (!job || job.status !== 'completed' || !job.file_path) {
      return res.status(404).json({ error: 'Arquivo não disponível ou expirado' });
    }

    if (!fs.existsSync(job.file_path)) {
      return res.status(404).json({ error: 'Arquivo físico não encontrado no servidor' });
    }

    // Audit the download
    auditService.logAction({
      tenantId: req.tenantId!,
      userId: req.user?.id,
      action: 'download_lgpd_export',
      resource: 'tenant',
      entityId: jobId,
      ipAddress: req.ip as string,
      userAgent: req.get('user-agent') as string,
    });

    return res.download(job.file_path, `export-${jobId}.zip`);
  } catch (err) {
    logger.error(err, '[Settings] Download export error');
    return res.status(500).json({ error: 'Erro ao realizar download' });
  }
}

export default { getSettings, updateSettings, requestExport, getExportStatus, downloadExport };
