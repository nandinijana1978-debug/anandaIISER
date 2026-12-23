import { useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { IatxLogo } from './Logo';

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
  const [showPassword, setShowPassword] = useState(false);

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

  const switchMode = (nextMode: 'login' | 'signup' | 'reset') => {
    clearAuthError();
    clearAuthSuccess();
    setAuthModalMode(nextMode);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040409]/85 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Account authentication"
      onClick={closeAuthModal}
    >
      <div
        className="relative w-full max-w-[920px] max-h-[94vh] overflow-y-auto rounded-[28px] sm:rounded-[34px] bg-[#0b0b10] border border-white/[0.14] p-2.5 sm:p-3.5 shadow-[0_32px_90px_-16px_rgba(67,56,202,0.58),0_20px_60px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close sign-in dialog"
          className="absolute top-4 right-4 sm:top-5 sm:right-5 z-30 w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-stretch">
          {/* LEFT PANEL — Dark Purple Halftone Visual Card (hidden on tiny phones to keep primary Google CTA above the fold) */}
          <div className="hidden md:flex md:col-span-5 cs-card-studio rounded-[24px] p-7 flex-col justify-between min-h-[540px] select-none">
            {/* Soft Glassmorphic 3D-inspired Ambient Shapes (CSS only, matching dark violet halftone aesthetic) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px]"
            >
              <div className="absolute -top-10 -left-10 w-44 h-44 rounded-full bg-violet-500/35 blur-2xl" />
              <div className="absolute top-1/3 right-[-26px] w-40 h-40 rounded-full bg-indigo-400/25 border border-white/[0.16] backdrop-blur-xl shadow-[inset_0_1px_12px_rgba(255,255,255,0.22)]" />
              <div className="absolute top-[42%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-[40px] rotate-12 bg-gradient-to-br from-violet-300/35 via-indigo-500/30 to-purple-900/40 border border-white/[0.2] backdrop-blur-md shadow-[0_20px_50px_rgba(79,70,229,0.55),inset_0_2px_10px_rgba(255,255,255,0.3)]" />
              <div className="absolute bottom-[22%] left-6 w-20 h-20 rounded-full bg-gradient-to-tr from-blue-400/30 to-white/20 border border-white/[0.18] backdrop-blur-sm shadow-[inset_0_1px_8px_rgba(255,255,255,0.32)]" />
              <div className="absolute bottom-[-24px] right-8 w-36 h-36 rounded-full bg-purple-600/30 blur-2xl" />
            </div>

            <div className="relative z-10 flex items-center gap-2.5">
              <IatxLogo size={32} glow />
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-violet-100/90">
                IATX Edge™
              </span>
            </div>

            <div className="relative z-10 space-y-4">
              <div className="space-y-1.5">
                <p className="font-display text-2xl font-bold tracking-tight text-white leading-snug">
                  Your Science &amp; Tech Launchpad
                </p>
                <p className="text-xs text-violet-100/75 leading-relaxed">
                  Curated by Anand IISERwallah for IAT, IISER, and STEM students.
                </p>
              </div>

              <ul className="space-y-2 text-[11.5px] text-violet-100/90">
                <li className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-white/[0.14] border border-white/[0.2] flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 text-white" strokeWidth={2.5} aria-hidden="true" />
                  </span>
                  <span>Sync saved degree resources &amp; progress</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-white/[0.14] border border-white/[0.2] flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 text-white" strokeWidth={2.5} aria-hidden="true" />
                  </span>
                  <span>Fast one-tap access with Google</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-white/[0.14] border border-white/[0.2] flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 text-white" strokeWidth={2.5} aria-hidden="true" />
                  </span>
                  <span>Student dashboard &amp; counselling portal</span>
                </li>
              </ul>
            </div>
          </div>

          {/* RIGHT PANEL — Clean Dark Sign-In / Sign-Up Form (Primary Big Google Button + Separate Email Option) */}
          <div className="md:col-span-7 flex flex-col justify-center px-5 py-7 sm:px-9 sm:py-9 lg:px-12 rounded-[22px] bg-[#0e0e14]/90 md:bg-transparent border border-white/[0.06] md:border-0">
            <div className="w-full max-w-[380px] mx-auto space-y-5">
              {/* Brand Mark & Heading */}
              <div className="text-center space-y-2.5">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.12] text-violet-100 mx-auto">
                  <IatxLogo size={18} title="" />
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] font-semibold">
                    IATX Edge™ Account
                  </span>
                </div>

                <div className="space-y-1">
                  <h2 className="font-display text-2xl sm:text-[30px] font-bold tracking-tight text-white leading-tight">
                    {isUnverifiedSignedIn
                      ? 'Verify Your Email'
                      : authModalMode === 'login'
                        ? 'Welcome Back!'
                        : authModalMode === 'signup'
                          ? 'Create Account'
                          : 'Reset Password'}
                  </h2>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    {authModalReason ||
                      (authModalMode === 'reset'
                        ? 'Enter your email address to receive a password reset link.'
                        : 'Continue instantly with Google, or use your email below.')}
                  </p>
                </div>
              </div>

              {/* Mobile-only subtle purple halftone accent bar */}
              <div
                aria-hidden="true"
                className="md:hidden h-1.5 w-24 mx-auto rounded-full bg-gradient-to-r from-violet-500/30 via-indigo-400/80 to-purple-500/30"
              />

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
                <div className="space-y-3.5 pt-1">
                  <div className="rounded-2xl bg-white/[0.04] border border-white/[0.1] p-4 text-xs text-zinc-300 space-y-1.5">
                    <div className="flex items-center gap-2 text-white font-semibold">
                      <Mail className="w-4 h-4 text-violet-300 shrink-0" aria-hidden="true" />
                      <span className="truncate">{user.email}</span>
                    </div>
                    <p className="text-zinc-400 leading-relaxed">
                      Click the verification link sent to your email address, then click the button below.
                      Unverified accounts cannot start paid subscriptions.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void refreshUserVerification()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-full bg-white text-zinc-950 text-xs sm:text-sm font-bold hover:bg-zinc-100 shadow-[0_8px_24px_-6px_rgba(167,139,250,0.45)] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>I&apos;ve verified my email</span>
                    </button>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void resendVerificationEmail()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-full bg-white/[0.06] border border-white/[0.12] text-zinc-200 text-xs font-medium hover:bg-white/[0.12] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <span>Resend link</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* BIG PRIMARY GOOGLE SIGN-IN CTA */}
                  {authModalMode !== 'reset' && (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void signInWithGoogle()}
                        className="group relative w-full py-4 sm:py-[18px] px-6 rounded-full bg-white hover:bg-zinc-100 active:scale-[0.99] text-[#09090b] text-[15px] sm:text-base font-bold shadow-[0_14px_38px_-8px_rgba(139,92,246,0.72),0_0_0_1px_rgba(255,255,255,0.6),inset_0_1px_0_#ffffff] inline-flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-50 min-h-[56px]"
                      >
                        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                              ? 'Continue with Google'
                              : 'Sign in with Google'}
                        </span>
                      </button>

                      <p className="text-[11px] text-center text-violet-200/80">
                        Recommended · One-tap secure sign-in
                      </p>

                      <div className="flex items-center gap-3 text-[11px] text-zinc-500 pt-1">
                        <span className="h-px flex-1 bg-white/[0.08]" />
                        <span>or use email</span>
                        <span className="h-px flex-1 bg-white/[0.08]" />
                      </div>
                    </div>
                  )}

                  {/* Underline-style Inputs (Inspired by Reference Design, Dark Theme) */}
                  <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                    {authModalMode === 'signup' && (
                      <div>
                        <label
                          htmlFor="auth-name"
                          className="block text-[11px] font-medium text-zinc-400 mb-1"
                        >
                          Full Name (optional)
                        </label>
                        <input
                          id="auth-name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          maxLength={120}
                          placeholder="e.g. Aarav Sharma"
                          className="w-full px-0 py-2 bg-transparent border-0 border-b border-white/[0.16] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-violet-400 transition-colors"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="auth-email"
                        className="block text-[11px] font-medium text-zinc-400 mb-1"
                      >
                        Email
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
                        className="w-full px-0 py-2 bg-transparent border-0 border-b border-white/[0.16] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-violet-400 transition-colors"
                      />
                    </div>

                    {authModalMode !== 'reset' && (
                      <div>
                        <label
                          htmlFor="auth-password"
                          className="block text-[11px] font-medium text-zinc-400 mb-1"
                        >
                          Password
                        </label>
                        <div className="relative flex items-center">
                          <input
                            id="auth-password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete={
                              authModalMode === 'login' ? 'current-password' : 'new-password'
                            }
                            placeholder="At least 6 characters"
                            className="w-full pr-9 pl-0 py-2 bg-transparent border-0 border-b border-white/[0.16] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-violet-400 transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-0 p-1 text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <Eye className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                        {authModalMode === 'login' && (
                          <div className="flex justify-end mt-2">
                            <button
                              type="button"
                              onClick={() => switchMode('reset')}
                              className="text-[11px] text-zinc-400 hover:text-violet-300 transition-colors cursor-pointer"
                            >
                              Forgot password?
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Clearly Secondary Separate Email Button */}
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="w-full py-2.5 px-5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.13] text-xs sm:text-[13px] font-medium text-zinc-200 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {authBusy
                        ? 'Please wait…'
                        : authModalMode === 'login'
                          ? 'Sign in with Email'
                          : authModalMode === 'signup'
                            ? 'Create Account with Email'
                            : 'Send Reset Link'}
                    </button>
                  </form>

                  {/* Bottom Mode Switcher (Matches Reference Design) */}
                  <div className="text-center text-xs text-zinc-400 pt-1">
                    {authModalMode === 'login' ? (
                      <>
                        Don&apos;t have an account?{' '}
                        <button
                          type="button"
                          onClick={() => switchMode('signup')}
                          className="font-semibold text-white hover:text-violet-300 underline-offset-2 hover:underline cursor-pointer"
                        >
                          Sign Up
                        </button>
                      </>
                    ) : authModalMode === 'signup' ? (
                      <>
                        Already have an account?{' '}
                        <button
                          type="button"
                          onClick={() => switchMode('login')}
                          className="font-semibold text-white hover:text-violet-300 underline-offset-2 hover:underline cursor-pointer"
                        >
                          Sign In
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="font-semibold text-white hover:text-violet-300 underline-offset-2 hover:underline cursor-pointer"
                      >
                        Back to Sign In
                      </button>
                    )}
                  </div>

                  <p className="flex items-center justify-center gap-1.5 text-[10.5px] text-zinc-500">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Secured by Firebase Authentication. Passwords are never stored by us.</span>
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
