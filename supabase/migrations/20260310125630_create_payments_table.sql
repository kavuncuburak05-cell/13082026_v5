/*
  # Create payments table for iyzico integration

  1. New Tables
    - `payments`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `tenant_id` (uuid, references tenants)
      - `conversation_id` (text) - iyzico conversation ID for tracking
      - `token` (text) - iyzico checkout form token
      - `plan` (text) - selected plan name (basic, plus, enterprise)
      - `product` (text) - selected product
      - `amount` (decimal) - payment amount
      - `paid_amount` (decimal) - actual paid amount
      - `currency` (text) - payment currency (TRY, USD, EUR)
      - `status` (text) - payment status (pending, success, failed)
      - `payment_id` (text) - iyzico payment ID after completion
      - `card_type` (text) - credit/debit card type
      - `card_association` (text) - card brand (VISA, MASTER_CARD, etc.)
      - `card_family` (text) - card family name
      - `bin_number` (text) - first digits of card
      - `last_four_digits` (text) - last 4 digits of card
      - `fraud_status` (integer) - iyzico fraud check result
      - `error_code` (text) - error code if payment failed
      - `error_message` (text) - error message if payment failed
      - `billing_period` (text) - monthly or annual
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `payments` table
    - Users can view their own payments
    - Users can insert their own payments
    - Admins can view tenant payments
*/

CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  tenant_id uuid REFERENCES tenants(id),
  conversation_id text,
  token text,
  plan text NOT NULL DEFAULT '',
  product text NOT NULL DEFAULT '',
  amount decimal NOT NULL DEFAULT 0,
  paid_amount decimal DEFAULT 0,
  currency text NOT NULL DEFAULT 'TRY',
  status text NOT NULL DEFAULT 'pending',
  payment_id text,
  card_type text,
  card_association text,
  card_family text,
  bin_number text,
  last_four_digits text,
  fraud_status integer,
  error_code text,
  error_message text,
  billing_period text NOT NULL DEFAULT 'monthly',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own payments"
  ON payments FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own payments"
  ON payments FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role can update payments"
  ON payments FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view tenant payments"
  ON payments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'superadmin')
      AND user_profiles.tenant_id = payments.tenant_id
    )
  );

CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_tenant_id ON payments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payments_token ON payments(token);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
