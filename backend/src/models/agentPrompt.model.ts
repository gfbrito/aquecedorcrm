import { query } from '../config/database.js';

export interface ExpertPrompt {
  id: string;
  tenant_id: string;
  number_id: string;
  tag_name: string;
  prompt_text: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

const AgentPromptModel = {
  async findByTag(numberId: string, tenantId: string, tagName: string): Promise<ExpertPrompt | null> {
    const result = await query(
      'SELECT * FROM expert_prompts WHERE number_id = $1 AND tenant_id = $2 AND tag_name = $3 AND is_active = true',
      [numberId, tenantId, tagName],
      tenantId
    );
    return (result.rows[0] as ExpertPrompt) || null;
  },

  async findAllByNumber(numberId: string, tenantId: string): Promise<ExpertPrompt[]> {
    const result = await query(
      'SELECT * FROM expert_prompts WHERE number_id = $1 AND tenant_id = $2 ORDER BY created_at DESC',
      [numberId, tenantId],
      tenantId
    );
    return result.rows as ExpertPrompt[];
  },

  async findAllByTenant(tenantId: string): Promise<ExpertPrompt[]> {
    const result = await query(
      'SELECT * FROM expert_prompts WHERE tenant_id = $1 ORDER BY created_at DESC',
      [tenantId],
      tenantId
    );
    return result.rows as ExpertPrompt[];
  },

  async create({ 
    tenantId, 
    numberId, 
    tagName, 
    promptText 
  }: { 
    tenantId: string; 
    numberId: string; 
    tagName: string; 
    promptText: string 
  }): Promise<ExpertPrompt> {
    const result = await query(
      `INSERT INTO expert_prompts (tenant_id, number_id, tag_name, prompt_text)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (number_id, tag_name) 
       DO UPDATE SET prompt_text = EXCLUDED.prompt_text, is_active = true, updated_at = NOW()
       RETURNING *`,
      [tenantId, numberId, tagName, promptText],
      tenantId
    );
    return result.rows[0] as ExpertPrompt;
  },

  async delete(id: string, tenantId: string): Promise<ExpertPrompt | null> {
    const result = await query(
      'DELETE FROM expert_prompts WHERE id = $1 AND tenant_id = $2 RETURNING *',
      [id, tenantId],
      tenantId
    );
    return (result.rows[0] as ExpertPrompt) || null;
  },

  async update(id: string, tenantId: string, { is_active, prompt_text }: { is_active?: boolean; prompt_text?: string }): Promise<ExpertPrompt | null> {
    const result = await query(
      `UPDATE expert_prompts 
       SET is_active = COALESCE($3, is_active), 
           prompt_text = COALESCE($4, prompt_text), 
           updated_at = NOW()
       WHERE id = $1 AND tenant_id = $2 
       RETURNING *`,
      [id, tenantId, is_active, prompt_text],
      tenantId
    );
    return (result.rows[0] as ExpertPrompt) || null;
  }
};

export default AgentPromptModel;
