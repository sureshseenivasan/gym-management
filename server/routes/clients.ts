import { Router, type Response } from 'express';
import { db } from '../db.ts';
import { requireAdmin, type AuthenticatedRequest } from '../middleware/auth.ts';
import {
  addCalendarMonths,
  computeMembershipStatus,
  formatDDMMYYYY,
  getTodayUTC,
  normalizeDateUTC,
} from '../utils/dates.ts';
import { isPlainSafeString, sanitizeString } from '../utils/security.ts';
import { enrichClient, syncExpiryNotifications } from '../services/notificationSync.ts';
import {
  sendClientBookingConfirmation,
  sendClientRenewalConfirmation,
  sendManualClientExpiryAlert,
} from '../services/messaging.ts';

const router = Router();
router.use(requireAdmin);

function isValidProfilePhoto(photo: unknown): boolean {
  if (photo === undefined || photo === null || photo === '') return true;
  if (typeof photo !== 'string') return false;
  if (photo.startsWith('/src/assets/images/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(photo) && photo.length <= 2_000_000) {
    return true;
  }
  return false;
}

router.get('/preview-dates', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const planId = typeof req.query.planId === 'string' ? req.query.planId : '';
    const clientRef = typeof req.query.clientId === 'string' ? req.query.clientId : '';
    const plan = planId ? await db.getPlanById(planId) : null;
    if (!plan) {
      res.status(404).json({ error: 'Selected membership plan not found.' });
      return;
    }

    const today = getTodayUTC();

    if (clientRef) {
      const client = await db.getClientById(clientRef);
      if (!client) {
        res.status(404).json({ error: 'Client not found.' });
        return;
      }
      const currentEnd = normalizeDateUTC(client.membershipEndDate);
      const startFrom = currentEnd.getTime() >= today.getTime() ? currentEnd : today;
      const newEnd = addCalendarMonths(startFrom, plan.durationMonths);
      res.json({
        joiningDate: client.joiningDate,
        joiningDateFormatted: formatDDMMYYYY(client.joiningDate),
        renewalStartDate: startFrom.toISOString(),
        renewalStartDateFormatted: formatDDMMYYYY(startFrom),
        membershipEndDate: newEnd.toISOString(),
        membershipEndDateFormatted: formatDDMMYYYY(newEnd),
        amount: plan.price,
        planName: plan.name,
        durationMonths: plan.durationMonths,
      });
      return;
    }

    const rawJoinParam = typeof req.query.joiningDate === 'string' ? req.query.joiningDate.trim() : '';
    const baseJoin =
      rawJoinParam && !Number.isNaN(new Date(rawJoinParam).getTime())
        ? normalizeDateUTC(new Date(rawJoinParam))
        : today;

    const endDate = addCalendarMonths(baseJoin, plan.durationMonths);
    res.json({
      joiningDate: baseJoin.toISOString(),
      joiningDateFormatted: formatDDMMYYYY(baseJoin),
      membershipEndDate: endDate.toISOString(),
      membershipEndDateFormatted: formatDDMMYYYY(endDate),
      amount: plan.price,
      planName: plan.name,
      durationMonths: plan.durationMonths,
    });
  } catch {
    res.status(500).json({ error: 'Failed to calculate membership dates.' });
  }
});

router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const allClients = await db.getAllClients();
    let enriched = allClients.map(enrichClient);

    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const planId = typeof req.query.planId === 'string' ? req.query.planId.trim() : '';
    const sort = req.query.sort === 'asc' ? 'asc' : 'desc';

    if (search) {
      enriched = enriched.filter(
        (c) =>
          c.fullName.toLowerCase().includes(search) ||
          c.phone.toLowerCase().includes(search) ||
          c.clientId.toLowerCase().includes(search) ||
          c.email.toLowerCase().includes(search)
      );
    }

    if (status && status !== 'All') {
      enriched = enriched.filter((c) => c.membershipStatus === status);
    }

    if (planId && planId !== 'All') {
      enriched = enriched.filter((c) => c.planId === planId || c.planName === planId);
    }

    enriched.sort((a, b) => {
      const diff = new Date(a.joiningDate).getTime() - new Date(b.joiningDate).getTime();
      return sort === 'asc' ? diff : -diff;
    });

    const total = enriched.length;
    const limitParam = req.query.limit;
    if (limitParam === 'all') {
      res.json({ clients: enriched, total, page: 1, totalPages: 1 });
      return;
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(limitParam) || 10));
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const items = enriched.slice((safePage - 1) * limit, safePage * limit);

    res.json({ clients: items, total, page: safePage, totalPages, limit });
  } catch {
    res.status(500).json({ error: 'Failed to load clients.' });
  }
});

