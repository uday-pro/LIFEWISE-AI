import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { SUPABASE_CONFIG_HINT, supabase } from '../lib/supabase';
import { ConfigNoticeBanner } from './ConfigNoticeBanner';

const SIGNUP_COOLDOWN_MS = 8000;

function formatAuthError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check your credentials and try again.';
  }
  if (m.includes('email not confirmed')) {
    return 'Your email address is not confirmed in Supabase yet. Turn OFF "Confirm email" in Supabase Dashboard (Authentication → Sign In / Providers → Email) for instant login, or open the verification email link.';
  }
  if (m.includes('already registered') || m.includes('already exists')) {
    return 'An account with this email already exists. Please switch to Sign In.';
  }
  if (m.includes('rate limit') || m.includes('over_email_send_rate_limit')) {
    return 'Too many requests sent recently. Please wait a minute and try again.';
  }
  if (m.includes('password should be at least')) {
    return 'Password must be at least 6 characters long.';
  }
  if (m.includes('invalid email') || m.includes('unable to validate email')) {
    return 'Please enter a valid email address.';
  }
  return raw;
}

function getPasswordStrength(pw: string): { label: string; score: number; color: string } {
  if (!pw) return { label: '', score: 0, color: 'bg-white/10' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { label: 'Weak', score: 1, color: 'bg-rose-400' };
  if (score === 2) return { label: 'Fair', score: 2, color: 'bg-amber-400' };
  if (score === 3) return { label: 'Good', score: 3, color: 'bg-cyan-400' };
  return { label: 'Strong', score: 4, color: 'bg-emerald-400' };
}

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, user, isSupabaseConfigured, signOut, setShowIntro, t } = useApp();
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [awaitingEmail, setAwaitingEmail] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'info' | 'err'; text: string } | null>(null);
  const lastAttemptRef = useRef<number>(0);

  // Surface Supabase auth callback errors (e.g. expired link) in URL hash
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash || '';
    const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
    const errDesc = params.get('error_description');
    if (errDesc) {
      setFeedback({ type: 'err', text: formatAuthError(decodeURIComponent(errDesc.replace(/\+/g, ' '))) });
      setAuthModalOpen(true);
    }
  }, [setAuthModalOpen]);

  const ensureProfile = async (userId: string, userEmail: string, name?: string) => {
    if (!supabase) return;
    try {
      await supabase.from('profiles').upsert(
        {
          id: userId,
          email: userEmail,
          full_name: (name || userEmail.split('@')[0] || 'User').trim(),
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );
    } catch {
      // Non-fatal; DB trigger on auth.users also creates the profile row
    }
  };

  const enterAppAfterAuth = () => {
    window.setTimeout(() => {
      setShowIntro(false);
      setAuthModalOpen(false);
    }, 450);
  };

  const handleResendVerification = async () => {
    if (!supabase) return;
    const targetEmail = (awaitingEmail || email).trim();
    if (!targetEmail) {
      setFeedback({ type: 'err', text: 'Enter your email address first.' });
      return;
    }
    setResending(true);
    setFeedback(null);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: targetEmail,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) throw error;
      setFeedback({
        type: 'ok',
        text: `Verification email sent to ${targetEmail}. Check your inbox and Spam/Junk folder.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatAuthError(err instanceof Error ? err.message : 'Could not resend verification email.'),
      });
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || busy) return;
    setFeedback(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFeedback({ type: 'err', text: 'Please enter a valid email address.' });
      return;
    }

    if (mode === 'signup') {
      const now = Date.now();
      const elapsed = now - lastAttemptRef.current;
      if (elapsed < SIGNUP_COOLDOWN_MS && lastAttemptRef.current > 0) {
        const waitSec = Math.ceil((SIGNUP_COOLDOWN_MS - elapsed) / 1000);
        setFeedback({ type: 'err', text: `Please wait ${waitSec}s before trying to sign up again.` });
        return;
      }
      if (fullName.trim().length < 2) {
        setFeedback({ type: 'err', text: 'Please enter your name (at least 2 characters).' });
        return;
      }
      if (password.length < 6) {
        setFeedback({ type: 'err', text: 'Password must be at least 6 characters long.' });
        return;
      }
      if (password !== confirmPassword) {
        setFeedback({ type: 'err', text: 'Passwords do not match. Please re-enter carefully.' });
        return;
      }
      lastAttemptRef.current = now;
    } else if (mode === 'login') {
      if (password.length < 1) {
        setFeedback({ type: 'err', text: 'Please enter your password.' });
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          if (error.message.toLowerCase().includes('email not confirmed')) {
            setAwaitingEmail(cleanEmail);
          }
          throw error;
        }
        if (!data.session || !data.user) {
          throw new Error('Sign-in did not return an active session. Please try again.');
        }
        await ensureProfile(
          data.user.id,
          data.user.email || cleanEmail,
          String(data.user.user_metadata?.full_name || '')
        );
        setAwaitingEmail(null);
        setPassword('');
        setFeedback({ type: 'ok', text: 'Signed in! Opening LIFEWISE AI...' });
        enterAppAfterAuth();
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: fullName.trim() },
          },
        });
        if (error) throw error;

        // Detect existing obfuscated user returned by Supabase when Confirm email is ON
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setFeedback({
            type: 'err',
            text: 'An account with this email already exists. Please switch to Sign In.',
          });
          return;
        }

        if (data.session && data.user) {
          // Confirm email is OFF in Supabase — account is immediately confirmed & active!
          await ensureProfile(data.user.id, data.user.email || cleanEmail, fullName.trim());
          setAwaitingEmail(null);
          setPassword('');
          setConfirmPassword('');
          setFeedback({ type: 'ok', text: 'Account created! Welcome to LIFEWISE AI.' });
          enterAppAfterAuth();
        } else if (data.user) {
          // Honest notice: hosted Supabase project still requires email confirmation
          setAwaitingEmail(cleanEmail);
          setFeedback({
            type: 'info',
            text: `Account created, but email confirmation is still enabled in Supabase Auth settings. To allow instant login with no email link, disable "Confirm email" in Supabase Dashboard → Authentication → Sign In / Providers → Email.`,
          });
        } else {
          throw new Error('Supabase did not return account details. Please try again.');
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
        setFeedback({
          type: 'ok',
          text: `Password reset link sent to ${cleanEmail}. Check your inbox and Spam folder.`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatAuthError(err instanceof Error ? err.message : 'Authentication request failed.'),
      });
    } finally {
      setBusy(false);
    }
  };

  const pwStrength = getPasswordStrength(password);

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
            className="relative z-10 lw-glass-dark w-full max-w-md max-h-[90svh] overflow-y-auto rounded-3xl p-6 space-y-5"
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
                  <p>• Complete PostgreSQL schema in <code>supabase/schema.sql</code></p>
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
                    <p className="text-xs text-emerald-100/80 truncate">
                      {user.user_metadata?.full_name ? `${user.user_metadata.full_name} · ` : ''}
                      {user.email}
                    </p>
                    <p className="text-[10px] text-emerald-200/70 mt-0.5">
                      Session persists across refreshes
                    </p>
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
              <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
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
                      {m === 'login' ? t('auth.login') : m === 'signup' ? 'Sign Up' : 'Reset'}
                    </button>
                  ))}
                </div>

                {mode === 'signup' && (
                  <div>
                    <label className="block text-[11px] text-white/60 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your name"
                      className="w-full rounded-xl bg-white/8 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-cyan-300/60 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl bg-white/8 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-cyan-300/60 focus:outline-none"
                  />
                </div>

                {mode !== 'reset' && (
                  <div>
                    <label className="block text-[11px] text-white/60 mb-1">Password</label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'signup' ? 'Create password (min 6 chars)' : 'Your password'}
                        className="w-full rounded-xl bg-white/8 border border-white/15 pl-3.5 pr-10 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-cyan-300/60 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/55 hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {mode === 'signup' && password.length > 0 && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 grid grid-cols-4 gap-1 h-1">
                          {[1, 2, 3, 4].map((i) => (
                            <div
                              key={i}
                              className={`rounded-full transition-colors ${
                                i <= pwStrength.score ? pwStrength.color : 'bg-white/10'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[10px] text-white/60 w-10 text-right">{pwStrength.label}</span>
                      </div>
                    )}
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label className="block text-[11px] text-white/60 mb-1">Confirm Password</label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full rounded-xl bg-white/8 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-cyan-300/60 focus:outline-none"
                    />
                  </div>
                )}

                {feedback && (
                  <div
                    className={`rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                      feedback.type === 'ok'
                        ? 'bg-emerald-500/15 text-emerald-100 border border-emerald-400/35'
                        : feedback.type === 'info'
                        ? 'bg-cyan-500/15 text-cyan-100 border border-cyan-300/35'
                        : 'bg-rose-500/15 text-rose-100 border border-rose-400/35'
                    }`}
                  >
                    {feedback.type === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                    ) : feedback.type === 'info' ? (
                      <MailCheck className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                    )}
                    <span>{feedback.text}</span>
                  </div>
                )}

                {awaitingEmail && (
                  <button
                    type="button"
                    disabled={resending}
                    onClick={handleResendVerification}
                    className="w-full rounded-xl py-2 px-3 bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-semibold text-cyan-200 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                    <span>{resending ? 'Resending...' : 'Resend Verification Email'}</span>
                  </button>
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
                    ? 'Create Account'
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
