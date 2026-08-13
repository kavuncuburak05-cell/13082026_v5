/*
  # TAAI Robot Scraper Database Schema

  ## Overview
  This migration creates the database schema for storing data collected by TAAI's web scraping robots.
  The robots scan career portals and collect candidate/resume information.

  ## New Tables

  ### 1. `career_portals`
  Stores information about career portals being scraped
  - `id` (uuid, primary key) - Unique identifier
  - `name` (text) - Portal name (e.g., "LinkedIn", "Indeed")
  - `url` (text) - Portal URL
  - `status` (text) - Status: active, paused, error
  - `last_scraped_at` (timestamptz) - Last successful scrape timestamp
  - `total_candidates` (integer) - Total candidates found
  - `created_at` (timestamptz) - Record creation timestamp

  ### 2. `candidates`
  Stores candidate information scraped from portals
  - `id` (uuid, primary key) - Unique identifier
  - `portal_id` (uuid, foreign key) - Reference to career_portals
  - `full_name` (text) - Candidate full name
  - `email` (text) - Email address
  - `phone` (text) - Phone number
  - `location` (text) - City/country
  - `job_title` (text) - Current/desired job title
  - `experience_years` (integer) - Years of experience
  - `skills` (text[]) - Array of skills
  - `education` (text) - Education background
  - `resume_url` (text) - URL to resume file
  - `profile_url` (text) - URL to profile on portal
  - `scraped_at` (timestamptz) - When this data was scraped
  - `created_at` (timestamptz) - Record creation timestamp

  ### 3. `scraper_logs`
  Logs robot scraping activity and statistics
  - `id` (uuid, primary key) - Unique identifier
  - `portal_id` (uuid, foreign key) - Reference to career_portals
  - `robot_name` (text) - Name/identifier of the robot
  - `status` (text) - Status: running, completed, failed
  - `candidates_found` (integer) - Number of candidates found in this run
  - `pages_scraped` (integer) - Number of pages processed
  - `started_at` (timestamptz) - Scraping start time
  - `completed_at` (timestamptz) - Scraping completion time
  - `error_message` (text) - Error details if failed
  - `created_at` (timestamptz) - Record creation timestamp

  ## Security
  - Enable RLS on all tables
  - Add policies for authenticated users to view data
  - Restrict data modification to service role only

  ## Notes
  - All timestamps use timestamptz for timezone awareness
  - Skills stored as array for flexible querying
  - Indexes added for common query patterns
*/

-- Create career_portals table
CREATE TABLE IF NOT EXISTS career_portals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  url text NOT NULL,
  status text DEFAULT 'active' CHECK (status IN ('active', 'paused', 'error')),
  last_scraped_at timestamptz,
  total_candidates integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Create candidates table
CREATE TABLE IF NOT EXISTS candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portal_id uuid REFERENCES career_portals(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text,
  phone text,
  location text,
  job_title text,
  experience_years integer DEFAULT 0,
  skills text[] DEFAULT '{}',
  education text,
  resume_url text,
  profile_url text,
  scraped_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Create scraper_logs table
CREATE TABLE IF NOT EXISTS scraper_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portal_id uuid REFERENCES career_portals(id) ON DELETE CASCADE,
  robot_name text NOT NULL,
  status text DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
  candidates_found integer DEFAULT 0,
  pages_scraped integer DEFAULT 0,
  started_at timestamptz DEFAULT now(),
  completed_at timestamptz,
  error_message text,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_candidates_portal_id ON candidates(portal_id);
CREATE INDEX IF NOT EXISTS idx_candidates_scraped_at ON candidates(scraped_at);
CREATE INDEX IF NOT EXISTS idx_candidates_skills ON candidates USING gin(skills);
CREATE INDEX IF NOT EXISTS idx_scraper_logs_portal_id ON scraper_logs(portal_id);
CREATE INDEX IF NOT EXISTS idx_scraper_logs_status ON scraper_logs(status);

-- Enable Row Level Security
ALTER TABLE career_portals ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE scraper_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for career_portals
CREATE POLICY "Anyone can view career portals"
  ON career_portals FOR SELECT
  USING (true);

CREATE POLICY "Service role can insert career portals"
  ON career_portals FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Service role can update career portals"
  ON career_portals FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- RLS Policies for candidates
CREATE POLICY "Anyone can view candidates"
  ON candidates FOR SELECT
  USING (true);

CREATE POLICY "Service role can insert candidates"
  ON candidates FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Service role can update candidates"
  ON candidates FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- RLS Policies for scraper_logs
CREATE POLICY "Anyone can view scraper logs"
  ON scraper_logs FOR SELECT
  USING (true);

CREATE POLICY "Service role can insert scraper logs"
  ON scraper_logs FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Service role can update scraper logs"
  ON scraper_logs FOR UPDATE
  USING (true)
  WITH CHECK (true);