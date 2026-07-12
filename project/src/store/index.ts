import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase, Profile, Meeting, Message, MeetingParticipant, SharedFile } from '@/lib/supabase';

type Theme = 'light' | 'dark' | 'system';

interface AuthState {
  user: Profile | null;
  session: ReturnType<typeof supabase.auth.getSession> extends Promise<infer T> ? T : never;
  loading: boolean;
  initialized: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<{ error: Error | null }>;
  initialize: () => Promise<void>;
}

interface ThemeState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

interface MeetingState {
  currentMeeting: Meeting | null;
  participants: MeetingParticipant[];
  messages: Message[];
  files: SharedFile[];
  localStream: MediaStream | null;
  remoteStreams: Map<string, MediaStream>;
  isMuted: boolean;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  isHandRaised: boolean;
  screenShareStream: MediaStream | null;
  screenShareUser: string | null;
  chatOpen: boolean;
  participantsOpen: boolean;
  reaction: string | null;
  viewMode: 'grid' | 'speaker';
  pinnedParticipant: string | null;
  speakingParticipant: string | null;

  joinMeeting: (meeting: Meeting) => void;
  leaveMeeting: () => void;
  setParticipants: (participants: MeetingParticipant[]) => void;
  addParticipant: (participant: MeetingParticipant) => void;
  removeParticipant: (userId: string) => void;
  updateParticipant: (userId: string, updates: Partial<MeetingParticipant>) => void;
  setMessages: (messages: Message[]) => void;
  addMessage: (message: Message) => void;
  setFiles: (files: SharedFile[]) => void;
  addFile: (file: SharedFile) => void;
  setLocalStream: (stream: MediaStream | null) => void;
  addRemoteStream: (userId: string, stream: MediaStream) => void;
  removeRemoteStream: (userId: string) => void;
  toggleMute: () => void;
  toggleVideo: () => void;
  toggleScreenShare: () => void;
  toggleHandRaised: () => void;
  setReaction: (reaction: string | null) => void;
  toggleChat: () => void;
  toggleParticipants: () => void;
  setViewMode: (mode: 'grid' | 'speaker') => void;
  setPinnedParticipant: (userId: string | null) => void;
  setSpeakingParticipant: (userId: string | null) => void;
  setScreenShareStream: (stream: MediaStream | null, userId: string | null) => void;
}

interface WhiteboardState {
  tool: 'pen' | 'brush' | 'rectangle' | 'circle' | 'arrow' | 'text' | 'eraser';
  color: string;
  strokeWidth: number;
  history: Array<{ action_type: string; action_data: Record<string, unknown> }>;
  historyIndex: number;
  zoom: number;
  pan: { x: number; y: number };

  setTool: (tool: WhiteboardState['tool']) => void;
  setColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  addAction: (action: { action_type: string; action_data: Record<string, unknown> }) => void;
  undo: () => void;
  redo: () => void;
  clear: () => void;
  setZoom: (zoom: number) => void;
  setPan: (pan: { x: number; y: number }) => void;
}

interface NotificationState {
  notifications: Array<{ id: string; type: string; message: string; timestamp: number }>;
  addNotification: (type: string, message: string) => void;
  removeNotification: (id: string) => void;
  clearAll: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  loading: true,
  initialized: false,

  initialize: async () => {
    if (get().initialized) return;

    const { data: { session } } = await supabase.auth.getSession();

    if (session?.user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      set({ user: profile, session, loading: false, initialized: true });
    } else {
      set({ loading: false, initialized: true });
    }

    supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();
        set({ user: profile, session });

        if (event === 'SIGNED_IN') {
          await supabase
            .from('profiles')
            .update({ status: 'online' })
            .eq('id', session.user.id);
        }
      } else {
        set({ user: null, session: null });
      }
    });
  },

  signIn: async (email: string, password: string) => {
    set({ loading: true });
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    set({ loading: false });
    return { error: error as Error | null };
  },

  signUp: async (email: string, password: string, displayName: string) => {
    set({ loading: true });
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName }
      }
    });
    set({ loading: false });
    return { error: error as Error | null };
  },

  signOut: async () => {
    const user = get().user;
    if (user) {
      await supabase.from('profiles').update({ status: 'offline' }).eq('id', user.id);
    }
    await supabase.auth.signOut();
    set({ user: null, session: null });
  },

  updateProfile: async (updates: Partial<Profile>) => {
    const user = get().user;
    if (!user) return { error: new Error('No user logged in') };

    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id);

    if (!error) {
      set({ user: { ...user, ...updates } });
    }
    return { error: error as Error | null };
  }
}));

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: 'system',
      setTheme: (theme) => {
        set({ theme });
        const root = window.document.documentElement;
        root.classList.remove('light', 'dark');

        if (theme === 'system') {
          const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
          root.classList.add(systemTheme);
        } else {
          root.classList.add(theme);
        }
      }
    }),
    { name: 'theme-storage' }
  )
);

