-- 013_rename_ai_token.sql
-- Migration to rename ai_token to ai_token_encrypted in the tenants table

ALTER TABLE tenants RENAME COLUMN ai_token TO ai_token_encrypted;

/**
 * DOWN MIGRATION (Commented out for safety)
 * 
 * ALTER TABLE tenants RENAME COLUMN ai_token_encrypted TO ai_token;
 */
