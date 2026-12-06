import React, { useCallback, useEffect, useState } from 'react';
import {
  Lock,
  Upload,
  UserPlus,
  ArrowLeft,
  Calendar,
  Edit3,
  Trash2,
  Eye,
  Calculator,
} from 'lucide-react';
import { ClientItem, MembershipPlan, PaymentMethod, PaymentStatus } from '../../types/gym';
import { apiFetch } from '../../utils/api';
import { formatCurrency, formatDDMMYYYY } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import { MembershipStatusBadge } from '../ui/StatusBadge';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface AddClientViewProps {
  plans: MembershipPlan[];
  currencySymbol: string;
  refreshKey: number;
  onSuccess: () => void;
  onCancel: () => void;
  onEditClient: (client: ClientItem) => void;
  onViewProfile: (clientId: string) => void;
  onDataChanged: () => void;
}

export function AddClientView({
  plans,
  currencySymbol,
  refreshKey,
  onSuccess,
  onCancel,
  onEditClient,
  onViewProfile,
  onDataChanged,
}: AddClientViewProps) {
  const { showToast } = useToast();
  const activePlans = plans.filter((p) => p.isActive);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [age, setAge] = useState('25');
  const [address, setAddress] = useState('');
  const [planId, setPlanId] = useState(activePlans[0]?._id || plans[0]?._id || '');

  // Manual dates: intentionally empty by default so admin sets them explicitly
  const [joiningDate, setJoiningDate] = useState('');
  const [membershipEndDate, setMembershipEndDate] = useState('');

  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Paid');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [paidAmount, setPaidAmount] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [profilePhoto, setProfilePhoto] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Registered clients list right inside Add Client screen for immediate Edit / Delete
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [clientsLoading, setClientsLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<ClientItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!planId && activePlans[0]?._id) {
      setPlanId(activePlans[0]._id);
    }
  }, [activePlans, planId]);

  useEffect(() => {
    const selected = plans.find((p) => p._id === planId);
    if (selected) {
      setPaidAmount(String(selected.price));
    }
  }, [planId, plans]);

  const loadClients = useCallback(async () => {
    setClientsLoading(true);
    try {
      const res = await apiFetch<{ clients: ClientItem[] }>('/api/clients?limit=all&sort=desc');
      setClients(res.clients);
    } catch {
      // ignore initial list error
    } finally {
      setClientsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClients();
  }, [loadClients, refreshKey]);

  async function handleAutoCalculateEndDate() {
    if (!planId) return;
    if (!joiningDate) {
      showToast('Please select a Joining Date first.', 'info');
      return;
    }
    try {
      const res = await apiFetch<{ membershipEndDate: string }>(
        `/api/clients/preview-dates?planId=${encodeURIComponent(planId)}&joiningDate=${encodeURIComponent(joiningDate)}`
      );
      setMembershipEndDate(res.membershipEndDate.slice(0, 10));
    } catch {
      showToast('Failed to calculate end date from plan.', 'error');
    }
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      showToast('Please select a PNG, JPG, or WebP image.', 'error');
      return;
    }
    if (file.size > 1_200_000) {
      showToast('Image must be smaller than 1.2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProfilePhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function resetForm() {
    setFullName('');
    setPhone('');
    setEmail('');
    setGender('Male');
    setAge('25');
    setAddress('');
    setJoiningDate('');
    setMembershipEndDate('');
    setPaymentStatus('Paid');
    setPaymentMethod('Card');
    setTransactionId('');
    setEmergencyContact('');
    setProfilePhoto('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    if (!joiningDate || !membershipEndDate) {
      setErrorMsg('Please set both Joining Date and Membership End Date.');
      return;
    }
    if (membershipEndDate < joiningDate) {
      setErrorMsg('Membership End Date cannot be earlier than Joining Date.');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/api/clients', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          phone,
          email,
          gender,
          age: Number(age),
          address,
          planId,
          joiningDate,
          membershipEndDate,
          paymentStatus,
          paymentMethod,
          paidAmount: paymentStatus === 'Partial' ? Number(paidAmount) : undefined,
          transactionId,
          emergencyContact,
          profilePhoto,
        }),
      });
      showToast(`${fullName} registered. Dates are now locked.`);
      resetForm();
      onSuccess();
      loadClients();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to register client.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/clients/${deleteTarget._id}`, { method: 'DELETE' });
      showToast(`Deleted ${deleteTarget.fullName} (${deleteTarget.clientId}).`);
      setDeleteTarget(null);
      onDataChanged();
      loadClients();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete client.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  const selectedPlan = plans.find((p) => p._id === planId);

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Client Directory</span>
          </button>
          <h2 className="font-display text-2xl font-bold text-white">New Client Registration</h2>
          <p className="text-sm text-zinc-400 mt-1">
            Set Joining Date and Membership End Date manually below. Once saved, both dates become permanently non-editable.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-white/[0.08] bg-[#181818] p-6 sm:p-8 space-y-6"
      >
        {/* Client ID + Manual Joining & End Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-6 border-b border-white/[0.08]">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1.5">
              <Lock className="w-3.5 h-3.5 text-[#B6FF00]" />
              <span>Client ID (Auto Generated)</span>
            </label>
            <input
              type="text"
              readOnly
              disabled
              value="Auto-assigned (GYM-XXXX)"
              className="w-full rounded-lg border border-white/[0.06] bg-[#121212] px-3.5 py-2.5 font-mono text-xs text-zinc-400 cursor-not-allowed"
            />
          </div>

          <div>
            <label htmlFor="manual-joining-date" className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 mb-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#B6FF00]" />
              <span>Joining Date *</span>
            </label>
            <input
              id="manual-joining-date"
              type="date"
              required
              value={joiningDate}
              onChange={(e) => setJoiningDate(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#121212] px-3.5 py-2.5 font-mono text-sm text-white tabular-nums focus:border-[#B6FF00] focus:outline-none [color-scheme:dark]"
            />
            <p className="mt-1 text-[11px] text-zinc-500 font-mono tabular-nums">
              {joiningDate ? `Saved as: ${formatDDMMYYYY(joiningDate)}` : 'Select joining date manually'}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="manual-end-date" className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <Calendar className="w-3.5 h-3.5 text-[#B6FF00]" />
                <span>Membership End Date *</span>
              </label>
              <button
                type="button"
                onClick={handleAutoCalculateEndDate}
                title="Calculate end date from Joining Date and selected plan"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B6FF00] hover:underline whitespace-nowrap"
              >
                <Calculator className="w-3 h-3" />
                <span>Use plan</span>
              </button>
            </div>
            <input
              id="manual-end-date"
              type="date"
              required
              min={joiningDate || undefined}
              value={membershipEndDate}
              onChange={(e) => setMembershipEndDate(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#121212] px-3.5 py-2.5 font-mono text-sm text-white tabular-nums focus:border-[#B6FF00] focus:outline-none [color-scheme:dark]"
            />
            <p className="mt-1 text-[11px] text-zinc-500 font-mono tabular-nums">
              {membershipEndDate
                ? `Saved as: ${formatDDMMYYYY(membershipEndDate)} (locked after save)`
                : 'Select end date manually'}
            </p>
          </div>
        </div>

        {/* Personal Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Jordan Mercer"
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#B6FF00] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Phone Number *</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 555-390-1122"
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#B6FF00] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="member@email.com"
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#B6FF00] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Gender *</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                className="w-full rounded-lg border border-white/10 bg-[#121212] px-3 py-2.5 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Age *</label>
              <input
                type="number"
                required
                min={12}
                max={100}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2.5 font-mono text-sm text-white tabular-nums focus:border-[#B6FF00] focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Address *</label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street address, apartment, city"
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#B6FF00] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Emergency Contact *</label>
            <input
              type="text"
              required
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              placeholder="Contact Name & Phone (e.g. Sarah Mercer +1 555-390-0000)"
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#B6FF00] focus:outline-none"
            />
          </div>
        </div>

        {/* Plan & Billing */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-6 border-t border-white/[0.08]">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Membership Plan *</label>
            <select
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
            >
              {(activePlans.length > 0 ? activePlans : plans).map((plan) => (
                <option key={plan._id} value={plan._id}>
                  {plan.name} ({plan.durationMonths} mo) — {formatCurrency(plan.price, currencySymbol)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Membership Amount</label>
            <input
              type="text"
              readOnly
              disabled
              value={
                selectedPlan
                  ? formatCurrency(selectedPlan.price, currencySymbol)
                  : formatCurrency(0, currencySymbol)
              }
              className="w-full rounded-lg border border-white/[0.06] bg-[#121212] px-3.5 py-2.5 font-mono text-sm font-semibold text-white tabular-nums cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Payment Status *</label>
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
            >
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Pending">Pending</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2.5 text-sm text-white focus:border-[#B6FF00] focus:outline-none"
            >
              <option value="Card">Card</option>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>

          {paymentStatus === 'Partial' && (
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Paid Amount ({currencySymbol})
              </label>
              <input
                type="number"
                required
                min={1}
                max={selectedPlan?.price || 10000}
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2.5 font-mono text-sm text-white tabular-nums focus:border-[#B6FF00] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Transaction ID (Optional)
            </label>
            <input
              type="text"
              value={transactionId}
              onChange={(e) => setTransactionId(e.target.value)}
              placeholder="Auto-generated if empty"
              className="w-full rounded-lg border border-white/10 bg-[#121212] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-zinc-500 focus:border-[#B6FF00] focus:outline-none"
            />
          </div>

          {/* Optional Profile Photo */}
          <div className="sm:col-span-2 lg:col-span-4 pt-2">
            <label className="block text-xs font-medium text-zinc-300 mb-2">
              Profile Photo (Optional)
            </label>
            <div className="flex flex-wrap items-center gap-4">
              {profilePhoto ? (
                <img
                  src={profilePhoto}
                  alt="Client preview"
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-lg object-cover border border-white/15"
                />
              ) : (
                <div className="w-14 h-14 rounded-lg border border-dashed border-white/20 bg-[#121212] flex items-center justify-center text-xs text-zinc-500">
                  Photo
                </div>
              )}
              <label className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#222222] px-4 py-2 text-xs font-medium text-white hover:bg-white/10 cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5 text-[#B6FF00]" />
                <span>Upload Image (PNG/JPG)</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              {profilePhoto && (
                <button
                  type="button"
                  onClick={() => setProfilePhoto('')}
                  className="text-xs text-zinc-400 hover:text-red-400"
                >
                  Remove photo
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={resetForm}
            className="px-4 py-2.5 rounded-lg border border-white/10 text-sm font-medium text-zinc-300 hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
          >
            Clear Form
          </button>
          <button
            type="submit"
            disabled={submitting || !planId}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#B6FF00] text-sm font-semibold text-[#111111] hover:bg-[#c8ff3d] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>{submitting ? 'Saving Client...' : 'Save & Register Client'}</span>
          </button>
        </div>
      </form>

      {/* Registered Clients Quick Management (Edit & Delete directly from Add Client) */}
      <div className="rounded-xl border border-white/[0.08] bg-[#181818] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Registered Clients ({clients.length})
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Edit details or delete clients directly below. Joining &amp; End dates remain locked after save.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#141414] text-xs font-medium text-zinc-400 border-b border-white/[0.08]">
              <tr>
                <th className="px-4 py-3">Client ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Joining Date</th>
                <th className="px-4 py-3">End Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Edit / Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {clientsLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-zinc-400">
                    Loading clients...
                  </td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-zinc-400">
                    No clients saved yet. Use the form above to register your first client.
                  </td>
                </tr>
              ) : (
                clients.map((c) => (
                  <tr key={c._id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-xs text-[#B6FF00] tabular-nums">{c.clientId}</td>
                    <td className="px-4 py-3 font-medium text-white">{c.fullName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-300 tabular-nums">{c.phone}</td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-300 tabular-nums">
                      {c.joiningDateFormatted}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-white tabular-nums">
                      {c.membershipEndDateFormatted}
                    </td>
                    <td className="px-4 py-3">
                      <MembershipStatusBadge status={c.membershipStatus} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewProfile(c._id)}
                          title="View Client"
                          className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditClient(c)}
                          title="Edit Client"
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#222222] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/10"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
                          title="Delete Client"
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Client Record"
        description={
          deleteTarget
            ? `Are you sure you want to permanently delete ${deleteTarget.fullName} (${deleteTarget.clientId})?`
            : ''
        }
        confirmLabel="Delete Client"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
