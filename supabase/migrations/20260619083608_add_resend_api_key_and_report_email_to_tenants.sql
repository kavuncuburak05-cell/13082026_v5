-- Add resend_api_key for sending transactional emails
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS resend_api_key TEXT;

-- Add session_report_email for sending session completion reports
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS session_report_email TEXT;