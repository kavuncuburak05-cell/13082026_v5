/*
  # Add mentor roadmap to development plans

  1. Modified Tables
    - `roleplay_development_plans`
      - `mentor_roadmap` (jsonb) - AI mentor generated roadmap with phases, training recommendations, and milestones
      - `mentor_summary` (text) - Mentor's overall assessment and narrative summary
      - `overall_score` (integer) - Overall score from analyzed sessions (0-100)
      - `total_sessions_analyzed` (integer) - Number of analyzed sessions used to generate the plan

  2. Important Notes
    - These fields store the detailed AI mentor output used in the development plan detail view
    - No security changes needed - existing RLS policies cover these columns
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_development_plans' AND column_name = 'mentor_roadmap'
  ) THEN
    ALTER TABLE roleplay_development_plans ADD COLUMN mentor_roadmap jsonb DEFAULT '[]'::jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_development_plans' AND column_name = 'mentor_summary'
  ) THEN
    ALTER TABLE roleplay_development_plans ADD COLUMN mentor_summary text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_development_plans' AND column_name = 'overall_score'
  ) THEN
    ALTER TABLE roleplay_development_plans ADD COLUMN overall_score integer DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_development_plans' AND column_name = 'total_sessions_analyzed'
  ) THEN
    ALTER TABLE roleplay_development_plans ADD COLUMN total_sessions_analyzed integer DEFAULT 0;
  END IF;
END $$;
