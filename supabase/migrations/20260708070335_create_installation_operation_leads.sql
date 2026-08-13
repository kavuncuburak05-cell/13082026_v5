/*
  # Installation Operation Leads
  
  Stores customer records that will be dequeued and consumed by an AI Agent
  in strict pending-queue order. Customer selection is NEVER done by phone
  number — inbound `customer.number` may be identical across calls. The
  queue is drained by `created_at ASC` for records that are
  `record_status = 'active'` and `queue_status = 'pending'`.

  1. Table `installation_operation_leads`
     - Customer, application, address, SLA, up to 3 appointment slots.
     - `phone_last4_spoken`, `building_number_spoken`, `full_address_spoken`
       etc. hold Turkish natural-language readings used by the agent.
     - `assigned_call_id` locks a lead to a single active call to make
       repeat pulls with the same call_id idempotent.

  2. Function `assign_next_installation_lead(p_call_id text)`
     - Idempotent: same `call_id` returns the same lead.
     - Concurrency-safe via `FOR UPDATE SKIP LOCKED`.
     - Flips lead to `queue_status = 'in_progress'` and stamps
       `assigned_call_id`.

  3. RLS: enabled. Authenticated users of the same tenant (via
     `user_profiles.tenant_id`) can read/write; anon has no access.
     Admin/superadmin get delete rights.
*/

CREATE TABLE IF NOT EXISTS installation_operation_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,

  customer_name text NOT NULL,
  phone text NOT NULL,
  phone_last4_raw text,
  phone_last4_spoken text,
  membership_type text,

  application_id text,
  application_status text DEFAULT 'Kurulum bekliyor',
  requires_edevlet boolean DEFAULT false,
  edevlet_reason text,

  city text,
  district text,
  neighborhood text,
  street text,
  building_number_raw text,
  building_number_spoken text,
  apartment_number_raw text,
  apartment_number_spoken text,
  full_address_spoken text,

  sla_days int DEFAULT 3,
  sla_deadline_raw date,
  sla_deadline_spoken text,

  slot1_id text,
  slot1_date date,
  slot1_start text,
  slot1_end text,
  slot1_spoken text,
  slot1_within_sla boolean DEFAULT true,

  slot2_id text,
  slot2_date date,
  slot2_start text,
  slot2_end text,
  slot2_spoken text,
  slot2_within_sla boolean DEFAULT true,

  slot3_id text,
  slot3_date date,
  slot3_start text,
  slot3_end text,
  slot3_spoken text,
  slot3_within_sla boolean DEFAULT true,

  record_status text NOT NULL DEFAULT 'active',
  queue_status text NOT NULL DEFAULT 'pending',
  assigned_call_id text,
  assigned_at timestamptz,
  completed_at timestamptz,

  call_result text,
  appointment_confirmed boolean DEFAULT false,
  selected_slot_id text,
  callback_note text,
  requested_date text,
  sla_risk boolean DEFAULT false,
  manual_operation_required boolean DEFAULT false,
  notes text,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT installation_leads_record_status_chk
    CHECK (record_status IN ('active', 'inactive')),
  CONSTRAINT installation_leads_queue_status_chk
    CHECK (queue_status IN ('pending', 'in_progress', 'completed', 'skipped', 'failed', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS idx_install_leads_queue_pending
  ON installation_operation_leads (queue_status, record_status, created_at)
  WHERE queue_status = 'pending' AND record_status = 'active';

CREATE INDEX IF NOT EXISTS idx_install_leads_assigned_call
  ON installation_operation_leads (assigned_call_id)
  WHERE assigned_call_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_install_leads_tenant_created
  ON installation_operation_leads (tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_install_leads_sla_risk
  ON installation_operation_leads (tenant_id) WHERE sla_risk = true;

CREATE INDEX IF NOT EXISTS idx_install_leads_manual_op
  ON installation_operation_leads (tenant_id) WHERE manual_operation_required = true;

CREATE OR REPLACE FUNCTION set_installation_leads_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_installation_leads_updated_at ON installation_operation_leads;
CREATE TRIGGER trg_installation_leads_updated_at
  BEFORE UPDATE ON installation_operation_leads
  FOR EACH ROW
  EXECUTE FUNCTION set_installation_leads_updated_at();

ALTER TABLE installation_operation_leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "install_leads_select_own_tenant" ON installation_operation_leads;
CREATE POLICY "install_leads_select_own_tenant"
  ON installation_operation_leads
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IS NULL
    OR tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    OR EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'superadmin')
  );

DROP POLICY IF EXISTS "install_leads_insert_own_tenant" ON installation_operation_leads;
CREATE POLICY "install_leads_insert_own_tenant"
  ON installation_operation_leads
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IS NULL
    OR tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    OR EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'superadmin')
  );

DROP POLICY IF EXISTS "install_leads_update_own_tenant" ON installation_operation_leads;
CREATE POLICY "install_leads_update_own_tenant"
  ON installation_operation_leads
  FOR UPDATE
  TO authenticated
  USING (
    tenant_id IS NULL
    OR tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    OR EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'superadmin')
  )
  WITH CHECK (
    tenant_id IS NULL
    OR tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    OR EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'superadmin')
  );

DROP POLICY IF EXISTS "install_leads_delete_admin_only" ON installation_operation_leads;
CREATE POLICY "install_leads_delete_admin_only"
  ON installation_operation_leads
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
        AND (
          role = 'superadmin'
          OR (role = 'admin' AND tenant_id = installation_operation_leads.tenant_id)
        )
    )
  );

CREATE OR REPLACE FUNCTION assign_next_installation_lead(p_call_id text)
RETURNS installation_operation_leads
LANGUAGE plpgsql
AS $$
DECLARE
  existing_record installation_operation_leads;
  next_record installation_operation_leads;
BEGIN
  IF p_call_id IS NULL OR length(trim(p_call_id)) = 0 THEN
    RAISE EXCEPTION 'p_call_id is required';
  END IF;

  SELECT *
    INTO existing_record
  FROM installation_operation_leads
  WHERE assigned_call_id = p_call_id
  LIMIT 1;

  IF FOUND THEN
    RETURN existing_record;
  END IF;

  SELECT *
    INTO next_record
  FROM installation_operation_leads
  WHERE record_status = 'active'
    AND queue_status = 'pending'
  ORDER BY created_at ASC
  FOR UPDATE SKIP LOCKED
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  UPDATE installation_operation_leads
     SET queue_status = 'in_progress',
         assigned_call_id = p_call_id,
         assigned_at = now(),
         updated_at = now()
   WHERE id = next_record.id
   RETURNING * INTO next_record;

  RETURN next_record;
END;
$$;

GRANT EXECUTE ON FUNCTION assign_next_installation_lead(text) TO authenticated, service_role;
