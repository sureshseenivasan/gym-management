import { Router, type Response } from 'express';
import { db } from '../db.ts';
import { requireAdmin, type AuthenticatedRequest } from '../middleware/auth.ts';
import { enrichClient } from '../services/notificationSync.ts';
import { formatDDMMYYYY, getTodayUTC } from '../utils/dates.ts';

const router = Router();
router.use(requireAdmin);

router.get('/', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const [clients, history, payments] = await Promise.all([
      db.getAllClients(),
      db.getAllHistory(),
      db.getAllPayments(),
    ]);

    const today = getTodayUTC();
    const currentYear = today.getUTCFullYear();
    const currentMonth = today.getUTCMonth();

    const enriched = clients.map(enrichClient);
    const activeClients = enriched.filter((c) => c.membershipStatus === 'Active');
    const expiringSoonClients = enriched.filter((c) => c.membershipStatus === 'Expiring Soon');
    const expiredClients = enriched.filter((c) => c.membershipStatus === 'Expired');
    const monthlyJoining = enriched.filter((c) => {
      const jd = new Date(c.joiningDate);
      return jd.getUTCFullYear() === currentYear && jd.getUTCMonth() === currentMonth;
    });

    const renewals = history
      .filter((h) => h.type === 'Renewal')
      .map((h) => ({
        ...h,
        startDateFormatted: formatDDMMYYYY(h.startDate),
        endDateFormatted: formatDDMMYYYY(h.endDate),
      }));

    const formattedPayments = payments.map((p) => ({
      ...p,
      paymentDateFormatted: formatDDMMYYYY(p.paymentDate),
      balanceDue: Math.max(0, p.amount - p.paidAmount),
    }));

    // Monthly revenue breakdown across all months present in payments
    const monthNames = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];
    const monthlyRevMap = new Map<
      string,
      { month: string; transactions: number; collected: number; billed: number; pending: number }
    >();

    for (const p of payments) {
      const d = new Date(p.paymentDate);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = `${monthNames[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
      const existing = monthlyRevMap.get(key) || {
        month: label,
        transactions: 0,
        collected: 0,
        billed: 0,
        pending: 0,
      };
      existing.transactions += 1;
      existing.billed += p.amount;
      existing.collected += p.paidAmount;
      existing.pending += Math.max(0, p.amount - p.paidAmount);
      monthlyRevMap.set(key, existing);
    }

    const monthlyRevenueReport = Array.from(monthlyRevMap.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([, val]) => val);

    res.json({
      summary: {
        totalClients: enriched.length,
        activeCount: activeClients.length,
        expiringSoonCount: expiringSoonClients.length,
        expiredCount: expiredClients.length,
        monthlyJoiningCount: monthlyJoining.length,
        renewalsCount: renewals.length,
        totalCollected: payments.reduce((s, p) => s + p.paidAmount, 0),
        totalPending: payments.reduce((s, p) => s + Math.max(0, p.amount - p.paidAmount), 0),
      },
      datasets: {
        allClients: enriched,
        activeClients,
        expiredClients,
        monthlyJoining,
        renewals,
        payments: formattedPayments,
        monthlyRevenueReport,
      },
    });
  } catch {
    res.status(500).json({ error: 'Failed to generate reports.' });
  }
});

export default router;
