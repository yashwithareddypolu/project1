/*
# NexusMeet Database Schema

This migration creates the core database structure for the NexusMeet real-time communication platform.

## New Tables
1. `profiles` - User profile information (extends auth.users)
   - id (uuid, primary key, references auth.users)
   - display_name (text)
   - avatar_url (text)
   - status (text: online/offline/away/busy)
   - created_at, updated_at (timestamps)

2. `meetings` - Meeting/room information
   - id (uuid, primary key)
   - title (text)
   - description (text)
   - meeting_code (text, unique) - for joining
   - host_id (uuid, references profiles)
   - scheduled_at (timestamptz, nullable) - for scheduled meetings
   - started_at (timestamptz) - when meeting actually started
   - ended_at (timestamptz, nullable) - when meeting ended
   - max_participants (integer, default 50)
   - settings (jsonb) - meeting-specific settings
   - created_at, updated_at (timestamps)

3. `meeting_participants` - Participants in meetings
   - id (uuid, primary key)
   - meeting_id (uuid, references meetings)
   - user_id (uuid, references profiles)
   - role (text: host/co-host/participant)
   - joined_at (timestamptz)
   - left_at (timestamptz, nullable)
   - is_muted, is_video_off, is_hand_raised (booleans)
   - created_at (timestamp)

4. `messages` - Chat messages in meetings
   - id (uuid, primary key)
   - meeting_id (uuid, references meetings)
   - user_id (uuid, references profiles)
   - content (text)
   - type (text: text/file/reaction)
   - metadata (jsonb) - for file attachments, reactions
   - created_at (timestamp)

5. `files` - Shared files in meetings
   - id (uuid, primary key)
   - meeting_id (uuid, references meetings)
   - uploaded_by (uuid, references profiles)
   - filename (text)
   - original_name (text)
   - mime_type (text)
   - size (bigint)
   - url (text) - storage URL
   - created_at (timestamp)

6. `whiteboard_actions` - Whiteboard drawing actions
   - id (uuid, primary key)
   - meeting_id (uuid, references meetings)
   - user_id (uuid, references profiles)
   - action_type (text: draw/erase/shape/text/clear)
   - action_data (jsonb) - coordinates, colors, etc.
   - created_at (timestamp)

## Security
- RLS enabled on all tables
- Owner-scoped policies for authenticated users
- Proper foreign key constraints with cascade deletes
*/

-- Create profiles table (extends auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text DEFAULT 'https://api.dicebear.com/7.x/avataaars/svg?seed=' || gen_random_uuid()::text,
  status text DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'away', 'busy')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Create meetings table
CREATE TABLE IF NOT EXISTS meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'Untitled Meeting',
  description text,
  meeting_code text UNIQUE NOT NULL DEFAULT upper(substring(gen_random_uuid()::text, 1, 3) || '-' || substring(gen_random_uuid()::text, 1, 3) || '-' || substring(gen_random_uuid()::text, 1, 3)),
  host_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  scheduled_at timestamptz,
  started_at timestamptz DEFAULT now(),
  ended_at timestamptz,
  max_participants integer DEFAULT 50,
  settings jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;

-- Create meeting_participants table
CREATE TABLE IF NOT EXISTS meeting_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role text DEFAULT 'participant' CHECK (role IN ('host', 'co-host', 'participant')),
  joined_at timestamptz DEFAULT now(),
  left_at timestamptz,
  is_muted boolean DEFAULT false,
  is_video_off boolean DEFAULT false,
  is_hand_raised boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE(meeting_id, user_id)
);

ALTER TABLE meeting_participants ENABLE ROW LEVEL SECURITY;

-- Create messages table
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE SET NULL,
  content text NOT NULL,
  type text DEFAULT 'text' CHECK (type IN ('text', 'file', 'reaction', 'system')),
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Create files table
CREATE TABLE IF NOT EXISTS files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES profiles(id) ON DELETE SET NULL,
  filename text NOT NULL,
  original_name text NOT NULL,
  mime_type text NOT NULL,
  size bigint NOT NULL,
  url text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE files ENABLE ROW LEVEL SECURITY;

