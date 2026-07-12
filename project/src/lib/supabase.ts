import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Profile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  status: 'online' | 'offline' | 'away' | 'busy';
  created_at: string;
  updated_at: string;
};

export type Meeting = {
  id: string;
  title: string;
  description: string | null;
  meeting_code: string;
  host_id: string;
  scheduled_at: string | null;
  started_at: string;
  ended_at: string | null;
  max_participants: number;
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type MeetingParticipant = {
  id: string;
  meeting_id: string;
  user_id: string;
  role: 'host' | 'co-host' | 'participant';
  joined_at: string;
  left_at: string | null;
  is_muted: boolean;
  is_video_off: boolean;
  is_hand_raised: boolean;
  created_at: string;
  profile?: Profile;
};

export type Message = {
  id: string;
  meeting_id: string;
  user_id: string | null;
  content: string;
  type: 'text' | 'file' | 'reaction' | 'system';
  metadata: Record<string, unknown>;
  created_at: string;
  profile?: Profile;
};

export type SharedFile = {
  id: string;
  meeting_id: string;
  uploaded_by: string | null;
  filename: string;
  original_name: string;
  mime_type: string;
  size: number;
  url: string;
  created_at: string;
  profile?: Profile;
};

export type WhiteboardAction = {
  id: string;
  meeting_id: string;
  user_id: string | null;
  action_type: 'draw' | 'erase' | 'shape' | 'text' | 'clear' | 'undo' | 'redo';
  action_data: Record<string, unknown>;
  created_at: string;
};
