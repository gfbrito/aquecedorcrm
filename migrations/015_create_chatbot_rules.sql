-- Migration 015: Chatbot rules for keyword-based auto-replies
CREATE TABLE IF NOT EXISTS chatbot_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  keyword TEXT NOT NULL,
  match_type VARCHAR(20) NOT NULL DEFAULT 'contains', -- 'contains' | 'exact' | 'starts_with'
  response_text TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  priority INT NOT NULL DEFAULT 0,             -- higher = evaluated first
  only_outside_hours BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chatbot_rules_tenant ON chatbot_rules(tenant_id);
CREATE INDEX IF NOT EXISTS idx_chatbot_rules_tenant_active ON chatbot_rules(tenant_id, active);

-- Enable RLS
ALTER TABLE chatbot_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY chatbot_rules_tenant_isolation ON chatbot_rules
  FOR ALL
  USING (tenant_id = (current_setting('app.current_tenant_id')::UUID));

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_chatbot_rules_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_chatbot_rules_updated_at
  BEFORE UPDATE ON chatbot_rules
  FOR EACH ROW
  EXECUTE FUNCTION update_chatbot_rules_updated_at();