router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const client = await db.getClientById(req.params.id);
    if (!client) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }
    const [history, payments] = await Promise.all([
      db.getHistoryByClient(client._id),
      db.getPaymentsByClient(client._id),
    ]);

    res.json({
      client: enrichClient(client),
      history: history.map((h) => ({
        ...h,
        startDateFormatted: formatDDMMYYYY(h.startDate),
        endDateFormatted: formatDDMMYYYY(h.endDate),
      })),
      payments: payments.map((p) => ({
        ...p,
        paymentDateFormatted: formatDDMMYYYY(p.paymentDate),
      })),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load client details.' });
  }
});

router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body ?? {};

    // Client ID is always server-generated
    if (body.clientId !== undefined) {
      res.status(400).json({
        error: 'Client ID is server-generated and cannot be supplied by the client.',
      });
      return;
    }

    const {
      fullName,
      phone,
      email,
      gender,
      age,
      address,
      planId,
      joiningDate: rawJoiningDate,
      paymentStatus,
      paymentMethod,
      paidAmount,
      transactionId,
      emergencyContact,
      profilePhoto,
    } = body;

    if (![fullName, phone, email, address, planId, emergencyContact].every(isPlainSafeString)) {
      res.status(400).json({ error: 'Invalid text fields provided.' });
      return;
    }

    // Joining date is editable on initial registration (defaults to today if omitted)
    let joiningDate = getTodayUTC();
    if (typeof rawJoiningDate === 'string' && rawJoiningDate.trim()) {
      const parsedJoin = new Date(rawJoiningDate.trim());
      if (Number.isNaN(parsedJoin.getTime())) {
        res.status(400).json({ error: 'Provide a valid Joining Date.' });
        return;
      }
      joiningDate = normalizeDateUTC(parsedJoin);
    }

    const cleanName = sanitizeString(fullName, 100);
    const cleanPhone = sanitizeString(phone, 30);
    const cleanEmail = sanitizeString(email, 120).toLowerCase();
    const cleanAddress = sanitizeString(address, 250);
    const cleanEmergency = sanitizeString(emergencyContact, 120);
    const numAge = Number(age);

    if (!cleanName || !cleanPhone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Valid full name, phone number, and email address are required.' });
      return;
    }
    if (!['Male', 'Female', 'Other'].includes(gender)) {
      res.status(400).json({ error: 'Gender must be Male, Female, or Other.' });
      return;
    }
    if (!Number.isFinite(numAge) || numAge < 12 || numAge > 100) {
      res.status(400).json({ error: 'Age must be between 12 and 100.' });
      return;
    }
    if (!cleanAddress || !cleanEmergency) {
      res.status(400).json({ error: 'Address and emergency contact are required.' });
      return;
    }
    if (!isValidProfilePhoto(profilePhoto)) {
      res.status(400).json({ error: 'Invalid profile photo format or size exceeds 1.5MB.' });
      return;
    }

    const plan = await db.getPlanById(String(planId));
    if (!plan) {
      res.status(404).json({ error: 'Selected membership plan does not exist.' });
      return;
    }

    // Membership End Date is automatically fixed from editable Joining Date + selected plan
    const membershipEndDate = addCalendarMonths(joiningDate, plan.durationMonths);

    const duplicate = await db.findDuplicateClient(cleanPhone, cleanEmail);
    if (duplicate) {
      res.status(409).json({
        error: `A client with this ${duplicate.email === cleanEmail ? 'email address' : 'phone number'} already exists (${duplicate.clientId}).`,
      });
      return;
    }

    const validPaymentStatus = ['Paid', 'Pending', 'Partial'].includes(paymentStatus)
      ? (paymentStatus as 'Paid' | 'Pending' | 'Partial')
      : 'Paid';
    const validPaymentMethod = ['Cash', 'UPI', 'Card', 'Bank Transfer'].includes(paymentMethod)
      ? (paymentMethod as 'Cash' | 'UPI' | 'Card' | 'Bank Transfer')
      : 'Cash';

    const clientId = await db.getNextClientId();

    const created = await db.createClient({
      clientId,
      fullName: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      gender,
      age: numAge,
      address: cleanAddress,
      planId: plan._id,
      planName: plan.name,
      planDurationMonths: plan.durationMonths,
      joiningDate: joiningDate.toISOString(),
      membershipEndDate: membershipEndDate.toISOString(),
      membershipAmount: plan.price,
      paymentStatus: validPaymentStatus,
      emergencyContact: cleanEmergency,
      profilePhoto: typeof profilePhoto === 'string' ? profilePhoto : '',
    });

    await db.createHistory({
      clientRef: created._id,
      clientId: created.clientId,
      clientName: created.fullName,
      planId: plan._id,
      planName: plan.name,
      durationMonths: plan.durationMonths,
      startDate: joiningDate.toISOString(),
      endDate: membershipEndDate.toISOString(),
      amount: plan.price,
      type: 'Initial',
      recordedBy: req.admin!.username,
    });

    const computedPaid =
      validPaymentStatus === 'Paid'
        ? plan.price
        : validPaymentStatus === 'Pending'
          ? 0
          : Math.min(plan.price, Math.max(0, Number(paidAmount) || 0));

    const receiptNumber = await db.getNextReceiptNumber();
    const cleanTxn =
      isPlainSafeString(transactionId) && transactionId.trim()
        ? sanitizeString(transactionId, 60)
        : `TXN-${Date.now().toString().slice(-6)}`;

    await db.createPayment({
      receiptNumber,
      clientRef: created._id,
      clientId: created.clientId,
      clientName: created.fullName,
      planName: plan.name,
      amount: plan.price,
      paidAmount: computedPaid,
      paymentDate: joiningDate.toISOString(),
      paymentMethod: validPaymentMethod,
      paymentStatus: validPaymentStatus,
      transactionId: cleanTxn,
      type: 'Registration',
      notes: `Initial registration for ${plan.name}`,
    });

    await syncExpiryNotifications();

    const adminRecord = await db.findFirstAdmin();
    const messaging = await sendClientBookingConfirmation({
      client: created,
      gymName: adminRecord?.gymName || 'F and F',
      gymPhone: adminRecord?.gymPhone || '',
      currencySymbol: adminRecord?.currencySymbol || '₹',
    });

    res.status(201).json({
      client: enrichClient(created),
      messaging,
    });
  } catch {
    res.status(500).json({ error: 'Failed to register new client.' });
  }
});

