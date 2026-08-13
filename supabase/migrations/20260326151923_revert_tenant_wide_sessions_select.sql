/*
  # Revert tenant-wide roleplay_sessions SELECT

  1. Change
    - Remove the "Tenant users can view all sessions for leaderboard" policy
      because regular users should only see their own sessions
    - Admins/superadmins already have a policy to view all tenant sessions

  2. Affected Tables
    - roleplay_sessions: drop the overly broad SELECT policy
*/

DROP POLICY IF EXISTS "Tenant users can view all sessions for leaderboard" ON roleplay_sessions;