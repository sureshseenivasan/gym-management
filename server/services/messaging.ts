import nodemailer from 'nodemailer';
import { type ClientRecord, db } from '../db.ts';
import { formatDDMMYYYY } from '../utils/dates.ts';

export interface DispatchOutcome {
  status: 'sent' | 'simulated' | 'failed';
  providerNote: string;
}

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || user || 'noreply@fandf.club';
  const configured = Boolean(host && user && pass);
  return { configured, host, port, user, pass, from };
}

function getTwilioConfig() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const fromNumber = process.env.TWILIO_FROM_NUMBER?.trim();
  const configured = Boolean(accountSid && authToken && fromNumber);
  return { configured, accountSid, authToken, fromNumber };
}

export function isEmailProviderConfigured(): boolean {
  return getSmtpConfig().configured;
}

export function isSmsProviderConfigured(): boolean {
  return getTwilioConfig().configured;
}

async function dispatchEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<DispatchOutcome> {
  const smtp = getSmtpConfig();
  if (!smtp.configured) {
    console.log(`[EMAIL OUTBOX - NO SMTP CONFIGURED] To: ${params.to} | Subject: ${params.subject}`);
    console.log(params.text);
    return {
      status: 'simulated',
      providerNote: 'Queued in outbox',
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });

    await transporter.sendMail({
      from: smtp.from,
      to: params.to,
      subject: params.subject,
      text: params.text,
    });

    return {
      status: 'sent',
      providerNote: `Delivered via SMTP (${smtp.host})`,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'SMTP delivery failed';
    const providerNote = rawMsg.includes('525') || rawMsg.toLowerCase().includes('unauthorized ip')
      ? `SMTP rejected the cloud server IP (${rawMsg}). Deactivate "Authorized IPs" in your SMTP provider (e.g. Brevo Security -> Authorized IPs) or use Gmail App Password.`
      : rawMsg;
    console.log('[EMAIL OUTBOX NOTICE]', providerNote);
    return {
      status: 'failed',
      providerNote,
    };
  }
}

function normalizeE164Phone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s()-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) {
    return `+${cleaned.slice(1).replace(/\D/g, '')}`;
  }
  const digits = cleaned.replace(/\D/g, '');
  if (digits.startsWith('00') && digits.length > 4) {
    return `+${digits.slice(2)}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `+91${digits.slice(1)}`;
  }
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `+91${digits}`;
  }
  return digits ? `+${digits}` : '';
}

async function dispatchSms(params: {
  to: string;
  body: string;
}): Promise<DispatchOutcome> {
  const twilio = getTwilioConfig();
  if (!twilio.configured || !twilio.accountSid || !twilio.authToken || !twilio.fromNumber) {
    console.log(`[SMS OUTBOX - NO TWILIO CONFIGURED] To: ${params.to} | ${params.body}`);
    return {
      status: 'simulated',
      providerNote: 'Queued in outbox',
    };
  }

  const normalizedTo = normalizeE164Phone(params.to);
  const normalizedFrom = twilio.fromNumber.trim().replace(/[\s()-]/g, '');

  if (!normalizedTo || normalizedTo.length < 8) {
    const note = `Invalid recipient phone format (${params.to}). Expected E.164 format such as +919876543210.`;
    console.log('[SMS OUTBOX NOTICE]', note);
    return {
      status: 'failed',
      providerNote: note,
    };
  }

  try {
    const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
      twilio.accountSid
    )}/Messages.json`;

    const form = new URLSearchParams({
      To: normalizedTo,
      From: normalizedFrom,
      Body: params.body,
    });

    const authHeader = Buffer.from(`${twilio.accountSid}:${twilio.authToken}`).toString('base64');
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errText = await response.text();
      let twilioMsg = errText.slice(0, 180);
      try {
        const parsed = JSON.parse(errText) as { message?: string; code?: number };
        if (parsed.message) twilioMsg = parsed.message;
      } catch {
        // use raw text slice
      }

      const lower = twilioMsg.toLowerCase();
      const note =
        lower.includes('trial') || lower.includes('unverified') || lower.includes('limited parameter')
          ? `Twilio trial account restriction (${twilioMsg}). Verify ${normalizedTo} in Twilio Verified Caller IDs, confirm TWILIO_FROM_NUMBER is your Twilio E.164 number, or upgrade your Twilio account.`
          : `Twilio delivery rejected (${response.status}): ${twilioMsg}`;
      console.log('[SMS OUTBOX NOTICE]', note);
      return {
        status: 'failed',
        providerNote: note,
      };
    }

    return {
      status: 'sent',
      providerNote: 'Delivered via Twilio SMS API',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMS delivery unavailable';
    console.log('[SMS OUTBOX NOTICE]', msg);
    return {
      status: 'failed',
      providerNote: msg,
    };
  }
}

