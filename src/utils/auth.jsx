import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAdminLoginPath } from './i18nRouting.js';

const clearLegacyAuthToken = () => {
  try { localStorage.removeItem('authToken'); } catch {}
};

export const RequireAuth = ({ children }) => {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    clearLegacyAuthToken();
    const controller = new AbortController();
    const loginPath = getAdminLoginPath(window.location.pathname);
    fetch('/api/auth/me', { cache: 'no-store', signal: controller.signal })
      .then((res) => {
        if (res.ok) setChecking(false);
        else if (res.status === 401) navigate(loginPath, { replace: true });
        else setError('Authentication temporarily unavailable. Refresh to retry.');
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Authentication temporarily unavailable. Refresh to retry.');
      });
    return () => controller.abort();
  }, [navigate]);

  if (checking) {
    return (
      <section className="min-h-screen flex items-center justify-center py-20 px-4 bg-gray-950">
        <div role="status" className="text-gray-300">{error || 'Checking authentication…'}</div>
      </section>
    );
  }
  return children;
};
