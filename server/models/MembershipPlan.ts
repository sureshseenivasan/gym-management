import mongoose, { Schema, type Document } from 'mongoose';

export interface IMembershipPlan extends Document {
  name: string;
  durationMonths: number;
  price: number;
  description: string;
  features: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const MembershipPlanSchema = new Schema<IMembershipPlan>(
  {
    name: { type: String, required: true, trim: true },
    durationMonths: { type: Number, required: true, min: 1, max: 60 },
    price: { type: Number, required: true, min: 0 },
    description: { type: String, default: '', trim: true },
    features: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    collection: 'MembershipPlans',
  }
);

export const MembershipPlanModel =
  mongoose.models.MembershipPlan || mongoose.model<IMembershipPlan>('MembershipPlan', MembershipPlanSchema);
