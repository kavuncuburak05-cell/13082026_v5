/*
  # Add file_content column to email_send_logs

  1. Modified Tables
    - `email_send_logs`
      - `file_content` (jsonb) - Stores parsed rows from uploaded Excel/CSV files
        as an array of objects, where each object represents a row with column headers as keys.
        Also stores `_headers` (array of column names) and `_sheet_name` (source sheet name).
      - `row_count` (integer) - Number of data rows in the file

  2. Important Notes
    - file_content is nullable (older logs and non-tabular files will have null)
    - Using jsonb for flexible schema across different file formats
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_send_logs' AND column_name = 'file_content'
  ) THEN
    ALTER TABLE email_send_logs ADD COLUMN file_content jsonb DEFAULT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_send_logs' AND column_name = 'row_count'
  ) THEN
    ALTER TABLE email_send_logs ADD COLUMN row_count integer NOT NULL DEFAULT 0;
  END IF;
END $$;
