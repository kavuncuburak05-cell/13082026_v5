/*
# Add user_profiles foreign keys to recording_assignments

1. Modified Tables
   - `recording_assignments`
     - Add FK from `assigned_to` → `user_profiles(id)`
     - Add FK from `assigned_by` → `user_profiles(id)`

2. Important Notes
   - These FKs enable PostgREST/Supabase to resolve the join 
     `user_profiles!recording_assignments_assigned_to_fkey(full_name, email)`
   - Without these FKs, the Supabase client cannot embed user_profiles via the relationship hint
*/

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'recording_assignments_assigned_to_fkey'
      AND table_name = 'recording_assignments'
  ) THEN
    ALTER TABLE recording_assignments
      ADD CONSTRAINT recording_assignments_assigned_to_fkey
      FOREIGN KEY (assigned_to) REFERENCES user_profiles(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'recording_assignments_assigned_by_fkey'
      AND table_name = 'recording_assignments'
  ) THEN
    ALTER TABLE recording_assignments
      ADD CONSTRAINT recording_assignments_assigned_by_fkey
      FOREIGN KEY (assigned_by) REFERENCES user_profiles(id) ON DELETE CASCADE;
  END IF;
END $$;
