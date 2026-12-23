import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useFirebase } from './FirebaseProvider';

export function AuthModal() {
  const {
    user,
    authModalOpen,
    authModalMode,
    authModalReason,
    authBusy,
    authError,
    authSuccessMessage,
    closeAuthModal,
    setAuthModalMode,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshUserVerification,
    clearAuthError,
    clearAuthSuccess,
  } = useFirebase();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (!authModalOpen) return null;

  const isUnverifiedSignedIn = Boolean(user && !user.emailVerified);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (authModalMode === 'login') {
      await signInWithEmail(email, password);
    } else if (authModalMode === 'signup') {
      await registerWithEmail(email, password, name);
    } else {
      await sendPasswordReset(email);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account authentication"
    >
      <div className="relative w-full max-w-md rounded-2xl bg-[#111114] border border-white/[0.14] shadow-2xl p-5 sm:p-6 space-y-4">
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close sign-in dialog"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="pr-8 space-y-1">
          <p className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400">
            IATX Edge™ Account
          </p>
          <h2 className="font-display text-xl font-bold text-white">
            {isUnverifiedSignedIn
              ? 'Verify your email'
              : authModalMode === 'login'
                ? 'Sign in to your account'
                : authModalMode === 'signup'
                  ? 'Create a free student account'
                  : 'Reset your password'}
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            {authModalReason ||
              'All free degree inventories and calculators work without login. Sign in to sync progress or access paid counselling.'}
          </p>
        </div>

        {authError && (
          <div
            role="alert"
            className="rounded-xl bg-red-500/15 border border-red-400/30 px-3.5 py-2.5 text-xs text-red-200"
          >
            {authError}
          </div>
        )}

        {authSuccessMessage && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-3.5 py-2.5 text-xs text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{authSuccessMessage}</span>
          </div>
        )}

        {isUnverifiedSignedIn && user ? (
          <div className="space-y-3 pt-1">
            <div className="rounded-xl bg-white/[0.04] border border-white/[0.1] p-3.5 text-xs text-zinc-300 space-y-1.5">
              <div className="flex items-center gap-2 text-white font-semibold">
                <Mail className="w-4 h-4 text-zinc-300 shrink-0" aria-hidden="true" />
                <span className="truncate">{user.email}</span>
              </div>
              <p className="text-zinc-400 leading-relaxed">
                Click the verification link sent to your email address, then click the button below.
                Unverified accounts cannot start paid subscriptions.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void refreshUserVerification()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>I&apos;ve verified my email</span>
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void resendVerificationEmail()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.12] text-zinc-200 text-xs font-medium hover:bg-white/[0.12] transition-colors cursor-pointer disabled:opacity-50"
              >
                <span>Resend link</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {authModalMode !== 'reset' && (
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signInWithGoogle()}
                  className="w-full py-3 px-4 rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 text-sm font-bold shadow-[0_6px_20px_-6px_rgba(255,255,255,0.35)] inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.72-2.45 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.04 21.14 7.2 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.03 14.02c-.25-.72-.39-1.5-.39-2.3s.14-1.58.39-2.3V6.28H1.03A11.98 11.98 0 0 0 0 11.72c0 1.93.46 3.76 1.03 5.44l4-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.2 0 3.04 2.86 1.03 7.02l4 3.14c.98-2.94 3.73-5.41 6.97-5.41Z"
                    />
                  </svg>
                  <span>
                    {authBusy
                      ? 'Connecting to Google…'
                      : authModalMode === 'signup'
                        ? 'Create Account with Google'
                        : 'Continue with Google'}
                  </span>
                </button>
                <p className="text-[11px] text-center text-zinc-400">
                  Recommended — fastest way to sign in or create your account
                </p>

                <div className="flex items-center gap-3 text-[11px] text-zinc-500 pt-1">
                  <span className="h-px flex-1 bg-white/[0.08]" />
                  <span>or use email &amp; password</span>
                  <span className="h-px flex-1 bg-white/[0.08]" />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => {
                  clearAuthError();
                  clearAuthSuccess();
                  setAuthModalMode('login');
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  authModalMode === 'login'
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAuthError();
                  clearAuthSuccess();
                  setAuthModalMode('signup');
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  authModalMode === 'signup'
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
              {authModalMode === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="block text-[11px] font-medium text-zinc-300 mb-1">
                    Full Name (optional)
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={120}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/40"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-[11px] font-medium text-zinc-300 mb-1">
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={254}
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/40"
                />
              </div>

              {authModalMode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="auth-password" className="text-[11px] font-medium text-zinc-300">
                      Password
                    </label>
                    {authModalMode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          clearAuthError();
                          clearAuthSuccess();
                          setAuthModalMode('reset');
                        }}
                        className="text-[11px] text-zinc-400 hover:text-white underline underline-offset-2 cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={authModalMode === 'login' ? 'current-password' : 'new-password'}
                    placeholder="At least 6 characters"
                    className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/40"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-2.5 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.14] text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                {authBusy
                  ? 'Please wait…'
                  : authModalMode === 'login'
                    ? 'Sign in with Email'
                    : authModalMode === 'signup'
                      ? 'Create Account with Email'
                      : 'Send Reset Link'}
              </button>

              {authModalMode === 'reset' && (
                <button
                  type="button"
                  onClick={() => setAuthModalMode('login')}
                  className="w-full text-center text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  Back to Sign In
                </button>
              )}
            </form>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Secured by Firebase Authentication. Passwords are never stored by us.</span>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
