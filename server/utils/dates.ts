/**
 * Server-side authoritative calendar-month date utilities.
 * All calendar dates are normalized to UTC midnight (YYYY-MM-DDT00:00:00.000Z)
 * to eliminate timezone drift across server and client boundaries.
 */

export function getTodayUTC(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function normalizeDateUTC(input: Date | string): Date {
  const d = typeof input === 'string' ? new Date(input) : input;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Adds exact calendar months, clamping to the last valid day of the target month
 * when the starting day exceeds the target month's day count (e.g., Jan 31 + 1m -> Feb 28).
 * Example: 06-12-2026 + 3 months -> 06-03-2027.
 */
export function addCalendarMonths(baseDate: Date, months: number): Date {
  const norm = normalizeDateUTC(baseDate);
  const startYear = norm.getUTCFullYear();
  const startMonth = norm.getUTCMonth();
  const startDay = norm.getUTCDate();

  const totalMonths = startMonth + months;
  const targetYear = startYear + Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;

  // Last day of targetMonth: day 0 of targetMonth + 1
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(startDay, daysInTargetMonth);

  return new Date(Date.UTC(targetYear, targetMonth, clampedDay));
}

export function addDaysUTC(baseDate: Date, days: number): Date {
  const norm = normalizeDateUTC(baseDate);
  return new Date(Date.UTC(norm.getUTCFullYear(), norm.getUTCMonth(), norm.getUTCDate() + days));
}

export function diffDaysUTC(targetDate: Date, fromDate: Date = getTodayUTC()): number {
  const t = normalizeDateUTC(targetDate).getTime();
  const f = normalizeDateUTC(fromDate).getTime();
  return Math.round((t - f) / (1000 * 60 * 60 * 24));
}

export type MembershipStatus = 'Active' | 'Expiring Soon' | 'Expired';

export function computeMembershipStatus(endDate: Date | string, referenceDate: Date = getTodayUTC()): {
  status: MembershipStatus;
  daysRemaining: number;
} {
  const daysRemaining = diffDaysUTC(normalizeDateUTC(endDate), referenceDate);
  if (daysRemaining < 0) {
    return { status: 'Expired', daysRemaining };
  }
  if (daysRemaining <= 7) {
    return { status: 'Expiring Soon', daysRemaining };
  }
  return { status: 'Active', daysRemaining };
}

export function formatDDMMYYYY(date: Date | string): string {
  const d = normalizeDateUTC(date);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  return `${dd}-${mm}-${yyyy}`;
}