router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body ?? {};

    // Strictly reject any attempt to modify Joining Date, End Date, or Client ID
    if (
      body.joiningDate !== undefined ||
      body.membershipEndDate !== undefined ||
      body.endDate !== undefined ||
      body.clientId !== undefined
    ) {
      res.status(403).json({
        error: 'Modification of joiningDate, membershipEndDate, or clientId is strictly prohibited.',
      });
      return;
    }

    const existing = await db.getClientById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }

    const patch: Record<string, unknown> = {};
    if (body.fullName !== undefined) {
      if (!isPlainSafeString(body.fullName) || !body.fullName.trim()) {
        res.status(400).json({ error: 'Invalid full name.' });
        return;
      }
      patch.fullName = sanitizeString(body.fullName, 100);
    }
    if (body.phone !== undefined) {
      if (!isPlainSafeString(body.phone) || !body.phone.trim()) {
        res.status(400).json({ error: 'Invalid phone number.' });
        return;
      }
      patch.phone = sanitizeString(body.phone, 30);
    }
    if (body.email !== undefined) {
      if (!isPlainSafeString(body.email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
        res.status(400).json({ error: 'Invalid email address.' });
        return;
      }
      patch.email = sanitizeString(body.email, 120).toLowerCase();
    }
    if (body.gender !== undefined) {
      if (!['Male', 'Female', 'Other'].includes(body.gender)) {
        res.status(400).json({ error: 'Invalid gender value.' });
        return;
      }
      patch.gender = body.gender;
    }
    if (body.age !== undefined) {
      const numAge = Number(body.age);
      if (!Number.isFinite(numAge) || numAge < 12 || numAge > 100) {
        res.status(400).json({ error: 'Age must be between 12 and 100.' });
        return;
      }
      patch.age = numAge;
    }
    if (body.address !== undefined) {
      if (!isPlainSafeString(body.address) || !body.address.trim()) {
        res.status(400).json({ error: 'Address cannot be empty.' });
        return;
      }
      patch.address = sanitizeString(body.address, 250);
    }
    if (body.emergencyContact !== undefined) {
      if (!isPlainSafeString(body.emergencyContact) || !body.emergencyContact.trim()) {
        res.status(400).json({ error: 'Emergency contact cannot be empty.' });
        return;
      }
      patch.emergencyContact = sanitizeString(body.emergencyContact, 120);
    }
    if (body.paymentStatus !== undefined) {
      if (!['Paid', 'Pending', 'Partial'].includes(body.paymentStatus)) {
        res.status(400).json({ error: 'Invalid payment status.' });
        return;
      }
      patch.paymentStatus = body.paymentStatus;
    }
    if (body.profilePhoto !== undefined) {
      if (!isValidProfilePhoto(body.profilePhoto)) {
        res.status(400).json({ error: 'Invalid profile photo format or size exceeds 1.5MB.' });
        return;
      }
      patch.profilePhoto = body.profilePhoto || '';
    }

    const checkPhone = String(patch.phone ?? existing.phone);
    const checkEmail = String(patch.email ?? existing.email);
    const duplicate = await db.findDuplicateClient(checkPhone, checkEmail, existing._id);
    if (duplicate) {
      res.status(409).json({
        error: `Another client (${duplicate.clientId}) already uses this phone or email.`,
      });
      return;
    }

    const updated = await db.updateClient(existing._id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }

    await syncExpiryNotifications();
    res.json({ client: enrichClient(updated) });
  } catch {
    res.status(500).json({ error: 'Failed to update client.' });
  }
});