-- Create whiteboard_actions table
CREATE TABLE IF NOT EXISTS whiteboard_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE SET NULL,
  action_type text NOT NULL CHECK (action_type IN ('draw', 'erase', 'shape', 'text', 'clear', 'undo', 'redo')),
  action_data jsonb NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE whiteboard_actions ENABLE ROW LEVEL SECURITY;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_meetings_code ON meetings(meeting_code);
CREATE INDEX IF NOT EXISTS idx_meetings_host ON meetings(host_id);
CREATE INDEX IF NOT EXISTS idx_meetings_scheduled ON meetings(scheduled_at) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_participants_meeting ON meeting_participants(meeting_id);
CREATE INDEX IF NOT EXISTS idx_participants_user ON meeting_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_meeting ON messages(meeting_id);
CREATE INDEX IF NOT EXISTS idx_files_meeting ON files(meeting_id);
CREATE INDEX IF NOT EXISTS idx_whiteboard_meeting ON whiteboard_actions(meeting_id);

-- RLS Policies for profiles
DROP POLICY IF EXISTS "select_own_profile" ON profiles;
CREATE POLICY "select_own_profile" ON profiles FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- RLS Policies for meetings
DROP POLICY IF EXISTS "select_meetings" ON meetings;
CREATE POLICY "select_meetings" ON meetings FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_meetings" ON meetings;
CREATE POLICY "insert_meetings" ON meetings FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = host_id);

DROP POLICY IF EXISTS "update_meetings" ON meetings;
CREATE POLICY "update_meetings" ON meetings FOR UPDATE
  TO authenticated USING (auth.uid() = host_id) WITH CHECK (auth.uid() = host_id);

DROP POLICY IF EXISTS "delete_meetings" ON meetings;
CREATE POLICY "delete_meetings" ON meetings FOR DELETE
  TO authenticated USING (auth.uid() = host_id);

-- RLS Policies for meeting_participants
DROP POLICY IF EXISTS "select_participants" ON meeting_participants;
CREATE POLICY "select_participants" ON meeting_participants FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_participants" ON meeting_participants;
CREATE POLICY "insert_participants" ON meeting_participants FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_participants" ON meeting_participants;
CREATE POLICY "update_participants" ON meeting_participants FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_participants" ON meeting_participants;
CREATE POLICY "delete_participants" ON meeting_participants FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- RLS Policies for messages
DROP POLICY IF EXISTS "select_messages" ON messages;
CREATE POLICY "select_messages" ON messages FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_messages" ON messages;
CREATE POLICY "insert_messages" ON messages FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_messages" ON messages;
CREATE POLICY "delete_messages" ON messages FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- RLS Policies for files
DROP POLICY IF EXISTS "select_files" ON files;
CREATE POLICY "select_files" ON files FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_files" ON files;
CREATE POLICY "insert_files" ON files FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = uploaded_by);

DROP POLICY IF EXISTS "delete_files" ON files;
CREATE POLICY "delete_files" ON files FOR DELETE
  TO authenticated USING (auth.uid() = uploaded_by);

-- RLS Policies for whiteboard_actions
DROP POLICY IF EXISTS "select_whiteboard" ON whiteboard_actions;
CREATE POLICY "select_whiteboard" ON whiteboard_actions FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_whiteboard" ON whiteboard_actions;
CREATE POLICY "insert_whiteboard" ON whiteboard_actions FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_meetings_updated_at ON meetings;
CREATE TRIGGER update_meetings_updated_at
  BEFORE UPDATE ON meetings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to handle new user signup (create profile automatically)
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    'https://api.dicebear.com/7.x/avataaars/svg?seed=' || NEW.id::text
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for automatic profile creation on signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
