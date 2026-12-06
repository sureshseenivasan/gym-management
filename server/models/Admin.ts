import mongoose, { Schema, Document } from 'mongoose';

export interface IAdmin extends Document {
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
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AdminSchema = new Schema<IAdmin>(
  {
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    fullName: { type: String, required: true, trim: true },
    gymName: { type: String, default: 'IronPulse Athletic Club', trim: true },
    gymAddress: { type: String, default: '420 Foundry Row, Metro District', trim: true },
    gymPhone: { type: String, default: '+1 (555) 294-8810', trim: true },
    currencySymbol: { type: String, default: '$', trim: true },
    passwordHash: { type: String, required: true },
    recoveryKeyHash: { type: String, default: '' },
    avatarUrl: { type: String, default: '/src/assets/images/gym_admin_avatar_1796550277676.jpg' },
    role: { type: String, enum: ['admin'], default: 'admin' },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    collection: 'Admins',
  }
);

export const AdminModel = mongoose.models.Admin || mongoose.model<IAdmin>('Admin', AdminSchema);
