-- 004_create_conversations.sql
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  number_id UUID NOT NULL REFERENCES numbers(id),
  contact_phone VARCHAR(50) NOT NULL,
  contact_name VARCHAR(255),
  status VARCHAR(50) NOT NULL DEFAULT 'open',
  assigned_user_id UUID REFERENCES users(id),
  tags JSONB DEFAULT '[]',
  kanban_column VARCHAR(100) DEFAULT 'new',
  last_message_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(tenant_id, number_id, contact_phone)
);
CREATE INDEX IF NOT EXISTS idx_conversations_tenant_id ON conversations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_conversations_status ON conversations(status);
CREATE INDEX IF NOT EXISTS idx_conversations_assigned ON conversations(assigned_user_id);
CREATE INDEX IF NOT EXISTS idx_conversations_last_message ON conversations(last_message_at DESC);
