import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  PhoneOff,
  Monitor,
  MonitorOff,
  MessageSquare,
  Users,
  Hand,
  Grid3X3,
  User,
  MoreVertical,
  Copy,
  Settings,
  Maximize2,
  Minimize2,
  Pin,
  PinOff,
  ThumbsUp,
  Heart,
  Smile,
  X,
  Send,
  Paperclip
} from 'lucide-react';
import { supabase, Meeting, MeetingParticipant, Message, Profile } from '@/lib/supabase';
import { useAuthStore, useMeetingStore, useNotificationStore } from '@/store';
import { format } from 'date-fns';

const reactions = [
  { emoji: '👍', icon: ThumbsUp, label: 'Like' },
  { emoji: '❤️', icon: Heart, label: 'Love' },
  { emoji: '😂', icon: Smile, label: 'Laugh' },
  { emoji: '👏', icon: ThumbsUp, label: 'Clap' },
];

export function MeetingPage() {
  const { meetingId } = useParams();
  const navigate = useNavigate();
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loading, setLoading] = useState(true);
  const [chatMessage, setChatMessage] = useState('');
  const [showReactions, setShowReactions] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [timer, setTimer] = useState(0);
  const [showMore, setShowMore] = useState(false);

  const { user } = useAuthStore();
  const {
    participants,
    messages,
    localStream,
    isMuted,
    isVideoOff,
    isScreenSharing,
    isHandRaised,
    chatOpen,
    participantsOpen,
    reaction,
    viewMode,
    pinnedParticipant,
    joinMeeting,
    leaveMeeting,
    setParticipants,
    addParticipant,
    removeParticipant,
    updateParticipant,
    setMessages,
    addMessage,
    setLocalStream,
    toggleMute,
    toggleVideo,
    toggleScreenShare,
    toggleHandRaised,
    setReaction,
    toggleChat,
    toggleParticipants,
    setViewMode,
    setPinnedParticipant
  } = useMeetingStore();

  const { addNotification } = useNotificationStore();

  // Timer
  useEffect(() => {
    const interval = setInterval(() => {
      setTimer((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTimer = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Initialize media stream
  const initMediaStream = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      setLocalStream(stream);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
    } catch (error) {
      addNotification('error', 'Unable to access camera/microphone');
      console.error('Error accessing media devices:', error);
    }
  }, [setLocalStream, addNotification]);

  // Fetch meeting data
  useEffect(() => {
    if (!meetingId || !user) return;

    const fetchMeeting = async () => {
      try {
        const { data, error } = await supabase
          .from('meetings')
          .select('*, host:profiles(*)')
          .eq('id', meetingId)
          .single();

        if (error || !data) {
          addNotification('error', 'Meeting not found');
          navigate('/');
          return;
        }

        setMeeting(data);
        joinMeeting(data);

        // Add self as participant
        await supabase.from('meeting_participants').insert({
          meeting_id: meetingId,
          user_id: user.id,
          role: data.host_id === user.id ? 'host' : 'participant'
        });

        // Fetch participants
        const { data: participantsData } = await supabase
          .from('meeting_participants')
          .select('*, profile:profiles(*)')
          .eq('meeting_id', meetingId)
          .is('left_at', null);

        setParticipants(participantsData || []);

        // Fetch messages
        const { data: messagesData } = await supabase
          .from('messages')
          .select('*, profile:profiles(*)')
          .eq('meeting_id', meetingId)
          .order('created_at', { ascending: true })
          .limit(100);

        setMessages(messagesData || []);

        // Initialize media
        await initMediaStream();
      } catch (error) {
        console.error('Error fetching meeting:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchMeeting();

    // Subscribe to participants changes
    const participantChannel = supabase
      .channel(`meeting-participants-${meetingId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'meeting_participants',
        filter: `meeting_id=eq.${meetingId}`
      }, async (payload) => {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', payload.new.user_id)
          .single();
        addNotification('user_joined', `${profile?.display_name || 'Someone'} joined`);
        if (profile) {
          addParticipant({ ...payload.new as MeetingParticipant, profile });
        }
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'meeting_participants',
        filter: `meeting_id=eq.${meetingId}`
      }, (payload) => {
        updateParticipant(payload.new.user_id, payload.new as Partial<MeetingParticipant>);
      })
      .on('postgres_changes', {
        event: 'DELETE',
        schema: 'public',
        table: 'meeting_participants'
      }, (payload) => {
        removeParticipant(payload.old.user_id);
        addNotification('user_left', 'Someone left the meeting');
      })
      .subscribe();

    // Subscribe to messages
    const messageChannel = supabase
      .channel(`meeting-messages-${meetingId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `meeting_id=eq.${meetingId}`
      }, async (payload) => {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', payload.new.user_id)
          .single();
        addMessage({ ...payload.new as Message, profile: profile || undefined });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(participantChannel);
      supabase.removeChannel(messageChannel);
      leaveMeetingHandler();
    };
  }, [meetingId, user]);

  const leaveMeetingHandler = async () => {
    if (user && meetingId) {
      await supabase
        .from('meeting_participants')
        .update({ left_at: new Date().toISOString() })
        .eq('meeting_id', meetingId)
        .eq('user_id', user.id)
        .is('left_at', null);
    }
    localStream?.getTracks().forEach(track => track.stop());
    setLocalStream(null);
    leaveMeeting();
    navigate('/');
  };

  const endMeeting = async () => {
    if (meeting && user?.id === meeting.host_id) {
      await supabase
        .from('meetings')
        .update({ ended_at: new Date().toISOString() })
        .eq('id', meetingId);
    }
    leaveMeetingHandler();
  };

  const sendMessage = async () => {
    if (!chatMessage.trim() || !user || !meetingId) return;

    await supabase.from('messages').insert({
      meeting_id: meetingId,
      user_id: user.id,
      content: chatMessage,
      type: 'text'
    });

    setChatMessage('');
  };

  const copyMeetingCode = () => {
    if (meeting) {
      navigator.clipboard.writeText(meeting.meeting_code);
      addNotification('success', 'Meeting code copied!');
    }
  };

  const sendReaction = (emoji: string) => {
    setReaction(emoji);
    setShowReactions(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      localStream?.getTracks().forEach(track => track.stop());
    };
  }, []);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-secondary-900">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-white">Joining meeting...</p>
        </div>
      </div>
    );
  }

  const VideoTile = ({ participant, isLocal = false }: { participant: MeetingParticipant; isLocal?: boolean }) => {
    const isPinned = pinnedParticipant === participant.user_id;
    const isSpeaking = false;

    return (
      <motion.div
        layout
        className={`video-tile relative group ${isPinned ? 'ring-2 ring-primary-500' : ''}`}
      >
        <video
          ref={isLocal ? localVideoRef : undefined}
          autoPlay
          playsInline
          muted={isLocal}
          className="w-full h-full object-cover"
        />

        {/* Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

        {/* Name and status */}
        <div className="absolute bottom-0 left-0 right-0 p-3 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="flex items-center gap-2">
            <span className="text-white text-sm font-medium truncate max-w-[150px]">
              {participant.profile?.display_name || 'Unknown'}
              {isLocal && ' (You)'}
            </span>
            {participant.role === 'host' && (
              <span className="px-2 py-0.5 text-xs bg-primary-500 text-white rounded-full">
                Host
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {participant.is_muted && (
              <div className="p-1 rounded bg-error-500/80">
                <MicOff className="w-3 h-3 text-white" />
              </div>
            )}
            {participant.is_video_off && (
              <div className="p-1 rounded bg-error-500/80">
                <VideoOff className="w-3 h-3 text-white" />
              </div>
            )}
          </div>
        </div>

        {/* Pin button */}
        <button
          onClick={() => setPinnedParticipant(isPinned ? null : participant.user_id)}
          className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity"
        >
          {isPinned ? (
            <PinOff className="w-4 h-4 text-white" />
          ) : (
            <Pin className="w-4 h-4 text-white" />
          )}
        </button>

        {/* Speaking indicator */}
        {isSpeaking && (
          <div className="absolute inset-0 border-2 border-success-500 rounded-xl speaking-indicator" />
        )}

        {/* Avatar fallback when video is off */}
        {(participant.is_video_off || (!localVideoRef.current?.srcObject && isLocal)) && (
          <div className="absolute inset-0 flex items-center justify-center bg-secondary-800">
            <img
              src={participant.profile?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${participant.user_id}`}
              alt=""
              className="w-20 h-20 rounded-full"
            />
          </div>
        )}
      </motion.div>
    );
  };

  return (
    <div className={`h-screen bg-secondary-900 flex flex-col ${isFullscreen ? 'fixed inset-0' : ''}`}>
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 bg-secondary-800/50 backdrop-blur-lg border-b border-secondary-700">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-error-500 rounded-full animate-pulse" />
            <span className="text-white font-medium">{meeting?.title || 'Meeting'}</span>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-secondary-400 text-sm">
            <ClockIcon className="w-4 h-4" />
            <span>{formatTimer(timer)}</span>
          </div>
          <button
            onClick={copyMeetingCode}
            className="hidden sm:flex items-center gap-1 text-secondary-400 hover:text-white text-sm transition-colors"
          >
            <Copy className="w-4 h-4" />
            <span>{meeting?.meeting_code}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-2 rounded-lg hover:bg-secondary-700 text-secondary-400 hover:text-white transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
          </button>
          <button
            onClick={() => setShowMore(!showMore)}
            className="p-2 rounded-lg hover:bg-secondary-700 text-secondary-400 hover:text-white transition-colors"
          >
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex relative overflow-hidden">
        {/* Video Grid */}
        <div className={`flex-1 p-4 transition-all duration-300 ${chatOpen || participantsOpen ? 'lg:mr-80' : ''}`}>
          <div
            className={`h-full grid gap-3 ${
              viewMode === 'grid'
                ? participants.length <= 1
                  ? 'grid-cols-1'
                  : participants.length <= 4
                    ? 'grid-cols-2'
                    : participants.length <= 9
                      ? 'grid-cols-3'
                      : 'grid-cols-4'
                : 'grid-cols-1'
            }`}
          >
            {/* Local user */}
            {user && (
              <VideoTile
                participant={{
                  user_id: user.id,
                  profile: user,
                  is_muted: isMuted,
                  is_video_off: isVideoOff,
                  is_hand_raised: isHandRaised,
                  role: meeting?.host_id === user.id ? 'host' : 'participant',
                  meeting_id: meetingId || '',
                  joined_at: new Date().toISOString(),
                  left_at: null,
                  id: '',
                  created_at: new Date().toISOString()
                } as MeetingParticipant}
                isLocal
              />
            )}

            {/* Remote participants */}
            {participants.filter(p => p.user_id !== user?.id).map((participant) => (
              <VideoTile key={participant.id} participant={participant} />
            ))}
          </div>
        </div>

        {/* Side Panel */}
        <AnimatePresence>
          {(chatOpen || participantsOpen) && (
            <motion.div
              initial={{ x: 320, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 320, opacity: 0 }}
              className="absolute right-0 top-0 bottom-0 w-80 bg-secondary-800 backdrop-blur-xl border-l border-secondary-700 flex flex-col"
            >
              {chatOpen ? (
                <>
                  {/* Chat Header */}
                  <div className="p-4 border-b border-secondary-700 flex items-center justify-between">
                    <h3 className="font-semibold text-white">Chat</h3>
                    <button
                      onClick={toggleChat}
                      className="p-1 rounded hover:bg-secondary-700 text-secondary-400"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${msg.user_id === user?.id ? 'items-end' : 'items-start'}`}
                      >
                        {msg.user_id !== user?.id && (
                          <span className="text-xs text-secondary-400 mb-1">
                            {msg.profile?.display_name || 'Unknown'}
                          </span>
                        )}
                        <div
                          className={`chat-message ${
                            msg.user_id === user?.id ? 'chat-message-own' : 'chat-message-other'
                          }`}
                        >
                          <p className="text-sm">{msg.content}</p>
                        </div>
                        <span className="text-xs text-secondary-500 mt-1">
                          {format(new Date(msg.created_at), 'h:mm a')}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Chat Input */}
                  <div className="p-4 border-t border-secondary-700">
                    <div className="flex gap-2">
                      <input
                        ref={chatInputRef}
                        type="text"
                        value={chatMessage}
                        onChange={(e) => setChatMessage(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                        placeholder="Type a message..."
                        className="flex-1 px-4 py-2 bg-secondary-700 text-white rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                      />
                      <button
                        onClick={sendMessage}
                        className="p-2 bg-primary-500 rounded-lg hover:bg-primary-600 transition-colors"
                      >
                        <Send className="w-5 h-5 text-white" />
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Participants Header */}
                  <div className="p-4 border-b border-secondary-700 flex items-center justify-between">
                    <h3 className="font-semibold text-white">
                      Participants ({participants.length})
                    </h3>
                    <button
                      onClick={toggleParticipants}
                      className="p-1 rounded hover:bg-secondary-700 text-secondary-400"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Participants List */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {participants.map((participant) => (
                      <div
                        key={participant.id}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-secondary-700/50"
                      >
                        <div className="relative">
                          <img
                            src={participant.profile?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${participant.user_id}`}
                            alt=""
                            className="w-10 h-10 rounded-full"
                          />
                          <span
                            className={`absolute bottom-0 right-0 status-dot ${
                              participant.left_at ? 'status-offline' : 'status-online'
                            }`}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-sm font-medium truncate">
                            {participant.profile?.display_name}
                            {participant.user_id === user?.id && ' (You)'}
                          </p>
                          <div className="flex items-center gap-2">
                            {participant.role === 'host' && (
                              <span className="text-xs text-primary-400">Host</span>
                            )}
                            {participant.is_hand_raised && (
                              <Hand className="w-3 h-3 text-warning-500" />
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          {participant.is_muted ? (
                            <MicOff className="w-4 h-4 text-error-500" />
                          ) : (
                            <Mic className="w-4 h-4 text-success-500" />
                          )}
                          {participant.is_video_off ? (
                            <VideoOff className="w-4 h-4 text-error-500" />
                          ) : (
                            <VideoIcon className="w-4 h-4 text-success-500" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Reaction */}
        <AnimatePresence>
          {reaction && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1.5, opacity: 1 }}
              exit={{ scale: 2, opacity: 0 }}
              className="absolute bottom-32 left-1/2 -translate-x-1/2 text-6xl pointer-events-none"
            >
              {reaction}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4 p-4 bg-secondary-800/50 backdrop-blur-lg border-t border-secondary-700">
        {/* View Mode Toggle */}
        <button
          onClick={() => setViewMode(viewMode === 'grid' ? 'speaker' : 'grid')}
          className="meeting-control bg-secondary-700 text-white hover:bg-secondary-600"
        >
          <Grid3X3 className="w-5 h-5" />
        </button>

        {/* Mute */}
        <button
          onClick={toggleMute}
          className={`meeting-control ${isMuted ? 'bg-error-500 hover:bg-error-600' : 'bg-secondary-700 hover:bg-secondary-600'} text-white`}
        >
          {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>

        {/* Video */}
        <button
          onClick={toggleVideo}
          className={`meeting-control ${isVideoOff ? 'bg-error-500 hover:bg-error-600' : 'bg-secondary-700 hover:bg-secondary-600'} text-white`}
        >
          {isVideoOff ? <VideoOff className="w-5 h-5" /> : <VideoIcon className="w-5 h-5" />}
        </button>

        {/* Screen Share */}
        <button
          onClick={toggleScreenShare}
          className={`meeting-control ${isScreenSharing ? 'bg-primary-500 hover:bg-primary-600' : 'bg-secondary-700 hover:bg-secondary-600'} text-white`}
        >
          {isScreenSharing ? <MonitorOff className="w-5 h-5" /> : <Monitor className="w-5 h-5" />}
        </button>

        {/* Reactions */}
        <div className="relative">
          <button
            onClick={() => setShowReactions(!showReactions)}
            className="meeting-control bg-secondary-700 text-white hover:bg-secondary-600"
          >
            <Smile className="w-5 h-5" />
          </button>
          <AnimatePresence>
            {showReactions && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 p-2 bg-secondary-800 rounded-xl flex gap-2"
              >
                {reactions.map((r) => (
                  <button
                    key={r.emoji}
                    onClick={() => sendReaction(r.emoji)}
                    className="text-2xl hover:scale-125 transition-transform"
                  >
                    {r.emoji}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Hand Raise */}
        <button
          onClick={toggleHandRaised}
          className={`meeting-control ${isHandRaised ? 'bg-warning-500 hover:bg-warning-600' : 'bg-secondary-700 hover:bg-secondary-600'} text-white`}
        >
          <Hand className="w-5 h-5" />
        </button>

        {/* Chat */}
        <button
          onClick={toggleChat}
          className={`meeting-control ${chatOpen ? 'bg-primary-500 hover:bg-primary-600' : 'bg-secondary-700 hover:bg-secondary-600'} text-white relative`}
        >
          <MessageSquare className="w-5 h-5" />
        </button>

        {/* Participants */}
        <button
          onClick={toggleParticipants}
          className={`meeting-control ${participantsOpen ? 'bg-primary-500 hover:bg-primary-600' : 'bg-secondary-700 hover:bg-secondary-600'} text-white relative`}
        >
          <Users className="w-5 h-5" />
        </button>

        {/* Leave/End */}
        {meeting?.host_id === user?.id ? (
          <button
            onClick={endMeeting}
            className="meeting-control bg-error-500 hover:bg-error-600 text-white"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        ) : (
          <button
            onClick={leaveMeetingHandler}
            className="meeting-control bg-error-500 hover:bg-error-600 text-white"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  );
}
