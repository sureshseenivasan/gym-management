/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { AdminLoginView } from './components/auth/AdminLoginView';
import { AdminShell } from './components/layout/AdminShell';
import { DashboardView } from './components/dashboard/DashboardView';
import { ClientsView } from './components/clients/ClientsView';
import { AddClientView } from './components/clients/AddClientView';
import { EditClientModal } from './components/clients/EditClientModal';
import { ClientProfileModal } from './components/clients/ClientProfileModal';
import { RenewMembershipModal } from './components/clients/RenewMembershipModal';
import { PlansView } from './components/plans/PlansView';
import { RenewalsView } from './components/renewals/RenewalsView';
import { PaymentsView } from './components/payments/PaymentsView';
import { ExpiringView } from './components/notifications/ExpiringView';
import { ReportsView } from './components/reports/ReportsView';
import { SettingsView } from './components/settings/SettingsView';
import {
  ClientItem,
  DashboardData,
  ExpiryNotification,
  MembershipPlan,
  NavSection,
} from './types/gym';
import { apiFetch } from './utils/api';

function GymPortalApp() {
  const { admin, loading } = useAuth();
  const { showToast } = useToast();

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [refreshKey, setRefreshKey] = useState(0);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [notifications, setNotifications] = useState<ExpiryNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Shared modals reachable from Dashboard, Clients, Expiring, or Renewals
  const [profileClientId, setProfileClientId] = useState<string | null>(null);
  const [editingClient, setEditingClient] = useState<ClientItem | null>(null);
  const [renewingClient, setRenewingClient] = useState<ClientItem | null>(null);

  const adminId = admin?._id ?? null;

  useEffect(() => {
    setActiveSection('dashboard');
    setProfileClientId(null);
    setEditingClient(null);
    setRenewingClient(null);
  }, [adminId]);

  const loadCoreData = useCallback(async () => {
    if (!admin) return;
    setDashLoading(true);
    try {
      const [dashRes, plansRes, notifRes] = await Promise.all([
        apiFetch<DashboardData>('/api/dashboard/stats'),
        apiFetch<{ plans: MembershipPlan[] }>('/api/plans'),
        apiFetch<{ notifications: ExpiryNotification[]; unreadCount: number }>('/api/notifications'),
      ]);
      setDashboard(dashRes);
      setPlans(plansRes.plans);
      setNotifications(notifRes.notifications);
      setUnreadCount(notifRes.unreadCount);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load portal data.', 'error');
    } finally {
      setDashLoading(false);
    }
  }, [admin, showToast]);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData, refreshKey]);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  async function openRenewById(clientIdOrRef: string) {
    try {
      const res = await apiFetch<{ client: ClientItem }>(
        `/api/clients/${encodeURIComponent(clientIdOrRef)}`
      );
      setProfileClientId(null);
      setRenewingClient(res.client);
    } catch {
      showToast('Could not load client for renewal.', 'error');
    }
  }

  async function handleMarkNotificationRead(id: string) {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      showToast('Failed to update notification.', 'error');
    }
  }

  async function handleMarkAllRead() {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      showToast('All expiry alerts marked as read.');
    } catch {
      showToast('Failed to mark alerts read.', 'error');
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0F17] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#38BDF8] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!admin) {
    return <AdminLoginView />;
  }

  const currencySymbol = admin.currencySymbol || '₹';

  return (
    <AdminShell
      activeSection={activeSection}
      onNavigate={setActiveSection}
      notifications={notifications}
      unreadCount={unreadCount}
      onMarkNotificationRead={handleMarkNotificationRead}
      onMarkAllRead={handleMarkAllRead}
    >
      {activeSection === 'dashboard' && (
        <DashboardView
          data={dashboard}
          loading={dashLoading}
          currencySymbol={currencySymbol}
          onNavigate={setActiveSection}
          onViewClient={(id) => setProfileClientId(id)}
          onRenewClient={(id) => openRenewById(id)}
        />
      )}

      {activeSection === 'clients' && (
        <ClientsView
          plans={plans}
          refreshKey={refreshKey}
          onAddClient={() => setActiveSection('add-client')}
          onViewProfile={(id) => setProfileClientId(id)}
          onEditClient={(c) => setEditingClient(c)}
          onRenewClient={(c) => setRenewingClient(c)}
          onDataChanged={triggerRefresh}
        />
      )}

      {activeSection === 'add-client' && (
        <AddClientView
          plans={plans}
          currencySymbol={currencySymbol}
          refreshKey={refreshKey}
          onSuccess={() => {
            triggerRefresh();
          }}
          onCancel={() => setActiveSection('clients')}
          onEditClient={(c) => setEditingClient(c)}
          onViewProfile={(id) => setProfileClientId(id)}
          onDataChanged={triggerRefresh}
        />
      )}

      {activeSection === 'plans' && (
        <PlansView plans={plans} currencySymbol={currencySymbol} onChanged={triggerRefresh} />
      )}

      {activeSection === 'renewals' && (
        <RenewalsView
          refreshKey={refreshKey}
          currencySymbol={currencySymbol}
          onRenewClient={(c) => setRenewingClient(c)}
          onViewProfile={(id) => setProfileClientId(id)}
        />
      )}

      {activeSection === 'payments' && (
        <PaymentsView
          refreshKey={refreshKey}
          currencySymbol={currencySymbol}
          onDataChanged={triggerRefresh}
        />
      )}

      {activeSection === 'expiring' && (
        <ExpiringView
          notifications={notifications}
          unreadCount={unreadCount}
          onMarkRead={handleMarkNotificationRead}
          onMarkAllRead={handleMarkAllRead}
          onRenewClient={(id) => openRenewById(id)}
          onViewClient={(id) => setProfileClientId(id)}
        />
      )}

      {activeSection === 'reports' && (
        <ReportsView refreshKey={refreshKey} currencySymbol={currencySymbol} />
      )}

      {activeSection === 'settings' && <SettingsView />}

      {/* Modals */}
      {profileClientId && (
        <ClientProfileModal
          clientId={profileClientId}
          currencySymbol={currencySymbol}
          onClose={() => setProfileClientId(null)}
          onEdit={(c) => {
            setProfileClientId(null);
            setEditingClient(c);
          }}
          onRenew={(c) => {
            setProfileClientId(null);
            setRenewingClient(c);
          }}
        />
      )}

      {editingClient && (
        <EditClientModal
          client={editingClient}
          onClose={() => setEditingClient(null)}
          onUpdated={() => {
            setEditingClient(null);
            triggerRefresh();
          }}
          onDeleted={() => {
            setEditingClient(null);
            triggerRefresh();
          }}
        />
      )}

      {renewingClient && (
        <RenewMembershipModal
          client={renewingClient}
          plans={plans}
          currencySymbol={currencySymbol}
          onClose={() => setRenewingClient(null)}
          onRenewed={() => {
            setRenewingClient(null);
            triggerRefresh();
          }}
        />
      )}
    </AdminShell>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <GymPortalApp />
      </AuthProvider>
    </ToastProvider>
  );
}
