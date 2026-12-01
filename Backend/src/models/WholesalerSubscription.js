const mongoose = require('mongoose');

const wholesalerSubscriptionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    wholesalerProfileId: { type: mongoose.Schema.Types.ObjectId, ref: 'WholesalerProfile', default: null, index: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionPlan', default: null },
    planName: { type: String, required: true },
    billingPeriod: { type: String, enum: ['MONTHLY', 'YEARLY'], default: 'MONTHLY' },
    amount: { type: Number, required: true, min: 0 },
    salesLimit: { type: Number, min: 0, default: undefined },
    commissionPercentage: { type: Number, min: 0, max: 100, default: undefined },
    currency: { type: String, default: 'INR' },
    paymentMethod: { type: String, default: '' },
    status: { type: String, enum: ['ACTIVE', 'EXPIRED', 'CANCELLED'], default: 'ACTIVE', index: true },
    startedAt: { type: Date, default: Date.now },
    currentPeriodStartedAt: { type: Date, default: undefined },
    renewalDate: { type: Date, required: true, index: true },
    razorpayOrderId: { type: String, default: '' },
    razorpayPaymentId: { type: String, default: '' },
  },
  { timestamps: true },
);

module.exports = mongoose.model('WholesalerSubscription', wholesalerSubscriptionSchema);
