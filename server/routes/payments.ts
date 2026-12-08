import { Router, type Response } from 'express';
import { db } from '../db.ts';
import { requireAdmin, type AuthenticatedRequest } from '../middleware/auth.ts';
import { formatDDMMYYYY, getTodayUTC } from '../utils/dates.ts';
import { isPlainSafeString, sanitizeString } from '../utils/security.ts';

const router = Router();
router.use(requireAdmin);

router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    let payments = await db.getAllPayments();
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const method = typeof req.query.method === 'string' ? req.query.method : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    const totalCollected = payments.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
    const totalPending = payments.reduce(
      (sum, p) => sum + Math.max(0, (p.amount || 0) - (p.paidAmount || 0)),
      0
    );

    if (status && status !== 'All') {
      payments = payments.filter((p) => p.paymentStatus === status);
    }
    if (method && method !== 'All') {
      payments = payments.filter((p) => p.paymentMethod === method);
    }
    if (search) {
      payments = payments.filter(
        (p) =>
          p.clientName.toLowerCase().includes(search) ||
          p.clientId.toLowerCase().includes(search) ||
          p.receiptNumber.toLowerCase().includes(search) ||
          p.transactionId.toLowerCase().includes(search)
      );
    }

    res.json({
      payments: payments.map((p) => ({
        ...p,
        paymentDateFormatted: formatDDMMYYYY(p.paymentDate),
        balanceDue: Math.max(0, p.amount - p.paidAmount),
      })),
      summary: {
        totalCollected,
        totalPending,
        totalTransactions: payments.length,
      },
    });
  } catch {
    res.status(500).json({ error: 'Failed to load payments.' });
  }
});

router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      clientRef,
      amount,
      paidAmount,
      paymentMethod,
      paymentStatus,
      transactionId,
      type,
      notes,
    } = req.body ?? {};

    const client = await db.getClientById(String(clientRef || ''));
    if (!client) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }

    const numAmount = Number(amount);
    const numPaid = Number(paidAmount);
    if (!Number.isFinite(numAmount) || numAmount < 0 || !Number.isFinite(numPaid) || numPaid < 0) {
      res.status(400).json({ error: 'Payment amounts must be valid non-negative numbers.' });
      return;
    }

    const validMethod = ['Cash', 'UPI', 'Card', 'Bank Transfer'].includes(paymentMethod)
      ? (paymentMethod as 'Cash' | 'UPI' | 'Card' | 'Bank Transfer')
      : 'Cash';
    const validStatus = ['Paid', 'Pending', 'Partial'].includes(paymentStatus)
      ? (paymentStatus as 'Paid' | 'Pending' | 'Partial')
      : numPaid >= numAmount
        ? 'Paid'
        : numPaid === 0
          ? 'Pending'
          : 'Partial';
    const validType = ['Registration', 'Renewal', 'Balance'].includes(type)
      ? (type as 'Registration' | 'Renewal' | 'Balance')
      : 'Balance';

    const today = getTodayUTC();
    const receiptNumber = await db.getNextReceiptNumber();
    const cleanTxn =
      isPlainSafeString(transactionId) && transactionId.trim()
        ? sanitizeString(transactionId, 60)
        : `TXN-${Date.now().toString().slice(-6)}`;

    const payment = await db.createPayment({
      receiptNumber,
      clientRef: client._id,
      clientId: client.clientId,
      clientName: client.fullName,
      planName: client.planName,
      amount: numAmount,
      paidAmount: numPaid,
      paymentDate: today.toISOString(),
      paymentMethod: validMethod,
      paymentStatus: validStatus,
      transactionId: cleanTxn,
      type: validType,
      notes: isPlainSafeString(notes) ? sanitizeString(notes, 200) : '',
    });

    await db.updateClient(client._id, { paymentStatus: validStatus });

    res.status(201).json({
      payment: {
        ...payment,
        paymentDateFormatted: formatDDMMYYYY(payment.paymentDate),
        balanceDue: Math.max(0, payment.amount - payment.paidAmount),
      },
    });
  } catch {
    res.status(500).json({ error: 'Failed to record payment.' });
  }
});

router.patch('/:id/settle', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const payments = await db.getAllPayments();
    const existing = payments.find((p) => p._id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }

    const updated = await db.updatePayment(existing._id, {
      paidAmount: existing.amount,
      paymentStatus: 'Paid',
    });

    await db.updateClient(existing.clientRef, { paymentStatus: 'Paid' });

    res.json({
      payment: {
        ...updated,
        paymentDateFormatted: formatDDMMYYYY(updated!.paymentDate),
        balanceDue: 0,
      },
    });
  } catch {
    res.status(500).json({ error: 'Failed to settle payment.' });
  }
});

export default router;
