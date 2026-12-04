import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GlassCard } from '../../components/ui/GlassCard.jsx';
import { SEO } from '../../components/SEO.jsx';
import { getAdminPath } from '../../utils/i18nRouting.js';
import { getAccent } from '../../utils/themeTokens.js';

export const AdminLoginPage = ({ theme }) => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [mfaRequired, setMfaRequired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.code === 'MFA_REQUIRED') setMfaRequired(true);
      if (!res.ok) throw new Error(data.error || 'Login failed');
      navigate(getAdminPath(window.location.pathname), { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const gradientClass = getAccent(theme).gradientBtn;

  return (
    <section lang="en" className="min-h-screen flex items-center justify-center py-20 px-4 bg-gray-950">
      <SEO title="Admin Login — Parjad Minooei" description="Private admin area." noindex canonicalPath="/admin/login" englishOnly />
      <div className="container mx-auto max-w-md w-full">
        <GlassCard className="p-8" theme={theme}>
          <h1 className="text-3xl font-bold text-white mb-6 text-center">Admin Login</h1>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="admin-username" className="block text-sm text-gray-300 mb-2">Username</label>
              <input id="admin-username" name="username" autoComplete="username" value={form.username} onChange={handleChange}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-white/40 focus:bg-white/10 transition-all duration-300"
                required />
            </div>
            <div>
              <label htmlFor="admin-password" className="block text-sm text-gray-300 mb-2">Password</label>
              <input id="admin-password" type="password" name="password" autoComplete="current-password" value={form.password} onChange={handleChange}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-white/40 focus:bg-white/10 transition-all duration-300"
                placeholder="••••••••" required />
            </div>
            {mfaRequired && <div>
              <label htmlFor="admin-otp" className="block text-sm text-gray-300 mb-2">Authenticator code</label>
              <input id="admin-otp" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
                value={form.otp || ''} onChange={handleChange} required
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:border-white/40" />
            </div>}
            {error && <div role="alert" className="text-red-300 text-sm">{error}</div>}
            <button type="submit" disabled={loading}
              className={`w-full py-3 rounded-lg font-semibold text-white ${gradientClass} disabled:opacity-50`}>
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        </GlassCard>
      </div>
    </section>
  );
};

export default AdminLoginPage;