router.post('/:id/renew', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body ?? {};

    // Strictly reject manual joiningDate or membershipEndDate overrides on renewal
    if (
      body.joiningDate !== undefined ||
      body.membershipEndDate !== undefined ||
      body.endDate !== undefined
    ) {
      res.status(403).json({
        error: 'Manual modification of joiningDate or membershipEndDate during renewal is prohibited.',
      });
      return;
    }

    const client = await db.getClientById(req.params.id);
    if (!client) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }

    const { planId, paymentMethod, paymentStatus, paidAmount, transactionId, notes } = body;
    const plan = await db.getPlanById(String(planId || ''));
    if (!plan) {
      res.status(404).json({ error: 'Selected renewal plan not found.' });
      return;
    }

    const today = getTodayUTC();
    const currentEnd = normalizeDateUTC(client.membershipEndDate);
    // If membership is still active, extend from existing end date; if expired, start from today
    const renewalStart = currentEnd.getTime() >= today.getTime() ? currentEnd : today;
    const newEndDate = addCalendarMonths(renewalStart, plan.durationMonths);

    const validStatus = ['Paid', 'Pending', 'Partial'].includes(paymentStatus)
      ? (paymentStatus as 'Paid' | 'Pending' | 'Partial')
      : 'Paid';
    const validMethod = ['Cash', 'UPI', 'Card', 'Bank Transfer'].includes(paymentMethod)
      ? (paymentMethod as 'Cash' | 'UPI' | 'Card' | 'Bank Transfer')
      : 'Cash';

    // Preserve original joiningDate, update active plan & new end date
    const updatedClient = await db.updateClient(client._id, {
      planId: plan._id,
      planName: plan.name,
      planDurationMonths: plan.durationMonths,
      membershipEndDate: newEndDate.toISOString(),
      membershipAmount: plan.price,
      paymentStatus: validStatus,
    });

    const historyEntry = await db.createHistory({
      clientRef: client._id,
      clientId: client.clientId,
      clientName: client.fullName,
      planId: plan._id,
      planName: plan.name,
      durationMonths: plan.durationMonths,
      startDate: renewalStart.toISOString(),
      endDate: newEndDate.toISOString(),
      amount: plan.price,
      type: 'Renewal',
      recordedBy: req.admin!.username,
    });

    const computedPaid =
      validStatus === 'Paid'
        ? plan.price
        : validStatus === 'Pending'
          ? 0
          : Math.min(plan.price, Math.max(0, Number(paidAmount) || 0));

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
      planName: plan.name,
      amount: plan.price,
      paidAmount: computedPaid,
      paymentDate: today.toISOString(),
      paymentMethod: validMethod,
      paymentStatus: validStatus,
      transactionId: cleanTxn,
      type: 'Renewal',
      notes: isPlainSafeString(notes) ? sanitizeString(notes, 200) : `Renewed ${plan.name}`,
    });

    await syncExpiryNotifications();

    const adminRecord = await db.findFirstAdmin();
    const messaging = await sendClientRenewalConfirmation({
      client: updatedClient || client,
      gymName: adminRecord?.gymName || 'F and F',
      currencySymbol: adminRecord?.currencySymbol || '₹',
    });

    res.json({
      client: enrichClient(updatedClient || client),
      historyEntry: {
        ...historyEntry,
        startDateFormatted: formatDDMMYYYY(historyEntry.startDate),
        endDateFormatted: formatDDMMYYYY(historyEntry.endDate),
      },
      payment: {
        ...payment,
        paymentDateFormatted: formatDDMMYYYY(payment.paymentDate),
      },
      messaging,
    });
  } catch {
    res.status(500).json({ error: 'Failed to process membership renewal.' });
  }
});

