import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MailCheck, RefreshCw } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { useAuth } from '../../context/AuthContext';

export const LoginPage: React.FC = () => {
  const {
    firebaseUser,
    role,
    isEmailVerified,
    authNotice,
    signInWithGoogle,
    signInWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshUserSession,
    signOutUser,
  } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (firebaseUser && isEmailVerified && role) {
      if (nextPath && nextPath.startsWith('/')) {
        navigate(nextPath, { replace: true });
      } else if (role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (role === 'technician') {
        navigate('/technician', { replace: true });
      } else {
        navigate('/customer', { replace: true });
      }
    }
  }, [firebaseUser, isEmailVerified, role, nextPath, navigate]);

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (resetMode) {
        await sendPasswordReset(email);
        setInfo(`Password reset link sent to ${email}. Check your inbox.`);
        setResetMode(false);
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">
            {resetMode ? 'Reset Password' : 'Sign in to Anam Networks'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Access your Customer, Technician, or Admin service portal.
          </p>

          {firebaseUser && !isEmailVerified && (
            <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3 text-sm text-amber-900">
              <div className="flex items-start gap-2.5">
                <MailCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Verify your email to continue</p>
                  <p className="text-xs mt-1">
                    Signed in as {firebaseUser.email}. Click the verification link sent to your email, then refresh below.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => refreshUserSession()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1B3A] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  I&apos;ve Verified — Continue
                </button>
                <button
                  type="button"
                  onClick={() => resendVerificationEmail()}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 cursor-pointer"
                >
                  Resend Email
                </button>
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="rounded-lg px-2.5 py-1.5 text-xs text-slate-600 underline cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 leading-relaxed">
              {error}
            </div>
          )}

          {(info || authNotice) && (
            <div className="mt-4 rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-xs text-cyan-900 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0891B2] shrink-0 mt-0.5" />
              <span>{info || authNotice}</span>
            </div>
          )}

          {!resetMode && (
            <div className="mt-6">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="w-full flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                </svg>
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                <div className="flex-1 h-px bg-slate-200" />
                <span>or use email</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891B2]"
              />
            </div>

            {!resetMode && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode(true);
                      setError('');
                    }}
                    className="text-xs text-[#0891B2] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891B2]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#0B1B3A] py-2.5 text-sm font-semibold text-white hover:bg-[#132954] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {busy ? 'Please wait...' : resetMode ? 'Send Reset Email' : 'Sign In'}
            </button>

            {resetMode && (
              <button
                type="button"
                onClick={() => setResetMode(false)}
                className="w-full text-center text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Back to Sign In
              </button>
            )}
          </form>

          <p className="mt-6 text-center text-xs text-slate-600">
            New customer?{' '}
            <Link to="/register" className="font-semibold text-[#0891B2] hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
};

export const RegisterPage: React.FC = () => {
  const { registerWithEmail, signInWithGoogle, firebaseUser, isEmailVerified, resendVerificationEmail, refreshUserSession } =
    useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needsVerify, setNeedsVerify] = useState(false);

  useEffect(() => {
    if (firebaseUser && isEmailVerified) {
      navigate('/customer', { replace: true });
    }
  }, [firebaseUser, isEmailVerified, navigate]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const res = await registerWithEmail({ fullName, phone, email, password });
      setNeedsVerify(res.needsVerification);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-[#0B1B3A]">Create Customer Account</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Track internet connections, CCTV surveys, support tickets, and hardware orders.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 leading-relaxed">
              {error}
            </div>
          )}

          {needsVerify ? (
            <div className="mt-6 rounded-lg border border-cyan-200 bg-cyan-50 p-5 space-y-3 text-sm text-cyan-950">
              <p className="font-semibold">Verify your email address</p>
              <p className="text-xs leading-relaxed">
                We sent a verification link to <strong>{email}</strong>. Click the link in your inbox, then press Continue below.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => refreshUserSession()}
                  className="rounded-lg bg-[#0B1B3A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  I&apos;ve Verified — Continue
                </button>
                <button
                  type="button"
                  onClick={() => resendVerificationEmail()}
                  className="rounded-lg border border-cyan-300 bg-white px-4 py-2 text-xs font-medium text-cyan-900 cursor-pointer"
                >
                  Resend Link
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mt-6">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => signInWithGoogle().catch((e) => setError(e.message))}
                  className="w-full flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Continue with Google
                </button>
                <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                  <div className="flex-1 h-px bg-slate-200" />
                  <span>or register with email</span>
                  <div className="flex-1 h-px bg-slate-200" />
                </div>
              </div>

              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Priya Nair"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891B2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Mobile Number (India)</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 11223"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891B2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="priya@example.com"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891B2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Password (min 6 chars)</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891B2]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-[#0B1B3A] py-2.5 text-sm font-semibold text-white hover:bg-[#132954] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {busy ? 'Creating Account...' : 'Create Account'}
                </button>
              </form>
            </>
          )}

          <p className="mt-6 text-center text-xs text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#0891B2] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
};
