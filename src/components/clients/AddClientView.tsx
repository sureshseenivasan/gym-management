import React, { useEffect, useState } from 'react';
import { Lock, Upload, UserPlus, ArrowLeft } from 'lucide-react';
import { MembershipPlan, PaymentMethod, PaymentStatus } from '../../types/gym';
import { apiFetch } from '../../utils/api';
import { formatCurrency } from '../../utils/format';
import { useToast } from '../../context/ToastContext';

interface AddClientViewProps {
  plans: MembershipPlan[];
  currencySymbol: string;
  onSuccess: () => void;
  onCancel: () => void;
}

interface PreviewDates {
  joiningDateFormatted: string;
  membershipEndDateFormatted: string;
  amount: number;
  planName: string;
  durationMonths: number;
}

export function AddClientView({ plans, currencySymbol, onSuccess, onCancel }: AddClientViewProps) {
  const { showToast } = useToast();
  const activePlans = plans.filter((p) => p.isActive);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [age, setAge] = useState('25');
  const [address, setAddress] = useState('');
  const [planId, setPlanId] = useState(activePlans[0]?._id || plans[0]?._id || '');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Paid');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [paidAmount, setPaidAmount] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [profilePhoto, setProfilePhoto] = useState('');

  const [preview, setPreview] = useState<PreviewDates | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!planId && activePlans[0]?._id) {
      setPlanId(activePlans[0]._id);
    }
  }, [activePlans, planId]);

  useEffect(() => {
    if (!planId) return;
    let cancelled = false;
    apiFetch<PreviewDates>(`/api/clients/preview-dates?planId=${encodeURIComponent(planId)}`)
      .then((res) => {
        if (!cancelled) {
          setPreview(res);
          setPaidAmount(String(res.amount));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [planId]);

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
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
          paymentStatus,
          paymentMethod,
          paidAmount: paymentStatus === 'Partial' ? Number(paidAmount) : undefined,
          transactionId,
          emergencyContact,
          profilePhoto,
        }),
      });
      showToast(`${fullName} registered successfully.`);
      onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to register client.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const selectedPlan = plans.find((p) => p._id === planId);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Clients</span>
          </button>
          <h2 className="font-display text-2xl font-bold text-white">New Client Registration</h2>
          <p className="text-sm text-zinc-400 mt-1">
            Client ID, Joining Date, and Membership End Date are automatically assigned and locked on the server.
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
        {/* System-Locked Identifiers & Dates */}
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
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1.5">
              <Lock className="w-3.5 h-3.5 text-[#B6FF00]" />
              <span>Joining Date (DD-MM-YYYY)</span>
            </label>
            <input
              type="text"
              readOnly
              disabled
              value={preview?.joiningDateFormatted || 'Loading...'}
              className="w-full rounded-lg border border-white/[0.06] bg-[#121212] px-3.5 py-2.5 font-mono text-sm font-medium text-white tabular-nums cursor-not-allowed"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1.5">
              <Lock className="w-3.5 h-3.5 text-[#B6FF00]" />
              <span>Membership End Date (Auto)</span>
            </label>
            <input
              type="text"
              readOnly
              disabled
              value={preview?.membershipEndDateFormatted || 'Loading...'}
              className="w-full rounded-lg border border-white/[0.06] bg-[#121212] px-3.5 py-2.5 font-mono text-sm font-semibold text-[#B6FF00] tabular-nums cursor-not-allowed"
            />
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
            onClick={onCancel}
            className="px-4 py-2.5 rounded-lg border border-white/10 text-sm font-medium text-zinc-300 hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !planId}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#B6FF00] text-sm font-semibold text-[#111111] hover:bg-[#c8ff3d] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>{submitting ? 'Registering Client...' : 'Register Client'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
