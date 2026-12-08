import React, { useState } from 'react';
import { Lock, Trash2, X } from 'lucide-react';
import { ClientItem, PaymentStatus } from '../../types/gym';
import { apiFetch } from '../../utils/api';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface EditClientModalProps {
  client: ClientItem;
  onClose: () => void;
  onUpdated: () => void;
  onDeleted?: () => void;
}

export function EditClientModal({ client, onClose, onUpdated, onDeleted }: EditClientModalProps) {
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(client.fullName);
  const [phone, setPhone] = useState(client.phone);
  const [email, setEmail] = useState(client.email);
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>(client.gender);
  const [age, setAge] = useState(String(client.age));
  const [address, setAddress] = useState(client.address);
  const [emergencyContact, setEmergencyContact] = useState(client.emergencyContact);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(client.paymentStatus);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await apiFetch(`/api/clients/${client._id}`, {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          phone,
          email,
          gender,
          age: Number(age),
          address,
          emergencyContact,
          paymentStatus,
        }),
      });
      showToast(`Updated ${fullName}'s profile.`);
      onUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update client.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await apiFetch(`/api/clients/${client._id}`, { method: 'DELETE' });
      showToast(`Deleted ${client.fullName} (${client.clientId}).`);
      setConfirmDeleteOpen(false);
      if (onDeleted) {
        onDeleted();
      } else {
        onUpdated();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete client.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
      >
        <div className="w-full max-w-2xl rounded-xl border border-white/10 bg-[#131B29] p-6 shadow-2xl my-8">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <div>
              <h3 className="font-display text-xl font-semibold text-white">Edit Client Details</h3>
              <p className="font-mono text-xs text-zinc-400 mt-0.5">{client.clientId} · {client.planName}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="text-zinc-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Uneditable Locked Dates */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1">
                <Lock className="w-3 h-3 text-[#38BDF8]" />
                <span>Joining Date (Non-Editable)</span>
              </label>
              <input
                type="text"
                readOnly
                disabled
                value={client.joiningDateFormatted}
                className="w-full rounded-lg border border-white/[0.06] bg-[#0D131E] px-3 py-2 font-mono text-sm text-zinc-400 tabular-nums cursor-not-allowed"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1">
                <Lock className="w-3 h-3 text-[#38BDF8]" />
                <span>End Date (Non-Editable)</span>
              </label>
              <input
                type="text"
                readOnly
                disabled
                value={client.membershipEndDateFormatted}
                className="w-full rounded-lg border border-white/[0.06] bg-[#0D131E] px-3 py-2 font-mono text-sm text-zinc-400 tabular-nums cursor-not-allowed"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSave} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Phone Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                  className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Age</label>
                <input
                  type="number"
                  required
                  min={12}
                  max={100}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-300 mb-1">Address</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Emergency Contact</label>
              <input
                type="text"
                required
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Payment Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
              >
                <option value="Paid">Paid</option>
                <option value="Partial">Partial</option>
                <option value="Pending">Pending</option>
              </select>
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-500/30 bg-red-500/10 text-sm font-medium text-red-300 hover:bg-red-500/20"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Client</span>
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-white/10 text-sm font-medium text-zinc-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-[#38BDF8] text-sm font-semibold text-[#08101C] hover:bg-[#7DD3FC] disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Client Record"
        description={`Are you sure you want to permanently delete ${client.fullName} (${client.clientId})? Membership history and expiry notifications for this client will also be removed.`}
        confirmLabel="Delete Client"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}
