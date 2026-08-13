-- Performance indexes for 700 concurrent users
-- Index for queue system: quickly find active sessions per tenant
CREATE INDEX IF NOT EXISTS idx_roleplay_sessions_tenant_status_vapi
  ON roleplay_sessions (tenant_id, status)
  WHERE status = 'in_progress';

-- Index for stuck session cleanup
CREATE INDEX IF NOT EXISTS idx_roleplay_sessions_stuck_cleanup
  ON roleplay_sessions (status, started_at)
  WHERE status = 'in_progress' AND vapi_call_id IS NULL;

-- Index for coaching tips subscription (hot path during calls)
CREATE INDEX IF NOT EXISTS idx_roleplay_coaching_tips_session
  ON roleplay_coaching_tips (session_id, created_at);
