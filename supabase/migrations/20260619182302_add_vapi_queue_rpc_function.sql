-- RPC function to get count of active VAPI sessions across the tenant
-- This bypasses RLS so regular users can check queue capacity
CREATE OR REPLACE FUNCTION get_active_vapi_session_count(p_tenant_id uuid)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT COUNT(*)::integer
  FROM roleplay_sessions
  WHERE tenant_id = p_tenant_id
    AND status = 'in_progress'
    AND vapi_call_id IS NOT NULL;
$$;

-- RPC function to get queue position for a specific session
CREATE OR REPLACE FUNCTION get_vapi_queue_position(p_tenant_id uuid, p_session_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
  pos integer;
BEGIN
  SELECT row_num INTO pos
  FROM (
    SELECT id, ROW_NUMBER() OVER (ORDER BY created_at ASC) as row_num
    FROM roleplay_sessions
    WHERE tenant_id = p_tenant_id
      AND status = 'in_progress'
      AND vapi_call_id IS NULL
  ) ranked
  WHERE id = p_session_id;
  
  RETURN COALESCE(pos, 0);
END;
$$;

-- Auto-cleanup function for stuck sessions (older than 30 minutes with no vapi_call_id)
CREATE OR REPLACE FUNCTION cleanup_stuck_sessions()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  cleaned integer;
BEGIN
  UPDATE roleplay_sessions
  SET status = 'completed',
      completed_at = NOW(),
      notes = 'auto-closed: stuck session cleanup'
  WHERE status = 'in_progress'
    AND vapi_call_id IS NULL
    AND started_at < NOW() - INTERVAL '30 minutes';
  
  GET DIAGNOSTICS cleaned = ROW_COUNT;
  RETURN cleaned;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION get_active_vapi_session_count(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_vapi_queue_position(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_stuck_sessions() TO authenticated;