export async function sendAdminOtpEmail(params: {
  adminEmail: string;
  adminName: string;
  gymName: string;
  otp: string;
}): Promise<DispatchOutcome> {
  const subject = `${params.gymName} Admin Password Reset OTP`;
  const text = [
    `Hello ${params.adminName},`,
    '',
    `Your one-time verification code (OTP) to reset your ${params.gymName} administrator password is:`,
    '',
    `OTP Code: ${params.otp}`,
    '',
    'This code expires in 10 minutes. If you did not request a password reset, ignore this email.',
  ].join('\n');

  const outcome = await dispatchEmail({
    to: params.adminEmail,
    subject,
    text,
  });

  // Never store raw OTP in MessageLog
  await db.createMessageLog({
    channel: 'email',
    category: 'admin_otp',
    recipientName: params.adminName,
    recipientAddress: params.adminEmail,
    subject,
    body: `Password reset OTP dispatched to administrator ${params.adminEmail} (expires in 10 minutes).`,
    status: outcome.status,
    providerNote: outcome.providerNote,
  });

  return outcome;
}

export async function sendClientBookingConfirmation(params: {
  client: ClientRecord;
  gymName: string;
  gymPhone: string;
  currencySymbol: string;
}): Promise<{ email: DispatchOutcome; sms: DispatchOutcome }> {
  const { client, gymName, gymPhone, currencySymbol } = params;
  const joinStr = formatDDMMYYYY(client.joiningDate);
  const endStr = formatDDMMYYYY(client.membershipEndDate);

  const emailSubject = `Welcome to ${gymName} — Membership Confirmation (${client.clientId})`;
  const emailBody = [
    `Hi ${client.fullName},`,
    '',
    `Your membership booking at ${gymName} is confirmed!`,
    `Client ID: ${client.clientId}`,
    `Plan: ${client.planName}`,
    `Joining Date: ${joinStr}`,
    `Membership End Date: ${endStr}`,
    `Amount: ${currencySymbol}${client.membershipAmount} (${client.paymentStatus})`,
    '',
    gymPhone ? `Questions? Reach us at ${gymPhone}.` : '',
    `Welcome to ${gymName}!`,
  ]
    .filter(Boolean)
    .join('\n');

  const smsBody = `${gymName}: Welcome ${client.fullName}! Booking confirmed (${client.clientId}). Plan: ${client.planName}, Join: ${joinStr}, Valid till: ${endStr}. Status: ${client.paymentStatus}.`;

  const [emailOutcome, smsOutcome] = await Promise.all([
    dispatchEmail({ to: client.email, subject: emailSubject, text: emailBody }),
    dispatchSms({ to: client.phone, body: smsBody }),
  ]);

  await Promise.all([
    db.createMessageLog({
      channel: 'email',
      category: 'booking',
      clientRef: client._id,
      clientId: client.clientId,
      recipientName: client.fullName,
      recipientAddress: client.email,
      subject: emailSubject,
      body: emailBody,
      status: emailOutcome.status,
      providerNote: emailOutcome.providerNote,
    }),
    db.createMessageLog({
      channel: 'sms',
      category: 'booking',
      clientRef: client._id,
      clientId: client.clientId,
      recipientName: client.fullName,
      recipientAddress: client.phone,
      body: smsBody,
      status: smsOutcome.status,
      providerNote: smsOutcome.providerNote,
    }),
  ]);

  return { email: emailOutcome, sms: smsOutcome };
}

