import { Router, type Response } from 'express';
import { db } from '../db.ts';
import { requireAdmin, type AuthenticatedRequest } from '../middleware/auth.ts';
import { isPlainSafeString, sanitizeString } from '../utils/security.ts';

const router = Router();
router.use(requireAdmin);

router.get('/', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const plans = await db.getAllPlans();
    res.json({ plans });
  } catch {
    res.status(500).json({ error: 'Failed to fetch membership plans.' });
  }
});

router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { name, durationMonths, price, description, features, isActive } = req.body ?? {};
    if (!isPlainSafeString(name) || !name.trim()) {
      res.status(400).json({ error: 'Plan name is required.' });
      return;
    }
    const months = Number(durationMonths);
    const numPrice = Number(price);
    if (!Number.isInteger(months) || months < 1 || months > 60) {
      res.status(400).json({ error: 'Duration must be a whole number of months (1–60).' });
      return;
    }
    if (!Number.isFinite(numPrice) || numPrice < 0) {
      res.status(400).json({ error: 'Price must be a valid non-negative number.' });
      return;
    }

    const cleanFeatures = Array.isArray(features)
      ? features.filter((f) => typeof f === 'string' && f.trim()).map((f) => sanitizeString(f, 100))
      : [];

    const plan = await db.createPlan({
      name: sanitizeString(name, 80),
      durationMonths: months,
      price: numPrice,
      description: isPlainSafeString(description) ? sanitizeString(description, 250) : '',
      features: cleanFeatures,
      isActive: isActive !== false,
    });

    res.status(201).json({ plan });
  } catch {
    res.status(500).json({ error: 'Failed to create membership plan.' });
  }
});

router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { name, durationMonths, price, description, features, isActive } = req.body ?? {};
    const patch: Record<string, unknown> = {};

    if (name !== undefined) {
      if (!isPlainSafeString(name) || !name.trim()) {
        res.status(400).json({ error: 'Invalid plan name.' });
        return;
      }
      patch.name = sanitizeString(name, 80);
    }
    if (durationMonths !== undefined) {
      const months = Number(durationMonths);
      if (!Number.isInteger(months) || months < 1 || months > 60) {
        res.status(400).json({ error: 'Duration must be a whole number of months (1–60).' });
        return;
      }
      patch.durationMonths = months;
    }
    if (price !== undefined) {
      const numPrice = Number(price);
      if (!Number.isFinite(numPrice) || numPrice < 0) {
        res.status(400).json({ error: 'Price must be non-negative.' });
        return;
      }
      patch.price = numPrice;
    }
    if (description !== undefined && isPlainSafeString(description)) {
      patch.description = sanitizeString(description, 250);
    }
    if (Array.isArray(features)) {
      patch.features = features
        .filter((f) => typeof f === 'string' && f.trim())
        .map((f) => sanitizeString(f, 100));
    }
    if (typeof isActive === 'boolean') {
      patch.isActive = isActive;
    }

    const updated = await db.updatePlan(req.params.id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Membership plan not found.' });
      return;
    }
    res.json({ plan: updated });
  } catch {
    res.status(500).json({ error: 'Failed to update membership plan.' });
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const deleted = await db.deletePlan(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Membership plan not found.' });
      return;
    }
    res.json({ message: 'Membership plan removed.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete membership plan.' });
  }
});

export default router;
