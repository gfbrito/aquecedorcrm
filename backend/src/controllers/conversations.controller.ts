import logger from '../utils/logger.js';
import { Request, Response } from 'express';
import ConversationModel from '../models/conversation.model.js';
import MessageModel from '../models/message.model.js';
import NumberModel from '../models/number.model.js';
import { sendMessage } from '../queues/producer.js';

export async function listConversations(req: Request, res: Response) {
  try {
    const { status, kanban_column, page = '1', limit = '20' } = req.query;

    const result = await ConversationModel.findAllByTenant(req.tenantId!, {
      status: status as string,
      kanbanColumn: kanban_column as string,
      page: parseInt(page as string, 10),
      limit: parseInt(limit as string, 10),
    });

    return res.json(result);
  } catch (err) {
    logger.error(err, '[Conversations] List error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function getConversation(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const conversationId = id as string;
    const conversation = await ConversationModel.findById(conversationId, req.tenantId!);
    
    if (!conversation) {
      return res.status(404).json({ error: 'Conversa não encontrada' });
    }

    // Fetch last 50 messages
    const messages = await MessageModel.findByConversation(conversationId, req.tenantId!, 50);

    return res.json({
      data: {
        ...conversation,
        messages,
      },
    });
  } catch (err) {
    logger.error(err, '[Conversations] Get error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function sendConversationMessage(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const conversationId = id as string;
    const { body, type = 'text', mediaData } = req.body;

    if (!body && type === 'text') {
      return res.status(400).json({ error: 'Corpo da mensagem é obrigatório' });
    }

    const conversation = await ConversationModel.findById(conversationId, req.tenantId!);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversa não encontrada' });
    }

    // Get the number associated with this conversation
    const number = await NumberModel.findById(conversation.number_id, req.tenantId!);
    if (!number) {
      return res.status(400).json({ error: 'Número associado não encontrado' });
    }

    if (number.status !== 'connected') {
      return res.status(400).json({ error: 'Número não está conectado' });
    }

    // Save message in DB
    const message = await MessageModel.create({
      conversationId,
      tenantId: req.tenantId!,
      body,
      type,
      direction: 'outbound',
      status: 'sent',
    });

    // Update conversation last_message_at
    await ConversationModel.updateLastMessageAt(conversationId, req.tenantId!);

    // Send to queue for WhatsApp delivery
    const job = await sendMessage({
      tenantId: req.tenantId!,
      numberId: conversation.number_id,
      to: conversation.contact_phone,
      message: { type, body, mediaData },
    });

    return res.status(201).json({
      data: message,
      jobId: job.id,
    });
  } catch (err) {
    logger.error(err, '[Conversations] Send message error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function updateConversation(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const conversationId = id as string;
    const { status, kanban_column, assigned_user_id, tags } = req.body;

    const fields: any = {};
    if (status) fields.status = status;
    if (kanban_column) fields.kanban_column = kanban_column;
    if (assigned_user_id !== undefined) fields.assigned_user_id = assigned_user_id;
    if (tags !== undefined) fields.tags = tags;

    if (Object.keys(fields).length === 0) {
      return res.status(400).json({ error: 'Nenhum campo para atualizar' });
    }

    const conversation = await ConversationModel.update(conversationId, req.tenantId!, fields);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversa não encontrada' });
    }

    return res.json({ data: conversation });
  } catch (err) {
    logger.error(err, '[Conversations] Update error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function listMessages(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const conversationId = id as string;
    const { page = '1', limit = '50' } = req.query;

    const messages = await MessageModel.findByConversation(
      conversationId, 
      req.tenantId!, 
      parseInt(limit as string, 10),
      (parseInt(page as string, 10) - 1) * parseInt(limit as string, 10)
    );

    return res.json({
      data: messages
    });
  } catch (err) {
    logger.error(err, '[Conversations] List messages error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export default { listConversations, getConversation, sendConversationMessage, updateConversation, listMessages };
