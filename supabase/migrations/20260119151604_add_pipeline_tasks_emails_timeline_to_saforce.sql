/*
  # Add Pipeline, Tasks, Emails and Timeline to SAForce
  
  ## New Features
  1. Pipeline Management
    - Add stage and pipeline_position to deals
    - Stages: Lead, Qualified, Proposal, Negotiation, Won, Lost
  
  2. Task Management
    - Create tasks table for customer/deal tasks
    - Track due dates, priorities, assignments
  
  3. Email Tracking
    - Create emails table
    - Track sent emails, opens, clicks
  
  4. Activity Timeline
    - Create unified timeline table
    - Track all customer interactions in one place
  
  5. Lead Scoring
    - Add lead_score to customers
    - Calculated based on activities and engagement
  
  ## Tables Created
  - `saforce_tasks`: Task management
  - `saforce_emails`: Email tracking  
  - `saforce_timeline`: Unified activity timeline
  
  ## Modifications
  - Add stage, pipeline_position to saforce_deals
  - Add lead_score to saforce_customers
  
  ## Security
  - RLS enabled on all tables
  - Tenant isolation enforced
*/

-- Add lead scoring to customers
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'saforce_customers' AND column_name = 'lead_score'
  ) THEN
    ALTER TABLE saforce_customers ADD COLUMN lead_score INTEGER DEFAULT 0 CHECK (lead_score >= 0 AND lead_score <= 100);
  END IF;
END $$;

-- Add pipeline fields to deals
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saforce_deals' AND column_name = 'pipeline_position'
  ) THEN
    ALTER TABLE saforce_deals 
    ADD COLUMN pipeline_position INTEGER DEFAULT 0;
  END IF;
END $$;

