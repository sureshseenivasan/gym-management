export type NavSection =
  | 'dashboard'
  | 'clients'
  | 'add-client'
  | 'plans'
  | 'renewals'
  | 'payments'
  | 'expiring'
  | 'reports'
  | 'settings';

export type MembershipStatus = 'Active' | 'Expiring Soon' | 'Expired';
export type PaymentStatus = 'Paid' | 'Pending' | 'Partial';
export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';

export interface AdminUser {
  _id: string;
  username: string;
  email: string;
  fullName: string;
  gymName: string;
  gymAddress: string;
  gymPhone: string;
  currencySymbol: string;
  avatarUrl?: string;
  role: 'admin';
  lastLoginAt?: string;
  hasRecoveryKey: boolean;
}

export interface AuthStatus {
  needsSetup: boolean;
  envConfigured: boolean;
  dbMode: 'mongodb' | 'local-store';
  mongoConfigured?: boolean;
  dbWarning?: string | null;
  gymName: string;
}

export interface MembershipPlan {
  _id: string;
  name: string;
  durationMonths: number;
  price: number;
  description: string;
  features: string[];
  isActive: boolean;
}

export interface ClientItem {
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
  joiningDateFormatted: string;
  membershipEndDate: string;
  membershipEndDateFormatted: string;
  membershipAmount: number;
  paymentStatus: PaymentStatus;
  emergencyContact: string;
  profilePhoto?: string;
  membershipStatus: MembershipStatus;
  daysRemaining: number;
}

export interface MembershipHistoryItem {
  _id: string;
  clientRef: string;
  clientId: string;
  clientName: string;
  planId: string;
  planName: string;
  durationMonths: number;
  startDate: string;
  startDateFormatted: string;
  endDate: string;
  endDateFormatted: string;
  amount: number;
  type: 'Initial' | 'Renewal';
  recordedBy: string;
  createdAt: string;
}

export interface PaymentItem {
  _id: string;
  receiptNumber: string;
  clientRef: string;
  clientId: string;
  clientName: string;
  planName: string;
  amount: number;
  paidAmount: number;
  balanceDue: number;
  paymentDate: string;
  paymentDateFormatted: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionId: string;
  type: 'Registration' | 'Renewal' | 'Balance';
  notes?: string;
}

export interface ExpiryNotification {
  _id: string;
  clientRef: string;
  clientId: string;
  clientName: string;
  phone: string;
  category: 'expiring_15d' | 'expiring_7d' | 'expiring_5d' | 'expiring_3d' | 'expiring_1d' | 'expired';
  title: string;
  message: string;
  expiryDate: string;
  expiryDateFormatted: string;
  daysRemaining: number;
  isRead: boolean;
}

export interface MessageLogItem {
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
  createdAt: string;
}

export interface DashboardData {
  stats: {
    totalClients: number;
    activeClients: number;
    expiredClients: number;
    expiringSoonClients: number;
    newClientsThisMonth: number;
    totalRevenue: number;
    monthlyRevenue: number;
    pendingRevenue: number;
    unreadNotifications: number;
  };
  monthlySeries: Array<{
    label: string;
    year: number;
    month: number;
    newClients: number;
    renewals: number;
    revenue: number;
  }>;
  recentRegistrations: ClientItem[];
  recentlyExpired: ClientItem[];
  expiringSoonList: ClientItem[];
}

export interface ReportsResponse {
  summary: {
    totalClients: number;
    activeCount: number;
    expiringSoonCount: number;
    expiredCount: number;
    monthlyJoiningCount: number;
    renewalsCount: number;
    totalCollected: number;
    totalPending: number;
  };
  datasets: {
    allClients: ClientItem[];
    activeClients: ClientItem[];
    expiredClients: ClientItem[];
    monthlyJoining: ClientItem[];
    renewals: MembershipHistoryItem[];
    payments: PaymentItem[];
    monthlyRevenueReport: Array<{
      month: string;
      transactions: number;
      collected: number;
      billed: number;
      pending: number;
    }>;
  };
}
