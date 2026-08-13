/*
  # Add user count field to user profiles

  1. Changes
    - Add `user_count` column to `user_profiles` table
      - Type: integer
      - Default: 1 (minimum one user)
      - Not null
    
  2. Purpose
    - Track the number of users included in each subscription
    - Used for calculating revenue based on per-user pricing
    - Enables proper financial reporting for multi-user subscriptions
  
  3. Notes
    - Default value of 1 ensures backward compatibility
    - All existing users will have user_count = 1
*/

-- Add user_count column to user_profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'user_count'
  ) THEN
    ALTER TABLE user_profiles ADD COLUMN user_count integer NOT NULL DEFAULT 1;
  END IF;
END $$;