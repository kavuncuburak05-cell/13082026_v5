/*
  # Create SAForce CRM Tables

  1. New Tables
    - `saforce_customers`
      - Customer information from N8N Excel imports
      - Fields: name, email, phone, company, industry, status, etc.
    - `saforce_interactions`
      - Customer interaction logs (emails, calls, meetings)
      - Tracks all communication history
    - `saforce_deals`
      - Sales opportunities and pipeline
      - Track deal stages, values, and progress
    - `saforce_activities`
      - Scheduled and completed activities
      - Tasks, reminders, follow-ups

  2. Security
    - Enable RLS on all tables
    - Add tenant isolation policies
    - Users can only access their tenant's data
    - Track which user imported/created each record

  3. Indexes
    - Add indexes for common queries
    - Optimize for tenant and user lookups
*/

-- SAForce Customers Table
CREATE TABLE IF NOT EXISTS saforce_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Basic Information
  name text NOT NULL,
  email text,
  phone text,
  company text,
  title text,
  
  -- Additional Details
  industry text,
  website text,
  address text,
  city text,
  country text,
  
  -- CRM Fields
  status text DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'prospect', 'customer', 'lost')),
  source text,
  tags text[],
  
  -- Custom Fields (from Excel)
  custom_fields jsonb DEFAULT '{}'::jsonb,
  
  -- Metadata
  notes text,
  last_contact_date timestamptz,
  next_follow_up_date timestamptz,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- SAForce Interactions Table
CREATE TABLE IF NOT EXISTS saforce_interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES saforce_customers(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Interaction Details
  type text NOT NULL CHECK (type IN ('email', 'call', 'meeting', 'note', 'task')),
  subject text NOT NULL,
  description text,
  
  -- Status
  status text DEFAULT 'completed' CHECK (status IN ('completed', 'scheduled', 'cancelled')),
  
  -- Timing
  interaction_date timestamptz DEFAULT now(),
  duration_minutes integer,
  
  -- Email Specific
  email_sent_at timestamptz,
  email_opened boolean DEFAULT false,
  email_clicked boolean DEFAULT false,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- SAForce Deals Table
CREATE TABLE IF NOT EXISTS saforce_deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES saforce_customers(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Deal Information
  name text NOT NULL,
  description text,
  amount numeric(12, 2),
  currency text DEFAULT 'USD',
  
  -- Pipeline
  stage text DEFAULT 'lead' CHECK (stage IN ('lead', 'qualified', 'proposal', 'negotiation', 'closed_won', 'closed_lost')),
  probability integer DEFAULT 0 CHECK (probability >= 0 AND probability <= 100),
  
  -- Dates
  expected_close_date date,
  closed_date date,
  
  -- Additional
  source text,
  notes text,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- SAForce Activities Table
CREATE TABLE IF NOT EXISTS saforce_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES saforce_customers(id) ON DELETE CASCADE,
  deal_id uuid REFERENCES saforce_deals(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  
  -- Activity Details
  type text NOT NULL CHECK (type IN ('task', 'call', 'meeting', 'email', 'reminder')),
  subject text NOT NULL,
  description text,
  
  -- Status
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  priority text DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  
  -- Timing
  due_date timestamptz,
  completed_at timestamptz,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create Indexes
CREATE INDEX IF NOT EXISTS idx_saforce_customers_tenant ON saforce_customers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_saforce_customers_email ON saforce_customers(email);
CREATE INDEX IF NOT EXISTS idx_saforce_customers_status ON saforce_customers(status);
CREATE INDEX IF NOT EXISTS idx_saforce_customers_created_by ON saforce_customers(created_by);

CREATE INDEX IF NOT EXISTS idx_saforce_interactions_tenant ON saforce_interactions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_saforce_interactions_customer ON saforce_interactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_saforce_interactions_date ON saforce_interactions(interaction_date);

CREATE INDEX IF NOT EXISTS idx_saforce_deals_tenant ON saforce_deals(tenant_id);
CREATE INDEX IF NOT EXISTS idx_saforce_deals_customer ON saforce_deals(customer_id);
CREATE INDEX IF NOT EXISTS idx_saforce_deals_stage ON saforce_deals(stage);

CREATE INDEX IF NOT EXISTS idx_saforce_activities_tenant ON saforce_activities(tenant_id);
CREATE INDEX IF NOT EXISTS idx_saforce_activities_customer ON saforce_activities(customer_id);
CREATE INDEX IF NOT EXISTS idx_saforce_activities_assigned ON saforce_activities(assigned_to);
CREATE INDEX IF NOT EXISTS idx_saforce_activities_status ON saforce_activities(status);
CREATE INDEX IF NOT EXISTS idx_saforce_activities_due_date ON saforce_activities(due_date);

-- Enable Row Level Security
ALTER TABLE saforce_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE saforce_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE saforce_deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE saforce_activities ENABLE ROW LEVEL SECURITY;

-- RLS Policies for saforce_customers
CREATE POLICY "Users can view customers in their tenant"
  ON saforce_customers FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can insert customers in their tenant"
  ON saforce_customers FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can update customers in their tenant"
  ON saforce_customers FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can delete customers in their tenant"
  ON saforce_customers FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- RLS Policies for saforce_interactions
CREATE POLICY "Users can view interactions in their tenant"
  ON saforce_interactions FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can insert interactions in their tenant"
  ON saforce_interactions FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can update interactions in their tenant"
  ON saforce_interactions FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can delete interactions in their tenant"
  ON saforce_interactions FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- RLS Policies for saforce_deals
CREATE POLICY "Users can view deals in their tenant"
  ON saforce_deals FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can insert deals in their tenant"
  ON saforce_deals FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can update deals in their tenant"
  ON saforce_deals FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can delete deals in their tenant"
  ON saforce_deals FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- RLS Policies for saforce_activities
CREATE POLICY "Users can view activities in their tenant"
  ON saforce_activities FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can insert activities in their tenant"
  ON saforce_activities FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can update activities in their tenant"
  ON saforce_activities FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can delete activities in their tenant"
  ON saforce_activities FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_saforce_customers_updated_at
  BEFORE UPDATE ON saforce_customers
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_saforce_interactions_updated_at
  BEFORE UPDATE ON saforce_interactions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_saforce_deals_updated_at
  BEFORE UPDATE ON saforce_deals
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_saforce_activities_updated_at
  BEFORE UPDATE ON saforce_activities
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();