export async function sendClientRenewalConfirmation(params: {
  client: ClientRecord;
  gymName: string;
  currencySymbol: string;
}): Promise<{ email: DispatchOutcome; sms: DispatchOutcome }> {
  const { client, gymName, currencySymbol } = params;
  const endStr = formatDDMMYYYY(client.membershipEndDate);

  const emailSubject = `${gymName} — Membership Renewed (${client.clientId})`;
  const emailBody = [
    `Hi ${client.fullName},`,
    '',
    `Your ${gymName} membership has been renewed!`,
    `Client ID: ${client.clientId}`,
    `Plan: ${client.planName}`,
    `New Expiry Date: ${endStr}`,
    `Amount: ${currencySymbol}${client.membershipAmount} (${client.paymentStatus})`,
  ].join('\n');

  const smsBody = `${gymName}: Hi ${client.fullName}, your ${client.planName} (${client.clientId}) is renewed! New expiry date: ${endStr}.`;

  const [emailOutcome, smsOutcome] = await Promise.all([
    dispatchEmail({ to: client.email, subject: emailSubject, text: emailBody }),
    dispatchSms({ to: client.phone, body: smsBody }),
  ]);

  await Promise.all([
    db.createMessageLog({
      channel: 'email',
      category: 'renewal',
      clientRef: client._id,
      clientId: client.clientId,
      recipientName: client.fullName,
      recipientAddress: client.email,
      subject: emailSubject,
      body: emailBody,
      status: emailOutcome.status,
      providerNote: emailOutcome.providerNote,
    }),
    db.createMessageLog({
      channel: 'sms',
      category: 'renewal',
      clientRef: client._id,
      clientId: client.clientId,
      recipientName: client.fullName,
      recipientAddress: client.phone,
      body: smsBody,
      status: smsOutcome.status,
      providerNote: smsOutcome.providerNote,
    }),
  ]);

  return { email: emailOutcome, sms: smsOutcome };
}

