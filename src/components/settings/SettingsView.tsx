import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  Mail,
  RefreshCw,
  Save,
  User,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../utils/api';
import { AdminUser } from '../../types/gym';

export function SettingsView() {
  const { admin, status, setAdminDirect, refreshStatus } = useAuth();
  const { showToast } = useToast();

  // Admin identity fields
  const [fullName, setFullName] = useState(admin?.fullName || '');
  const [username, setUsername] = useState(admin?.username || '');
  const [email, setEmail] = useState(admin?.email || '');
  const [savingAccount, setSavingAccount] = useState(false);
  const [retryingDb, setRetryingDb] = useState(false);
  const [accountFeedback, setAccountFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Club branding fields
  const [gymName, setGymName] = useState(admin?.gymName || '');
  const [gymAddress, setGymAddress] = useState(admin?.gymAddress || '');
  const [gymPhone, setGymPhone] = useState(admin?.gymPhone || '');
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [savingClub, setSavingClub] = useState(false);
  const [clubFeedback, setClubFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!admin) return;
    setFullName(admin.fullName || '');
    setUsername(admin.username || '');
    setEmail(admin.email || '');
    setGymName(admin.gymName || '');
    setGymAddress(admin.gymAddress || '');
    setGymPhone(admin.gymPhone || '');
    setCurrencySymbol(admin.currencySymbol || '₹');
  }, [admin]);

  useEffect(() => {
    if (!accountFeedback) return;
    const timer = window.setTimeout(() => setAccountFeedback(null), 2500);
    return () => window.clearTimeout(timer);
  }, [accountFeedback]);

  useEffect(() => {
    if (!clubFeedback) return;
    const timer = window.setTimeout(() => setClubFeedback(null), 2500);
    return () => window.clearTimeout(timer);
  }, [clubFeedback]);

  async function handleRetryDb() {
    setRetryingDb(true);
    try {
      const res = await apiFetch<{
        connected: boolean;
        message?: string;
        token?: string;
        admin?: AdminUser;
      }>('/api/auth/retry-db', { method: 'POST' });
      if (res.admin) {
        setAdminDirect(res.admin, res.token);
      }
      await refreshStatus();
      showToast(res.message || 'Connected to MongoDB.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to connect to MongoDB.', 'error');
    } finally {
      setRetryingDb(false);
    }
  }

  async function handleSaveAdminProfile(e: React.FormEvent) {
    e.preventDefault();
    setAccountFeedback(null);

    const cleanFullName = fullName.trim();
    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanFullName.length < 2) {
      const msg = 'Admin full name must be at least 2 characters.';
      setAccountFeedback({ type: 'error', text: msg });
      showToast(msg, 'error');
      return;
    }

    if (cleanUsername.length < 3 || /\s/.test(cleanUsername)) {
      const msg = 'Admin username must be at least 3 characters with no spaces.';
      setAccountFeedback({ type: 'error', text: msg });
      showToast(msg, 'error');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      const msg = 'Please enter a valid administrator email address.';
      setAccountFeedback({ type: 'error', text: msg });
      showToast(msg, 'error');
      return;
    }

    setSavingAccount(true);
    try {
      const profileRes = await apiFetch<{ token?: string; admin: AdminUser }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: cleanFullName,
          username: cleanUsername,
          email: cleanEmail,
          gymName: gymName.trim() || admin?.gymName || 'F and F',
          gymAddress,
          gymPhone,
          currencySymbol,
        }),
      });
      setAdminDirect(profileRes.admin, profileRes.token);

      const msg = 'Administrator profile updated successfully.';
      setAccountFeedback({ type: 'success', text: msg });
      showToast(msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update administrator settings.';
      setAccountFeedback({ type: 'error', text: msg });
      showToast(msg, 'error');
    } finally {
      setSavingAccount(false);
    }
  }

  async function handleSaveClubDetails(e: React.FormEvent) {
    e.preventDefault();
    setClubFeedback(null);

    if (gymName.trim().length < 2) {
      const msg = 'Club / Gym name must be at least 2 characters.';
      setClubFeedback({ type: 'error', text: msg });
      showToast(msg, 'error');
      return;
    }

    setSavingClub(true);
    try {
      const res = await apiFetch<{ token?: string; admin: AdminUser }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: fullName.trim() || admin?.fullName,
          username: username.trim().toLowerCase() || admin?.username,
          email: email.trim().toLowerCase() || admin?.email,
          gymName: gymName.trim(),
          gymAddress,
          gymPhone,
          currencySymbol,
        }),
      });
      setAdminDirect(res.admin, res.token);
      const msg = 'Club branding and receipt details saved.';
      setClubFeedback({ type: 'success', text: msg });
      showToast(msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save club details.';
      setClubFeedback({ type: 'error', text: msg });
      showToast(msg, 'error');
    } finally {
      setSavingClub(false);
    }
  }

  const isMongoConnected = status?.dbMode === 'mongodb';

  return (
    <div className="max-w-4xl space-y-6">
      {/* Persistence & Database Status */}
      <div
        className={`rounded-xl border px-5 py-4 flex flex-wrap items-start justify-between gap-4 ${
          isMongoConnected
            ? 'border-emerald-500/30 bg-emerald-500/[0.07]'
            : 'border-amber-500/35 bg-amber-500/[0.08]'
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {isMongoConnected ? (
            <Database className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">
              {isMongoConnected
                ? 'Cloud Database Connected (MongoDB)'
                : 'Temporary Local Storage Active — Cloud Persistence Required'}
            </p>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              {isMongoConnected
                ? 'Your updated username, email, password, and member records stay saved permanently until you change them again.'
                : status?.mongoConfigured
                  ? status.dbWarning ||
                    'MongoDB could not be reached. Changes made here will revert back to the old workspace defaults if the cloud container restarts.'
                  : 'MONGODB_URI is not configured. In cloud deployments, local file storage resets back to old defaults when the container restarts. Configure MONGODB_URI (with Atlas Network Access 0.0.0.0/0) so credential changes persist permanently.'}
            </p>
          </div>
        </div>

        {!isMongoConnected && status?.mongoConfigured && (
          <button
            type="button"
            onClick={handleRetryDb}
            disabled={retryingDb}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/15 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/25 transition-colors disabled:opacity-60 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retryingDb ? 'animate-spin' : ''}`} />
            <span>{retryingDb ? 'Connecting...' : 'Reconnect MongoDB'}</span>
          </button>
        )}
      </div>

      {/* Administrator Identity & Email */}
      <form
        onSubmit={handleSaveAdminProfile}
        autoComplete="off"
        className="rounded-xl border border-slate-300/[0.08] bg-[#101827]/90 p-6 space-y-5 shadow-[0_14px_38px_rgba(3,7,18,0.45)]"
      >
        <div className="border-b border-slate-300/[0.08] pb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8]">
              <UserCog className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Administrator Profile
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Update your administrator display name, login username, and email address.
              </p>
            </div>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            Storage: {isMongoConnected ? 'MongoDB (Permanent)' : 'Local Fallback Store'}
          </span>
        </div>

        {accountFeedback && (
          <div
            className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs leading-relaxed ${
              accountFeedback.type === 'success'
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            {accountFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{accountFeedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>Admin Full Name</span>
            </label>
            <input
              type="text"
              name="admin_profile_fullname"
              autoComplete="off"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Arumugam"
              className="w-full rounded-lg border border-slate-300/10 bg-[#0A101B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
              <span>Admin Username</span>
            </label>
            <input
              type="text"
              name="admin_profile_username"
              autoComplete="off"
              required
              minLength={3}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              className="w-full rounded-lg border border-slate-300/10 bg-[#0A101B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              <span>Admin Email Address</span>
            </label>
            <input
              type="email"
              name="admin_profile_email"
              autoComplete="off"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@fandf.club"
              className="w-full rounded-lg border border-slate-300/10 bg-[#0A101B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingAccount}
            className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-5 py-2.5 text-xs font-semibold text-[#08101C] hover:bg-[#7DD3FC] transition-colors disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingAccount ? 'Saving Changes...' : 'Save Admin Profile'}</span>
          </button>
        </div>
      </form>

      {/* Club & Receipt Branding */}
      <form
        onSubmit={handleSaveClubDetails}
        className="rounded-xl border border-slate-300/[0.08] bg-[#101827]/90 p-6 space-y-5 shadow-[0_14px_38px_rgba(3,7,18,0.45)]"
      >
        <div className="border-b border-slate-300/[0.08] pb-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white/[0.05] border border-white/10 flex items-center justify-center text-slate-300">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Club & Receipt Details</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Displayed on printed payment receipts, PDF exports, and portal headers.
            </p>
          </div>
        </div>

        {clubFeedback && (
          <div
            className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs leading-relaxed ${
              clubFeedback.type === 'success'
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            {clubFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{clubFeedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Club / Gym Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={gymName}
              onChange={(e) => setGymName(e.target.value)}
              className="w-full rounded-lg border border-slate-300/10 bg-[#0A101B] px-3.5 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Currency Symbol</label>
            <select
              value={currencySymbol}
              onChange={() => setCurrencySymbol('₹')}
              className="w-full rounded-lg border border-slate-300/10 bg-[#0A101B] px-3.5 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
            >
              <option value="₹">₹ (INR)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Club Address</label>
            <input
              type="text"
              value={gymAddress}
              onChange={(e) => setGymAddress(e.target.value)}
              className="w-full rounded-lg border border-slate-300/10 bg-[#0A101B] px-3.5 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Club Contact Phone</label>
            <input
              type="text"
              value={gymPhone}
              onChange={(e) => setGymPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300/10 bg-[#0A101B] px-3.5 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingClub}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#1A2436] px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors disabled:opacity-60"
          >
            <Save className="w-4 h-4 text-[#38BDF8]" />
            <span>{savingClub ? 'Saving...' : 'Save Club Details'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
