-- 008_update_campaigns_logic.sql
ALTER TABLE campaigns ADD COLUMN schedule_days JSONB DEFAULT '[0,1,2,3,4,5,6]';
ALTER TABLE campaigns ADD COLUMN schedule_hours JSONB DEFAULT '{"start": "00:00", "end": "23:59"}';
ALTER TABLE campaigns ADD COLUMN daily_limit INTEGER DEFAULT 0; -- 0 means no limit

-- Ensure status supports 'paused'
-- Usually status in this project is simple VARCHAR, so we just update any existing logic.
ALTER TABLE campaigns DROP CONSTRAINT IF EXISTS check_campaign_status;
-- (Assuming no strict constraint exists, let's just make it clear in code)
