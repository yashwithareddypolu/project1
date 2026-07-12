import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useAuthStore, useThemeStore } from '@/store';
import { AuthPage } from '@/pages/AuthPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { MeetingPage } from '@/pages/MeetingPage';
import { WhiteboardPage } from '@/pages/WhiteboardPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SharedFilesPage } from '@/pages/SharedFilesPage';
import { MeetingsPage } from '@/pages/MeetingsPage';
import { Layout } from '@/components/Layout';
import { Notifications } from '@/components/Notifications';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, initialized } = useAuthStore();

  if (!initialized || loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return <>{children}</>;
}

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-secondary-50 via-primary-50/30 to-accent-50/30 dark:from-secondary-950 dark:via-secondary-900 dark:to-secondary-950">
      <div className="flex flex-col items-center gap-6">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-primary-200 dark:border-primary-800 rounded-full animate-spin-slow" />
          <div className="absolute inset-2 border-4 border-t-primary-500 border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin" />
        </div>
        <div className="text-center">
          <h2 className="text-xl font-bold gradient-text">NexusMeet</h2>
          <p className="text-secondary-500 dark:text-secondary-400 text-sm mt-1">Loading...</p>
        </div>
      </div>
    </div>
  );
}

function App() {
  const { initialize } = useAuthStore();
  const { theme, setTheme } = useThemeStore();

  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    const stored = localStorage.getItem('theme-storage');
    if (stored) {
      try {
        const { state } = JSON.parse(stored);
        if (state?.theme) {
          setTheme(state.theme);
        }
      } catch {
        setTheme('system');
      }
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (theme === 'system') {
        setTheme('system');
      }
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return (
    <>
      <AnimatePresence mode="wait">
        <Routes>
          <Route path="/auth" element={<AuthPage />} />
          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <Layout>
                  <Routes>
                    <Route path="/" element={<DashboardPage />} />
                    <Route path="/meetings" element={<MeetingsPage />} />
                    <Route path="/meeting/:meetingId" element={<MeetingPage />} />
                    <Route path="/whiteboard" element={<WhiteboardPage />} />
                    <Route path="/files" element={<SharedFilesPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                  </Routes>
                </Layout>
              </ProtectedRoute>
            }
          />
        </Routes>
      </AnimatePresence>
      <Notifications />
    </>
  );
}

export default App;
