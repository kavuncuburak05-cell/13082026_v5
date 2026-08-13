/*
# Add user_profiles foreign keys to recording_assignments (direct)

1. Modified Tables
   - `recording_assignments`
     - Add FK `recording_assignments_assigned_to_fkey` from `assigned_to` → `user_profiles(id)`
     - Add FK `recording_assignments_assigned_by_fkey` from `assigned_by` → `user_profiles(id)`

2. Notes
   - Previous migration's DO block may have silently failed
   - Using direct ALTER TABLE with explicit constraint names
   - PostgREST needs these FKs to resolve embedded queries
*/

ALTER TABLE recording_assignments
  DROP CONSTRAINT IF EXISTS recording_assignments_assigned_to_fkey;

ALTER TABLE recording_assignments
  ADD CONSTRAINT recording_assignments_assigned_to_fkey
  FOREIGN KEY (assigned_to) REFERENCES user_profiles(id) ON DELETE CASCADE;

ALTER TABLE recording_assignments
  DROP CONSTRAINT IF EXISTS recording_assignments_assigned_by_fkey;

ALTER TABLE recording_assignments
  ADD CONSTRAINT recording_assignments_assigned_by_fkey
  FOREIGN KEY (assigned_by) REFERENCES user_profiles(id) ON DELETE CASCADE;

NOTIFY pgrst, 'reload schema';
