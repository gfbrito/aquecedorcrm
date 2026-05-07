-- 011_setup_rls.sql
-- Step 1: Create a restricted role for the application
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user WITH LOGIN PASSWORD 'saas_restricto_2024';
  END IF;
END
$$;

-- Step 2: Grant permissions to app_user
-- The app_user should not be able to see the full tenants table (especially ai_token)
-- Actually, the backend needs to read tenant info for config, so we grant SELECT.
-- However, we will use RLS to ensure tenants only see themselves if we enabled RLS there.
GRANT CONNECT ON DATABASE saas_whatsapp TO app_user;
GRANT USAGE ON SCHEMA public TO app_user;

GRANT SELECT, INSERT, UPDATE, DELETE ON users TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON numbers TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON conversations TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON messages TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON campaigns TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON campaign_recipients TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON expert_prompts TO app_user;
GRANT SELECT ON tenants TO app_user;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

-- Step 3: Enable RLS on tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE numbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE expert_prompts ENABLE ROW LEVEL SECURITY;

-- Step 4: Create Policies
-- All policies follow the same pattern: tenant_id must match the current_tenant_id setting

CREATE POLICY tenant_isolation_users ON users
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_numbers ON numbers
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_conversations ON conversations
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_messages ON messages
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_campaigns ON campaigns
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_expert_prompts ON expert_prompts
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- campaign_recipients needs to join with campaigns to check tenant_id, 
-- or we add tenant_id to it (which is already there in the schema hopefully)
-- Let's check 007 and 008. 
-- In 007, campaign_recipients only has campaign_id.
-- We can use a policy that checks the campaign's tenant_id.
CREATE POLICY tenant_isolation_campaign_recipients ON campaign_recipients
    USING (EXISTS (
        SELECT 1 FROM campaigns c 
        WHERE c.id = campaign_recipients.campaign_id 
        AND c.tenant_id = current_setting('app.current_tenant_id')::UUID
    ));
