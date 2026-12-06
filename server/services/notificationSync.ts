import { db, ClientRecord } from '../db.ts';
import { computeMembershipStatus, formatDDMMYYYY, getTodayUTC } from '../utils/dates.ts';

export async function syncExpiryNotifications(): Promise<void> {
  const clients = await db.getAllClients();
  const today = getTodayUTC();

  for (const client of clients) {
    const { status, daysRemaining } = computeMembershipStatus(client.membershipEndDate, today);
    const expiryFormatted = formatDDMMYYYY(client.membershipEndDate);

    let category: 'expiring_7d' | 'expiring_3d' | 'expiring_1d' | 'expired' | null = null;
    let title = '';
    let message = '';

    if (status === 'Expired') {
      category = 'expired';
      title = 'Membership Expired';
      const overdueDays = Math.abs(daysRemaining);
      message = `${client.fullName} (${client.clientId}) expired ${overdueDays === 0 ? 'today' : `${overdueDays} day${overdueDays === 1 ? '' : 's'} ago`} on ${expiryFormatted}.`;
    } else if (daysRemaining <= 1) {
      category = 'expiring_1d';
      title = daysRemaining === 0 ? 'Expires Today' : 'Expires Tomorrow';
      message = `${client.fullName} (${client.clientId}) ${daysRemaining === 0 ? 'expires today' : 'expires tomorrow'} (${expiryFormatted}).`;
    } else if (daysRemaining <= 3) {
      category = 'expiring_3d';
      title = 'Expiring in 3 Days';
      message = `${client.fullName} (${client.clientId}) expires in ${daysRemaining} days on ${expiryFormatted}.`;
    } else if (daysRemaining <= 7) {
      category = 'expiring_7d';
      title = 'Expiring in 7 Days';
      message = `${client.fullName} (${client.clientId}) expires in ${daysRemaining} days on ${expiryFormatted}.`;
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
