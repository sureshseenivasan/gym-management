import React, { useState } from 'react';
import { Save, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../utils/api';
import { AdminUser } from '../../types/gym';

export function SettingsView() {
  const { admin, status, setAdminDirect } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(admin?.fullName || '');
  const [username, setUsername] = useState(admin?.username || '');
  const [email, setEmail] = useState(admin?.email || '');
  const [gymName, setGymName] = useState(admin?.gymName || '');
  const [gymAddress, setGymAddress] = useState(admin?.gymAddress || '');
  const [gymPhone, setGymPhone] = useState(admin?.gymPhone || '');
  const [currencySymbol, setCurrencySymbol] = useState(admin?.currencySymbol || '$');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [savingSecurity, setSavingSecurity] = useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ admin: AdminUser }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          username,
          email,
          gymName,
          gymAddress,
          gymPhone,
          currencySymbol,
        }),
      });
      setAdminDirect(res.admin);
      showToast('Club and administrator profile updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveSecurity(e: React.FormEvent) {
    e.preventDefault();
    setSavingSecurity(true);
    try {
      const res = await apiFetch<{ message: string; admin: AdminUser }>('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword,
          newPassword: newPassword || undefined,
          recoveryKey: recoveryKey || undefined,
        }),
      });
      setAdminDirect(res.admin);
      setCurrentPassword('');
      setNewPassword('');
      setRecoveryKey('');
      showToast(res.message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Security update failed.', 'error');
    } finally {
      setSavingSecurity(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      {/* Club & Admin Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-xl border border-white/[0.08] bg-[#181818] p-6 space-y-5"
      >
        <div className="border-b border-white/[0.08] pb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Club & Administrator Profile</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Details shown on printed payment receipts, PDF reports, and admin portal branding.
            </p>
          </div>
          <span className="font-mono text-xs text-zinc-400">
            Storage: {status?.dbMode === 'mongodb' ? 'MongoDB (Mongoose)' : 'Local Persistent Store'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Club / Gym Name</label>
            <input
              type="text"
              required
              value={gymName}
              onChange={(e) => setGymName(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Currency Symbol</label>
            <select
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
            >
              <option value="$">$ (USD)</option>
              <option value="₹">₹ (INR)</option>
              <option value="€">€ (EUR)</option>
              <option value="£">£ (GBP)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Club Address</label>
            <input
              type="text"
              value={gymAddress}
              onChange={(e) => setGymAddress(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Club Contact Phone</label>
            <input
              type="text"
              value={gymPhone}
              onChange={(e) => setGymPhone(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Admin Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Admin Username</label>
            <input
              type="text"
              required
              minLength={3}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Admin Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-lg bg-[#B6FF00] px-5 py-2.5 text-xs font-semibold text-[#111111] hover:bg-[#c8ff3d] disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingProfile ? 'Saving...' : 'Save Club Settings'}</span>
          </button>
        </div>
      </form>

      {/* Password & Recovery Security */}
      <form
        onSubmit={handleSaveSecurity}
        className="rounded-xl border border-white/[0.08] bg-[#181818] p-6 space-y-5"
      >
        <div className="border-b border-white/[0.08] pb-4 flex items-center gap-2.5">
          <Shield className="w-4 h-4 text-[#B6FF00]" />
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Admin Credentials & Recovery</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Update your bcrypt-hashed password or set a recovery passphrase for Forgot Password access.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Current Password *</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              New Password (Optional)
            </label>
            <input
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 8 chars"
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#B6FF00] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              New Recovery Passphrase
            </label>
            <input
              type="password"
              minLength={6}
              value={recoveryKey}
              onChange={(e) => setRecoveryKey(e.target.value)}
              placeholder="Min 6 chars"
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#B6FF00] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingSecurity}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#222222] px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-60"
          >
            <Shield className="w-4 h-4 text-[#B6FF00]" />
            <span>{savingSecurity ? 'Updating...' : 'Update Security Credentials'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