router.post('/:id/send-confirmation', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const client = await db.getClientById(req.params.id);
    if (!client) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }
    const adminRecord = await db.findFirstAdmin();
    const messaging = await sendClientBookingConfirmation({
      client,
      gymName: adminRecord?.gymName || 'F and F',
      gymPhone: adminRecord?.gymPhone || '',
      currencySymbol: adminRecord?.currencySymbol || '₹',
    });
    res.json({ messaging });
  } catch {
    res.status(500).json({ error: 'Failed to send booking confirmation.' });
  }
});

router.post('/:id/send-expiry-alert', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const client = await db.getClientById(req.params.id);
    if (!client) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }
    const adminRecord = await db.findFirstAdmin();
    const { daysRemaining } = computeMembershipStatus(client.membershipEndDate);
    const messaging = await sendManualClientExpiryAlert({
      client,
      daysRemaining,
      gymName: adminRecord?.gymName || 'F and F',
      gymPhone: adminRecord?.gymPhone || '',
    });
    res.json({ messaging });
  } catch {
    res.status(500).json({ error: 'Failed to send expiry alert SMS & Email.' });
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const client = await db.getClientById(req.params.id);
    if (!client) {
      res.status(404).json({ error: 'Client not found.' });
      return;
    }
    await db.deleteClient(client._id);
    res.json({ message: `Client ${client.fullName} (${client.clientId}) deleted.` });
  } catch {
    res.status(500).json({ error: 'Failed to delete client.' });
  }
});

export default router;
