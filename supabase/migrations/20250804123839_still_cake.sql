/*
  # Add Token Management Features

  1. New Tables
    - `facebook_tokens` - Store and manage Facebook access tokens
    - `token_refresh_log` - Log token refresh attempts

  2. Security
    - Enable RLS on new tables
    - Add policies for user access

  3. Functions
    - Token validation and refresh utilities
*/

-- Create facebook_tokens table for better token management
CREATE TABLE IF NOT EXISTS facebook_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  page_id text NOT NULL,
  page_name text NOT NULL,
  access_token text NOT NULL,
  token_type text DEFAULT 'page' CHECK (token_type IN ('user', 'page')),
  expires_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, page_id)
);

-- Create token refresh log
CREATE TABLE IF NOT EXISTS token_refresh_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  page_id text NOT NULL,
  refresh_attempted_at timestamptz DEFAULT now(),
  refresh_successful boolean DEFAULT false,
  error_message text,
  old_token_hash text, -- Store hash for security
  new_token_hash text
);

-- Enable RLS
ALTER TABLE facebook_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE token_refresh_log ENABLE ROW LEVEL SECURITY;

-- RLS Policies for facebook_tokens
CREATE POLICY "Users can manage own tokens"
  ON facebook_tokens
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- RLS Policies for token_refresh_log
CREATE POLICY "Users can view own refresh log"
  ON token_refresh_log
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Function to clean up expired tokens
CREATE OR REPLACE FUNCTION cleanup_expired_tokens()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Delete expired tokens (older than 60 days)
  DELETE FROM facebook_tokens 
  WHERE expires_at < now() - interval '7 days';
  
  -- Clean old refresh logs (keep only last 30 days)
  DELETE FROM token_refresh_log 
  WHERE refresh_attempted_at < now() - interval '30 days';
END;
$$;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_facebook_tokens_user_page ON facebook_tokens(user_id, page_id);
CREATE INDEX IF NOT EXISTS idx_facebook_tokens_expires ON facebook_tokens(expires_at);
CREATE INDEX IF NOT EXISTS idx_token_refresh_log_user ON token_refresh_log(user_id);

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_facebook_tokens_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER facebook_tokens_updated_at
  BEFORE UPDATE ON facebook_tokens
  FOR EACH ROW
  EXECUTE FUNCTION update_facebook_tokens_updated_at();