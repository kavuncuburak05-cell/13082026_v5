/*
  # Create pricing_plans table

  1. New Tables
    - `pricing_plans`
      - `id` (uuid, primary key)
      - `product_id` (text, not null) - product identifier (cv-analyzer, interview-scheduler, sata-miner, savatar, saliytcs)
      - `plan_name` (text, not null) - plan name (free, basic, plus, enterprise)
      - `monthly_price` (text, not null) - monthly price as string (supports 'Custom')
      - `annual_price` (text, not null) - annual price as string (supports 'Custom')
      - `is_active` (boolean, default true)
      - `sort_order` (integer, default 0)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `pricing_plans` table
    - Public read access for all users (prices are public info)
    - Only superadmin can insert/update/delete

  3. Seed Data
    - Default pricing for all 5 products x 4 plans = 20 rows

  4. Important Notes
    - Unique constraint on (product_id, plan_name) to prevent duplicates
    - Trigger to auto-update updated_at timestamp
*/

CREATE TABLE IF NOT EXISTS pricing_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id text NOT NULL,
  plan_name text NOT NULL,
  monthly_price text NOT NULL DEFAULT '0',
  annual_price text NOT NULL DEFAULT '0',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(product_id, plan_name)
);

ALTER TABLE pricing_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read pricing plans"
  ON pricing_plans
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE POLICY "Superadmin can insert pricing plans"
  ON pricing_plans
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  );

CREATE POLICY "Superadmin can update pricing plans"
  ON pricing_plans
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  );

CREATE POLICY "Superadmin can delete pricing plans"
  ON pricing_plans
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  );

CREATE OR REPLACE FUNCTION update_pricing_plans_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER pricing_plans_updated_at
  BEFORE UPDATE ON pricing_plans
  FOR EACH ROW
  EXECUTE FUNCTION update_pricing_plans_updated_at();

INSERT INTO pricing_plans (product_id, plan_name, monthly_price, annual_price, sort_order) VALUES
  ('cv-analyzer', 'free', '0', '0', 0),
  ('cv-analyzer', 'basic', '99', '990', 1),
  ('cv-analyzer', 'plus', '599', '5990', 2),
  ('cv-analyzer', 'enterprise', 'Custom', 'Custom', 3),

  ('interview-scheduler', 'free', '0', '0', 0),
  ('interview-scheduler', 'basic', '499', '4990', 1),
  ('interview-scheduler', 'plus', '1499', '14990', 2),
  ('interview-scheduler', 'enterprise', 'Custom', 'Custom', 3),

  ('saliytcs', 'free', '0', '0', 0),
  ('saliytcs', 'basic', '199', '1990', 1),
  ('saliytcs', 'plus', '499', '4990', 2),
  ('saliytcs', 'enterprise', 'Custom', 'Custom', 3),

  ('savatar', 'free', '0', '0', 0),
  ('savatar', 'basic', '299', '2990', 1),
  ('savatar', 'plus', '699', '6990', 2),
  ('savatar', 'enterprise', 'Custom', 'Custom', 3),

  ('sata-miner', 'free', '0', '0', 0),
  ('sata-miner', 'basic', '400', '4000', 1),
  ('sata-miner', 'plus', '750', '7500', 2),
  ('sata-miner', 'enterprise', 'Custom', 'Custom', 3)
ON CONFLICT (product_id, plan_name) DO NOTHING;
