import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle,
  AlertCircle,
  Info,
  XCircle,
  UserPlus,
  UserMinus,
  FileUp,
  Video,
  VideoOff
} from 'lucide-react';
import { useNotificationStore } from '@/store';

const iconMap: Record<string, React.ElementType> = {
  success: CheckCircle,
  error: XCircle,
  info: Info,
  warning: AlertCircle,
  user_joined: UserPlus,
  user_left: UserMinus,
  file_uploaded: FileUp,
  meeting_started: Video,
  meeting_ended: VideoOff,
};

const colorMap: Record<string, string> = {
  success: 'bg-success-500',
  error: 'bg-error-500',
  info: 'bg-primary-500',
  warning: 'bg-warning-500',
  user_joined: 'bg-success-500',
  user_left: 'bg-secondary-500',
  file_uploaded: 'bg-accent-500',
  meeting_started: 'bg-primary-500',
  meeting_ended: 'bg-secondary-500',
};

export function Notifications() {
  const { notifications, removeNotification } = useNotificationStore();

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
      <AnimatePresence>
        {notifications.map((notification) => {
          const Icon = iconMap[notification.type] || Info;
          const bgColor = colorMap[notification.type] || 'bg-primary-500';

          return (
            <motion.div
              key={notification.id}
              initial={{ opacity: 0, x: 100, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 100, scale: 0.9 }}
              className="glass-card p-4 flex items-start gap-3 shadow-lg"
            >
              <div className={`p-2 rounded-lg ${bgColor}`}>
                <Icon className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-secondary-900 dark:text-white">
                  {notification.message}
                </p>
              </div>
              <button
                onClick={() => removeNotification(notification.id)}
                className="text-secondary-400 hover:text-secondary-600 dark:hover:text-secondary-200 transition-colors"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
