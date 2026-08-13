/*
  # Create User Subscriptions System

  1. New Tables
    - `user_profiles`
      - `id` (uuid, primary key, references auth.users)
      - `email` (text)
      - `full_name` (text)
      - `plan_type` (text) - free, basic, plus
      - `subscription_status` (text) - active, cancelled, expired
      - `subscription_started_at` (timestamptz)
      - `subscription_ends_at` (timestamptz)
      - `cv_analyses_used` (integer) - tracks monthly usage
      - `cv_analyses_limit` (integer) - monthly limit based on plan
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `user_profiles` table
    - Add policy for users to read their own profile
    - Add policy for users to update their own profile
    - Add policy for authenticated users to insert their profile

  3. Important Notes
    - Integrates with Supabase auth.users table
    - Tracks subscription plans and usage limits
    - Monthly CV analysis limits enforced
*/

-- Create user_profiles table
CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text,
  plan_type text DEFAULT 'free' CHECK (plan_type IN ('free', 'basic', 'plus')),
  subscription_status text DEFAULT 'active' CHECK (subscription_status IN ('active', 'cancelled', 'expired')),
  subscription_started_at timestamptz DEFAULT now(),
  subscription_ends_at timestamptz,
  cv_analyses_used integer DEFAULT 0,
  cv_analyses_limit integer DEFAULT 5,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Policies for user_profiles
CREATE POLICY "Users can view own profile"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-update updated_at
DROP TRIGGER IF EXISTS update_user_profiles_updated_at ON user_profiles;
CREATE TRIGGER update_user_profiles_updated_at
  BEFORE UPDATE ON user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create function to set plan limits
CREATE OR REPLACE FUNCTION set_plan_limits()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.plan_type = 'free' THEN
    NEW.cv_analyses_limit := 5;
  ELSIF NEW.plan_type = 'basic' THEN
    NEW.cv_analyses_limit := 50;
  ELSIF NEW.plan_type = 'plus' THEN
    NEW.cv_analyses_limit := 999999; -- Unlimited
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-set limits based on plan
DROP TRIGGER IF EXISTS set_user_plan_limits ON user_profiles;
CREATE TRIGGER set_user_plan_limits
  BEFORE INSERT OR UPDATE OF plan_type ON user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION set_plan_limits();
