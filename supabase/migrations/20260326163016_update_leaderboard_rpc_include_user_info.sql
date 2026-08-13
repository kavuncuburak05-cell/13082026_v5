/*
  # Update leaderboard RPC to include user profile info

  1. Changes
    - Drop and recreate `get_tenant_leaderboard` with additional return columns
    - Add `user_email` and `user_full_name` to the return type
    - This allows all tenant users (regardless of role) to see leaderboard names
    - Previously, normal users could only read their own profile via RLS,
      so they couldn't see other users' names on the leaderboard

  2. Security
    - Function remains SECURITY DEFINER (bypasses RLS)
    - Still validates caller belongs to the requested tenant
    - Only returns aggregated stats + display name/email, no sensitive data
*/

DROP FUNCTION IF EXISTS get_tenant_leaderboard(uuid);

CREATE FUNCTION get_tenant_leaderboard(p_tenant_id uuid)
RETURNS TABLE (
  user_id uuid,
  user_email text,
  user_full_name text,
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
    up.email,
    up.full_name,
    COUNT(*)::bigint AS session_count,
    COALESCE(SUM(rs.duration_seconds), 0)::bigint AS total_duration,
    CASE WHEN COUNT(rs.score) > 0
      THEN ROUND(AVG(rs.score))::integer
      ELSE 0
    END AS avg_score,
    COALESCE(SUM(jsonb_array_length(COALESCE(rs.transcript, '[]'::jsonb))), 0)::bigint AS total_messages
  FROM roleplay_sessions rs
  LEFT JOIN user_profiles up ON up.id = rs.user_id
  WHERE rs.tenant_id = p_tenant_id
    AND rs.status = 'completed'
  GROUP BY rs.user_id, up.email, up.full_name;
END;
$$;