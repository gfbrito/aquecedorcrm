import logger from '../utils/logger.js';
import { Request, Response } from 'express';
import auditService from '../services/audit.service.js';
import CampaignModel from '../models/campaign.model.js';
import { startCampaign } from '../queues/producer.js';
import { getRequestId } from '../middlewares/request-id.middleware.js';

export async function createCampaign(req: Request, res: Response) {
  try {
    const { name, number_id, message_body, phones, delay_min, delay_max, schedule_days, schedule_hours, daily_limit } = req.body;
    const tenantId = req.tenantId!;

    if (!phones || !Array.isArray(phones) || phones.length === 0) {
      return res.status(400).json({ error: 'Lista de telefones inválida' });
    }

    const campaign = await CampaignModel.create({
      tenantId: req.tenantId!,
      numberId: number_id,
      name,
      messageBody: message_body,
      delayMin: delay_min,
      delayMax: delay_max,
      scheduleDays: schedule_days,
      scheduleHours: schedule_hours,
      dailyLimit: daily_limit
    });

    // Add recipients (SQL limit might be an issue if HUGE, but for basic SaaS it works)
    await CampaignModel.addRecipients(campaign.id, req.tenantId!, phones);

    // Queue the campaign processing
    const rid = getRequestId();
    await startCampaign({ 
      campaignId: campaign.id, 
      tenantId: tenantId,
      ...(rid ? { requestId: rid } : {})
    });

    // Audit log
    auditService.logAction({
      tenantId: req.tenantId!,
      userId: req.user?.id,
      action: 'create_campaign',
      resource: 'campaign',
      entityId: campaign.id,
      changes: { name: campaign.name, recipientCount: phones.length },
      ipAddress: req.ip as string,
      userAgent: req.get('user-agent') as string,
    });

    return res.status(201).json({
      data: campaign,
      message: 'Campanha criada e enfileirada com sucesso!'
    });
  } catch (err) {
    logger.error(err, '[Campaign] Create error');
    return res.status(500).json({ error: 'Erro ao criar campanha' });
  }
}

export async function listCampaigns(req: Request, res: Response) {
  try {
    const list = await CampaignModel.findAllByTenant(req.tenantId!);
    
    // Enrich with stats
    const enriched = await Promise.all(list.map(async (c) => {
      const stats = await CampaignModel.getCampaignStats(c.id, req.tenantId!);
      return { ...c, stats };
    }));

    return res.json({ data: enriched });
  } catch (err) {
    logger.error(err, '[Campaign] List error');
    return res.status(500).json({ error: 'Erro ao listar campanhas' });
  }
}

export async function getCampaignDetails(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const campaignId = id as string;
    const campaign = await CampaignModel.findById(campaignId, req.tenantId!);
    
    if (!campaign) {
      return res.status(404).json({ error: 'Campanha não encontrada' });
    }

    const stats = await CampaignModel.getCampaignStats(campaignId, req.tenantId!);
    return res.json({ data: { ...campaign, stats } });
  } catch (err) {
    logger.error(err, '[Campaign] Details error');
    return res.status(500).json({ error: 'Erro ao buscar detalhes da campanha' });
  }
}

export async function pauseCampaign(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const campaignId = id as string;
    const campaign = await CampaignModel.updateStatus(campaignId, req.tenantId!, 'paused');
    if (!campaign) return res.status(404).json({ error: 'Campanha não encontrada' });

    // Audit log
    auditService.logAction({
      tenantId: req.tenantId!,
      userId: req.user?.id,
      action: 'pause_campaign',
      resource: 'campaign',
      entityId: campaignId,
      ipAddress: req.ip as string,
      userAgent: req.get('user-agent') as string,
    });

    return res.json({ data: campaign, message: 'Campanha pausada' });
  } catch (err) {
    logger.error(err, '[Campaign] Pause error');
    return res.status(500).json({ error: 'Erro ao pausar campanha' });
  }
}

export async function resumeCampaign(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const campaignId = id as string;
    const campaign = await CampaignModel.updateStatus(campaignId, req.tenantId!, 'processing');
    if (!campaign) return res.status(404).json({ error: 'Campanha não encontrada' });
    
    // Trigger the queue again just in case
    const rid = getRequestId();
    await startCampaign({ 
      campaignId, 
      tenantId: req.tenantId!,
      ...(rid ? { requestId: rid } : {})
    });

    // Audit log
    auditService.logAction({
      tenantId: req.tenantId!,
      userId: req.user?.id,
      action: 'resume_campaign',
      resource: 'campaign',
      entityId: campaignId,
      ipAddress: req.ip as string,
      userAgent: req.get('user-agent') as string,
    });

    return res.json({ data: campaign, message: 'Campanha retomada' });
  } catch (err) {
    logger.error(err, '[Campaign] Resume error');
    return res.status(500).json({ error: 'Erro ao retomar campanha' });
  }
}

export async function getCampaignReport(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const campaignId = id as string;
    const campaign = await CampaignModel.findById(campaignId, req.tenantId!);
    if (!campaign) return res.status(404).json({ error: 'Campanha não encontrada' });

    const recipients = await CampaignModel.getRecipients(campaignId, req.tenantId!);

    // Build CSV
    const header = 'Telefone,Status,Enviado Em,Tentativas\n';
    const rows = recipients.map((r: any) => {
      const sentAt = r.sent_at ? new Date(r.sent_at).toLocaleString('pt-BR') : '';
      return `${r.phone},${r.status},${sentAt},${r.attempts ?? 0}`;
    });
    const csv = header + rows.join('\n');

    const safeName = (campaign.name || 'campanha').replace(/[^a-zA-Z0-9_\-]/g, '_');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="relatorio_${safeName}.csv"`);
    return res.status(200).send('\uFEFF' + csv); // BOM for Excel UTF-8
  } catch (err) {
    logger.error(err, '[Campaign] Report error');
    return res.status(500).json({ error: 'Erro ao gerar relatório' });
  }
}

export default { createCampaign, listCampaigns, getCampaignDetails, pauseCampaign, resumeCampaign, getCampaignReport };
