import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface INotification extends Document {
  clientRef: Types.ObjectId | string;
  clientId: string;
  clientName: string;
  phone: string;
  category: 'expiring_15d' | 'expiring_7d' | 'expiring_5d' | 'expiring_3d' | 'expiring_1d' | 'expired';
  title: string;
  message: string;
  expiryDate: Date;
  daysRemaining: number;
  isRead: boolean;
  uniqueKey: string;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    clientRef: { type: Schema.Types.ObjectId, ref: 'Client', required: true },
    clientId: { type: String, required: true, trim: true },
    clientName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['expiring_15d', 'expiring_7d', 'expiring_5d', 'expiring_3d', 'expiring_1d', 'expired'],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    expiryDate: { type: Date, required: true },
    daysRemaining: { type: Number, required: true },
    isRead: { type: Boolean, default: false },
    uniqueKey: { type: String, required: true, unique: true, trim: true },
  },
  {
    timestamps: true,
    collection: 'Notifications',
  }
);

export const NotificationModel =
  mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema);
