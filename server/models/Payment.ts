import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IPayment extends Document {
  receiptNumber: string;
  clientRef: Types.ObjectId | string;
  clientId: string;
  clientName: string;
  planName: string;
  amount: number;
  paidAmount: number;
  paymentDate: Date;
  paymentMethod: 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';
  paymentStatus: 'Paid' | 'Pending' | 'Partial';
  transactionId: string;
  type: 'Registration' | 'Renewal' | 'Balance';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    receiptNumber: { type: String, required: true, unique: true, trim: true },
    clientRef: { type: Schema.Types.ObjectId, ref: 'Client', required: true },
    clientId: { type: String, required: true, trim: true },
    clientName: { type: String, required: true, trim: true },
    planName: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, required: true, min: 0 },
    paymentDate: { type: Date, required: true },
    paymentMethod: { type: String, enum: ['Cash', 'UPI', 'Card', 'Bank Transfer'], required: true },
    paymentStatus: { type: String, enum: ['Paid', 'Pending', 'Partial'], required: true },
    transactionId: { type: String, required: true, trim: true },
    type: { type: String, enum: ['Registration', 'Renewal', 'Balance'], default: 'Registration' },
    notes: { type: String, default: '', trim: true },
  },
  {
    timestamps: true,
    collection: 'Payments',
  }
);

export const PaymentModel = mongoose.models.Payment || mongoose.model<IPayment>('Payment', PaymentSchema);
