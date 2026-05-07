-- 009_create_agent_prompts.sql
CREATE TABLE IF NOT EXISTS expert_prompts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  number_id UUID NOT NULL REFERENCES numbers(id) ON DELETE CASCADE,
  tag_name VARCHAR(100) NOT NULL,
  prompt_text TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(number_id, tag_name)
);

CREATE INDEX IF NOT EXISTS idx_expert_prompts_tenant ON expert_prompts(tenant_id);
CREATE INDEX IF NOT EXISTS idx_expert_prompts_number ON expert_prompts(number_id);
