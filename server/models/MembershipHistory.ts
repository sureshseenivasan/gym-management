import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IMembershipHistory extends Document {
  clientRef: Types.ObjectId | string;
  clientId: string;
  clientName: string;
  planId: Types.ObjectId | string;
  planName: string;
  durationMonths: number;
  startDate: Date;
  endDate: Date;
  amount: number;
  type: 'Initial' | 'Renewal';
  recordedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const MembershipHistorySchema = new Schema<IMembershipHistory>(
  {
    clientRef: { type: Schema.Types.ObjectId, ref: 'Client', required: true },
    clientId: { type: String, required: true, trim: true },
    clientName: { type: String, required: true, trim: true },
    planId: { type: Schema.Types.ObjectId, ref: 'MembershipPlan', required: true },
    planName: { type: String, required: true, trim: true },
    durationMonths: { type: Number, required: true, min: 1 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0 },
    type: { type: String, enum: ['Initial', 'Renewal'], required: true },
    recordedBy: { type: String, required: true, trim: true },
  },
  {
    timestamps: true,
    collection: 'MembershipHistory',
  }
);

export const MembershipHistoryModel =
  mongoose.models.MembershipHistory ||
  mongoose.model<IMembershipHistory>('MembershipHistory', MembershipHistorySchema);
