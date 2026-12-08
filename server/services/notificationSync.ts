import { db, type ClientRecord } from '../db.ts';
import { computeMembershipStatus, formatDDMMYYYY, getTodayUTC } from '../utils/dates.ts';
import { sendClientExpiryAlertOnce } from './messaging.ts';

let activeSyncPromise: Promise<{ dispatchedAlerts: number }> | null = null;

async function runSyncExpiryNotifications(): Promise<{ dispatchedAlerts: number }> {
  const [clients, admin] = await Promise.all([db.getAllClients(), db.findFirstAdmin()]);
  const gymName = admin?.gymName || 'F and F';
  const gymPhone = admin?.gymPhone || '';
  const today = getTodayUTC();
  let dispatchedAlerts = 0;

  for (const client of clients) {
    const { status, daysRemaining } = computeMembershipStatus(client.membershipEndDate, today);
    const expiryFormatted = formatDDMMYYYY(client.membershipEndDate);

    // Automated Client Email + SMS Expiry Reminders (15 days before, 5 days before, and on expiry — sent once per cycle)
    if (daysRemaining <= 15 && daysRemaining > 5) {
      const res15 = await sendClientExpiryAlertOnce({
        client,
        tier: '15d',
        daysRemaining,
        gymName,
        gymPhone,
      });
      dispatchedAlerts += res15.dispatchedCount;
    } else if (daysRemaining <= 5 && daysRemaining >= 0) {
      const res5 = await sendClientExpiryAlertOnce({
        client,
        tier: '5d',
        daysRemaining,
        gymName,
        gymPhone,
      });
      dispatchedAlerts += res5.dispatchedCount;
    } else if (daysRemaining < 0) {
      const resExp = await sendClientExpiryAlertOnce({
        client,
        tier: 'expired',
        daysRemaining,
        gymName,
        gymPhone,
      });
      dispatchedAlerts += resExp.dispatchedCount;
    }

    let category:
      | 'expiring_15d'
      | 'expiring_7d'
      | 'expiring_5d'
      | 'expiring_3d'
      | 'expiring_1d'
      | 'expired'
      | null = null;
    let title = '';
    let message = '';

    if (status === 'Expired') {
      category = 'expired';
      title = 'Membership Expired';
      const overdueDays = Math.abs(daysRemaining);
      message = `${client.fullName} (${client.clientId}) expired ${
        overdueDays === 0 ? 'today' : `${overdueDays} day${overdueDays === 1 ? '' : 's'} ago`
      } on ${expiryFormatted}.`;
    } else if (daysRemaining <= 1) {
      category = 'expiring_1d';
      title = daysRemaining === 0 ? 'Expires Today' : 'Expires Tomorrow';
      message = `${client.fullName} (${client.clientId}) ${
        daysRemaining === 0 ? 'expires today' : 'expires tomorrow'
      } (${expiryFormatted}).`;
    } else if (daysRemaining <= 3) {
      category = 'expiring_3d';
      title = 'Expiring in 3 Days';
      message = `${client.fullName} (${client.clientId}) expires in ${daysRemaining} days on ${expiryFormatted}.`;
    } else if (daysRemaining <= 5) {
      category = 'expiring_5d';
      title = 'Expiring in 5 Days (Alert Sent)';
      message = `${client.fullName} (${client.clientId}) expires in ${daysRemaining} days on ${expiryFormatted}. 5-day SMS & Email alert triggered.`;
    } else if (daysRemaining <= 7) {
      category = 'expiring_7d';
      title = 'Expiring in 7 Days';
      message = `${client.fullName} (${client.clientId}) expires in ${daysRemaining} days on ${expiryFormatted}.`;
    } else if (daysRemaining <= 15) {
      category = 'expiring_15d';
      title = 'Expiring in 15 Days (Alert Sent)';
      message = `${client.fullName} (${client.clientId}) expires in ${daysRemaining} days on ${expiryFormatted}. 15-day SMS & Email alert triggered.`;
    }

    if (category) {
      const uniqueKey = `${client.clientId}:${category}:${client.membershipEndDate.slice(0, 10)}`;
      await db.removeStaleNotificationsForClient(client._id, uniqueKey);
      await db.upsertNotification({
        clientRef: client._id,
        clientId: client.clientId,
        clientName: client.fullName,
        phone: client.phone,
        category,
        title,
        message,
        expiryDate: client.membershipEndDate,
        daysRemaining,
        uniqueKey,
      });
    } else {
      await db.removeStaleNotificationsForClient(client._id);
    }
  }

  return { dispatchedAlerts };
}

export async function syncExpiryNotifications(): Promise<{ dispatchedAlerts: number }> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }
  activeSyncPromise = runSyncExpiryNotifications().finally(() => {
    activeSyncPromise = null;
  });
  return activeSyncPromise;
}

export function enrichClient(client: ClientRecord) {
  const { status, daysRemaining } = computeMembershipStatus(client.membershipEndDate);
  return {
    ...client,
    membershipStatus: status,
    daysRemaining,
    joiningDateFormatted: formatDDMMYYYY(client.joiningDate),
    membershipEndDateFormatted: formatDDMMYYYY(client.membershipEndDate),
  };
}
