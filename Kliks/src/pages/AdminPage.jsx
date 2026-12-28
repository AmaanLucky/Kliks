import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { logout } from '../api/images';
import Dashboard from './admin/Dashboard';
import LoginPanel from './admin/LoginPanel';
import { useUploadQueue } from './admin/useUploadQueue';

const TOKEN_KEY = 'kliks_admin_token';

export default function AdminPage() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [loginMessage, setLoginMessage] = useState(null);
  const queue = useUploadQueue();

  const leave = useCallback((message) => {
    localStorage.removeItem(TOKEN_KEY);
    setLoginMessage(message);
    setToken(null);
  }, []);

  const endSession = useCallback(
    (reason = '') =>
      leave({
        tone: 'error',
        text: reason.toLowerCase().includes('password changed')
          ? 'The password was changed. Log in with the new password.'
          : 'Your session has ended. Log in again to continue.',
      }),
    [leave],
  );

  useEffect(() => {
    const onPasswordChanged = (e) => endSession(e.detail);
    window.addEventListener('auth:password-changed', onPasswordChanged);
    return () => window.removeEventListener('auth:password-changed', onPasswordChanged);
  }, [endSession]);

  const handleLogin = (newToken) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setLoginMessage(null);
    setToken(newToken);
  };

  const handleLogout = () => {
    logout(token);
    queue.clear();
    leave({ tone: 'success', text: 'You are logged out.' });
  };

  return (
    <>
      <Helmet>
        <title>Admin | Kliks</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      {token ? (
        <Dashboard token={token} queue={queue} onLogout={handleLogout} onSessionEnd={endSession} />
      ) : (
        <LoginPanel initialMessage={loginMessage} onLogin={handleLogin} />
      )}
    </>
  );
}
