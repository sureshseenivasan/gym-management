import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { AdminModel } from './models/Admin.ts';
import { MembershipPlanModel } from './models/MembershipPlan.ts';
import { ClientModel } from './models/Client.ts';
import { MembershipHistoryModel } from './models/MembershipHistory.ts';
import { PaymentModel } from './models/Payment.ts';
import { NotificationModel } from './models/Notification.ts';
import { MessageLogModel } from './models/MessageLog.ts';

export interface AdminRecord {
  _id: string;
  username: string;
  email: string;
  fullName: string;
  gymName: string;
  gymAddress: string;
  gymPhone: string;
  currencySymbol: string;
  passwordHash: string;
  recoveryKeyHash?: string;
  avatarUrl?: string;
  role: 'admin';
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlanRecord {
  _id: string;
  name: string;
  durationMonths: number;
  price: number;
  description: string;
  features: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClientRecord {
  _id: string;
  clientId: string;
  fullName: string;
  phone: string;
  email: string;
  gender: 'Male' | 'Female' | 'Other';
  age: number;
  address: string;
  planId: string;
  planName: string;
  planDurationMonths: number;
  joiningDate: string;
  membershipEndDate: string;
  membershipAmount: number;
  paymentStatus: 'Paid' | 'Pending' | 'Partial';
  emergencyContact: string;
  profilePhoto?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryRecord {
  _id: string;
  clientRef: string;
  clientId: string;
  clientName: string;
  planId: string;
  planName: string;
  durationMonths: number;
  startDate: string;
  endDate: string;
  amount: number;
  type: 'Initial' | 'Renewal';
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  _id: string;
  receiptNumber: string;
  clientRef: string;
  clientId: string;
  clientName: string;
  planName: string;
  amount: number;
  paidAmount: number;
  paymentDate: string;
  paymentMethod: 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';
  paymentStatus: 'Paid' | 'Pending' | 'Partial';
  transactionId: string;
  type: 'Registration' | 'Renewal' | 'Balance';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  _id: string;
  clientRef: string;
  clientId: string;
  clientName: string;
  phone: string;
  category: 'expiring_15d' | 'expiring_7d' | 'expiring_5d' | 'expiring_3d' | 'expiring_1d' | 'expired';
  title: string;
  message: string;
  expiryDate: string;
  daysRemaining: number;
  isRead: boolean;
  uniqueKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageLogRecord {
  _id: string;
  channel: 'email' | 'sms';
  category: 'booking' | 'renewal' | 'expiry_15d' | 'expiry_5d' | 'expiry_expired' | 'expiry_manual' | 'admin_otp';
  clientRef?: string;
  clientId?: string;
  recipientName: string;
  recipientAddress: string;
  subject?: string;
  body: string;
  status: 'sent' | 'simulated' | 'failed';
  providerNote: string;
  dedupeKey?: string;
  createdAt: string;
  updatedAt: string;
}

interface LocalStoreData {
  admins: AdminRecord[];
  plans: PlanRecord[];
  clients: ClientRecord[];
  history: HistoryRecord[];
  payments: PaymentRecord[];
  notifications: NotificationRecord[];
  messageLogs: MessageLogRecord[];
  clientSeq: number;
  receiptSeq: number;
}

let activeDataDir = path.resolve(process.cwd(), '.data');
let activeStorePath = path.join(activeDataDir, 'gym-store.json');

let useMongo = false;
let lastMongoError: string | null = null;
let storeCache: LocalStoreData | null = null;

function newId(): string {
  return crypto.randomBytes(12).toString('hex');
}

function toPlain<T>(doc: unknown): T {
  return JSON.parse(JSON.stringify(doc)) as T;
}

function resolveWritableStoreDir(): void {
  const candidates = [
    path.resolve(process.cwd(), '.data'),
    path.join(os.tmpdir(), 'fandf-gym-data'),
  ];
  for (const dir of candidates) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.accessSync(dir, fs.constants.W_OK);
      const storeFile = path.join(dir, 'gym-store.json');
      if (fs.existsSync(storeFile)) {
        fs.accessSync(storeFile, fs.constants.W_OK);
      }
      activeDataDir = dir;
      activeStorePath = storeFile;
      return;
    } catch {
      // Try next writable candidate
    }
  }
}

function saveLocalStore(): void {
  if (!storeCache) return;
  try {
    if (!fs.existsSync(activeDataDir)) {
      fs.mkdirSync(activeDataDir, { recursive: true });
    }
    const tmpPath = `${activeStorePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(storeCache, null, 2), 'utf-8');
    fs.renameSync(tmpPath, activeStorePath);
  } catch (err) {
    console.error('Failed to persist local store:', err);
  }
}

function buildSeedPlans(): Array<Omit<PlanRecord, '_id' | 'createdAt' | 'updatedAt'>> {
  return [
    {
      name: '1 Month Membership',
      durationMonths: 1,
      price: 59,
      description: 'Full gym floor access, locker rooms, and strength assessment.',
      features: ['24/7 Strength & Conditioning Floor', 'Locker & Steam Room Access', 'Initial Body Composition Scan'],
      isActive: true,
    },
    {
      name: '3 Months Membership',
      durationMonths: 3,
      price: 159,
      description: 'Quarterly training commitment with monthly coaching check-ins.',
      features: ['All 1-Month Benefits', 'Monthly 1-on-1 Coaching Review', 'Group HIIT & Mobility Classes'],
      isActive: true,
    },
    {
      name: '6 Months Membership',
      durationMonths: 6,
      price: 299,
      description: 'Half-year performance tier with recovery suite and nutrition guidance.',
      features: ['All 3-Month Benefits', 'Cold Plunge & Infrared Sauna', 'Custom Macro & Periodization Plan'],
      isActive: true,
    },
    {
      name: '12 Months Membership',
      durationMonths: 12,
      price: 549,
      description: 'Annual elite club membership with priority coaching and guest passes.',
      features: ['All 6-Month Benefits', '2 Monthly Guest Passes', 'Priority Personal Training Rates'],
      isActive: true,
    },
  ];
}

function buildSeedRecords(_plans: PlanRecord[]): {
  clients: ClientRecord[];
  history: HistoryRecord[];
  payments: PaymentRecord[];
  clientSeq: number;
  receiptSeq: number;
} {
  return {
    clients: [],
    history: [],
    payments: [],
    clientSeq: 1001,
    receiptSeq: 1,
  };
}

function encodeUriPartSafely(value: string): string {
  try {
    return encodeURIComponent(decodeURIComponent(value));
  } catch {
    return encodeURIComponent(value);
  }
}

function normalizeMongoUri(raw: string): string {
  const withoutPrefix = raw.trim().replace(/^(?:MONGODB_URI|MONGO_URI)\s*=\s*/i, '');
  const unquoted = withoutPrefix.trim().replace(/^["']|["']$/g, '').trim();
  const match = unquoted.match(/^(mongodb(?:\+srv)?:\/\/)(.+)@([a-zA-Z0-9.,:-]+)([/?].*)?$/i);
  if (!match) return unquoted;

  const [, scheme, userInfo, hosts, pathAndQuery = ''] = match;
  const colonIdx = userInfo.indexOf(':');
  if (colonIdx === -1) {
    return `${scheme}${encodeUriPartSafely(userInfo)}@${hosts}${pathAndQuery}`;
  }

  const username = userInfo.slice(0, colonIdx);
  const password = userInfo.slice(colonIdx + 1);
  return `${scheme}${encodeUriPartSafely(username)}:${encodeUriPartSafely(password)}@${hosts}${pathAndQuery}`;
}

async function connectMongo(rawMongoUri: string): Promise<boolean> {
  try {
    const mongoUri = normalizeMongoUri(rawMongoUri);
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });
    useMongo = true;
    lastMongoError = null;
    await seedMongoIfEmpty();
    console.log('Connected to MongoDB via Mongoose');
    return true;
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    lastMongoError = reason;
    console.log('[DB NOTICE] MongoDB connection skipped; active on local store. See Settings for details.');
    useMongo = false;
    await mongoose.disconnect().catch(() => {});
    return false;
  }
}

export async function initDatabase(): Promise<{ mode: 'mongodb' | 'local-store' }> {
  const mongoUri = process.env.MONGODB_URI?.trim();

  if (mongoUri) {
    const connected = await connectMongo(mongoUri);
    if (connected) {
      return { mode: 'mongodb' };
    }
  } else {
    lastMongoError = null;
  }

  resolveWritableStoreDir();

  if (fs.existsSync(activeStorePath)) {
    const raw = fs.readFileSync(activeStorePath, 'utf-8');
    storeCache = JSON.parse(raw) as LocalStoreData;
    if (!Array.isArray(storeCache.messageLogs)) {
      storeCache.messageLogs = [];
      saveLocalStore();
    }
  } else {
    const nowIso = new Date().toISOString();
    const plans: PlanRecord[] = buildSeedPlans().map((p) => ({
      ...p,
      _id: newId(),
      createdAt: nowIso,
      updatedAt: nowIso,
    }));
    const seeded = buildSeedRecords(plans);
    storeCache = {
      admins: [],
      plans,
      clients: seeded.clients,
      history: seeded.history,
      payments: seeded.payments,
      notifications: [],
      messageLogs: [],
      clientSeq: seeded.clientSeq,
      receiptSeq: seeded.receiptSeq,
    };
    saveLocalStore();
  }

  return { mode: 'local-store' };
}

async function seedMongoIfEmpty(): Promise<void> {
  const planCount = await MembershipPlanModel.countDocuments();
  if (planCount === 0) {
    const insertedPlans = await MembershipPlanModel.insertMany(buildSeedPlans());
    const clientCount = await ClientModel.countDocuments();
    if (clientCount === 0) {
      const plainPlans = toPlain<PlanRecord[]>(insertedPlans);
      const seeded = buildSeedRecords(plainPlans);
      for (const c of seeded.clients) {
        const createdClient = await ClientModel.create({
          clientId: c.clientId,
          fullName: c.fullName,
          phone: c.phone,
          email: c.email,
          gender: c.gender,
          age: c.age,
          address: c.address,
          planId: c.planId,
          planName: c.planName,
          planDurationMonths: c.planDurationMonths,
          joiningDate: new Date(c.joiningDate),
          membershipEndDate: new Date(c.membershipEndDate),
          membershipAmount: c.membershipAmount,
          paymentStatus: c.paymentStatus,
          emergencyContact: c.emergencyContact,
          profilePhoto: c.profilePhoto,
        });
        const hist = seeded.history.find((h) => h.clientId === c.clientId);
        if (hist) {
          await MembershipHistoryModel.create({
            clientRef: createdClient._id,
            clientId: c.clientId,
            clientName: c.fullName,
            planId: hist.planId,
            planName: hist.planName,
            durationMonths: hist.durationMonths,
            startDate: new Date(hist.startDate),
            endDate: new Date(hist.endDate),
            amount: hist.amount,
            type: hist.type,
            recordedBy: hist.recordedBy,
          });
        }
        const pay = seeded.payments.find((p) => p.clientId === c.clientId);
        if (pay) {
          await PaymentModel.create({
            receiptNumber: pay.receiptNumber,
            clientRef: createdClient._id,
            clientId: c.clientId,
            clientName: c.fullName,
            planName: pay.planName,
            amount: pay.amount,
            paidAmount: pay.paidAmount,
            paymentDate: new Date(pay.paymentDate),
            paymentMethod: pay.paymentMethod,
            paymentStatus: pay.paymentStatus,
            transactionId: pay.transactionId,
            type: pay.type,
            notes: pay.notes,
          });
        }
      }
    }
  }
}

export const db = {
  isMongoMode: () => useMongo,
  isMongoConfigured: () => Boolean(process.env.MONGODB_URI?.trim()),
  getMongoError: () => lastMongoError,

  async retryMongoConnection(currentAdmin?: AdminRecord | null): Promise<{
    connected: boolean;
    error: string | null;
    migratedAdminId?: string;
  }> {
    const mongoUri = process.env.MONGODB_URI?.trim();
    if (!mongoUri) {
      return { connected: false, error: 'MONGODB_URI is not configured.' };
    }
    const ok = await connectMongo(mongoUri);
    if (!ok) {
      return { connected: false, error: lastMongoError || 'Unable to reach MongoDB.' };
    }

    let migratedAdminId: string | undefined;
    if (currentAdmin) {
      const existingMongoAdminCount = await AdminModel.countDocuments();
      if (existingMongoAdminCount === 0) {
        const created = await AdminModel.create({
          username: currentAdmin.username.trim().toLowerCase(),
          email: currentAdmin.email.trim().toLowerCase(),
          fullName: currentAdmin.fullName.trim(),
          gymName: currentAdmin.gymName,
          gymAddress: currentAdmin.gymAddress,
          gymPhone: currentAdmin.gymPhone,
          currencySymbol: currentAdmin.currencySymbol || '₹',
          passwordHash: currentAdmin.passwordHash,
          recoveryKeyHash: currentAdmin.recoveryKeyHash || '',
          avatarUrl: currentAdmin.avatarUrl,
          role: 'admin',
          lastLoginAt: currentAdmin.lastLoginAt ? new Date(currentAdmin.lastLoginAt) : new Date(),
        });
        migratedAdminId = String(created._id);
      }
    }
    return { connected: true, error: null, migratedAdminId };
  },

  // --- ADMINS ---
  async countAdmins(): Promise<number> {
    if (useMongo) return AdminModel.countDocuments();
    return storeCache!.admins.length;
  },

  async findFirstAdmin(): Promise<AdminRecord | null> {
    if (useMongo) {
      const doc = await AdminModel.findOne().lean();
      return doc ? toPlain<AdminRecord>(doc) : null;
    }
    return storeCache!.admins[0] || null;
  },

  async findAdminByIdentifier(identifier: string): Promise<AdminRecord | null> {
    const clean = identifier.trim().toLowerCase();
    if (useMongo) {
      const doc = await AdminModel.findOne({ $or: [{ username: clean }, { email: clean }] }).lean();
      return doc ? toPlain<AdminRecord>(doc) : null;
    }
    return (
      storeCache!.admins.find(
        (a) => a.username.trim().toLowerCase() === clean || a.email.trim().toLowerCase() === clean
      ) || null
    );
  },

  async findAdminById(id: string): Promise<AdminRecord | null> {
    if (useMongo) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await AdminModel.findById(id).lean();
      return doc ? toPlain<AdminRecord>(doc) : null;
    }
    return storeCache!.admins.find((a) => a._id === id) || null;
  },

  async createAdmin(data: Omit<AdminRecord, '_id' | 'createdAt' | 'updatedAt'>): Promise<AdminRecord> {
    const normalized = {
      ...data,
      username: data.username.trim().toLowerCase(),
      email: data.email.trim().toLowerCase(),
    };
    if (useMongo) {
      const doc = await AdminModel.create(normalized);
      return toPlain<AdminRecord>(doc);
    }
    const now = new Date().toISOString();
    const record: AdminRecord = { ...normalized, _id: newId(), createdAt: now, updatedAt: now };
    storeCache!.admins.push(record);
    saveLocalStore();
    return record;
  },

  async updateAdmin(id: string, patch: Partial<AdminRecord>): Promise<AdminRecord | null> {
    const normalizedPatch: Partial<AdminRecord> = { ...patch };
    if (typeof normalizedPatch.username === 'string') {
      normalizedPatch.username = normalizedPatch.username.trim().toLowerCase();
    }
    if (typeof normalizedPatch.email === 'string') {
      normalizedPatch.email = normalizedPatch.email.trim().toLowerCase();
    }
    if (useMongo) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await AdminModel.findByIdAndUpdate(
        id,
        { $set: normalizedPatch },
        { new: true, runValidators: true }
      ).lean();
      return doc ? toPlain<AdminRecord>(doc) : null;
    }
    const idx = storeCache!.admins.findIndex((a) => a._id === id);
    if (idx === -1) return null;
    storeCache!.admins[idx] = {
      ...storeCache!.admins[idx],
      ...normalizedPatch,
      updatedAt: new Date().toISOString(),
    };
    saveLocalStore();
    return storeCache!.admins[idx];
  },

  // --- MEMBERSHIP PLANS ---
  async getAllPlans(): Promise<PlanRecord[]> {
    if (useMongo) {
      const docs = await MembershipPlanModel.find().sort({ durationMonths: 1 }).lean();
      return toPlain<PlanRecord[]>(docs);
    }
    return [...storeCache!.plans].sort((a, b) => a.durationMonths - b.durationMonths);
  },

  async getPlanById(id: string): Promise<PlanRecord | null> {
    if (useMongo) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await MembershipPlanModel.findById(id).lean();
      return doc ? toPlain<PlanRecord>(doc) : null;
    }
    return storeCache!.plans.find((p) => p._id === id) || null;
  },

  async createPlan(data: Omit<PlanRecord, '_id' | 'createdAt' | 'updatedAt'>): Promise<PlanRecord> {
    if (useMongo) {
      const doc = await MembershipPlanModel.create(data);
      return toPlain<PlanRecord>(doc);
    }
    const now = new Date().toISOString();
    const record: PlanRecord = { ...data, _id: newId(), createdAt: now, updatedAt: now };
    storeCache!.plans.push(record);
    saveLocalStore();
    return record;
  },

  async updatePlan(id: string, patch: Partial<PlanRecord>): Promise<PlanRecord | null> {
    if (useMongo) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await MembershipPlanModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
      return doc ? toPlain<PlanRecord>(doc) : null;
    }
    const idx = storeCache!.plans.findIndex((p) => p._id === id);
    if (idx === -1) return null;
    storeCache!.plans[idx] = {
      ...storeCache!.plans[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    saveLocalStore();
    return storeCache!.plans[idx];
  },

  async deletePlan(id: string): Promise<boolean> {
    if (useMongo) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await MembershipPlanModel.findByIdAndDelete(id);
      return Boolean(res);
    }
    const before = storeCache!.plans.length;
    storeCache!.plans = storeCache!.plans.filter((p) => p._id !== id);
    saveLocalStore();
    return storeCache!.plans.length < before;
  },

  // --- CLIENTS ---
  async getAllClients(): Promise<ClientRecord[]> {
    if (useMongo) {
      const docs = await ClientModel.find().sort({ joiningDate: -1 }).lean();
      return toPlain<ClientRecord[]>(docs);
    }
    return [...storeCache!.clients].sort(
      (a, b) => new Date(b.joiningDate).getTime() - new Date(a.joiningDate).getTime()
    );
  },

  async getClientById(id: string): Promise<ClientRecord | null> {
    if (useMongo) {
      const query = mongoose.Types.ObjectId.isValid(id) ? { $or: [{ _id: id }, { clientId: id }] } : { clientId: id };
      const doc = await ClientModel.findOne(query).lean();
      return doc ? toPlain<ClientRecord>(doc) : null;
    }
    return storeCache!.clients.find((c) => c._id === id || c.clientId === id) || null;
  },

  async findDuplicateClient(phone: string, email: string, excludeId?: string): Promise<ClientRecord | null> {
    const normPhone = phone.replace(/\s+/g, '').toLowerCase();
    const normEmail = email.trim().toLowerCase();
    if (useMongo) {
      const query: Record<string, unknown> = {
        $or: [{ email: normEmail }, { phone: phone.trim() }],
      };
      if (excludeId && mongoose.Types.ObjectId.isValid(excludeId)) {
        query._id = { $ne: excludeId };
      }
      const doc = await ClientModel.findOne(query).lean();
      return doc ? toPlain<ClientRecord>(doc) : null;
    }
    return (
      storeCache!.clients.find(
        (c) =>
          c._id !== excludeId &&
          (c.email.toLowerCase() === normEmail || c.phone.replace(/\s+/g, '').toLowerCase() === normPhone)
      ) || null
    );
  },

  async getNextClientId(): Promise<string> {
    if (useMongo) {
      const docs = await ClientModel.find({}, { clientId: 1 }).lean();
      let max = 1000;
      for (const d of docs) {
        const m = String(d.clientId || '').match(/GYM-(\d+)/);
        if (m) max = Math.max(max, Number(m[1]));
      }
      return `GYM-${max + 1}`;
    }
    const id = `GYM-${storeCache!.clientSeq}`;
    storeCache!.clientSeq += 1;
    saveLocalStore();
    return id;
  },

  async createClient(data: Omit<ClientRecord, '_id' | 'createdAt' | 'updatedAt'>): Promise<ClientRecord> {
    if (useMongo) {
      const doc = await ClientModel.create({
        ...data,
        joiningDate: new Date(data.joiningDate),
        membershipEndDate: new Date(data.membershipEndDate),
      });
      return toPlain<ClientRecord>(doc);
    }
    const now = new Date().toISOString();
    const record: ClientRecord = { ...data, _id: newId(), createdAt: now, updatedAt: now };
    storeCache!.clients.unshift(record);
    saveLocalStore();
    return record;
  },

  async updateClient(id: string, patch: Partial<ClientRecord>): Promise<ClientRecord | null> {
    if (useMongo) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const updatePayload: Record<string, unknown> = { ...patch };
      if (patch.membershipEndDate) {
        updatePayload.membershipEndDate = new Date(patch.membershipEndDate);
      }
      delete updatePayload.joiningDate;
      const doc = await ClientModel.findByIdAndUpdate(id, { $set: updatePayload }, { new: true }).lean();
      return doc ? toPlain<ClientRecord>(doc) : null;
    }
    const idx = storeCache!.clients.findIndex((c) => c._id === id);
    if (idx === -1) return null;
    const { joiningDate: _ignored, ...safePatch } = patch;
    storeCache!.clients[idx] = {
      ...storeCache!.clients[idx],
      ...safePatch,
      updatedAt: new Date().toISOString(),
    };
    saveLocalStore();
    return storeCache!.clients[idx];
  },

  async deleteClient(id: string): Promise<boolean> {
    if (useMongo) {
      if (!mongoose.Types.ObjectId.isValid(id)) return false;
      const res = await ClientModel.findByIdAndDelete(id);
      if (res) {
        await Promise.all([
          MembershipHistoryModel.deleteMany({ clientRef: id }),
          NotificationModel.deleteMany({ clientRef: id }),
        ]);
      }
      return Boolean(res);
    }
    const before = storeCache!.clients.length;
    storeCache!.clients = storeCache!.clients.filter((c) => c._id !== id);
    storeCache!.history = storeCache!.history.filter((h) => h.clientRef !== id);
    storeCache!.notifications = storeCache!.notifications.filter((n) => n.clientRef !== id);
    saveLocalStore();
    return storeCache!.clients.length < before;
  },

  // --- MEMBERSHIP HISTORY ---
  async getAllHistory(): Promise<HistoryRecord[]> {
    if (useMongo) {
      const docs = await MembershipHistoryModel.find().sort({ createdAt: -1 }).lean();
      return toPlain<HistoryRecord[]>(docs);
    }
    return [...storeCache!.history].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async getHistoryByClient(clientRef: string): Promise<HistoryRecord[]> {
    if (useMongo) {
      const docs = await MembershipHistoryModel.find({ clientRef }).sort({ createdAt: -1 }).lean();
      return toPlain<HistoryRecord[]>(docs);
    }
    return storeCache!.history
      .filter((h) => h.clientRef === clientRef)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async createHistory(data: Omit<HistoryRecord, '_id' | 'createdAt' | 'updatedAt'>): Promise<HistoryRecord> {
    if (useMongo) {
      const doc = await MembershipHistoryModel.create({
        ...data,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
      });
      return toPlain<HistoryRecord>(doc);
    }
    const now = new Date().toISOString();
    const record: HistoryRecord = { ...data, _id: newId(), createdAt: now, updatedAt: now };
    storeCache!.history.unshift(record);
    saveLocalStore();
    return record;
  },

  // --- PAYMENTS ---
  async getAllPayments(): Promise<PaymentRecord[]> {
    if (useMongo) {
      const docs = await PaymentModel.find().sort({ paymentDate: -1 }).lean();
      return toPlain<PaymentRecord[]>(docs);
    }
    return [...storeCache!.payments].sort(
      (a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime()
    );
  },

  async getPaymentsByClient(clientRef: string): Promise<PaymentRecord[]> {
    if (useMongo) {
      const docs = await PaymentModel.find({ clientRef }).sort({ paymentDate: -1 }).lean();
      return toPlain<PaymentRecord[]>(docs);
    }
    return storeCache!.payments
      .filter((p) => p.clientRef === clientRef)
      .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());
  },

  async getNextReceiptNumber(): Promise<string> {
    const year = new Date().getUTCFullYear();
    if (useMongo) {
      const count = await PaymentModel.countDocuments();
      return `RCP-${year}-${String(count + 1).padStart(4, '0')}`;
    }
    const num = `RCP-${year}-${String(storeCache!.receiptSeq).padStart(4, '0')}`;
    storeCache!.receiptSeq += 1;
    saveLocalStore();
    return num;
  },

  async createPayment(data: Omit<PaymentRecord, '_id' | 'createdAt' | 'updatedAt'>): Promise<PaymentRecord> {
    if (useMongo) {
      const doc = await PaymentModel.create({
        ...data,
        paymentDate: new Date(data.paymentDate),
      });
      return toPlain<PaymentRecord>(doc);
    }
    const now = new Date().toISOString();
    const record: PaymentRecord = { ...data, _id: newId(), createdAt: now, updatedAt: now };
    storeCache!.payments.unshift(record);
    saveLocalStore();
    return record;
  },

  async updatePayment(id: string, patch: Partial<PaymentRecord>): Promise<PaymentRecord | null> {
    if (useMongo) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await PaymentModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
      return doc ? toPlain<PaymentRecord>(doc) : null;
    }
    const idx = storeCache!.payments.findIndex((p) => p._id === id);
    if (idx === -1) return null;
    storeCache!.payments[idx] = {
      ...storeCache!.payments[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    saveLocalStore();
    return storeCache!.payments[idx];
  },

  // --- NOTIFICATIONS ---
  async getAllNotifications(): Promise<NotificationRecord[]> {
    if (useMongo) {
      const docs = await NotificationModel.find().sort({ createdAt: -1 }).lean();
      return toPlain<NotificationRecord[]>(docs);
    }
    return [...storeCache!.notifications].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async upsertNotification(
    data: Omit<NotificationRecord, '_id' | 'createdAt' | 'updatedAt' | 'isRead'>
  ): Promise<NotificationRecord> {
    if (useMongo) {
      const existing = await NotificationModel.findOne({ uniqueKey: data.uniqueKey }).lean();
      if (existing) {
        const updated = await NotificationModel.findByIdAndUpdate(
          existing._id,
          {
            $set: {
              daysRemaining: data.daysRemaining,
              title: data.title,
              message: data.message,
              clientName: data.clientName,
              phone: data.phone,
            },
          },
          { new: true }
        ).lean();
        return toPlain<NotificationRecord>(updated);
      }
      const created = await NotificationModel.create({
        ...data,
        expiryDate: new Date(data.expiryDate),
        isRead: false,
      });
      return toPlain<NotificationRecord>(created);
    }

    const idx = storeCache!.notifications.findIndex((n) => n.uniqueKey === data.uniqueKey);
    const now = new Date().toISOString();
    if (idx !== -1) {
      storeCache!.notifications[idx] = {
        ...storeCache!.notifications[idx],
        daysRemaining: data.daysRemaining,
        title: data.title,
        message: data.message,
        clientName: data.clientName,
        phone: data.phone,
        updatedAt: now,
      };
      saveLocalStore();
      return storeCache!.notifications[idx];
    }
    const record: NotificationRecord = {
      ...data,
      _id: newId(),
      isRead: false,
      createdAt: now,
      updatedAt: now,
    };
    storeCache!.notifications.unshift(record);
    saveLocalStore();
    return record;
  },

  async removeStaleNotificationsForClient(clientRef: string, activeUniqueKey?: string): Promise<void> {
    if (useMongo) {
      const query: Record<string, unknown> = { clientRef };
      if (activeUniqueKey) {
        query.uniqueKey = { $ne: activeUniqueKey };
      }
      await NotificationModel.deleteMany(query);
      return;
    }
    storeCache!.notifications = storeCache!.notifications.filter(
      (n) => n.clientRef !== clientRef || (activeUniqueKey && n.uniqueKey === activeUniqueKey)
    );
    saveLocalStore();
  },

  async markNotificationRead(id: string): Promise<NotificationRecord | null> {
    if (useMongo) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await NotificationModel.findByIdAndUpdate(id, { $set: { isRead: true } }, { new: true }).lean();
      return doc ? toPlain<NotificationRecord>(doc) : null;
    }
    const idx = storeCache!.notifications.findIndex((n) => n._id === id);
    if (idx === -1) return null;
    storeCache!.notifications[idx].isRead = true;
    storeCache!.notifications[idx].updatedAt = new Date().toISOString();
    saveLocalStore();
    return storeCache!.notifications[idx];
  },

  async markAllNotificationsRead(): Promise<void> {
    if (useMongo) {
      await NotificationModel.updateMany({ isRead: false }, { $set: { isRead: true } });
      return;
    }
    const now = new Date().toISOString();
    storeCache!.notifications = storeCache!.notifications.map((n) => ({
      ...n,
      isRead: true,
      updatedAt: now,
    }));
    saveLocalStore();
  },

  // --- MESSAGE LOGS (EMAIL & SMS) ---
  async getAllMessageLogs(): Promise<MessageLogRecord[]> {
    if (useMongo) {
      const docs = await MessageLogModel.find().sort({ createdAt: -1 }).limit(200).lean();
      return toPlain<MessageLogRecord[]>(docs);
    }
    return [...(storeCache!.messageLogs || [])]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 200);
  },

  async hasMessageLogByDedupeKey(dedupeKey: string): Promise<boolean> {
    if (!dedupeKey) return false;
    if (useMongo) {
      const existing = await MessageLogModel.findOne({ dedupeKey }).select('_id').lean();
      return Boolean(existing);
    }
    return (storeCache!.messageLogs || []).some((m) => m.dedupeKey === dedupeKey);
  },

  async createMessageLog(
    data: Omit<MessageLogRecord, '_id' | 'createdAt' | 'updatedAt'>
  ): Promise<MessageLogRecord> {
    if (useMongo) {
      const doc = await MessageLogModel.create(data);
      return toPlain<MessageLogRecord>(doc);
    }
    const now = new Date().toISOString();
    const record: MessageLogRecord = { ...data, _id: newId(), createdAt: now, updatedAt: now };
    storeCache!.messageLogs = storeCache!.messageLogs || [];
    storeCache!.messageLogs.unshift(record);
    if (storeCache!.messageLogs.length > 500) {
      storeCache!.messageLogs = storeCache!.messageLogs.slice(0, 500);
    }
    saveLocalStore();
    return record;
  },
};
