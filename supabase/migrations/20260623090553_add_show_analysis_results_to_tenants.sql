-- Add toggle for showing/hiding analysis results per tenant
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS show_analysis_results boolean DEFAULT true;

-- Add comment explaining the column
COMMENT ON COLUMN tenants.show_analysis_results IS 'Controls whether AI analysis results are visible to users in SaiPlay Results page';
