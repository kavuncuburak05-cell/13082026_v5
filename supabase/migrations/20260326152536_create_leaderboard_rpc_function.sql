/*
  # Create leaderboard RPC function

  1. Purpose
    - All tenant users need to see the leaderboard ranking
    - Regular users can only see their own roleplay_sessions via RLS
    - This SECURITY DEFINER function bypasses RLS to aggregate 
      leaderboard stats for all users in the same tenant

  2. Returns
    - user_id, total sessions, total duration, avg score, total messages
    - Grouped by user, filtered by tenant
    - Only completed sessions are counted

  3. Security
    - Function checks caller's tenant_id and only returns data for that tenant
    - No sensitive data exposed (only aggregated stats)
*/

CREATE OR REPLACE FUNCTION get_tenant_leaderboard(p_tenant_id uuid)
RETURNS TABLE (
  user_id uuid,
  session_count bigint,
  total_duration bigint,
  avg_score integer,
  total_messages bigint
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
    rs.user_id,
    COUNT(*)::bigint AS session_count,
    COALESCE(SUM(rs.duration_seconds), 0)::bigint AS total_duration,
    CASE WHEN COUNT(rs.score) > 0
      THEN ROUND(AVG(rs.score))::integer
      ELSE 0
    END AS avg_score,
    COALESCE(SUM(jsonb_array_length(COALESCE(rs.transcript, '[]'::jsonb))), 0)::bigint AS total_messages
  FROM roleplay_sessions rs
  WHERE rs.tenant_id = p_tenant_id
    AND rs.status = 'completed'
  GROUP BY rs.user_id;
END;
$$;