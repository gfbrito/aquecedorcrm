CREATE TABLE IF NOT EXISTS lgpd_export_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(20) DEFAULT 'pending', -- pending, processing, completed, failed
    file_path TEXT,
    error_message TEXT,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Enable RLS
ALTER TABLE lgpd_export_jobs ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY lgpd_export_jobs_tenant_isolation ON lgpd_export_jobs
    FOR ALL
    USING (tenant_id = (current_setting('app.current_tenant_id')::UUID));

-- Function to update updated_at
CREATE OR REPLACE FUNCTION update_lgpd_export_jobs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER tr_lgpd_export_jobs_updated_at
    BEFORE UPDATE ON lgpd_export_jobs
    FOR EACH ROW
    EXECUTE FUNCTION update_lgpd_export_jobs_updated_at();
