import { Info, X } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../context/StoreContext';

export function AuthModal() {
  const {
    isAuthOpen,
    authMode,
    openAuthModal,
    closeAuthModal,
    providers,
    setSessionUser,
    loginWithGoogle,
    showToast,
  } = useStore();

  const [view, setView] = useState<'login' | 'register' | 'forgot'>(authMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!isAuthOpen) return null;

  const activeTab = view === 'forgot' ? 'forgot' : authMode;

  const switchMode = (next: 'login' | 'register' | 'forgot') => {
    setErrorMsg(null);
    setInfoMsg(null);
    setView(next);
    if (next === 'login' || next === 'register') {
      openAuthModal(next);
    }
  };

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const user = await loginWithGoogle();
      showToast(`Welcome, ${user.fullName}`);
      closeAuthModal();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFacebookClick = () => {
    if (!providers.facebook) {
      setInfoMsg(
        'Facebook OAuth is not yet configured. Add FACEBOOK_APP_ID and enable Facebook in Firebase Console to activate Facebook Login.'
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      if (activeTab === 'forgot') {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not process request.');
        setInfoMsg(data.message);
      } else if (activeTab === 'register') {
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ fullName, email, password, confirmPassword }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Registration failed.');
        setSessionUser(data.user, data.token);
        showToast(`Welcome to NOMZY, ${data.user.fullName}`);
        closeAuthModal();
      } else {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email, password, rememberMe }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Invalid credentials.');
        setSessionUser(data.user, data.token);
        showToast(`Welcome back, ${data.user.fullName}`);
        closeAuthModal();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication error.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#252525]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="NOMZY Account Authentication"
      onClick={closeAuthModal}
    >
      <div
        className="relative w-full max-w-md bg-white rounded-2xl border border-[#EAE4DA] shadow-2xl p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close authentication modal"
          className="absolute top-4 right-4 w-9 h-9 rounded-full text-[#77716A] hover:text-[#252525] hover:bg-[#F8F5EF] flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#B8945B]">NOMZY</p>
          <h2 className="font-display text-2xl font-bold text-[#252525] mt-1">
            {activeTab === 'register'
              ? 'Create your account'
              : activeTab === 'forgot'
                ? 'Reset password'
                : 'Welcome back'}
          </h2>
          <p className="text-sm text-[#77716A] mt-1">
            Save delivery addresses, reorder favorites, and track orders in real time.
          </p>
        </div>

        {/* Mode Tabs */}
        {activeTab !== 'forgot' && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F8F5EF] rounded-xl mb-5 border border-[#EAE4DA]">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'login' ? 'bg-white text-[#252525] shadow-xs' : 'text-[#77716A]'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'register' ? 'bg-white text-[#252525] shadow-xs' : 'text-[#77716A]'
              }`}
            >
              Register
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {activeTab === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-[#252525] mb-1">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Sophia Chen"
                className="w-full h-11 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-[#252525] mb-1">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
            />
          </div>

          {activeTab !== 'forgot' && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold text-[#252525] mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full h-11 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
              />
            </div>
          )}

          {activeTab === 'register' && (
            <div>
              <label htmlFor="auth-confirm" className="block text-xs font-semibold text-[#252525] mb-1">
                Confirm Password
              </label>
              <input
                id="auth-confirm"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full h-11 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525] focus:outline-none focus:ring-2 focus:ring-[#B8945B]"
              />
            </div>
          )}

          {activeTab === 'login' && (
            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-[#77716A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-[#EAE4DA] text-[#B8945B] focus:ring-[#B8945B]"
                />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className="text-[#B8945B] hover:underline font-medium cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="p-3 rounded-xl bg-[#F8F5EF] border border-[#B8945B]/40 text-xs text-[#252525] flex gap-2">
              <Info className="w-4 h-4 text-[#B8945B] shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting
              ? 'Please wait...'
              : activeTab === 'register'
                ? 'Register'
                : activeTab === 'forgot'
                  ? 'Send Reset Guidance'
                  : 'Login'}
          </button>

          {activeTab === 'forgot' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full text-xs text-[#77716A] hover:text-[#252525] cursor-pointer"
            >
              Back to Login
            </button>
          )}
        </form>

        {/* Social Authentication */}
        {activeTab !== 'forgot' && (
          <div className="mt-6 pt-5 border-t border-[#EAE4DA] space-y-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[#77716A] text-center mb-3">
              Or continue with
            </p>
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleSignIn}
              className="w-full h-11 rounded-full border border-[#EAE4DA] bg-white hover:bg-[#F8F5EF] text-sm font-medium text-[#252525] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              onClick={handleFacebookClick}
              className="w-full h-11 rounded-full border border-[#EAE4DA] bg-white hover:bg-[#F8F5EF] text-sm font-medium text-[#77716A] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Continue with Facebook</span>
              {!providers.facebook && (
                <span className="text-[11px] text-[#B8945B]">(Setup Required)</span>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