export async function sendClientExpiryAlertOnce(params: {
  client: ClientRecord;
  tier: '15d' | '5d' | 'expired';
  daysRemaining: number;
  gymName: string;
  gymPhone: string;
}): Promise<{ dispatchedCount: number }> {
  const { client, tier, daysRemaining, gymName, gymPhone } = params;
  const endKey = client.membershipEndDate.slice(0, 10);
  const endStr = formatDDMMYYYY(client.membershipEndDate);
  const category =
    tier === '15d' ? 'expiry_15d' : tier === '5d' ? 'expiry_5d' : 'expiry_expired';
  const emailDedupeKey = `expiry_${tier}_email:${client.clientId}:${endKey}`;
  const smsDedupeKey = `expiry_${tier}_sms:${client.clientId}:${endKey}`;

  const [emailAlreadySent, smsAlreadySent] = await Promise.all([
    db.hasMessageLogByDedupeKey(emailDedupeKey),
    db.hasMessageLogByDedupeKey(smsDedupeKey),
  ]);

  let dispatchedCount = 0;
  const isExpired = tier === 'expired' || daysRemaining < 0;
  const daysText = isExpired
    ? `expired on ${endStr}`
    : daysRemaining === 0
      ? `expires today (${endStr})`
      : `expires in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} (${endStr})`;
  const reminderLabel =
    tier === '15d'
      ? '15-Day Expiry Reminder'
      : tier === '5d'
        ? '5-Day Urgent Expiry Reminder'
        : 'Membership Expired Alert';

  if (!emailAlreadySent) {
    const subject = `${gymName} — ${reminderLabel}: Membership ${isExpired ? 'Expired' : daysText}`;
    const body = [
      `Hi ${client.fullName},`,
      '',
      `This is an automated reminder that your ${gymName} membership (${client.planName}, ID: ${client.clientId}) ${daysText}.`,
      '',
      'Please visit the front desk or contact us to renew so your gym access continues uninterrupted.',
      gymPhone ? `Contact: ${gymPhone}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const outcome = await dispatchEmail({
      to: client.email,
      subject,
      text: body,
    });

    await db.createMessageLog({
      channel: 'email',
      category,
      clientRef: client._id,
      clientId: client.clientId,
      recipientName: client.fullName,
      recipientAddress: client.email,
      subject,
      body,
      status: outcome.status,
      providerNote: outcome.providerNote,
      dedupeKey: emailDedupeKey,
    });
    dispatchedCount += 1;
  }

  if (!smsAlreadySent) {
    const smsBody = `${gymName} Alert: Hi ${client.fullName} (${client.clientId}), your ${client.planName} ${daysText}. Please renew to continue gym access.`;
    const outcome = await dispatchSms({
      to: client.phone,
      body: smsBody,
    });

    await db.createMessageLog({
      channel: 'sms',
      category,
      clientRef: client._id,
      clientId: client.clientId,
      recipientName: client.fullName,
      recipientAddress: client.phone,
      body: smsBody,
      status: outcome.status,
      providerNote: outcome.providerNote,
      dedupeKey: smsDedupeKey,
    });
    dispatchedCount += 1;
  }

  return { dispatchedCount };
}

export async function sendManualClientExpiryAlert(params: {
  client: ClientRecord;
  daysRemaining: number;
  gymName: string;
  gymPhone: string;
}): Promise<{ email: DispatchOutcome; sms: DispatchOutcome }> {
  const { client, daysRemaining, gymName, gymPhone } = params;
  const endStr = formatDDMMYYYY(client.membershipEndDate);
  const isExpired = daysRemaining < 0;
  const statusPhrase = isExpired
    ? `expired on ${endStr}`
    : daysRemaining === 0
      ? `expires today (${endStr})`
      : `expires in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} (${endStr})`;

  const emailSubject = `${gymName} — Membership Expiry Reminder (${client.clientId})`;
  const emailBody = [
    `Hi ${client.fullName},`,
    '',
    `Your ${gymName} membership (${client.planName}, ID: ${client.clientId}) ${statusPhrase}.`,
    '',
    'Please contact us or visit the front desk to renew your membership plan.',
    gymPhone ? `Contact: ${gymPhone}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const smsBody = `${gymName} Alert: Hi ${client.fullName} (${client.clientId}), your ${client.planName} ${statusPhrase}. Please renew to continue gym access.`;

  const [emailOutcome, smsOutcome] = await Promise.all([
    dispatchEmail({ to: client.email, subject: emailSubject, text: emailBody }),
    dispatchSms({ to: client.phone, body: smsBody }),
  ]);

  await Promise.all([
    db.createMessageLog({
      channel: 'email',
      category: 'expiry_manual',
      clientRef: client._id,
      clientId: client.clientId,
      recipientName: client.fullName,
      recipientAddress: client.email,
      subject: emailSubject,
      body: emailBody,
      status: emailOutcome.status,
      providerNote: emailOutcome.providerNote,
    }),
    db.createMessageLog({
      channel: 'sms',
      category: 'expiry_manual',
      clientRef: client._id,
      clientId: client.clientId,
      recipientName: client.fullName,
      recipientAddress: client.phone,
      body: smsBody,
      status: smsOutcome.status,
      providerNote: smsOutcome.providerNote,
    }),
  ]);

  return { email: emailOutcome, sms: smsOutcome };
}

