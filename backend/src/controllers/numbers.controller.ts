import logger from '../utils/logger.js';
import { Request, Response } from 'express';
import NumberModel from '../models/number.model.js';
import { connectNumber, disconnectNumber } from '../queues/producer.js';

export async function listNumbers(req: Request, res: Response) {
  try {
    const numbers = await NumberModel.findAllByTenant(req.tenantId!);
    return res.json({ data: numbers });
  } catch (err) {
    logger.error(err, '[Numbers] List error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function createNumber(req: Request, res: Response) {
  try {
    const { phone, metadata = {} } = req.body;

    if (!phone) {
      return res.status(400).json({ error: 'Número de telefone é obrigatório' });
    }

    const sessionPath = `/sessions/${req.tenantId}/${phone}`;

    const number = await NumberModel.create({
      tenantId: req.tenantId!,
      phone,
      sessionPath,
      metadata,
    });

    return res.status(201).json({ data: number });
  } catch (err: any) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Número já cadastrado neste tenant' });
    }
    logger.error(err, '[Numbers] Create error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function deleteNumber(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const numberId = id as string;
    const number = await NumberModel.delete(numberId, req.tenantId!);

    if (!number) {
      return res.status(404).json({ error: 'Número não encontrado' });
    }

    return res.json({ data: number, message: 'Número removido com sucesso' });
  } catch (err) {
    logger.error(err, '[Numbers] Delete error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function connect(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const numberId = id as string;
    const number = await NumberModel.findById(numberId, req.tenantId!);

    if (!number) {
      return res.status(404).json({ error: 'Número não encontrado' });
    }

    if (number.status === 'connected') {
      return res.status(400).json({ error: 'Número já está conectado' });
    }

    // Update status to connecting
    await NumberModel.updateStatus(numberId, req.tenantId!, 'qr'); // Using 'qr' as connecting status or similar

    // Send connect job to queue
    const job = await connectNumber({
      tenantId: req.tenantId!,
      numberId,
      sessionPath: number.session_path || `/sessions/${req.tenantId}/${number.phone}`,
    });

    return res.json({
      message: 'Solicitação de conexão enviada',
      jobId: job.id,
    });
  } catch (err) {
    logger.error(err, '[Numbers] Connect error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function disconnect(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const numberId = id as string;
    const number = await NumberModel.findById(numberId, req.tenantId!);

    if (!number) {
      return res.status(404).json({ error: 'Número não encontrado' });
    }

    if (number.status === 'disconnected') {
      return res.status(400).json({ error: 'Número já está desconectado' });
    }

    // Send disconnect job to queue
    const job = await disconnectNumber({
      tenantId: req.tenantId!,
      numberId,
      sessionPath: number.session_path || '',
    });

    // Update status
    await NumberModel.updateStatus(numberId, req.tenantId!, 'disconnected');

    return res.json({
      message: 'Solicitação de desconexão enviada',
      jobId: job.id,
    });
  } catch (err) {
    logger.error(err, '[Numbers] Disconnect error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function toggleWarming(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const numberId = id as string;
    const { warming_active } = req.body;

    if (typeof warming_active !== 'boolean') {
      return res.status(400).json({ error: 'warming_active deve ser booleano' });
    }

    const number = await NumberModel.updateWarming(numberId, req.tenantId!, warming_active);

    if (!number) {
      return res.status(404).json({ error: 'Número não encontrado' });
    }

    return res.json({
      data: number,
      message: warming_active ? 'Aquecimento ativado' : 'Aquecimento desativado',
    });
  } catch (err) {
    logger.error(err, '[Numbers] Toggle Warming error');
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export default { listNumbers, createNumber, deleteNumber, connect, disconnect, toggleWarming };