-- Update stage check constraint if needed
DO $$
BEGIN
  ALTER TABLE saforce_deals DROP CONSTRAINT IF EXISTS saforce_deals_stage_check;
  ALTER TABLE saforce_deals ADD CONSTRAINT saforce_deals_stage_check 
    CHECK (stage IN ('Lead', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost', 'lead', 'qualified', 'proposal', 'negotiation', 'closed_won', 'closed_lost'));
END $$;

-- Create index for pipeline queries
CREATE INDEX IF NOT EXISTS idx_saforce_deals_stage_pipeline ON saforce_deals(tenant_id, stage, pipeline_position);

-- Create tasks table
CREATE TABLE IF NOT EXISTS saforce_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES saforce_customers(id) ON DELETE CASCADE,
  deal_id UUID REFERENCES saforce_deals(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  due_date TIMESTAMPTZ,
  priority TEXT DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed', 'Cancelled')),
  assigned_to UUID REFERENCES auth.users(id),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes for tasks
CREATE INDEX IF NOT EXISTS idx_saforce_tasks_tenant ON saforce_tasks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_saforce_tasks_customer ON saforce_tasks(customer_id);
CREATE INDEX IF NOT EXISTS idx_saforce_tasks_deal ON saforce_tasks(deal_id);
CREATE INDEX IF NOT EXISTS idx_saforce_tasks_assigned ON saforce_tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_saforce_tasks_due_date ON saforce_tasks(due_date) WHERE status != 'Completed';

-- Enable RLS for tasks
ALTER TABLE saforce_tasks ENABLE ROW LEVEL SECURITY;

-- Tasks policies
CREATE POLICY "Users can view tasks in their tenant"
  ON saforce_tasks FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can create tasks in their tenant"
  ON saforce_tasks FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can update tasks in their tenant"
  ON saforce_tasks FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can delete tasks in their tenant"
  ON saforce_tasks FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- Create emails table
CREATE TABLE IF NOT EXISTS saforce_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES saforce_customers(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  to_email TEXT NOT NULL,
  cc_emails TEXT[],
  sent_at TIMESTAMPTZ DEFAULT now(),
  opened_at TIMESTAMPTZ,
  clicked_at TIMESTAMPTZ,
  replied_at TIMESTAMPTZ,
  status TEXT DEFAULT 'Sent' CHECK (status IN ('Draft', 'Sent', 'Failed')),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes for emails
CREATE INDEX IF NOT EXISTS idx_saforce_emails_tenant ON saforce_emails(tenant_id);
CREATE INDEX IF NOT EXISTS idx_saforce_emails_customer ON saforce_emails(customer_id);
CREATE INDEX IF NOT EXISTS idx_saforce_emails_user ON saforce_emails(user_id);

-- Enable RLS for emails
ALTER TABLE saforce_emails ENABLE ROW LEVEL SECURITY;

-- Emails policies
CREATE POLICY "Users can view emails in their tenant"
  ON saforce_emails FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can create emails in their tenant"
  ON saforce_emails FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can update emails in their tenant"
  ON saforce_emails FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can delete emails in their tenant"
  ON saforce_emails FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- Create unified timeline table
CREATE TABLE IF NOT EXISTS saforce_timeline (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES saforce_customers(id) ON DELETE CASCADE,
  deal_id UUID REFERENCES saforce_deals(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('Note', 'Call', 'Meeting', 'Email', 'Task', 'Deal', 'Status Change', 'Customer Created', 'Customer Updated')),
  title TEXT NOT NULL,
  description TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes for timeline
CREATE INDEX IF NOT EXISTS idx_saforce_timeline_tenant ON saforce_timeline(tenant_id);
CREATE INDEX IF NOT EXISTS idx_saforce_timeline_customer ON saforce_timeline(customer_id);
CREATE INDEX IF NOT EXISTS idx_saforce_timeline_deal ON saforce_timeline(deal_id);
CREATE INDEX IF NOT EXISTS idx_saforce_timeline_created ON saforce_timeline(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saforce_timeline_type ON saforce_timeline(activity_type);

-- Enable RLS for timeline
ALTER TABLE saforce_timeline ENABLE ROW LEVEL SECURITY;

-- Timeline policies
CREATE POLICY "Users can view timeline in their tenant"
  ON saforce_timeline FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can create timeline entries in their tenant"
  ON saforce_timeline FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- Function to automatically create timeline entry when task is created/updated
CREATE OR REPLACE FUNCTION create_task_timeline()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO saforce_timeline (
      tenant_id, user_id, customer_id, deal_id, activity_type, title, description, metadata
    ) VALUES (
      NEW.tenant_id,
      NEW.user_id,
      NEW.customer_id,
      NEW.deal_id,
      'Task',
      'Task Created: ' || NEW.title,
      NEW.description,
      jsonb_build_object('task_id', NEW.id, 'priority', NEW.priority, 'due_date', NEW.due_date, 'status', NEW.status)
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.status != NEW.status THEN
    INSERT INTO saforce_timeline (
      tenant_id, user_id, customer_id, deal_id, activity_type, title, description, metadata
    ) VALUES (
      NEW.tenant_id,
      NEW.user_id,
      NEW.customer_id,
      NEW.deal_id,
      'Status Change',
      'Task Status Changed: ' || NEW.title,
      OLD.status || ' → ' || NEW.status,
      jsonb_build_object('task_id', NEW.id, 'old_status', OLD.status, 'new_status', NEW.status)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for task timeline
DROP TRIGGER IF EXISTS task_timeline_trigger ON saforce_tasks;
CREATE TRIGGER task_timeline_trigger
  AFTER INSERT OR UPDATE ON saforce_tasks
  FOR EACH ROW
  EXECUTE FUNCTION create_task_timeline();

-- Function to automatically create timeline entry when email is sent
CREATE OR REPLACE FUNCTION create_email_timeline()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'Sent' THEN
    INSERT INTO saforce_timeline (
      tenant_id, user_id, customer_id, activity_type, title, description, metadata
    ) VALUES (
      NEW.tenant_id,
      NEW.user_id,
      NEW.customer_id,
      'Email',
      'Email Sent: ' || NEW.subject,
      substring(NEW.body, 1, 200),
      jsonb_build_object('email_id', NEW.id, 'to', NEW.to_email, 'sent_at', NEW.sent_at)
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.opened_at IS NULL AND NEW.opened_at IS NOT NULL THEN
    INSERT INTO saforce_timeline (
      tenant_id, user_id, customer_id, activity_type, title, description, metadata
    ) VALUES (
      NEW.tenant_id,
      NEW.user_id,
      NEW.customer_id,
      'Email',
      'Email Opened: ' || NEW.subject,
      'Customer opened the email',
      jsonb_build_object('email_id', NEW.id, 'opened_at', NEW.opened_at)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for email timeline
DROP TRIGGER IF EXISTS email_timeline_trigger ON saforce_emails;
CREATE TRIGGER email_timeline_trigger
  AFTER INSERT OR UPDATE ON saforce_emails
  FOR EACH ROW
  EXECUTE FUNCTION create_email_timeline();

-- Function to automatically create timeline entry when deal is created/updated
CREATE OR REPLACE FUNCTION create_deal_timeline()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO saforce_timeline (
      tenant_id, user_id, customer_id, deal_id, activity_type, title, description, metadata
    ) VALUES (
      NEW.tenant_id,
      NEW.created_by,
      NEW.customer_id,
      NEW.id,
      'Deal',
      'Deal Created: ' || NEW.name,
      COALESCE('Deal value: ' || NEW.amount::TEXT || ' ' || NEW.currency, 'New deal created'),
      jsonb_build_object('deal_id', NEW.id, 'stage', NEW.stage, 'amount', NEW.amount)
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.stage != NEW.stage THEN
    INSERT INTO saforce_timeline (
      tenant_id, user_id, customer_id, deal_id, activity_type, title, description, metadata
    ) VALUES (
      NEW.tenant_id,
      NEW.created_by,
      NEW.customer_id,
      NEW.id,
      'Status Change',
      'Deal Stage Changed: ' || NEW.name,
      OLD.stage || ' → ' || NEW.stage,
      jsonb_build_object('deal_id', NEW.id, 'old_stage', OLD.stage, 'new_stage', NEW.stage)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for deal timeline
DROP TRIGGER IF EXISTS deal_timeline_trigger ON saforce_deals;
CREATE TRIGGER deal_timeline_trigger
  AFTER INSERT OR UPDATE ON saforce_deals
  FOR EACH ROW
  EXECUTE FUNCTION create_deal_timeline();

-- Function to automatically create timeline entry when customer is created/updated
CREATE OR REPLACE FUNCTION create_customer_timeline()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO saforce_timeline (
      tenant_id, user_id, customer_id, activity_type, title, description, metadata
    ) VALUES (
      NEW.tenant_id,
      NEW.created_by,
      NEW.id,
      'Customer Created',
      'Customer Added: ' || NEW.name,
      COALESCE('Company: ' || NEW.company, 'New customer added to system'),
      jsonb_build_object('customer_id', NEW.id, 'status', NEW.status, 'source', NEW.source)
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.status != NEW.status THEN
    INSERT INTO saforce_timeline (
      tenant_id, user_id, customer_id, activity_type, title, description, metadata
    ) VALUES (
      NEW.tenant_id,
      NEW.created_by,
      NEW.id,
      'Status Change',
      'Customer Status Changed: ' || NEW.name,
      OLD.status || ' → ' || NEW.status,
      jsonb_build_object('customer_id', NEW.id, 'old_status', OLD.status, 'new_status', NEW.status)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for customer timeline
DROP TRIGGER IF EXISTS customer_timeline_trigger ON saforce_customers;
CREATE TRIGGER customer_timeline_trigger
  AFTER INSERT OR UPDATE ON saforce_customers
  FOR EACH ROW
  EXECUTE FUNCTION create_customer_timeline();

-- Function to update lead score based on timeline entries
CREATE OR REPLACE FUNCTION update_lead_score()
RETURNS TRIGGER AS $$
DECLARE
  new_score INTEGER;
  timeline_count INTEGER;
  recent_timeline_count INTEGER;
  email_count INTEGER;
  deal_count INTEGER;
  task_completed_count INTEGER;
BEGIN
  -- Calculate score based on various factors
  SELECT COUNT(*) INTO timeline_count
  FROM saforce_timeline
  WHERE customer_id = NEW.customer_id;
  
  SELECT COUNT(*) INTO recent_timeline_count
  FROM saforce_timeline
  WHERE customer_id = NEW.customer_id
    AND created_at > now() - INTERVAL '30 days';
  
  SELECT COUNT(*) INTO email_count
  FROM saforce_emails
  WHERE customer_id = NEW.customer_id
    AND status = 'Sent';
  
  SELECT COUNT(*) INTO deal_count
  FROM saforce_deals
  WHERE customer_id = NEW.customer_id
    AND stage NOT IN ('closed_lost', 'Lost');
  
  SELECT COUNT(*) INTO task_completed_count
  FROM saforce_tasks
  WHERE customer_id = NEW.customer_id
    AND status = 'Completed';
  
  -- Scoring algorithm
  new_score := LEAST(100, 
    (timeline_count * 2) + 
    (recent_timeline_count * 5) + 
    (email_count * 3) + 
    (deal_count * 15) +
    (task_completed_count * 4)
  );
  
  UPDATE saforce_customers
  SET lead_score = new_score
  WHERE id = NEW.customer_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update lead score on timeline activity
DROP TRIGGER IF EXISTS update_lead_score_trigger ON saforce_timeline;
CREATE TRIGGER update_lead_score_trigger
  AFTER INSERT ON saforce_timeline
  FOR EACH ROW
  EXECUTE FUNCTION update_lead_score();

-- Update timestamps trigger for tasks
CREATE OR REPLACE FUNCTION update_saforce_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_saforce_tasks_updated_at ON saforce_tasks;
CREATE TRIGGER update_saforce_tasks_updated_at
  BEFORE UPDATE ON saforce_tasks
  FOR EACH ROW
  EXECUTE FUNCTION update_saforce_updated_at();