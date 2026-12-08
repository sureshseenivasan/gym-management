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

function getTodayInputDate(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function calculateCalendarEndDDMMYYYY(joinIsoDate: string, durationMonths: number): string {
  if (!joinIsoDate || !durationMonths) return 'Select plan & join date';
  const parts = joinIsoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 'Invalid date';
  const [startYear, startMonth1, startDay] = parts;
  const startMonth = startMonth1 - 1;
  const totalMonths = startMonth + durationMonths;
  const targetYear = startYear + Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const daysInTarget = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(startDay, daysInTarget);
  const dd = String(clampedDay).padStart(2, '0');
  const mm = String(targetMonth + 1).padStart(2, '0');
  return `${dd}-${mm}-${targetYear}`;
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
  const [emergencyContact, setEmergencyContact] = useState('');

  // Plan & Dates (placed at bottom near plans)
  const [planId, setPlanId] = useState(activePlans[0]?._id || plans[0]?._id || '');
  const [joiningDate, setJoiningDate] = useState(getTodayInputDate);
  const [endDateFormatted, setEndDateFormatted] = useState('');

  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Paid');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [paidAmount, setPaidAmount] = useState('');
  const [transactionId, setTransactionId] = useState('');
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
      if (joiningDate) {
        setEndDateFormatted(calculateCalendarEndDDMMYYYY(joiningDate, selected.durationMonths));
      }
    }
  }, [planId, joiningDate, plans]);

  // Keep server-computed end date synced whenever plan or editable joining date changes
  useEffect(() => {
    if (!planId || !joiningDate) return;
    let cancelled = false;
    apiFetch<{ membershipEndDateFormatted: string }>(
      `/api/clients/preview-dates?planId=${encodeURIComponent(planId)}&joiningDate=${encodeURIComponent(
        joiningDate
      )}`
    )
      .then((res) => {
        if (!cancelled) {
          setEndDateFormatted(res.membershipEndDateFormatted);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [planId, joiningDate]);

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
    setEmergencyContact('');
    setJoiningDate(getTodayInputDate());
    setPaymentStatus('Paid');
    setPaymentMethod('Card');
    setTransactionId('');
    setProfilePhoto('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    if (!joiningDate) {
      setErrorMsg('Please select a Joining Date.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{
        client: ClientItem;
        messaging?: { email?: { status: string }; sms?: { status: string } };
      }>('/api/clients', {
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
          paymentStatus,
          paymentMethod,
          paidAmount: paymentStatus === 'Partial' ? Number(paidAmount) : undefined,
          transactionId,
          emergencyContact,
          profilePhoto,
        }),
      });
      const emailDelivered = res.messaging?.email?.status === 'sent';
      const smsDelivered = res.messaging?.sms?.status === 'sent';
      showToast(
        emailDelivered || smsDelivered
          ? `${res.client.fullName} booked! Confirmation Email & SMS sent.`
          : `${res.client.fullName} booked! Confirmation Email & SMS logged (dates locked).`
      );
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
            Enter client details, pick a membership plan below to auto-fix the end date, and send booking confirmation via Email &amp; SMS.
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
        className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 p-6 sm:p-8 space-y-6"
      >
        {/* Client ID + Personal Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1.5">
              <Lock className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Client ID (Auto Generated)</span>
            </label>
            <input
              type="text"
              readOnly
              disabled
              value="Auto-assigned on save (GYM-XXXX)"
              className="w-full sm:max-w-xs rounded-lg border border-white/[0.06] bg-[#0D131E] px-3.5 py-2.5 font-mono text-xs text-zinc-400 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Jordan Mercer"
              className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Phone Number (for SMS) *</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 555-390-1122"
              className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Email Address (for Alerts) *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="member@email.com"
              className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Gender *</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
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
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2.5 font-mono text-sm text-white tabular-nums focus:border-[#38BDF8] focus:outline-none"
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
              className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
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
              className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
        </div>

        {/* Bottom Plan, Dates & Billing Section */}
        <div className="space-y-4 pt-6 border-t border-white/[0.08]">
          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              Plan Selection, Membership Dates &amp; Billing
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Joining Date is editable; selecting a Membership Plan automatically calculates and locks the End Date.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Membership Plan *</label>
              <select
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
              >
                {(activePlans.length > 0 ? activePlans : plans).map((plan) => (
                  <option key={plan._id} value={plan._id}>
                    {plan.name} ({plan.durationMonths} mo) — {formatCurrency(plan.price, currencySymbol)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="manual-joining-date" className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 mb-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Joining Date (Editable) *</span>
              </label>
              <input
                id="manual-joining-date"
                type="date"
                required
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0D131E] px-3.5 py-2.5 font-mono text-sm text-white tabular-nums focus:border-[#38BDF8] focus:outline-none [color-scheme:dark]"
              />
              <p className="mt-1 text-[11px] text-zinc-500 font-mono tabular-nums">
                {joiningDate ? `Format: ${formatDDMMYYYY(joiningDate)}` : ''}
              </p>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1.5">
                <Lock className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Membership End Date (Auto)</span>
              </label>
              <input
                type="text"
                readOnly
                disabled
                value={endDateFormatted || 'Select plan'}
                className="w-full rounded-lg border border-white/[0.06] bg-[#0D131E] px-3.5 py-2.5 font-mono text-sm font-semibold text-[#38BDF8] tabular-nums cursor-not-allowed"
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                Auto-fixed from plan ({selectedPlan?.durationMonths || 0} mo)
              </p>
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
                className="w-full rounded-lg border border-white/[0.06] bg-[#0D131E] px-3.5 py-2.5 font-mono text-sm font-semibold text-white tabular-nums cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Payment Status *</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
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
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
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
                  className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2.5 font-mono text-sm text-white tabular-nums focus:border-[#38BDF8] focus:outline-none"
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
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-zinc-500 focus:border-[#38BDF8] focus:outline-none"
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
                  <div className="w-14 h-14 rounded-lg border border-dashed border-white/20 bg-[#0D131E] flex items-center justify-center text-xs text-zinc-500">
                    Photo
                  </div>
                )}
                <label className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#1A2436] px-4 py-2 text-xs font-medium text-white hover:bg-white/10 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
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
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#38BDF8] text-sm font-semibold text-[#08101C] hover:bg-[#7DD3FC] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>{submitting ? 'Booking & Sending Alerts...' : 'Save Client & Send Email/SMS'}</span>
          </button>
        </div>
      </form>

      {/* Registered Clients Quick Management (Edit & Delete directly from Add Client) */}
      <div className="rounded-xl border border-white/[0.08] bg-[#131B29]/85 overflow-hidden">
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
            <thead className="bg-[#101622] text-xs font-medium text-zinc-400 border-b border-white/[0.08]">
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
                    <td className="px-4 py-3 font-mono text-xs text-[#38BDF8] tabular-nums">{c.clientId}</td>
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
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1A2436] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/10"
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
