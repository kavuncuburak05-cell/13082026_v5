/*
  # Add 'qualified' status to saforce_customers

  1. Changes
    - Drop existing status constraint
    - Add new constraint with 'qualified' status included
    
  2. Notes
    - Adds 'qualified' as a valid status option
    - Maintains all existing status values
*/

-- Drop the existing constraint
ALTER TABLE saforce_customers 
DROP CONSTRAINT IF EXISTS saforce_customers_status_check;

-- Add new constraint with 'qualified' included
ALTER TABLE saforce_customers 
ADD CONSTRAINT saforce_customers_status_check 
CHECK (status = ANY (ARRAY['active'::text, 'inactive'::text, 'prospect'::text, 'qualified'::text, 'customer'::text, 'lost'::text]));
