/*
  # Fix RolePlay access for all users (not just admins)

  1. Problem
    - Team Simulations page returns 403 for non-admin users because:
      a. roleplay_team_sessions SELECT only allows admin/superadmin
      b. roleplay_team_participants SELECT only allows admin/superadmin (or own)
      c. roleplay_assignments INSERT only allows admin/superadmin
    - Leaderboard can't show all tenant users because:
      a. roleplay_sessions SELECT only allows users to see their own sessions

  2. Fix
    - Add SELECT policies for all authenticated users to view tenant data
      on roleplay_team_sessions, roleplay_team_participants
    - Add INSERT policy for users to self-assign (assigned_by = assigned_to = self)
      on roleplay_assignments  
    - Add SELECT policy for all tenant users on roleplay_sessions (for leaderboard)

  3. Affected Tables
    - roleplay_team_sessions: new SELECT policy for all tenant users
    - roleplay_team_participants: new SELECT policy for all tenant users
    - roleplay_assignments: new INSERT policy for self-assignment
    - roleplay_sessions: new SELECT policy for all tenant users
*/

-- 1. Allow all authenticated tenant users to view team sessions
CREATE POLICY "Tenant users can view team sessions"
  ON roleplay_team_sessions FOR SELECT
  TO authenticated
  USING (
    tenant_id = get_user_tenant(auth.uid())
  );

-- 2. Allow all authenticated tenant users to view team participants
CREATE POLICY "Tenant users can view team participants"
  ON roleplay_team_participants FOR SELECT
  TO authenticated
  USING (
    team_session_id IN (
      SELECT rts.id FROM roleplay_team_sessions rts
      WHERE rts.tenant_id = get_user_tenant(auth.uid())
    )
  );

-- 3. Allow users to self-assign (start a scenario on their own)
CREATE POLICY "Users can self-assign scenarios"
  ON roleplay_assignments FOR INSERT
  TO authenticated
  WITH CHECK (
    assigned_by = auth.uid()
    AND assigned_to = auth.uid()
    AND tenant_id = get_user_tenant(auth.uid())
  );

-- 4. Allow all tenant users to view all completed sessions (for leaderboard)
CREATE POLICY "Tenant users can view all sessions for leaderboard"
  ON roleplay_sessions FOR SELECT
  TO authenticated
  USING (
    tenant_id = get_user_tenant(auth.uid())
  );