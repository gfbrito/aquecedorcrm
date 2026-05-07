import logger from '../utils/logger.js';
import { Request, Response } from 'express';
import { query } from '../config/database.js';

export interface ChatbotRule {
  id: string;
  tenant_id: string;
  keyword: string;
  match_type: 'contains' | 'exact' | 'starts_with';
  response_text: string;
  active: boolean;
  priority: number;
  only_outside_hours: boolean;
  created_at: Date;
  updated_at: Date;
}

/** GET /chatbot/rules */
export async function listRules(req: Request, res: Response) {
  try {
    const result = await query(
      'SELECT * FROM chatbot_rules WHERE tenant_id = $1 ORDER BY priority DESC, created_at ASC',
      [req.tenantId!],
      req.tenantId!
    );
    return res.json({ data: result.rows });
  } catch (err) {
    logger.error(err, '[Chatbot] List rules error');
    return res.status(500).json({ error: 'Erro ao listar regras' });
  }
}

/** POST /chatbot/rules */
export async function createRule(req: Request, res: Response) {
  try {
    const { keyword, match_type = 'contains', response_text, priority = 0, only_outside_hours = false } = req.body;
    if (!keyword || !response_text) {
      return res.status(400).json({ error: 'Palavra-chave e resposta são obrigatórios' });
    }

    const result = await query(
      `INSERT INTO chatbot_rules (tenant_id, keyword, match_type, response_text, priority, only_outside_hours)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [req.tenantId!, keyword.toLowerCase().trim(), match_type, response_text, priority, only_outside_hours],
      req.tenantId!
    );
    return res.status(201).json({ data: result.rows[0], message: 'Regra criada com sucesso' });
  } catch (err) {
    logger.error(err, '[Chatbot] Create rule error');
    return res.status(500).json({ error: 'Erro ao criar regra' });
  }
}

/** PUT /chatbot/rules/:id */
export async function updateRule(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { keyword, match_type, response_text, active, priority, only_outside_hours } = req.body;

    const result = await query(
      `UPDATE chatbot_rules
       SET keyword = COALESCE($3, keyword),
           match_type = COALESCE($4, match_type),
           response_text = COALESCE($5, response_text),
           active = COALESCE($6, active),
           priority = COALESCE($7, priority),
           only_outside_hours = COALESCE($8, only_outside_hours)
       WHERE id = $1 AND tenant_id = $2
       RETURNING *`,
      [id, req.tenantId!, keyword?.toLowerCase().trim(), match_type, response_text, active, priority, only_outside_hours],
      req.tenantId!
    );

    if (result.rows.length === 0) return res.status(404).json({ error: 'Regra não encontrada' });
    return res.json({ data: result.rows[0], message: 'Regra atualizada' });
  } catch (err) {
    logger.error(err, '[Chatbot] Update rule error');
    return res.status(500).json({ error: 'Erro ao atualizar regra' });
  }
}

/** DELETE /chatbot/rules/:id */
export async function deleteRule(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const result = await query(
      'DELETE FROM chatbot_rules WHERE id = $1 AND tenant_id = $2 RETURNING id',
      [id, req.tenantId!],
      req.tenantId!
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Regra não encontrada' });
    return res.json({ message: 'Regra removida com sucesso' });
  } catch (err) {
    logger.error(err, '[Chatbot] Delete rule error');
    return res.status(500).json({ error: 'Erro ao remover regra' });
  }
}

export default { listRules, createRule, updateRule, deleteRule };
