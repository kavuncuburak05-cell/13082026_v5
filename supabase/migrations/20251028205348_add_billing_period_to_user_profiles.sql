/*
  # Add Billing Period to User Profiles

  1. Changes
    - Add `billing_period` column to `user_profiles` table
      - Values: 'monthly' or 'annual'
      - Default: 'monthly'
    
  2. Security
    - No RLS changes needed (existing policies cover this column)
*/

-- Add billing_period column to user_profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'billing_period'
  ) THEN
    ALTER TABLE user_profiles 
    ADD COLUMN billing_period text DEFAULT 'monthly' CHECK (billing_period IN ('monthly', 'annual'));
  END IF;
END $$;