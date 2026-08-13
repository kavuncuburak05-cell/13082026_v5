/*
# Add regex_patterns column to labeling_rules

Adds a `regex_patterns` JSONB array column to the labeling_rules table.
Each element is a regex pattern string that will be tested against Excel
row content. When a pattern matches, the rule's label is applied with
the matched text captured as evidence.

1. Modified Tables
   - `labeling_rules`
     - `regex_patterns` (jsonb, default '[]') — array of regex pattern strings

2. Important Notes
   - Existing rules are unaffected (default empty array).
   - Regex patterns are evaluated client-side in JavaScript, so they must be
     valid JS regex syntax.
   - This enables deterministic pattern matching for things like IBAN numbers,
     phone numbers, email addresses etc. without relying on LLM interpretation.
*/

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'labeling_rules' AND column_name = 'regex_patterns'
  ) THEN
    ALTER TABLE labeling_rules ADD COLUMN regex_patterns jsonb NOT NULL DEFAULT '[]'::jsonb;
  END IF;
END $$;
