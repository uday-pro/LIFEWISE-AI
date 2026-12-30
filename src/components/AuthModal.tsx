import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Cloud, LogOut, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { SUPABASE_CONFIG_HINT, supabase } from '../lib/supabase';
import { ConfigNoticeBanner } from './ConfigNoticeBanner';

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, user, isSupabaseConfigured, signOut, t } = useApp();
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setFeedback(null);

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setFeedback({ type: 'ok', text: 'Signed in! Your LIFEWISE cloud sync is now active.' });
      } else if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        });
        if (error) throw error;
        setFeedback({
          type: 'ok',
          text: 'Account created! Check your email to confirm if email confirmation is enabled.',
        });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
        setFeedback({ type: 'ok', text: 'Password reset link sent to your email.' });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Authentication request failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAuthModalOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            role="dialog"
            aria-modal="true"
            aria-label={t('auth.title')}
            className="relative z-10 lw-glass-dark w-full max-w-md rounded-3xl p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Cloud className="w-5 h-5 text-cyan-300" />
                  <span>{t('auth.title')}</span>
                </h2>
                <p className="text-xs text-white/65 mt-1">{t('auth.subtitle')}</p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label={t('common.close')}
                className="p-1.5 rounded-xl text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!isSupabaseConfigured ? (
              <div className="space-y-4">
                <ConfigNoticeBanner title={t('auth.localMode')} message={SUPABASE_CONFIG_HINT} />
                <div className="rounded-2xl bg-white/5 border border-white/10 p-4 text-xs text-white/75 space-y-1.5">
                  <p className="font-semibold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-300" />
                    Included in this project:
                  </p>
                  <p>• Complete 10-table PostgreSQL schema in <code>supabase/schema.sql</code></p>
                  <p>• Strict Row Level Security (RLS) on every private table</p>
                  <p>• Private <code>user-files</code> Storage bucket policies</p>
                  <p>• Edge Functions for secure AI &amp; live news calls</p>
                </div>
              </div>
            ) : user ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-emerald-500/12 border border-emerald-400/35 p-4 flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-300 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white">{t('auth.synced')}</p>
                    <p className="text-xs text-emerald-100/80 truncate">{user.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    setAuthModalOpen(false);
                  }}
                  className="w-full rounded-xl py-2.5 px-4 bg-white/10 hover:bg-white/18 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('auth.logout')}</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="flex rounded-xl bg-white/8 p-1 gap-1">
                  {(['login', 'signup', 'reset'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMode(m);
                        setFeedback(null);
                      }}
                      className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                        mode === m ? 'bg-white/20 text-white' : 'text-white/65 hover:text-white'
                      }`}
                    >
                      {m === 'login' ? t('auth.login') : m === 'signup' ? t('auth.signup') : 'Reset'}
                    </button>
                  ))}
                </div>

                {mode === 'signup' && (
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t('auth.name')}
                    className="w-full rounded-xl bg-white/8 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-cyan-300/60 focus:outline-none"
                  />
                )}
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('auth.email')}
                  className="w-full rounded-xl bg-white/8 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-cyan-300/60 focus:outline-none"
                />
                {mode !== 'reset' && (
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('auth.password')}
                    className="w-full rounded-xl bg-white/8 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-cyan-300/60 focus:outline-none"
                  />
                )}

                {feedback && (
                  <p
                    className={`rounded-xl px-3 py-2 text-xs ${
                      feedback.type === 'ok'
                        ? 'bg-emerald-500/15 text-emerald-100 border border-emerald-400/30'
                        : 'bg-rose-500/15 text-rose-100 border border-rose-400/30'
                    }`}
                  >
                    {feedback.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl py-2.5 px-4 bg-gradient-to-r from-cyan-400 to-teal-400 text-[#052024] font-bold text-sm cursor-pointer disabled:opacity-50"
                >
                  {busy
                    ? 'Please wait...'
                    : mode === 'login'
                    ? t('auth.login')
                    : mode === 'signup'
                    ? t('auth.signup')
                    : t('auth.reset')}
                </button>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
