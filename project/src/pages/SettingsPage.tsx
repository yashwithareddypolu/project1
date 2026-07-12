import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Mic,
  Video,
  Volume2,
  Bell,
  Globe,
  Shield,
  Info,
  ExternalLink
} from 'lucide-react';
import { useNotificationStore } from '@/store';

export function SettingsPage() {
  const [devices, setDevices] = useState<{
    audioInput: MediaDeviceInfo[];
    audioOutput: MediaDeviceInfo[];
    videoInput: MediaDeviceInfo[];
  }>({
    audioInput: [],
    audioOutput: [],
    videoInput: []
  });

  const [selectedDevices, setSelectedDevices] = useState({
    audioInput: '',
    audioOutput: '',
    videoInput: ''
  });

  const [notifications, setNotifications] = useState(true);
  const [language, setLanguage] = useState('en');

  const { addNotification } = useNotificationStore();

  useEffect(() => {
    const getDevices = async () => {
      try {
        const deviceList = await navigator.mediaDevices.enumerateDevices();
        setDevices({
          audioInput: deviceList.filter(d => d.kind === 'audioinput'),
          audioOutput: deviceList.filter(d => d.kind === 'audiooutput'),
          videoInput: deviceList.filter(d => d.kind === 'videoinput')
        });

        // Set default devices
        if (deviceList.length > 0) {
          setSelectedDevices({
            audioInput: deviceList.find(d => d.kind === 'audioinput')?.deviceId || '',
            audioOutput: deviceList.find(d => d.kind === 'audiooutput')?.deviceId || '',
            videoInput: deviceList.find(d => d.kind === 'videoinput')?.deviceId || ''
          });
        }
      } catch (err) {
        console.error('Failed to enumerate devices:', err);
      }
    };

    getDevices();
  }, []);

  const handleExportSettings = () => {
    const settings = {
      devices: selectedDevices,
      notifications,
      language
    };
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nexusmeet-settings.json';
    a.click();
    URL.revokeObjectURL(url);
    addNotification('success', 'Settings exported');
  };

  const settingsSections = [
    {
      title: 'Media Devices',
      icon: Mic,
      items: [
        {
          label: 'Microphone',
          description: 'Select your input microphone',
          type: 'select',
          value: selectedDevices.audioInput,
          options: devices.audioInput,
          onChange: (v: string) => setSelectedDevices(prev => ({ ...prev, audioInput: v }))
        },
        {
          label: 'Speaker',
          description: 'Select your output speaker',
          type: 'select',
          value: selectedDevices.audioOutput,
          options: devices.audioOutput,
          onChange: (v: string) => setSelectedDevices(prev => ({ ...prev, audioOutput: v }))
        },
        {
          label: 'Camera',
          description: 'Select your video camera',
          type: 'select',
          value: selectedDevices.videoInput,
          options: devices.videoInput,
          onChange: (v: string) => setSelectedDevices(prev => ({ ...prev, videoInput: v }))
        }
      ]
    }
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-3xl font-bold text-secondary-900 dark:text-white">Settings</h1>
        <p className="text-secondary-500 dark:text-secondary-400 mt-1">
          Configure your preferences
        </p>
      </motion.div>

      <div className="space-y-6">
        {/* Media Devices */}
        {settingsSections.map((section, sectionIdx) => (
          <motion.div
            key={section.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: sectionIdx * 0.1 }}
            className="glass-card p-6"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-primary-100 dark:bg-primary-900/30">
                <section.icon className="w-5 h-5 text-primary-600 dark:text-primary-400" />
              </div>
              <h2 className="text-lg font-semibold text-secondary-900 dark:text-white">
                {section.title}
              </h2>
            </div>

            <div className="space-y-4">
              {section.items.map((item) => (
                <div key={item.label} className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-secondary-900 dark:text-white">
                      {item.label}
                    </p>
                    <p className="text-sm text-secondary-500 dark:text-secondary-400">
                      {item.description}
                    </p>
                  </div>
                  <select
                    value={item.value}
                    onChange={(e) => item.onChange(e.target.value)}
                    className="px-4 py-2 bg-secondary-100 dark:bg-secondary-800 rounded-lg text-secondary-900 dark:text-white border-0 focus:ring-2 focus:ring-primary-500"
                  >
                    {item.options.length === 0 ? (
                      <option>No devices found</option>
                    ) : (
                      item.options.map((device) => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || `${device.kind} (${device.deviceId.slice(0, 8)}...)`}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              ))}
            </div>
          </motion.div>
        ))}

        {/* Notifications */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass-card p-6"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-warning-100 dark:bg-warning-900/30">
              <Bell className="w-5 h-5 text-warning-600 dark:text-warning-400" />
            </div>
            <h2 className="text-lg font-semibold text-secondary-900 dark:text-white">
              Notifications
            </h2>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-secondary-900 dark:text-white">
                Enable notifications
              </p>
              <p className="text-sm text-secondary-500 dark:text-secondary-400">
                Receive alerts for messages, meetings, and more
              </p>
            </div>
            <button
              onClick={() => setNotifications(!notifications)}
              className={`relative w-14 h-8 rounded-full transition-colors ${
                notifications ? 'bg-primary-500' : 'bg-secondary-300 dark:bg-secondary-600'
              }`}
            >
              <div
                className={`absolute top-1 w-6 h-6 rounded-full bg-white transition-transform ${
                  notifications ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </motion.div>

        {/* Language */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass-card p-6"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-accent-100 dark:bg-accent-900/30">
              <Globe className="w-5 h-5 text-accent-600 dark:text-accent-400" />
            </div>
            <h2 className="text-lg font-semibold text-secondary-900 dark:text-white">
              Language
            </h2>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-secondary-900 dark:text-white">
                Display language
              </p>
              <p className="text-sm text-secondary-500 dark:text-secondary-400">
                Choose your preferred language
              </p>
            </div>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="px-4 py-2 bg-secondary-100 dark:bg-secondary-800 rounded-lg text-secondary-900 dark:text-white border-0 focus:ring-2 focus:ring-primary-500"
            >
              <option value="en">English</option>
              <option value="es">Spanish</option>
              <option value="fr">French</option>
              <option value="de">German</option>
              <option value="ja">Japanese</option>
              <option value="zh">Chinese</option>
            </select>
          </div>
        </motion.div>

        {/* Security */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="glass-card p-6"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-error-100 dark:bg-error-900/30">
              <Shield className="w-5 h-5 text-error-600 dark:text-error-400" />
            </div>
            <h2 className="text-lg font-semibold text-secondary-900 dark:text-white">
              Privacy & Security
            </h2>
          </div>

          <div className="space-y-4">
            <button className="flex items-center justify-between w-full p-3 rounded-lg hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors">
              <div className="text-left">
                <p className="font-medium text-secondary-900 dark:text-white">
                  Change Password
                </p>
                <p className="text-sm text-secondary-500 dark:text-secondary-400">
                  Update your account password
                </p>
              </div>
              <ExternalLink className="w-5 h-5 text-secondary-400" />
            </button>

            <button className="flex items-center justify-between w-full p-3 rounded-lg hover:bg-secondary-100 dark:hover:bg-secondary-800 transition-colors">
              <div className="text-left">
                <p className="font-medium text-secondary-900 dark:text-white">
                  Two-Factor Authentication
                </p>
                <p className="text-sm text-secondary-500 dark:text-secondary-400">
                  Add an extra layer of security
                </p>
              </div>
              <ExternalLink className="w-5 h-5 text-secondary-400" />
            </button>
          </div>
        </motion.div>

        {/* About */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="glass-card p-6"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-secondary-100 dark:bg-secondary-800">
              <Info className="w-5 h-5 text-secondary-600 dark:text-secondary-400" />
            </div>
            <h2 className="text-lg font-semibold text-secondary-900 dark:text-white">
              About NexusMeet
            </h2>
          </div>

          <div className="space-y-2 text-sm text-secondary-600 dark:text-secondary-400">
            <p>Version 1.0.0</p>
            <p>
              A modern real-time communication platform built with React, TypeScript, and WebRTC.
            </p>
          </div>

          <button
            onClick={handleExportSettings}
            className="btn-secondary mt-4"
          >
            Export Settings
          </button>
        </motion.div>
      </div>
    </div>
  );
}
