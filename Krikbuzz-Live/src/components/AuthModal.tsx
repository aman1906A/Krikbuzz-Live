import React, { useEffect, useState } from 'react';
import { X, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    authModalMode,
    closeAuthModal,
    login,
    signup,
    claimAdmin,
    hasAdmin,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'signup' | 'admin'>(authModalMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode(authModalMode);
    setError(null);
  }, [authModalMode, isAuthModalOpen]);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else if (mode === 'signup') {
        await signup(name, email, password);
      } else {
        await claimAdmin(name, email, password);
      }
      setName('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="w-full max-w-md rounded-2xl bg-[#151F30] border border-white/[0.1] p-6 sm:p-8 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2 id="auth-modal-title" className="font-display text-2xl font-bold text-white">
              {mode === 'login'
                ? 'Welcome back'
                : mode === 'signup'
                  ? 'Join Krikbuzz Live'
                  : 'First-run Admin Setup'}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {mode === 'login'
                ? 'Sign in to predict overs, chat live, and climb the ranks.'
                : mode === 'signup'
                  ? 'Create your free fan account in seconds.'
                  : 'No admin exists yet. Claim the match admin account once.'}
            </p>
          </div>
          <button
            onClick={closeAuthModal}
            aria-label="Close modal"
            className="p-2 -mr-2 -mt-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B1220] mb-6">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'login' ? 'bg-[#151F30] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('signup'); setError(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'signup' ? 'bg-[#151F30] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign Up
          </button>
          {!hasAdmin && (
            <button
              type="button"
              onClick={() => { setMode('admin'); setError(null); }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1 ${
                mode === 'admin' ? 'bg-[#151F30] text-[#00E676]' : 'text-slate-400 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode !== 'login' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Cricket Fan"
                className="w-full px-4 py-2.5 rounded-xl bg-[#0B1220] border border-white/[0.1] text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-[#00E676]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300 mb-1.5">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fan@example.com"
              className="w-full px-4 py-2.5 rounded-xl bg-[#0B1220] border border-white/[0.1] text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-[#00E676]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300 mb-1.5">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'login' ? 1 : 6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'login' ? 'Enter password' : 'At least 6 characters'}
              className="w-full px-4 py-2.5 rounded-xl bg-[#0B1220] border border-white/[0.1] text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-[#00E676]"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-[#00E676] text-[#0B1220] text-sm font-semibold hover:bg-[#00C864] disabled:opacity-60 transition-colors"
          >
            {submitting
              ? 'Please wait…'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Fan Account'
                  : 'Create Admin Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
