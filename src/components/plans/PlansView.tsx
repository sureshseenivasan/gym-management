import React, { useState } from 'react';
import { Plus, Edit3, Trash2, Check, X } from 'lucide-react';
import { MembershipPlan } from '../../types/gym';
import { apiFetch } from '../../utils/api';
import { formatCurrency } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface PlansViewProps {
  plans: MembershipPlan[];
  currencySymbol: string;
  onChanged: () => void;
}

export function PlansView({ plans, currencySymbol, onChanged }: PlansViewProps) {
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MembershipPlan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MembershipPlan | null>(null);

  const [name, setName] = useState('');
  const [durationMonths, setDurationMonths] = useState('1');
  const [price, setPrice] = useState('59');
  const [description, setDescription] = useState('');
  const [featuresText, setFeaturesText] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  function openCreate() {
    setEditing(null);
    setName('');
    setDurationMonths('1');
    setPrice('59');
    setDescription('');
    setFeaturesText('Full Gym Floor Access\nLocker & Shower Facilities');
    setIsActive(true);
    setModalOpen(true);
  }

  function openEdit(plan: MembershipPlan) {
    setEditing(plan);
    setName(plan.name);
    setDurationMonths(String(plan.durationMonths));
    setPrice(String(plan.price));
    setDescription(plan.description);
    setFeaturesText(plan.features.join('\n'));
    setIsActive(plan.isActive);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const features = featuresText
      .split('\n')
      .map((f) => f.trim())
      .filter(Boolean);

    try {
      if (editing) {
        await apiFetch(`/api/plans/${editing._id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name,
            durationMonths: Number(durationMonths),
            price: Number(price),
            description,
            features,
            isActive,
          }),
        });
        showToast(`Updated ${name}.`);
      } else {
        await apiFetch('/api/plans', {
          method: 'POST',
          body: JSON.stringify({
            name,
            durationMonths: Number(durationMonths),
            price: Number(price),
            description,
            features,
            isActive,
          }),
        });
        showToast(`Created ${name}.`);
      }
      setModalOpen(false);
      onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save plan.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/plans/${deleteTarget._id}`, { method: 'DELETE' });
      showToast(`Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
      onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Membership Tiers & Pricing</h2>
          <p className="text-sm text-zinc-400 mt-1">
            Configure durations (in calendar months) and pricing used for automatic client expiry calculations.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2.5 text-xs font-semibold text-[#08101C] hover:bg-[#7DD3FC] whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create Plan</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {plans.map((plan) => (
          <div
            key={plan._id}
            className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#131B29]/85 p-6 hover:border-white/20 transition-colors"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[#38BDF8] tabular-nums">
                    {plan.durationMonths} {plan.durationMonths === 1 ? 'Month' : 'Months'}
                  </p>
                  <h3 className="font-display text-lg font-bold text-white mt-1">{plan.name}</h3>
                </div>
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                    plan.isActive
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-zinc-700 bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {plan.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              <p className="mt-4 font-mono text-3xl font-bold text-white tabular-nums">
                {formatCurrency(plan.price, currencySymbol)}
              </p>
              <p className="mt-2 text-xs text-zinc-400 leading-relaxed min-h-[36px]">
                {plan.description || 'Standard club access membership.'}
              </p>

              <ul className="mt-5 space-y-2 border-t border-white/[0.08] pt-4">
                {plan.features.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-zinc-300">
                    <Check className="w-3.5 h-3.5 text-[#38BDF8] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => openEdit(plan)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#1A2436] px-3 py-2 text-xs font-medium text-white hover:bg-white/10"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Plan</span>
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(plan)}
                aria-label={`Delete ${plan.name}`}
                className="p-2 rounded-lg border border-white/10 text-zinc-400 hover:text-red-400 hover:border-red-500/30"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create / Edit Plan Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-white/10 bg-[#131B29] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h3 className="font-display text-lg font-semibold text-white">
                {editing ? 'Configure Membership Plan' : 'Create Membership Plan'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Plan Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. 6 Months Membership"
                  className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Duration (Months) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={60}
                    value={durationMonths}
                    onChange={(e) => setDurationMonths(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2 font-mono text-sm text-white tabular-nums focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Price ({currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2 font-mono text-sm text-white tabular-nums focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short plan summary"
                  className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Features (One per line)
                </label>
                <textarea
                  rows={3}
                  value={featuresText}
                  onChange={(e) => setFeaturesText(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0D131E] px-3.5 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-[#38BDF8] rounded"
                />
                <span>Plan is active and available for new registrations & renewals</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-white/10 text-sm font-medium text-zinc-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-[#38BDF8] text-sm font-semibold text-[#08101C] hover:bg-[#7DD3FC] disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : editing ? 'Update Plan' : 'Create Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Membership Plan"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? Existing clients will retain their snapshot plan name and dates.`
            : ''
        }
        confirmLabel="Delete Plan"
        destructive
        loading={submitting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
