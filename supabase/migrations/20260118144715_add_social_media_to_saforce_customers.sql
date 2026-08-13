/*
  # Add Social Media Fields to SAForce Customers

  1. Changes
    - Add `instagram` column to `saforce_customers` table to store Instagram profile URLs
    - Add `linkedin` column to `saforce_customers` table to store LinkedIn profile URLs
    - Add `twitter` column to `saforce_customers` table to store Twitter/X profile URLs
    - Add `facebook` column to `saforce_customers` table to store Facebook profile URLs
  
  2. Notes
    - All social media fields are optional (nullable)
    - Fields store full URLs to social media profiles
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saforce_customers' AND column_name = 'instagram'
  ) THEN
    ALTER TABLE saforce_customers ADD COLUMN instagram text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saforce_customers' AND column_name = 'linkedin'
  ) THEN
    ALTER TABLE saforce_customers ADD COLUMN linkedin text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saforce_customers' AND column_name = 'twitter'
  ) THEN
    ALTER TABLE saforce_customers ADD COLUMN twitter text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saforce_customers' AND column_name = 'facebook'
  ) THEN
    ALTER TABLE saforce_customers ADD COLUMN facebook text;
  END IF;
END $$;
