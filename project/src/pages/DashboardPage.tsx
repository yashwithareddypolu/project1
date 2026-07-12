import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Video,
  Plus,
  Users,
  Clock,
  FileText,
  Calendar,
  ChevronRight,
  Copy,
  Check,
  Sparkles,
  VideoOff,
  PenSquare
} from 'lucide-react';
import { supabase, Meeting, Profile } from '@/lib/supabase';
import { useAuthStore, useNotificationStore } from '@/store';
import { format } from 'date-fns';

export function DashboardPage() {
  const [recentMeetings, setRecentMeetings] = useState<Meeting[]>([]);
  const [upcomingMeetings, setUpcomingMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingCode, setMeetingCode] = useState('');
  const [copied, setCopied] = useState(false);

  const { user } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const navigate = useNavigate();

  useEffect(() => {
    fetchMeetings();
  }, [user]);

  const fetchMeetings = async () => {
    if (!user) return;

    try {
      const now = new Date().toISOString();

      const { data: recent } = await supabase
        .from('meetings')
        .select('*')
        .or(`host_id.eq.${user.id},meeting_participants.user_id.eq.${user.id}`)
        .eq('ended_at', null)
        .order('created_at', { ascending: false })
        .limit(4);

      const { data: upcoming } = await supabase
        .from('meetings')
        .select('*')
        .eq('host_id', user.id)
        .gt('scheduled_at', now)
        .order('scheduled_at', { ascending: true })
        .limit(4);

      setRecentMeetings(recent || []);
      setUpcomingMeetings(upcoming || []);
    } catch (error) {
      console.error('Error fetching meetings:', error);
    } finally {
      setLoading(false);
    }
  };

  const createMeeting = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('meetings')
        .insert({
          title: meetingTitle || 'Untitled Meeting',
          host_id: user.id,
          settings: { allowChat: true, allowWhiteboard: true }
        })
        .select()
        .single();

      if (error) throw error;

      addNotification('success', 'Meeting created!');
      setCreateModalOpen(false);
      setMeetingTitle('');
      navigate(`/meeting/${data.id}`);
    } catch (error) {
      addNotification('error', 'Failed to create meeting');
    }
  };

  const joinMeeting = async () => {
    if (!meetingCode.trim()) {
      addNotification('error', 'Please enter a meeting code');
      return;
    }

    try {
      const { data: meeting, error } = await supabase
        .from('meetings')
        .select('*')
        .eq('meeting_code', meetingCode.toUpperCase())
        .is('ended_at', null)
        .single();

      if (error || !meeting) {
        addNotification('error', 'Meeting not found');
        return;
      }

      navigate(`/meeting/${meeting.id}`);
    } catch (error) {
      addNotification('error', 'Failed to join meeting');
    }
  };

  const copyMeetingCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    addNotification('success', 'Meeting code copied!');
  };

  const StatCard = ({ icon: Icon, label, value, color }: { icon: React.ElementType; label: string; value: string | number; color: string }) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-6 flex items-center gap-4"
    >
      <div className={`p-3 rounded-xl ${color}`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-secondary-900 dark:text-white">{value}</p>
        <p className="text-sm text-secondary-500 dark:text-secondary-400">{label}</p>
      </div>
    </motion.div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <motion.h1
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl font-bold text-secondary-900 dark:text-white"
          >
            Welcome back, {user?.display_name?.split(' ')[0] || 'User'}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-secondary-500 dark:text-secondary-400 mt-1"
          >
            Here's what's happening today
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex gap-3"
        >
          <button onClick={() => setJoinModalOpen(true)} className="btn-secondary flex items-center gap-2">
            <Users className="w-5 h-5" />
            <span className="hidden sm:inline">Join</span>
          </button>
          <button onClick={() => setCreateModalOpen(true)} className="btn-primary flex items-center gap-2">
            <Plus className="w-5 h-5" />
            <span>New Meeting</span>
          </button>
        </motion.div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Video} label="Active Meetings" value={recentMeetings.length} color="bg-primary-500" />
        <StatCard icon={Calendar} label="Scheduled" value={upcomingMeetings.length} color="bg-accent-500" />
        <StatCard icon={Users} label="Team Members" value={12} color="bg-warning-500" />
        <StatCard icon={FileText} label="Shared Files" value={8} color="bg-success-500" />
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="lg:col-span-1 space-y-4"
        >
          <h2 className="text-lg font-semibold text-secondary-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-warning-500" />
            Quick Actions
          </h2>

          <div className="space-y-3">
            <button
              onClick={() => setCreateModalOpen(true)}
              className="w-full glass-card p-4 flex items-center gap-4 hover:bg-white/90 dark:hover:bg-secondary-800/90 transition-all group"
            >
              <div className="p-3 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 group-hover:scale-110 transition-transform">
                <Video className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1 text-left">
                <p className="font-medium text-secondary-900 dark:text-white">Start Instant Meeting</p>
                <p className="text-sm text-secondary-500">Begin a meeting right now</p>
              </div>
              <ChevronRight className="w-5 h-5 text-secondary-400 group-hover:text-primary-500 transition-colors" />
            </button>

            <button
              onClick={() => setJoinModalOpen(true)}
              className="w-full glass-card p-4 flex items-center gap-4 hover:bg-white/90 dark:hover:bg-secondary-800/90 transition-all group"
            >
              <div className="p-3 rounded-xl bg-gradient-to-br from-accent-500 to-accent-600 group-hover:scale-110 transition-transform">
                <Users className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1 text-left">
                <p className="font-medium text-secondary-900 dark:text-white">Join a Meeting</p>
                <p className="text-sm text-secondary-500">Enter a meeting code</p>
              </div>
              <ChevronRight className="w-5 h-5 text-secondary-400 group-hover:text-accent-500 transition-colors" />
            </button>

            <button
              onClick={() => navigate('/whiteboard')}
              className="w-full glass-card p-4 flex items-center gap-4 hover:bg-white/90 dark:hover:bg-secondary-800/90 transition-all group"
            >
              <div className="p-3 rounded-xl bg-gradient-to-br from-warning-500 to-warning-600 group-hover:scale-110 transition-transform">
                <PenSquare className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1 text-left">
                <p className="font-medium text-secondary-900 dark:text-white">Open Whiteboard</p>
                <p className="text-sm text-secondary-500">Collaborative drawing</p>
              </div>
              <ChevronRight className="w-5 h-5 text-secondary-400 group-hover:text-warning-500 transition-colors" />
            </button>
          </div>
        </motion.div>

        {/* Recent/Active Meetings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="lg:col-span-2"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900 dark:text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary-500" />
              Recent Meetings
            </h2>
            <button
              onClick={() => navigate('/meetings')}
              className="text-sm text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1"
            >
              View all
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {loading ? (
            <div className="glass-card p-8 flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : recentMeetings.length === 0 ? (
            <div className="glass-card p-8 text-center">
              <VideoOff className="w-12 h-12 text-secondary-400 mx-auto mb-4" />
              <p className="text-secondary-500 dark:text-secondary-400">No recent meetings</p>
              <p className="text-sm text-secondary-400 dark:text-secondary-500 mt-1">
                Start a new meeting to get started
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentMeetings.map((meeting, index) => (
                <motion.div
                  key={meeting.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="glass-card p-4 flex items-center gap-4 hover:bg-white/90 dark:hover:bg-secondary-800/90 transition-all group cursor-pointer"
                  onClick={() => navigate(`/meeting/${meeting.id}`)}
                >
                  <div className="p-3 rounded-xl bg-primary-100 dark:bg-primary-900/30">
                    <Video className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-secondary-900 dark:text-white truncate">
                      {meeting.title}
                    </p>
                    <p className="text-sm text-secondary-500 dark:text-secondary-400">
                      {format(new Date(meeting.created_at), 'MMM d, h:mm a')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 text-xs font-medium bg-success-100 dark:bg-success-900/30 text-success-700 dark:text-success-400 rounded-full">
                      Active
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        copyMeetingCode(meeting.meeting_code);
                      }}
                      className="p-2 rounded-lg hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors"
                    >
                      {copied ? <Check className="w-4 h-4 text-success-500" /> : <Copy className="w-4 h-4 text-secondary-400" />}
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>

      {/* Scheduled Meetings */}
      {upcomingMeetings.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-accent-500" />
              Upcoming Meetings
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {upcomingMeetings.map((meeting, index) => (
              <motion.div
                key={meeting.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.1 }}
                className="glass-card p-4 hover:bg-white/90 dark:hover:bg-secondary-800/90 transition-all cursor-pointer"
                onClick={() => navigate(`/meeting/${meeting.id}`)}
              >
                <p className="font-medium text-secondary-900 dark:text-white truncate">{meeting.title}</p>
                <p className="text-sm text-secondary-500 dark:text-secondary-400 mt-1">
                  {meeting.scheduled_at && format(new Date(meeting.scheduled_at), 'MMM d, h:mm a')}
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <span className="px-2 py-1 text-xs font-medium bg-accent-100 dark:bg-accent-900/30 text-accent-700 dark:text-accent-400 rounded-full">
                    Scheduled
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Join Modal */}
      {joinModalOpen && (
        <div className="modal-overlay" onClick={() => setJoinModalOpen(false)}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="modal-content p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-bold text-secondary-900 dark:text-white mb-4">Join a Meeting</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 dark:text-secondary-300 mb-1">
                  Meeting Code
                </label>
                <input
                  type="text"
                  value={meetingCode}
                  onChange={(e) => setMeetingCode(e.target.value.toUpperCase())}
                  className="input-field uppercase tracking-widest font-mono"
                  placeholder="ABC-123-XYZ"
                  maxLength={11}
                />
              </div>
              <div className="flex gap-3">
                <button onClick={() => setJoinModalOpen(false)} className="btn-secondary flex-1">
                  Cancel
                </button>
                <button onClick={joinMeeting} className="btn-primary flex-1">
                  Join Meeting
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Create Modal */}
      {createModalOpen && (
        <div className="modal-overlay" onClick={() => setCreateModalOpen(false)}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="modal-content p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-bold text-secondary-900 dark:text-white mb-4">Create a Meeting</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 dark:text-secondary-300 mb-1">
                  Meeting Title (Optional)
                </label>
                <input
                  type="text"
                  value={meetingTitle}
                  onChange={(e) => setMeetingTitle(e.target.value)}
                  className="input-field"
                  placeholder="Team Standup"
                />
              </div>
              <div className="flex gap-3">
                <button onClick={() => setCreateModalOpen(false)} className="btn-secondary flex-1">
                  Cancel
                </button>
                <button onClick={createMeeting} className="btn-primary flex-1">
                  Create Meeting
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
