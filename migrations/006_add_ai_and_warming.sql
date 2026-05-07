-- 006_add_ai_and_warming.sql
ALTER TABLE tenants ADD COLUMN ai_provider VARCHAR(50);
ALTER TABLE tenants ADD COLUMN ai_token VARCHAR(255);

ALTER TABLE numbers ADD COLUMN warming_active BOOLEAN NOT NULL DEFAULT false;
