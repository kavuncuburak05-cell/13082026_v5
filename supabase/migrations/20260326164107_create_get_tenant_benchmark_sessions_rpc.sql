/*
  # Create RPC function for tenant benchmark sessions

  1. New Function
    - `get_tenant_benchmark_sessions(p_tenant_id uuid)` returns completed roleplay sessions for the entire tenant
    - Uses SECURITY DEFINER to bypass RLS so all tenant members can see each other's session data
    - Validates that the calling user belongs to the requested tenant
    - Only returns completed sessions (for benchmark/comparison purposes)

  2. Security
    - Only returns sessions from the caller's own tenant
    - Tenant membership verified via get_user_tenant function
    - Returns session data needed for benchmark: id, user_id, agent_id, status, completed_at, duration_seconds, score, transcript, quality_score
*/

CREATE OR REPLACE FUNCTION get_tenant_benchmark_sessions(p_tenant_id uuid)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  agent_id uuid,
  status text,
  completed_at timestamptz,
  duration_seconds integer,
  score integer,
  transcript jsonb,
  quality_score jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_tenant_id != get_user_tenant(auth.uid()) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    rs.id,
    rs.user_id,
    rs.agent_id,
    rs.status,
    rs.completed_at,
    rs.duration_seconds,
    rs.score,
    rs.transcript,
    rs.quality_score
  FROM roleplay_sessions rs
  WHERE rs.tenant_id = p_tenant_id
    AND rs.status = 'completed'
  ORDER BY rs.completed_at DESC NULLS LAST;
END;
$$;