import { Request, Response } from 'express';
import AgentPromptModel from '../models/agentPrompt.model.js';
import auditService from '../services/audit.service.js';
import logger from '../utils/logger.js';

export const getPrompts = async (req: Request, res: Response) => {
  try {
    const { numberId } = req.params;
    const tenantId = req.tenantId!;
    const prompts = await AgentPromptModel.findAllByNumber(numberId as string, tenantId);
    return res.json({ success: true, data: prompts });
  } catch (err: any) {
    logger.error(err, '[Prompts] Get prompts error');
    return res.status(500).json({ success: false, error: 'Erro interno do servidor' });
  }
};

export const createPrompt = async (req: Request, res: Response) => {
  try {
    const { numberId } = req.params;
    const { tagName, promptText } = req.body;
    const tenantId = req.tenantId!;

    if (!tagName || !promptText) {
      return res.status(400).json({ success: false, error: 'Tag e prompt são obrigatórios' });
    }

    const prompt = await AgentPromptModel.create({
      tenantId,
      numberId: numberId as string,
      tagName,
      promptText
    });

    // Audit log
    auditService.logAction({
      tenantId,
      userId: req.user?.id,
      action: 'create_prompt',
      resource: 'agent_prompt',
      entityId: prompt.id,
      changes: { tagName, numberId },
      ipAddress: req.ip as string,
      userAgent: req.get('user-agent') as string,
    });

    return res.status(201).json({ success: true, data: prompt });
  } catch (err: any) {
    logger.error(err, '[Prompts] Create prompt error');
    return res.status(500).json({ success: false, error: 'Erro interno do servidor' });
  }
};

export const deletePrompt = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId!;

    const deleted = await AgentPromptModel.delete(id as string, tenantId);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Prompt não encontrado' });
    }

    // Audit log
    auditService.logAction({
      tenantId,
      userId: req.user?.id,
      action: 'delete_prompt',
      resource: 'agent_prompt',
      entityId: id as string,
      changes: { tagName: deleted.tag_name },
      ipAddress: req.ip as string,
      userAgent: req.get('user-agent') as string,
    });

    return res.json({ success: true, data: deleted });
  } catch (err: any) {
    logger.error(err, '[Prompts] Delete prompt error');
    return res.status(500).json({ success: false, error: 'Erro interno do servidor' });
  }
};

export const updatePrompt = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { is_active, prompt_text } = req.body;
    const tenantId = req.tenantId!;

    const updated = await AgentPromptModel.update(id as string, tenantId, { is_active, prompt_text });
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Prompt não encontrado' });
    }

    // Audit log
    auditService.logAction({
      tenantId,
      userId: req.user?.id,
      action: 'update_prompt',
      resource: 'agent_prompt',
      entityId: id as string,
      changes: { is_active, prompt_text: prompt_text ? '******' : undefined },
      ipAddress: req.ip as string,
      userAgent: req.get('user-agent') as string,
    });

    return res.json({ success: true, data: updated });
  } catch (err: any) {
    logger.error(err, '[Prompts] Update prompt error');
    return res.status(500).json({ success: false, error: 'Erro interno do servidor' });
  }
};
