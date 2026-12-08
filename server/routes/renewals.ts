import { Router, type Response } from 'express';
import { db } from '../db.ts';
import { requireAdmin, type AuthenticatedRequest } from '../middleware/auth.ts';
import { enrichClient } from '../services/notificationSync.ts';
import { formatDDMMYYYY } from '../utils/dates.ts';

const router = Router();
router.use(requireAdmin);

router.get('/', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const [clients, history] = await Promise.all([db.getAllClients(), db.getAllHistory()]);
    const enrichedClients = clients.map(enrichClient).sort((a, b) => a.daysRemaining - b.daysRemaining);

    const renewals = history
      .filter((h) => h.type === 'Renewal')
      .map((h) => ({
        ...h,
        startDateFormatted: formatDDMMYYYY(h.startDate),
        endDateFormatted: formatDDMMYYYY(h.endDate),
      }));

    res.json({
      clients: enrichedClients,
      renewals,
    });
  } catch {
    res.status(500).json({ error: 'Failed to load renewals data.' });
  }
});

export default router;
