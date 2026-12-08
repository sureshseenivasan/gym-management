import mongoose, { Schema, type Document } from 'mongoose';

export interface IMessageLog extends Document {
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
  createdAt: Date;
  updatedAt: Date;
}

const MessageLogSchema = new Schema<IMessageLog>(
  {
    channel: { type: String, enum: ['email', 'sms'], required: true },
    category: {
      type: String,
      enum: ['booking', 'renewal', 'expiry_15d', 'expiry_5d', 'expiry_expired', 'expiry_manual', 'admin_otp'],
      required: true,
    },
    clientRef: { type: String, default: '' },
    clientId: { type: String, default: '' },
    recipientName: { type: String, required: true, trim: true },
    recipientAddress: { type: String, required: true, trim: true },
    subject: { type: String, default: '' },
    body: { type: String, required: true },
    status: { type: String, enum: ['sent', 'simulated', 'failed'], required: true },
    providerNote: { type: String, default: '' },
    dedupeKey: { type: String, index: true, sparse: true },
  },
  {
    timestamps: true,
    collection: 'MessageLogs',
  }
);

export const MessageLogModel =
  mongoose.models.MessageLog || mongoose.model<IMessageLog>('MessageLog', MessageLogSchema);
