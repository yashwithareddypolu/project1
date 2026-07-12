import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Video,
  Plus,
  Calendar,
  Clock,
  Search,
  Users,
  ChevronRight,
  Copy,
  Check,
  Loader2
} from 'lucide-react';
import { supabase, Meeting } from '@/lib/supabase';
import { useAuthStore, useNotificationStore } from '@/store';
import { format, isPast, isFuture } from 'date-fns';

export function MeetingsPage() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState<string | null>(null);

  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { addNotification } = useNotificationStore();

  useEffect(() => {
    fetchMeetings();
  }, [user]);

  const fetchMeetings = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('meetings')
        .select('*')
        .or(`host_id.eq.${user.id}`)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setMeetings(data || []);
    } catch (error) {
      addNotification('error', 'Failed to load meetings');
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
          title: 'New Meeting',
          host_id: user.id
        })
        .select()
        .single();

      if (error) throw error;

      addNotification('success', 'Meeting created');
      navigate(`/meeting/${data.id}`);
    } catch {
      addNotification('error', 'Failed to create meeting');
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
    addNotification('success', 'Meeting code copied');
  };

  const filteredMeetings = meetings.filter(
    (meeting) =>
      meeting.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      meeting.meeting_code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeMeetings = filteredMeetings.filter((m) => !m.ended_at && !m.scheduled_at);
  const scheduledMeetings = filteredMeetings.filter((m) => m.scheduled_at && isFuture(new Date(m.scheduled_at)));
  const pastMeetings = filteredMeetings.filter(
    (m) => m.ended_at || (m.scheduled_at && isPast(new Date(m.scheduled_at)))
  );

  const MeetingCard = ({ meeting }: { meeting: Meeting }) => {
    const isActive = !meeting.ended_at && !meeting.scheduled_at;
    const isScheduled = meeting.scheduled_at && isFuture(new Date(meeting.scheduled_at));

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ scale: 1.02 }}
        onClick={() => navigate(`/meeting/${meeting.id}`)}
        className="glass-card p-5 cursor-pointer hover:bg-white/90 dark:hover:bg-secondary-800/90 transition-all group"
      >
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${
              isActive
                ? 'bg-success-100 dark:bg-success-900/30'
                : isScheduled
                  ? 'bg-primary-100 dark:bg-primary-900/30'
                  : 'bg-secondary-100 dark:bg-secondary-800'
            }`}>
              <Video className={`w-5 h-5 ${
                isActive
                  ? 'text-success-600 dark:text-success-400'
                  : isScheduled
                    ? 'text-primary-600 dark:text-primary-400'
                    : 'text-secondary-600 dark:text-secondary-400'
              }`} />
            </div>
            <div>
              <h3 className="font-semibold text-secondary-900 dark:text-white">
                {meeting.title}
              </h3>
              <div className="flex items-center gap-2 text-sm text-secondary-500 dark:text-secondary-400">
                <span className="font-mono">{meeting.meeting_code}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={(e) => {
                e.stopPropagation();
                copyCode(meeting.meeting_code);
              }}
              className="p-2 rounded-lg hover:bg-secondary-100 dark:hover:bg-secondary-700"
            >
              {copied === meeting.meeting_code ? (
                <Check className="w-4 h-4 text-success-500" />
              ) : (
                <Copy className="w-4 h-4 text-secondary-400" />
              )}
            </button>
            <ChevronRight className="w-5 h-5 text-secondary-400" />
          </div>
        </div>

        <div className="flex items-center gap-4 text-sm text-secondary-500 dark:text-secondary-400">
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
            isActive
              ? 'bg-success-100 dark:bg-success-900/30 text-success-700 dark:text-success-400'
              : isScheduled
                ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400'
                : 'bg-secondary-100 dark:bg-secondary-800 text-secondary-600 dark:text-secondary-400'
          }`}>
            {isActive ? 'Active' : isScheduled ? 'Scheduled' : 'Ended'}
          </span>

          {meeting.scheduled_at && (
            <div className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              <span>{format(new Date(meeting.scheduled_at), 'MMM d, h:mm a')}</span>
            </div>
          )}

          {!meeting.scheduled_at && meeting.started_at && (
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              <span>{format(new Date(meeting.started_at), 'MMM d, h:mm a')}</span>
            </div>
          )}
        </div>
      </motion.div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-secondary-900 dark:text-white">Meetings</h1>
          <p className="text-secondary-500 dark:text-secondary-400 mt-1">
            View and manage your meetings
          </p>
        </div>

        <button onClick={createMeeting} className="btn-primary flex items-center gap-2">
          <Plus className="w-5 h-5" />
          New Meeting
        </button>
      </motion.div>

      {/* Search */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="glass-card p-4"
      >
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search meetings..."
            className="w-full pl-11 pr-4 py-2 bg-secondary-100 dark:bg-secondary-800 rounded-lg text-secondary-900 dark:text-white placeholder:text-secondary-400 focus:ring-2 focus:ring-primary-500 outline-none"
          />
        </div>
      </motion.div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Active Meetings */}
          {activeMeetings.length > 0 && (
            <motion.section
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              <h2 className="text-lg font-semibold text-secondary-900 dark:text-white mb-4 flex items-center gap-2">
                <div className="w-2 h-2 bg-success-500 rounded-full animate-pulse" />
                Active Meetings
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {activeMeetings.map((meeting) => (
                  <MeetingCard key={meeting.id} meeting={meeting} />
                ))}
              </div>
            </motion.section>
          )}

          {/* Scheduled Meetings */}
          {scheduledMeetings.length > 0 && (
            <motion.section
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              <h2 className="text-lg font-semibold text-secondary-900 dark:text-white mb-4 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary-500" />
                Scheduled Meetings
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {scheduledMeetings.map((meeting) => (
                  <MeetingCard key={meeting.id} meeting={meeting} />
                ))}
              </div>
            </motion.section>
          )}

          {/* Past Meetings */}
          {pastMeetings.length > 0 && (
            <motion.section
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
            >
              <h2 className="text-lg font-semibold text-secondary-900 dark:text-white mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-secondary-400" />
                Past Meetings
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {pastMeetings.slice(0, 6).map((meeting) => (
                  <MeetingCard key={meeting.id} meeting={meeting} />
                ))}
              </div>
            </motion.section>
          )}

          {/* Empty State */}
          {filteredMeetings.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="glass-card p-12 text-center"
            >
              <Video className="w-16 h-16 mx-auto text-secondary-400 mb-4" />
              <p className="text-secondary-600 dark:text-secondary-400">No meetings found</p>
              <p className="text-sm text-secondary-500 mt-1">
                Schedule a meeting or start an instant one
              </p>
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
}
