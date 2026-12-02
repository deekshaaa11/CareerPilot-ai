import { useCallback, useState } from 'react';
import { AuthView } from './components/AuthModal';
import { DashboardWorkspace } from './components/DashboardWorkspace';
import { LandingPage } from './components/LandingPage';
import { ToastStack, type ToastMessage } from './components/Toast';
import type { UserProfile } from './types';

export default function App() {
  const [screen, setScreen] = useState<'landing' | 'auth' | 'workspace'>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  function handleOpenAuth(mode: 'login' | 'register') {
    setAuthMode(mode);
    setScreen('auth');
  }

  function handleAuthenticated(token: string, profile: UserProfile) {
    setAuthToken(token);
    setUser(profile);
    setScreen('workspace');
    notify('success', `Signed in as ${profile.fullName}`);
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setScreen('landing');
    notify('success', 'Signed out of workspace.');
  }

  return (
    <>
      {screen === 'landing' && <LandingPage onOpenAuth={handleOpenAuth} />}

      {screen === 'auth' && (
        <AuthView
          initialMode={authMode}
          onBack={() => setScreen('landing')}
          onAuthenticated={handleAuthenticated}
        />
      )}

      {screen === 'workspace' && authToken && user && (
        <DashboardWorkspace
          token={authToken}
          user={user}
          onUserUpdated={setUser}
          onLogout={handleLogout}
          onNotify={notify}
        />
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
