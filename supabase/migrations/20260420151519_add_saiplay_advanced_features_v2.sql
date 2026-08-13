/*
  # SaiPlay Advanced Features - Badges, Peer Reviews, Flash Cards, Coaching Tips, Emotion Timeline, Learning Paths

  1. New Tables
    - `roleplay_badges` - Badge/achievement definitions per tenant
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, FK to tenants)
      - `name` (text) - Badge name
      - `name_tr` (text) - Turkish name
      - `description` (text) - Badge description
      - `description_tr` (text) - Turkish description
      - `icon` (text) - Icon identifier
      - `color` (text) - Color gradient class
      - `category` (text) - Badge category (performance, streak, milestone, skill)
      - `criteria_type` (text) - How badge is earned (sessions_count, avg_score, streak, manual)
      - `criteria_value` (integer) - Threshold value for auto-award
      - `points` (integer) - Points awarded with badge
      - `is_active` (boolean) - Whether badge is available
      - `created_at` (timestamptz)

    - `roleplay_user_badges` - Badges earned by users
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, FK to tenants)
      - `user_id` (uuid, FK to auth.users)
      - `badge_id` (uuid, FK to roleplay_badges)
      - `awarded_at` (timestamptz)
      - `awarded_by` (uuid, nullable - null means auto-awarded)

    - `roleplay_peer_reviews` - Peer review of completed sessions
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, FK to tenants)
      - `session_id` (uuid, FK to roleplay_sessions)
      - `reviewer_id` (uuid, FK to auth.users)
      - `session_owner_id` (uuid, FK to auth.users)
      - `rating` (integer, 1-5)
      - `feedback` (text)
      - `strengths` (text[])
      - `improvements` (text[])
      - `is_anonymous` (boolean)
      - `created_at` (timestamptz)

    - `roleplay_flash_cards` - Flash cards generated from session analysis
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, FK to tenants)
      - `user_id` (uuid, FK to auth.users)
      - `category` (text) - e.g. empathy, objection_handling, closing
      - `front_text` (text) - Question/prompt side
      - `back_text` (text) - Answer/technique side
      - `difficulty` (text) - easy/medium/hard
      - `source_session_id` (uuid, nullable, FK to roleplay_sessions)
      - `mastery_level` (integer, 0-5, default 0)
      - `last_reviewed_at` (timestamptz, nullable)
      - `next_review_at` (timestamptz, nullable)
      - `review_count` (integer, default 0)
      - `is_active` (boolean, default true)
      - `created_at` (timestamptz)

    - `roleplay_coaching_tips` - Real-time coaching tips for observers
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, FK to tenants)
      - `session_id` (uuid, FK to roleplay_sessions)
      - `tip_text` (text)
      - `tip_type` (text) - suggestion, warning, praise
      - `trigger_keyword` (text, nullable)
      - `timestamp_seconds` (integer, nullable)
      - `created_at` (timestamptz)

    - `roleplay_learning_paths` - Structured learning paths with goals
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, FK to tenants)
      - `user_id` (uuid, FK to auth.users)
      - `title` (text)
      - `description` (text)
      - `target_area` (text) - e.g. objection_handling, empathy, closing
      - `current_score` (integer, default 0)
      - `target_score` (integer, default 80)
      - `milestones` (jsonb) - Array of milestone objects
      - `recommended_agent_ids` (uuid[])
      - `status` (text, default 'active')
      - `deadline` (timestamptz, nullable)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on all new tables
    - Policies for authenticated users based on tenant isolation
    - Admin policies for management operations
*/

-- 1. roleplay_badges
CREATE TABLE IF NOT EXISTS roleplay_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  name_tr text,
  description text DEFAULT '',
  description_tr text,
  icon text DEFAULT 'award',
  color text DEFAULT 'from-sky-500 to-cyan-500',
  category text DEFAULT 'performance' CHECK (category IN ('performance', 'streak', 'milestone', 'skill', 'special')),
  criteria_type text DEFAULT 'manual' CHECK (criteria_type IN ('sessions_count', 'avg_score', 'streak', 'manual')),
  criteria_value integer DEFAULT 0,
  points integer DEFAULT 100,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE roleplay_badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view tenant badges"
  ON roleplay_badges FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Admins can insert badges"
  ON roleplay_badges FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can update badges"
  ON roleplay_badges FOR UPDATE TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can delete badges"
  ON roleplay_badges FOR DELETE TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  );

-- 2. roleplay_user_badges
CREATE TABLE IF NOT EXISTS roleplay_user_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_id uuid NOT NULL REFERENCES roleplay_badges(id) ON DELETE CASCADE,
  awarded_at timestamptz DEFAULT now(),
  awarded_by uuid REFERENCES auth.users(id),
  UNIQUE(user_id, badge_id)
);