export const useMeetingStore = create<MeetingState>((set, get) => ({
  currentMeeting: null,
  participants: [],
  messages: [],
  files: [],
  localStream: null,
  remoteStreams: new Map(),
  isMuted: false,
  isVideoOff: false,
  isScreenSharing: false,
  isHandRaised: false,
  screenShareStream: null,
  screenShareUser: null,
  chatOpen: false,
  participantsOpen: false,
  reaction: null,
  viewMode: 'grid',
  pinnedParticipant: null,
  speakingParticipant: null,

  joinMeeting: (meeting) => set({ currentMeeting: meeting, messages: [], files: [], participants: [] }),
  leaveMeeting: () => {
    const { localStream, screenShareStream } = get();
    localStream?.getTracks().forEach(track => track.stop());
    screenShareStream?.getTracks().forEach(track => track.stop());
    set({
      currentMeeting: null,
      participants: [],
      messages: [],
      files: [],
      localStream: null,
      remoteStreams: new Map(),
      screenShareStream: null,
      screenShareUser: null,
      isMuted: false,
      isVideoOff: false,
      isScreenSharing: false,
      isHandRaised: false,
      chatOpen: false,
      participantsOpen: false,
      viewMode: 'grid',
      pinnedParticipant: null,
      speakingParticipant: null
    });
  },

  setParticipants: (participants) => set({ participants }),
  addParticipant: (participant) => set((state) => ({ participants: [...state.participants, participant] })),
  removeParticipant: (userId) => set((state) => ({ participants: state.participants.filter(p => p.user_id !== userId) })),
  updateParticipant: (userId, updates) => set((state) => ({
    participants: state.participants.map(p => p.user_id === userId ? { ...p, ...updates } : p)
  })),

  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),

  setFiles: (files) => set({ files }),
  addFile: (file) => set((state) => ({ files: [...state.files, file] })),

  setLocalStream: (stream) => {
    const { localStream } = get();
    localStream?.getTracks().forEach(track => track.stop());
    set({ localStream: stream });
  },

  addRemoteStream: (userId, stream) => set((state) => {
    const newStreams = new Map(state.remoteStreams);
    newStreams.set(userId, stream);
    return { remoteStreams: newStreams };
  }),

  removeRemoteStream: (userId) => set((state) => {
    const newStreams = new Map(state.remoteStreams);
    newStreams.delete(userId);
    return { remoteStreams: newStreams };
  }),

  toggleMute: () => {
    const { localStream, isMuted } = get();
    localStream?.getAudioTracks().forEach(track => track.enabled = isMuted);
    set({ isMuted: !isMuted });
  },

  toggleVideo: () => {
    const { localStream, isVideoOff } = get();
    localStream?.getVideoTracks().forEach(track => track.enabled = isVideoOff);
    set({ isVideoOff: !isVideoOff });
  },

  toggleScreenShare: () => set((state) => ({ isScreenSharing: !state.isScreenSharing })),
  toggleHandRaised: () => set((state) => ({ isHandRaised: !state.isHandRaised })),
  setReaction: (reaction) => {
    set({ reaction });
    if (reaction) {
      setTimeout(() => set({ reaction: null }), 3000);
    }
  },

  toggleChat: () => set((state) => ({ chatOpen: !state.chatOpen, participantsOpen: false })),
  toggleParticipants: () => set((state) => ({ participantsOpen: !state.participantsOpen, chatOpen: false })),

  setViewMode: (mode) => set({ viewMode: mode }),
  setPinnedParticipant: (userId) => set({ pinnedParticipant: userId }),
  setSpeakingParticipant: (userId) => set({ speakingParticipant: userId }),
  setScreenShareStream: (stream, userId) => set({ screenShareStream: stream, screenShareUser: userId })
}));

export const useWhiteboardStore = create<WhiteboardState>((set, get) => ({
  tool: 'pen',
  color: '#3b82f6',
  strokeWidth: 2,
  history: [],
  historyIndex: -1,
  zoom: 1,
  pan: { x: 0, y: 0 },

  setTool: (tool) => set({ tool }),
  setColor: (color) => set({ color }),
  setStrokeWidth: (strokeWidth) => set({ strokeWidth }),

  addAction: (action) => set((state) => {
    const newHistory = state.history.slice(0, state.historyIndex + 1);
    newHistory.push(action);
    return { history: newHistory, historyIndex: newHistory.length - 1 };
  }),

  undo: () => set((state) => ({
    historyIndex: Math.max(state.historyIndex - 1, -1)
  })),

  redo: () => set((state) => ({
    historyIndex: Math.min(state.historyIndex + 1, state.history.length - 1)
  })),

  clear: () => set({ history: [], historyIndex: -1 }),
  setZoom: (zoom) => set({ zoom: Math.max(0.25, Math.min(4, zoom)) }),
  setPan: (pan) => set({ pan })
}));

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],

  addNotification: (type, message) => {
    const id = Math.random().toString(36).substring(7);
    set((state) => ({
      notifications: [...state.notifications, { id, type, message, timestamp: Date.now() }]
    }));
    setTimeout(() => {
      set((state) => ({
        notifications: state.notifications.filter(n => n.id !== id)
      }));
    }, 4000);
  },

  removeNotification: (id) => set((state) => ({
    notifications: state.notifications.filter(n => n.id !== id)
  })),

  clearAll: () => set({ notifications: [] })
}));
