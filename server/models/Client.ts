import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IClient extends Document {
  clientId: string;
  fullName: string;
  phone: string;
  email: string;
  gender: 'Male' | 'Female' | 'Other';
  age: number;
  address: string;
  planId: Types.ObjectId | string;
  planName: string;
  planDurationMonths: number;
  joiningDate: Date;
  membershipEndDate: Date;
  membershipAmount: number;
  paymentStatus: 'Paid' | 'Pending' | 'Partial';
  emergencyContact: string;
  profilePhoto?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ClientSchema = new Schema<IClient>(
  {
    clientId: { type: String, required: true, unique: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    gender: { type: String, enum: ['Male', 'Female', 'Other'], required: true },
    age: { type: Number, required: true, min: 12, max: 100 },
    address: { type: String, required: true, trim: true },
    planId: { type: Schema.Types.ObjectId, ref: 'MembershipPlan', required: true },
    planName: { type: String, required: true, trim: true },
    planDurationMonths: { type: Number, required: true, min: 1 },
    joiningDate: { type: Date, required: true, immutable: true },
    membershipEndDate: { type: Date, required: true },
    membershipAmount: { type: Number, required: true, min: 0 },
    paymentStatus: { type: String, enum: ['Paid', 'Pending', 'Partial'], default: 'Paid' },
    emergencyContact: { type: String, required: true, trim: true },
    profilePhoto: { type: String, default: '' },
  },
  {
    timestamps: true,
    collection: 'Clients',
  }
);

export const ClientModel = mongoose.models.Client || mongoose.model<IClient>('Client', ClientSchema);