ALTER TABLE roleplay_user_badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view tenant user badges"
  ON roleplay_user_badges FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Admins can insert user badges"
  ON roleplay_user_badges FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can delete user badges"
  ON roleplay_user_badges FOR DELETE TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  );

-- 3. roleplay_peer_reviews
CREATE TABLE IF NOT EXISTS roleplay_peer_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES roleplay_sessions(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  feedback text DEFAULT '',
  strengths text[] DEFAULT '{}',
  improvements text[] DEFAULT '{}',
  is_anonymous boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE(session_id, reviewer_id)
);

ALTER TABLE roleplay_peer_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view peer reviews in their tenant"
  ON roleplay_peer_reviews FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Users can insert peer reviews"
  ON roleplay_peer_reviews FOR INSERT TO authenticated
  WITH CHECK (
    reviewer_id = auth.uid()
    AND tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Users can update own peer reviews"
  ON roleplay_peer_reviews FOR UPDATE TO authenticated
  USING (reviewer_id = auth.uid())
  WITH CHECK (reviewer_id = auth.uid());

CREATE POLICY "Users can delete own peer reviews"
  ON roleplay_peer_reviews FOR DELETE TO authenticated
  USING (reviewer_id = auth.uid());

-- 4. roleplay_flash_cards
CREATE TABLE IF NOT EXISTS roleplay_flash_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text DEFAULT 'general',
  front_text text NOT NULL,
  back_text text NOT NULL,
  difficulty text DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  source_session_id uuid REFERENCES roleplay_sessions(id) ON DELETE SET NULL,
  mastery_level integer DEFAULT 0 CHECK (mastery_level >= 0 AND mastery_level <= 5),
  last_reviewed_at timestamptz,
  next_review_at timestamptz,
  review_count integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE roleplay_flash_cards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own flash cards"
  ON roleplay_flash_cards FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view all tenant flash cards"
  ON roleplay_flash_cards FOR SELECT TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Users can insert own flash cards"
  ON roleplay_flash_cards FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Users can update own flash cards"
  ON roleplay_flash_cards FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own flash cards"
  ON roleplay_flash_cards FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- 5. roleplay_coaching_tips
CREATE TABLE IF NOT EXISTS roleplay_coaching_tips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES roleplay_sessions(id) ON DELETE CASCADE,
  tip_text text NOT NULL,
  tip_type text DEFAULT 'suggestion' CHECK (tip_type IN ('suggestion', 'warning', 'praise')),
  trigger_keyword text,
  timestamp_seconds integer,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE roleplay_coaching_tips ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view coaching tips in their tenant"
  ON roleplay_coaching_tips FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Admins can insert coaching tips"
  ON roleplay_coaching_tips FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can delete coaching tips"
  ON roleplay_coaching_tips FOR DELETE TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  );

-- 6. roleplay_learning_paths
CREATE TABLE IF NOT EXISTS roleplay_learning_paths (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text DEFAULT '',
  target_area text DEFAULT 'general',
  current_score integer DEFAULT 0,
  target_score integer DEFAULT 80,
  milestones jsonb DEFAULT '[]'::jsonb,
  recommended_agent_ids uuid[] DEFAULT '{}',
  status text DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
  deadline timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE roleplay_learning_paths ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own learning paths"
  ON roleplay_learning_paths FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view all tenant learning paths"
  ON roleplay_learning_paths FOR SELECT TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Users can insert own learning paths"
  ON roleplay_learning_paths FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Admins can insert learning paths for users"
  ON roleplay_learning_paths FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Users can update own learning paths"
  ON roleplay_learning_paths FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can update tenant learning paths"
  ON roleplay_learning_paths FOR UPDATE TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Users can delete own learning paths"
  ON roleplay_learning_paths FOR DELETE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can delete tenant learning paths"
  ON roleplay_learning_paths FOR DELETE TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'superadmin')
    )
  );

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_roleplay_badges_tenant ON roleplay_badges(tenant_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_user_badges_tenant ON roleplay_user_badges(tenant_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_user_badges_user ON roleplay_user_badges(user_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_peer_reviews_tenant ON roleplay_peer_reviews(tenant_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_peer_reviews_session ON roleplay_peer_reviews(session_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_flash_cards_user ON roleplay_flash_cards(user_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_flash_cards_tenant ON roleplay_flash_cards(tenant_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_coaching_tips_session ON roleplay_coaching_tips(session_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_learning_paths_user ON roleplay_learning_paths(user_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_learning_paths_tenant ON roleplay_learning_paths(tenant_id);
