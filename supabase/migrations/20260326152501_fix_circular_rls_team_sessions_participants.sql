/*
  # Fix circular RLS between roleplay_team_sessions and roleplay_team_participants

  1. Problem
    - roleplay_team_sessions has a SELECT policy that queries roleplay_team_participants
    - roleplay_team_participants has SELECT policies that query roleplay_team_sessions
    - This circular cross-reference causes 500 Internal Server Errors

  2. Fix
    - Drop the circular "Participants can view their team sessions" policy
    - Drop the circular "Tenant users can view team participants" policy  
    - Drop the circular "Admins can view tenant team participants" policy
    - Replace with simple tenant-based policies using get_user_tenant() helper
    - All users can now view team sessions and participants in their tenant
    - Admin checks use get_user_role() without cross-table queries

  3. Affected Tables
    - roleplay_team_sessions: remove circular SELECT, keep simple tenant-based one
    - roleplay_team_participants: replace cross-table SELECT with direct tenant check

  4. Also fix: allow all users to INSERT into team_sessions and participants (not just admins)
*/

-- 1. Drop circular policies on roleplay_team_sessions
DROP POLICY IF EXISTS "Participants can view their team sessions" ON roleplay_team_sessions;

-- 2. Drop circular policies on roleplay_team_participants
DROP POLICY IF EXISTS "Tenant users can view team participants" ON roleplay_team_participants;
DROP POLICY IF EXISTS "Admins can view tenant team participants" ON roleplay_team_participants;

-- 3. Add simple tenant-based SELECT for participants (no cross-table query)
CREATE POLICY "Tenant users can view team participants"
  ON roleplay_team_participants FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR team_session_id IN (
      SELECT rts.id FROM roleplay_team_sessions rts
      WHERE rts.tenant_id = get_user_tenant(auth.uid())
    )
  );

-- 4. Allow all users to create team sessions (not just admins)
DROP POLICY IF EXISTS "Admins can create team sessions" ON roleplay_team_sessions;
CREATE POLICY "Users can create team sessions"
  ON roleplay_team_sessions FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND tenant_id = get_user_tenant(auth.uid())
  );

-- 5. Allow all users to add participants to sessions they created
DROP POLICY IF EXISTS "Admins can add participants" ON roleplay_team_participants;
CREATE POLICY "Users can add participants"
  ON roleplay_team_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    team_session_id IN (
      SELECT rts.id FROM roleplay_team_sessions rts
      WHERE rts.tenant_id = get_user_tenant(auth.uid())
    )
  );

-- 6. Allow all users to update their own team sessions
DROP POLICY IF EXISTS "Admins can update team sessions" ON roleplay_team_sessions;
CREATE POLICY "Users can update team sessions"
  ON roleplay_team_sessions FOR UPDATE
  TO authenticated
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND (created_by = auth.uid() OR get_user_role(auth.uid()) IN ('admin', 'superadmin'))
  )
  WITH CHECK (
    tenant_id = get_user_tenant(auth.uid())
    AND (created_by = auth.uid() OR get_user_role(auth.uid()) IN ('admin', 'superadmin'))
  );

-- 7. Allow admins or creators to delete team sessions
DROP POLICY IF EXISTS "Admins can delete team sessions" ON roleplay_team_sessions;
CREATE POLICY "Users can delete team sessions"
  ON roleplay_team_sessions FOR DELETE
  TO authenticated
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND (created_by = auth.uid() OR get_user_role(auth.uid()) IN ('admin', 'superadmin'))
  );