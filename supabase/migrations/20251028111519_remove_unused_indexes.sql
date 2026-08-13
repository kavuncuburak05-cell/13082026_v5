/*
  # Remove Unused Database Indexes

  1. Security Improvements
    - Drop unused index `idx_candidates_portal_id` on `candidates` table
    - Drop unused index `idx_scraper_logs_portal_id` on `scraper_logs` table
  
  2. Rationale
    - These indexes are not being used by any queries
    - Removing them reduces storage overhead
    - Improves write performance by eliminating unnecessary index maintenance
  
  3. Notes
    - Foreign key constraints on `portal_id` columns remain intact
    - Query performance will not be affected as these indexes are unused
    - If needed in the future, indexes can be recreated
*/

-- Drop unused index on candidates table
DROP INDEX IF EXISTS idx_candidates_portal_id;

-- Drop unused index on scraper_logs table
DROP INDEX IF EXISTS idx_scraper_logs_portal_id;
