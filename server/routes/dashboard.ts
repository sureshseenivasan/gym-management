import { Router, type Response } from 'express';
import { db } from '../db.ts';
import { requireAdmin, type AuthenticatedRequest } from '../middleware/auth.ts';
import { enrichClient, syncExpiryNotifications } from '../services/notificationSync.ts';
import { getTodayUTC } from '../utils/dates.ts';

const router = Router();
router.use(requireAdmin);

router.get('/stats', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    await syncExpiryNotifications();
    const [clients, payments, history, notifications] = await Promise.all([
      db.getAllClients(),
      db.getAllPayments(),
      db.getAllHistory(),
      db.getAllNotifications(),
    ]);

    const today = getTodayUTC();
    const currentYear = today.getUTCFullYear();
    const currentMonth = today.getUTCMonth();

    const enrichedClients = clients.map(enrichClient);
    const totalClients = enrichedClients.length;
    const activeClients = enrichedClients.filter((c) => c.membershipStatus === 'Active').length;
    const expiringSoonClients = enrichedClients.filter((c) => c.membershipStatus === 'Expiring Soon').length;
    const expiredClients = enrichedClients.filter((c) => c.membershipStatus === 'Expired').length;

    const newClientsThisMonth = enrichedClients.filter((c) => {
      const jd = new Date(c.joiningDate);
      return jd.getUTCFullYear() === currentYear && jd.getUTCMonth() === currentMonth;
    }).length;

    const totalRevenue = payments.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
    const monthlyRevenue = payments
      .filter((p) => {
        const pd = new Date(p.paymentDate);
        return pd.getUTCFullYear() === currentYear && pd.getUTCMonth() === currentMonth;
      })
      .reduce((sum, p) => sum + (p.paidAmount || 0), 0);

    const pendingRevenue = payments.reduce(
      (sum, p) => sum + Math.max(0, (p.amount || 0) - (p.paidAmount || 0)),
      0
    );

    // Build 6-month membership growth & revenue series ending on current month
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlySeries: Array<{
      label: string;
      year: number;
      month: number;
      newClients: number;
      renewals: number;
      revenue: number;
    }> = [];

    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(Date.UTC(currentYear, currentMonth - offset, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();

      const newCount = enrichedClients.filter((c) => {
        const jd = new Date(c.joiningDate);
        return jd.getUTCFullYear() === y && jd.getUTCMonth() === m;
      }).length;

      const renewalCount = history.filter((h) => {
        if (h.type !== 'Renewal') return false;
        const cd = new Date(h.createdAt);
        return cd.getUTCFullYear() === y && cd.getUTCMonth() === m;
      }).length;

      const rev = payments
        .filter((p) => {
          const pd = new Date(p.paymentDate);
          return pd.getUTCFullYear() === y && pd.getUTCMonth() === m;
        })
        .reduce((sum, p) => sum + (p.paidAmount || 0), 0);

      monthlySeries.push({
        label: `${monthNames[m]} ${String(y).slice(-2)}`,
        year: y,
        month: m,
        newClients: newCount,
        renewals: renewalCount,
        revenue: rev,
      });
    }

    const recentRegistrations = [...enrichedClients]
      .sort((a, b) => new Date(b.joiningDate).getTime() - new Date(a.joiningDate).getTime())
      .slice(0, 5);

    const recentlyExpired = enrichedClients
      .filter((c) => c.membershipStatus === 'Expired')
      .sort((a, b) => new Date(b.membershipEndDate).getTime() - new Date(a.membershipEndDate).getTime())
      .slice(0, 5);

    const expiringSoonList = enrichedClients
      .filter((c) => c.membershipStatus === 'Expiring Soon')
      .sort((a, b) => a.daysRemaining - b.daysRemaining)
      .slice(0, 5);

    res.json({
      stats: {
        totalClients,
        activeClients,
        expiredClients,
        expiringSoonClients,
        newClientsThisMonth,
        totalRevenue,
        monthlyRevenue,
        pendingRevenue,
        unreadNotifications: notifications.filter((n) => !n.isRead).length,
      },
      monthlySeries,
      recentRegistrations,
      recentlyExpired,
      expiringSoonList,
    });
  } catch {
    res.status(500).json({ error: 'Failed to compute dashboard statistics.' });
  }
});

export default router;
