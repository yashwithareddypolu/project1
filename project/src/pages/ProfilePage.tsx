import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  User,
  Mail,
  Camera,
  Save,
  Loader2,
  Moon,
  Sun,
  Monitor
} from 'lucide-react';
import { useAuthStore, useThemeStore, useNotificationStore } from '@/store';
import { supabase } from '@/lib/supabase';

const themes = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
] as const;

export function ProfilePage() {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const { user, updateProfile } = useAuthStore();
  const { theme, setTheme } = useThemeStore();
  const { addNotification } = useNotificationStore();

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name || '');
      setEmail(user.email || '');
    }
  }, [user]);

  const handleSave = async () => {
    if (!displayName.trim()) {
      addNotification('error', 'Display name is required');
      return;
    }

    setLoading(true);
    const { error } = await updateProfile({ display_name: displayName });
    setLoading(false);

    if (error) {
      addNotification('error', 'Failed to update profile');
    } else {
      addNotification('success', 'Profile updated successfully');
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    const fileExt = file.name.split('.').pop();
    const fileName = `${user.id}/avatar.${fileExt}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName);

      await updateProfile({ avatar_url: publicUrl });
      addNotification('success', 'Avatar updated');
    } catch {
      addNotification('error', 'Failed to upload avatar');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-3xl font-bold text-secondary-900 dark:text-white">Profile</h1>
        <p className="text-secondary-500 dark:text-secondary-400 mt-1">
          Manage your account settings
        </p>
      </motion.div>

      <div className="space-y-6">
        {/* Avatar Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass-card p-6"
        >
          <h2 className="text-lg font-semibold text-secondary-900 dark:text-white mb-4">
            Profile Picture
          </h2>

          <div className="flex items-center gap-6">
            <div className="relative group">
              <img
                src={user?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.id}`}
                alt={user?.display_name || 'User'}
                className="w-24 h-24 rounded-full bg-secondary-200 dark:bg-secondary-700"
              />
              <label className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                <Camera className="w-6 h-6 text-white" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <p className="text-secondary-900 dark:text-white font-medium">
                {user?.display_name}
              </p>
              <p className="text-sm text-secondary-500 dark:text-secondary-400">
                {user?.email}
              </p>
              <label className="inline-flex items-center gap-2 mt-3 px-4 py-2 bg-secondary-100 dark:bg-secondary-800 rounded-lg text-sm font-medium text-secondary-700 dark:text-secondary-300 hover:bg-secondary-200 dark:hover:bg-secondary-700 cursor-pointer transition-colors">
                <Camera className="w-4 h-4" />
                Change photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </motion.div>

        {/* Personal Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass-card p-6"
        >
          <h2 className="text-lg font-semibold text-secondary-900 dark:text-white mb-4">
            Personal Information
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-secondary-700 dark:text-secondary-300 mb-1">
                Display Name
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="input-field pl-11"
                  placeholder="John Doe"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-secondary-700 dark:text-secondary-300 mb-1">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
                <input
                  type="email"
                  value={email}
                  disabled
                  className="input-field pl-11 bg-secondary-100/50 dark:bg-secondary-800/50 cursor-not-allowed"
                />
              </div>
              <p className="text-xs text-secondary-500 mt-1">
                Email cannot be changed
              </p>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={loading}
            className="btn-primary mt-6 flex items-center gap-2"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            Save Changes
          </button>
        </motion.div>

        {/* Theme Selection */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass-card p-6"
        >
          <h2 className="text-lg font-semibold text-secondary-900 dark:text-white mb-4">
            Appearance
          </h2>

          <div className="grid grid-cols-3 gap-4">
            {themes.map((t) => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                className={`p-4 rounded-xl border-2 transition-all ${
                  theme === t.id
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                    : 'border-secondary-200 dark:border-secondary-700 hover:border-secondary-300 dark:hover:border-secondary-600'
                }`}
              >
                <t.icon className={`w-8 h-8 mx-auto ${theme === t.id ? 'text-primary-500' : 'text-secondary-400'}`} />
                <p className={`mt-2 font-medium ${theme === t.id ? 'text-primary-600 dark:text-primary-400' : 'text-secondary-600 dark:text-secondary-400'}`}>
                  {t.label}
                </p>
              </button>
            ))}
          </div>
        </motion.div>

        {/* Status */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="glass-card p-6"
        >
          <h2 className="text-lg font-semibold text-secondary-900 dark:text-white mb-4">
            Account Status
          </h2>

          <div className="flex items-center gap-4 p-4 bg-success-50 dark:bg-success-900/20 rounded-xl">
            <div className="w-3 h-3 bg-success-500 rounded-full" />
            <div>
              <p className="font-medium text-success-700 dark:text-success-400">Active</p>
              <p className="text-sm text-success-600 dark:text-success-500">
                Your account is in good standing
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
