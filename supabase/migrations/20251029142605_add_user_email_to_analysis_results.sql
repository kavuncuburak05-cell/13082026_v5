/*
  # Add User Email to Analysis Results
  
  1. Changes
    - Add `user_email` column to `candidate_analysis_results` table
    - This allows storing email addresses from Flowise chatbot
    - Email is optional and used for matching with registered users
    
  2. Security
    - No RLS changes needed
    - Email field is informational only
*/

-- Add user_email column
ALTER TABLE candidate_analysis_results 
ADD COLUMN IF NOT EXISTS user_email text;

-- Create index for faster email lookups
CREATE INDEX IF NOT EXISTS idx_candidate_analysis_user_email 
  ON candidate_analysis_results(user_email);
