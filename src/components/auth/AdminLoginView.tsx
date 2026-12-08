import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ArrowLeft, ShieldCheck, KeyRound, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../utils/api';
import { BrandLogo } from '../ui/BrandLogo';

type AuthMode = 'login' | 'forgot' | 'setup';
type ForgotMethod = 'otp' | 'recoveryKey';

export function AdminLoginView() {
  const { status, login, setupAdmin } = useAuth();
  const { showToast } = useToast();

  const initialMode: AuthMode = status?.needsSetup ? 'setup' : 'login';
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [imgError, setImgError] = useState(false);

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run setup fields
  const [setupUsername, setSetupUsername] = useState('admin');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupFullName, setSetupFullName] = useState('');
  const [setupGymName, setSetupGymName] = useState(status?.gymName || 'F and F');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupRecoveryKey, setSetupRecoveryKey] = useState('');

  // Forgot password fields (Email OTP primary + Recovery Key fallback)
  const [forgotMethod, setForgotMethod] = useState<ForgotMethod>('otp');
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpInfoMsg, setOtpInfoMsg] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const activeMode: AuthMode = status?.needsSetup && mode !== 'forgot' ? 'setup' : mode;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await login(identifier, password);
      showToast('Signed in to administrator dashboard.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSetup(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await setupAdmin({
        username: setupUsername,
        email: setupEmail,
        fullName: setupFullName,
        gymName: setupGymName,
        password: setupPassword,
        recoveryKey: setupRecoveryKey,
      });
      showToast('Administrator account created and signed in.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string; maskedEmail: string; deliveryMode: string }>(
        '/api/auth/forgot-password/request-otp',
        {
          method: 'POST',
          body: JSON.stringify({ identifier: resetIdentifier }),
        }
      );
      setOtpRequested(true);
      setOtpInfoMsg(res.message);
      showToast(`OTP dispatched to ${res.maskedEmail}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send OTP.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetWithOtp(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/forgot-password/reset-with-otp', {
        method: 'POST',
        body: JSON.stringify({
          identifier: resetIdentifier,
          otp: otpCode,
          newPassword,
        }),
      });
      showToast(res.message);
      setMode('login');
      setIdentifier(resetIdentifier);
      setOtpRequested(false);
      setOtpCode('');
      setOtpInfoMsg('');
      setNewPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotWithKey(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({
          identifier: resetIdentifier,
          recoveryKey,
          newPassword,
        }),
      });
      showToast(res.message);
      setMode('login');
      setIdentifier(resetIdentifier);
      setRecoveryKey('');
      setNewPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Password recovery failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#070B12] text-white grid grid-cols-1 lg:grid-cols-12">
      {/* Left Atmospheric Gym Visual Panel */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between overflow-hidden border-r border-slate-300/[0.08] bg-[#0A0F1A] p-12">
        {!imgError ? (
          <img
            src="/src/assets/images/gym_login_hero_1796550279807.jpg"
            alt="Luxury dark strength training facility interior"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#132238] via-[#0E1624] to-[#070B12]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#070B12] via-[#070B12]/65 to-[#070B12]/45" />

        <div className="relative z-10">
          <BrandLogo gymName={status?.gymName || 'F and F'} />
        </div>

        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-medium tracking-widest uppercase text-[#38BDF8] mb-3">
            Administrator Control Center
          </p>
          <h1 className="font-display text-4xl xl:text-5xl font-bold leading-tight text-white [text-wrap:balance]">
            Precision Operations for High-Performance Training Clubs
          </h1>
          <p className="mt-4 text-base text-zinc-300 leading-relaxed max-w-lg">
            Manage client memberships, automated joining and expiry timelines, renewals, payment ledgers, and revenue analytics from one locked-down administrative portal.
          </p>

          <div className="mt-10 grid grid-cols-3 gap-6 border-t border-white/15 pt-6">
            <div>
              <p className="font-mono text-xl font-semibold text-white tabular-nums">100%</p>
              <p className="text-xs text-zinc-400 mt-1">Server-Locked Dates</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-white tabular-nums">DD-MM-YYYY</p>
              <p className="text-xs text-zinc-400 mt-1">Standardized Ledgers</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-[#38BDF8] tabular-nums">Admin Only</p>
              <p className="text-xs text-zinc-400 mt-1">Role-Protected JWT</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="lg:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-14 bg-gym-canvas">
        <div className="w-full max-w-md mx-auto">
          <div className="lg:hidden mb-8">
            <BrandLogo gymName={status?.gymName || 'F and F'} />
          </div>

          {activeMode === 'setup' && (
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#38BDF8] mb-2">
                <ShieldCheck className="w-4 h-4" />
                <span>Initial Administrator Provisioning</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Claim Admin Workspace
              </h2>
              <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
                Create the primary administrator account for this gym. Once claimed, public registration remains permanently disabled.
              </p>

              {errorMsg && (
                <div className="mt-5 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSetup} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={setupFullName}
                      onChange={(e) => setSetupFullName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={setupUsername}
                      onChange={(e) => setSetupUsername(e.target.value)}
                      placeholder="admin"
                      className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Administrator Email
                  </label>
                  <input
                    type="email"
                    required
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    placeholder="admin@fandf.club"
                    className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Club / Gym Name
                  </label>
                  <input
                    type="text"
                    required
                    value={setupGymName}
                    onChange={(e) => setSetupGymName(e.target.value)}
                    placeholder="F and F"
                    className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Admin Password (min 8 chars)
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Create strong password"
                      className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 pr-11 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Recovery Passphrase (optional backup)
                  </label>
                  <input
                    type="password"
                    minLength={6}
                    value={setupRecoveryKey}
                    onChange={(e) => setSetupRecoveryKey(e.target.value)}
                    placeholder="Min 6 characters for backup recovery"
                    className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-2 rounded-lg bg-[#38BDF8] px-4 py-3 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Provisioning Account...' : 'Create Admin Account & Enter'}
                </button>
              </form>
            </div>
          )}

          {activeMode === 'login' && (
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#38BDF8] mb-2">
                <Lock className="w-4 h-4" />
                <span>Restricted Administrative Access</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Administrator Sign In
              </h2>
              <p className="mt-2 text-sm text-zinc-400">
                Sign in with your administrator credentials to manage clients, memberships, and revenue.
              </p>

              {errorMsg && (
                <div className="mt-5 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="admin-identifier" className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Username or Email Address
                  </label>
                  <input
                    id="admin-identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="admin or admin@club.com"
                    className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="admin-password" className="block text-xs font-medium text-zinc-300">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg('');
                        setOtpRequested(false);
                        setOtpInfoMsg('');
                        setForgotMethod('otp');
                        setMode('forgot');
                      }}
                      className="text-xs font-medium text-[#38BDF8] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 pr-11 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-2 rounded-lg bg-[#38BDF8] px-4 py-3 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Authenticating...' : 'Login to Dashboard'}
                </button>
              </form>
            </div>
          )}

          {activeMode === 'forgot' && (
            <div>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setOtpRequested(false);
                  setOtpInfoMsg('');
                  setMode('login');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white mb-5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Login</span>
              </button>

              <div className="flex items-center gap-2 text-xs font-medium text-[#38BDF8] mb-2">
                {forgotMethod === 'otp' ? (
                  <Mail className="w-4 h-4" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
                <span>
                  {forgotMethod === 'otp' ? 'Email OTP Password Reset' : 'Recovery Passphrase Reset'}
                </span>
              </div>
              <h2 className="font-display text-2xl font-bold text-white">Reset Admin Password</h2>
              <p className="mt-2 text-sm text-zinc-400">
                {forgotMethod === 'otp'
                  ? 'Enter your administrator username or email to receive a 6-digit OTP on your registered admin email.'
                  : 'Verify your administrator username or email together with your configured recovery passphrase.'}
              </p>

              {errorMsg && (
                <div className="mt-5 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                  {errorMsg}
                </div>
              )}

              {otpInfoMsg && forgotMethod === 'otp' && (
                <div className="mt-5 rounded-lg border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-4 py-3 text-xs text-zinc-200 leading-relaxed">
                  {otpInfoMsg}
                </div>
              )}

              {forgotMethod === 'otp' ? (
                !otpRequested ? (
                  <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Admin Username or Email
                      </label>
                      <input
                        type="text"
                        required
                        value={resetIdentifier}
                        onChange={(e) => setResetIdentifier(e.target.value)}
                        placeholder="admin or admin@fandf.club"
                        className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-lg bg-[#38BDF8] px-4 py-3 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] transition-colors disabled:opacity-60"
                    >
                      {submitting ? 'Sending OTP...' : 'Send OTP to Admin Mail'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleResetWithOtp} className="mt-6 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Admin Username or Email
                      </label>
                      <input
                        type="text"
                        required
                        value={resetIdentifier}
                        onChange={(e) => setResetIdentifier(e.target.value)}
                        className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-medium text-zinc-300">
                          6-Digit Email OTP
                        </label>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleRequestOtp}
                          className="text-xs font-medium text-[#38BDF8] hover:underline disabled:opacity-50"
                        >
                          Resend OTP
                        </button>
                      </div>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        pattern="\d{6}"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Enter 6-digit OTP"
                        className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 font-mono text-base tracking-[0.35em] text-white placeholder:tracking-normal placeholder:text-sm placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        New Password (min 8 chars)
                      </label>
                      <div className="relative">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Enter new password"
                          className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 pr-11 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((v) => !v)}
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-lg bg-[#38BDF8] px-4 py-3 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] transition-colors disabled:opacity-60"
                    >
                      {submitting ? 'Verifying OTP...' : 'Verify OTP & Update Password'}
                    </button>
                  </form>
                )
              ) : (
                <form onSubmit={handleForgotWithKey} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Username or Email
                    </label>
                    <input
                      type="text"
                      required
                      value={resetIdentifier}
                      onChange={(e) => setResetIdentifier(e.target.value)}
                      placeholder="admin@fandf.club"
                      className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Recovery Passphrase
                    </label>
                    <input
                      type="password"
                      required
                      value={recoveryKey}
                      onChange={(e) => setRecoveryKey(e.target.value)}
                      placeholder="Enter recovery passphrase"
                      className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      New Password (min 8 chars)
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new password"
                        className="w-full rounded-lg border border-white/10 bg-[#131B29] px-3.5 py-2.5 pr-11 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-[#38BDF8] px-4 py-3 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] transition-colors disabled:opacity-60"
                  >
                    {submitting ? 'Updating Password...' : 'Reset Password'}
                  </button>
                </form>
              )}

              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setOtpInfoMsg('');
                    setOtpRequested(false);
                    setForgotMethod((m) => (m === 'otp' ? 'recoveryKey' : 'otp'));
                  }}
                  className="text-xs text-zinc-400 hover:text-white underline"
                >
                  {forgotMethod === 'otp'
                    ? 'Use Recovery Passphrase instead'
                    : 'Use Admin Email OTP instead'}
                </button>
              </div>
            </div>
          )}

          <p className="mt-8 text-xs text-zinc-500 border-t border-white/[0.06] pt-5">
            Admin-only portal · Public client sign-up and member login are disabled.
          </p>
        </div>
      </div>
    </div>
  );
}
