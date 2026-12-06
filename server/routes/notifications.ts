import { Router, Response } from 'express';
import { db } from '../db.ts';
import { requireAdmin, AuthenticatedRequest } from '../middleware/auth.ts';
import { syncExpiryNotifications } from '../services/notificationSync.ts';
import { formatDDMMYYYY } from '../utils/dates.ts';

const router = Router();
router.use(requireAdmin);

router.get('/', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    await syncExpiryNotifications();
    const notifications = await db.getAllNotifications();
    const unreadCount = notifications.filter((n) => !n.isRead).length;

    res.json({
      notifications: notifications.map((n) => ({
        ...n,
        expiryDateFormatted: formatDDMMYYYY(n.expiryDate),
      })),
      unreadCount,
    });
  } catch {
    res.status(500).json({ error: 'Failed to load expiry notifications.' });
  }
});

router.patch('/:id/read', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const updated = await db.markNotificationRead(req.params.id);
    if (!updated) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json({ notification: updated });
  } catch {
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});

router.post('/read-all', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    await db.markAllNotificationsRead();
    res.json({ message: 'All notifications marked as read.' });
  } catch {
    res.status(500).json({ error: 'Failed to mark notifications read.' });
  }
});

export default router;
