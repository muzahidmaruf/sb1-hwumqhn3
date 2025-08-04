/*
  # Create scheduled_posts table for persistent post storage

  1. New Tables
    - `scheduled_posts`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `content` (text, post content)
      - `scheduled_time` (timestamptz, when to publish)
      - `status` (text, post status: draft, scheduled, published, failed)
      - `media_files` (jsonb, array of media file metadata)
      - `comments` (jsonb, array of follow-up comments)
      - `created_at` (timestamptz, when post was created)
      - `updated_at` (timestamptz, when post was last modified)
      - `page_id` (text, Facebook page ID)
      - `page_name` (text, Facebook page name)
      - `page_access_token` (text, Facebook page access token)
      - `post_type` (text, standard or canvas)
      - `background_style` (jsonb, background styling information)

  2. Security
    - Enable RLS on `scheduled_posts` table
    - Add policies for authenticated users to manage their own posts
*/

CREATE TABLE IF NOT EXISTS scheduled_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  content text NOT NULL,
  scheduled_time timestamptz NOT NULL,
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published', 'failed')),
  media_files jsonb DEFAULT '[]'::jsonb,
  comments jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  page_id text,
  page_name text,
  page_access_token text,
  post_type text DEFAULT 'standard' CHECK (post_type IN ('standard', 'canvas')),
  background_style jsonb
);

-- Enable Row Level Security
ALTER TABLE scheduled_posts ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own posts
CREATE POLICY "Users can read own posts"
  ON scheduled_posts
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own posts
CREATE POLICY "Users can insert own posts"
  ON scheduled_posts
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own posts
CREATE POLICY "Users can update own posts"
  ON scheduled_posts
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own posts
CREATE POLICY "Users can delete own posts"
  ON scheduled_posts
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_scheduled_posts_user_id ON scheduled_posts(user_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_posts_status ON scheduled_posts(status);
CREATE INDEX IF NOT EXISTS idx_scheduled_posts_scheduled_time ON scheduled_posts(scheduled_time);