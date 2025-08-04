/*
  # Enable required extensions for server-side publishing

  1. Extensions
    - Enable pg_cron for scheduled tasks
    - Enable http extension for making HTTP requests
    - Create helper functions for cron job management

  2. Security
    - Grant necessary permissions for cron jobs
    - Set up RPC functions for cron management
*/

-- Enable pg_cron extension for scheduled tasks
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Enable http extension for making HTTP requests from cron jobs
CREATE EXTENSION IF NOT EXISTS http;

-- Create a helper function to enable pg_cron (for Edge Function use)
CREATE OR REPLACE FUNCTION enable_pg_cron()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- pg_cron should already be enabled, but this ensures it
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  RETURN 'pg_cron enabled';
END;
$$;

-- Create a helper function to execute SQL (for Edge Function use)
CREATE OR REPLACE FUNCTION exec_sql(sql text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  EXECUTE sql;
  RETURN 'SQL executed successfully';
EXCEPTION
  WHEN OTHERS THEN
    RETURN 'Error: ' || SQLERRM;
END;
$$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION enable_pg_cron() TO service_role;
GRANT EXECUTE ON FUNCTION exec_sql(text) TO service_role;

-- Create a view to monitor cron jobs
CREATE OR REPLACE VIEW cron_jobs_status AS
SELECT 
  jobname,
  schedule,
  active,
  jobid
FROM cron.job
ORDER BY jobname;

-- Grant access to the view
GRANT SELECT ON cron_jobs_status TO service_role;
GRANT SELECT ON cron_jobs_status TO authenticated;