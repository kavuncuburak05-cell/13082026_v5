/*
  # Fix RLS policies for roleplay_team_sessions and roleplay_team_participants

  1. Problem
    - INSERT/UPDATE/DELETE/SELECT policies on roleplay_team_sessions and 
      roleplay_team_participants use direct subqueries on user_profiles table
    - user_profiles has RLS policies that use get_user_role() which queries 
      user_profiles again, causing RLS recursion/permission issues
  
  2. Fix
    - Replace direct user_profiles subqueries with SECURITY DEFINER helper 
      functions (get_user_role, get_user_tenant) that bypass RLS
    - This eliminates the recursive RLS evaluation chain

  3. Affected Tables
    - roleplay_team_sessions: all policies updated
    - roleplay_team_participants: all policies updated
*/

-- Drop and recreate roleplay_team_sessions policies
DROP POLICY IF EXISTS "Admins can create team sessions" ON roleplay_team_sessions;
DROP POLICY IF EXISTS "Admins can delete team sessions" ON roleplay_team_sessions;
DROP POLICY IF EXISTS "Admins can update team sessions" ON roleplay_team_sessions;
DROP POLICY IF EXISTS "Admins can view tenant team sessions" ON roleplay_team_sessions;
DROP POLICY IF EXISTS "Participants can view their team sessions" ON roleplay_team_sessions;

CREATE POLICY "Admins can create team sessions"
  ON roleplay_team_sessions FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND tenant_id = get_user_tenant(auth.uid())
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admins can view tenant team sessions"
  ON roleplay_team_sessions FOR SELECT
  TO authenticated
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Participants can view their team sessions"
  ON roleplay_team_sessions FOR SELECT
  TO authenticated
  USING (
    id IN (
      SELECT rtp.team_session_id
      FROM roleplay_team_participants rtp
      WHERE rtp.user_id = auth.uid()
    )
    OR created_by = auth.uid()
  );

CREATE POLICY "Admins can update team sessions"
  ON roleplay_team_sessions FOR UPDATE
  TO authenticated
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  )
  WITH CHECK (
    tenant_id = get_user_tenant(auth.uid())
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admins can delete team sessions"
  ON roleplay_team_sessions FOR DELETE
  TO authenticated
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

-- Drop and recreate roleplay_team_participants policies
DROP POLICY IF EXISTS "Admins can add participants" ON roleplay_team_participants;
DROP POLICY IF EXISTS "Admins can remove participants" ON roleplay_team_participants;
DROP POLICY IF EXISTS "Admins can update participants" ON roleplay_team_participants;
DROP POLICY IF EXISTS "Admins can view tenant team participants" ON roleplay_team_participants;
DROP POLICY IF EXISTS "Users can view own participation" ON roleplay_team_participants;

CREATE POLICY "Admins can add participants"
  ON roleplay_team_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    team_session_id IN (
      SELECT rts.id FROM roleplay_team_sessions rts
      WHERE rts.tenant_id = get_user_tenant(auth.uid())
    )
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admins can view tenant team participants"
  ON roleplay_team_participants FOR SELECT
  TO authenticated
  USING (
    team_session_id IN (
      SELECT rts.id FROM roleplay_team_sessions rts
      WHERE rts.tenant_id = get_user_tenant(auth.uid())
    )
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Users can view own participation"
  ON roleplay_team_participants FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can update participants"
  ON roleplay_team_participants FOR UPDATE
  TO authenticated
  USING (
    team_session_id IN (
      SELECT rts.id FROM roleplay_team_sessions rts
      WHERE rts.tenant_id = get_user_tenant(auth.uid())
    )
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  )
  WITH CHECK (
    team_session_id IN (
      SELECT rts.id FROM roleplay_team_sessions rts
      WHERE rts.tenant_id = get_user_tenant(auth.uid())
    )
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admins can remove participants"
  ON roleplay_team_participants FOR DELETE
  TO authenticated
  USING (
    team_session_id IN (
      SELECT rts.id FROM roleplay_team_sessions rts
      WHERE rts.tenant_id = get_user_tenant(auth.uid())
    )
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );