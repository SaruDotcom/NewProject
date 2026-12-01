const crypto = require('crypto');
const env = require('../src/config/env');
const {
  SubscriptionPlan,
  SubscriptionPayment,
  WholesalerProfile,
  WholesalerSubscription,
  User,
  Order,
} = require('../src/models');
const SubscriptionService = require('../src/modules/subscriptions/subscriptions.service');

describe('Wholesaler subscriptions', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    env.RAZORPAY_KEY_ID = 'rzp_test_key';
    env.RAZORPAY_KEY_SECRET = 'test_secret';
    jest.restoreAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  test.each([
    ['', 'test_secret', false],
    ['rzp_test_key', '', false],
    ['rzp_test_your_key_id', 'your_razorpay_test_secret', false],
    ['rzp_test_key', 'test_secret', true],
  ])('validates Razorpay credentials without exposing secrets', (keyId, keySecret, configured) => {
    env.RAZORPAY_KEY_ID = keyId;
    env.RAZORPAY_KEY_SECRET = keySecret;

    const configuration = env.getRazorpayConfiguration();
    expect(configuration.configured).toBe(configured);
    if (keySecret) {
      expect(configuration.issues.join(' ')).not.toContain(keySecret);
    }
  });

  test('the subscription plan model defaults to the Basic Monthly price', () => {
    const plan = new SubscriptionPlan({ name: 'Wholesaler Plan' });

    expect(plan.price).toBe(299);
    expect(plan.billingPeriod).toBe('MONTHLY');
    expect(plan.isActive).toBe(true);
  });

  test('accepts yearly plan details and rejects unsupported billing periods', () => {
    expect(SubscriptionService.validatePlanInput({
      name: 'Annual Pro Plan',
      price: 3000,
      billingPeriod: 'YEARLY',
      recommended: true,
    }, { creating: true })).toEqual({
      name: 'Annual Pro Plan',
      price: 3000,
      billingPeriod: 'YEARLY',
      recommended: true,
    });
    expect(() => SubscriptionService.validatePlanInput({ billingPeriod: 'ANNUAL' }))
      .toThrow('Billing period must be MONTHLY or YEARLY');
  });

  test('validates subscription sales limits, commission metadata, and benefits', () => {
    expect(SubscriptionService.validatePlanInput({
      salesLimit: 20,
      commissionPercentage: 10,
      features: ['Priority support', 'Unlimited products', 'priority support'],
    })).toEqual({
      salesLimit: 20,
      commissionPercentage: 10,
      features: [
        { title: 'Priority support', enabled: true, order: 0 },
        { title: 'Unlimited products', enabled: true, order: 1 },
      ],
    });

    expect(() => SubscriptionService.validatePlanInput({ salesLimit: 1.5 }))
      .toThrow('Sales limit must be a non-negative whole number');
    expect(() => SubscriptionService.validatePlanInput({ commissionPercentage: 101 }))
      .toThrow('Commission percentage must be between 0 and 100');
  });

  test('allows editing the stored price for a canonical plan', async () => {
    const plan = { _id: 'plan-monthly', key: 'WHOLESALER_MONTHLY', price: 299, billingPeriod: 'MONTHLY' };
    jest.spyOn(SubscriptionService, 'getPlan').mockResolvedValue(plan);
    const updatePlan = jest.spyOn(SubscriptionPlan, 'findByIdAndUpdate')
      .mockResolvedValue({ ...plan, price: 350 });

    await expect(SubscriptionService.updatePlan(plan._id, { price: 350 }))
      .resolves.toMatchObject({ price: 350 });
    expect(updatePlan).toHaveBeenCalledWith(
      plan._id,
      { $set: { price: 350 } },
      { new: true, runValidators: true },
    );
  });

  test('keeps canonical plans from being disabled but permits edits to an already-disabled plan', async () => {
    const activePlan = { _id: 'plan-active', key: 'WHOLESALER_MONTHLY', isActive: true };
    jest.spyOn(SubscriptionService, 'getPlan').mockResolvedValue(activePlan);
    await expect(SubscriptionService.updatePlan(activePlan._id, { isActive: false }))
      .rejects.toThrow('The six standard wholesaler plans cannot be disabled');

    jest.restoreAllMocks();
    const inactivePlan = { _id: 'plan-inactive', key: 'WHOLESALER_MONTHLY', isActive: false };
    jest.spyOn(SubscriptionService, 'getPlan').mockResolvedValue(inactivePlan);
    jest.spyOn(SubscriptionPlan, 'findByIdAndUpdate').mockResolvedValue({ ...inactivePlan, price: 350 });

    await expect(SubscriptionService.updatePlan(inactivePlan._id, { price: 350 }))
      .resolves.toMatchObject({ price: 350 });
  });

  test('calculates subscriber analytics from current statuses and billing periods', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-03-01T00:00:00.000Z'));
    const subscriptions = [
      { _id: 'sub-monthly', userId: { _id: 'user-monthly', name: 'Monthly' }, planId: { _id: 'plan-monthly', name: 'Basic Monthly' }, status: 'ACTIVE', billingPeriod: 'MONTHLY', amount: 299, renewalDate: new Date('2026-04-01') },
      { _id: 'sub-yearly', userId: { _id: 'user-yearly', name: 'Yearly' }, planId: { _id: 'plan-yearly', name: 'Basic Yearly' }, status: 'ACTIVE', billingPeriod: 'YEARLY', amount: 1499, renewalDate: new Date('2027-03-01') },
      { _id: 'sub-expired', userId: { _id: 'user-expired', name: 'Expired' }, planId: { _id: 'plan-monthly' }, status: 'ACTIVE', billingPeriod: 'MONTHLY', amount: 299, renewalDate: new Date('2026-02-01') },
      { _id: 'sub-cancelled', userId: { _id: 'user-cancelled', name: 'Cancelled' }, planId: { _id: 'plan-yearly' }, status: 'CANCELLED', billingPeriod: 'YEARLY', amount: 1499, renewalDate: new Date('2027-03-01') },
    ];
    const query = (value) => ({
      sort: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(value),
    });
    jest.spyOn(WholesalerSubscription, 'find').mockReturnValue(query(subscriptions));
    jest.spyOn(SubscriptionPayment, 'find').mockReturnValue(query([]));
    jest.spyOn(WholesalerSubscription, 'aggregate').mockResolvedValue([]);
    jest.spyOn(SubscriptionService, 'getPlans').mockResolvedValue([]);

    const result = await SubscriptionService.listSubscribers();

    expect(result.analytics).toEqual({
      totalActiveSubscribers: 2,
      monthlyActiveSubscriptions: 1,
      yearlyActiveSubscriptions: 1,
      totalMonthlySubscriptionRevenue: 299,
      totalYearlySubscriptionRevenue: 1499,
      expiredSubscriptions: 1,
      cancelledSubscriptions: 1,
    });
    expect(result.subscribers.map((subscriber) => subscriber.status)).toEqual([
      'ACTIVE',
      'ACTIVE',
      'EXPIRED',
      'CANCELLED',
    ]);
  });

  test('returns wholesaler subscription and delivered-sales details for the admin view', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-02-01T00:00:00.000Z'));
    const user = { _id: 'user-detail', name: 'Owner', email: 'owner@example.test', phone: '1234567890' };
    const profile = { businessName: 'Sample Wholesale', kycStatus: 'APPROVED' };
    const subscription = {
      status: 'ACTIVE',
      startedAt: new Date('2026-01-01T00:00:00.000Z'),
      renewalDate: new Date('2026-12-31T00:00:00.000Z'),
      billingPeriod: 'YEARLY',
      amount: 1499,
      salesLimit: 20,
      commissionPercentage: 8,
      planId: { name: 'Basic Yearly' },
    };
    const userQuery = { select: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue(user) };
    const profileQuery = { lean: jest.fn().mockResolvedValue(profile) };
    const subscriptionQuery = { populate: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue(subscription) };
    const paymentQuery = { sort: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue([]) };
    jest.spyOn(User, 'findById').mockReturnValue(userQuery);
    jest.spyOn(WholesalerProfile, 'findOne').mockReturnValue(profileQuery);
    jest.spyOn(WholesalerSubscription, 'findOne').mockReturnValue(subscriptionQuery);
    jest.spyOn(SubscriptionPayment, 'find').mockReturnValue(paymentQuery);
    jest.spyOn(Order, 'aggregate').mockResolvedValue([{
      lifetime: [{ completedOrders: 4, completedSalesAmount: 12500 }],
      currentPeriod: [{ salesUsed: 2 }],
    }]);

    const result = await SubscriptionService.getAdminSubscriberDetails(user._id);

    expect(result).toMatchObject({
      user,
      wholesaler: profile,
      subscription: {
        planName: 'Basic Yearly',
        billingPeriod: 'YEARLY',
        salesLimit: 20,
        salesUsed: 2,
        remainingSalesLimit: 18,
        commissionPercentage: 8,
      },
      sales: { completedOrders: 4, completedSalesAmount: 12500, salesUsed: 2 },
      payments: [],
    });
    expect(Order.aggregate).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({
        $match: expect.objectContaining({ wholesalerId: user._id, orderStatus: 'DELIVERED' }),
      }),
    ]));
  });

  test('rejects an invalid Razorpay signature before looking up a purchase', async () => {
    const purchaseLookup = jest.spyOn(SubscriptionPayment, 'findOne');

    await expect(SubscriptionService.verifyPayment('user-1', {
      razorpay_order_id: 'order-1',
      razorpay_payment_id: 'payment-1',
      razorpay_signature: 'incorrect',
    })).rejects.toMatchObject({ code: 'INVALID_PAYMENT_SIGNATURE' });
    expect(purchaseLookup).not.toHaveBeenCalled();
  });

  test('does not create another order while a paid subscription awaits approval', async () => {
    jest.spyOn(SubscriptionPayment, 'exists').mockResolvedValue({ _id: 'payment-pending-approval' });

    await expect(SubscriptionService.createOrder('user-1', 'plan-1')).rejects.toMatchObject({
      code: 'CONFLICT',
      message: 'A paid subscription is already awaiting Superadmin approval',
    });
  });

  test.each([
    ['Basic Monthly', 'WHOLESALER_MONTHLY', 299, 'MONTHLY'],
    ['Basic Yearly', 'WHOLESALER_ANNUAL', 1499, 'YEARLY'],
    ['Medium Monthly', 'WHOLESALER_MEDIUM_MONTHLY', 399, 'MONTHLY'],
    ['Medium Yearly', 'WHOLESALER_MEDIUM_YEARLY', 2499, 'YEARLY'],
    ['Pro Monthly', 'WHOLESALER_499', 499, 'MONTHLY'],
    ['Pro Yearly', 'WHOLESALER_PRO_YEARLY', 4499, 'YEARLY'],
  ])('charges and verifies the exact amount for %s', async (name, key, price, billingPeriod) => {
    const plan = {
      _id: `plan-${key}`,
      key,
      name,
      price,
      billingPeriod,
      isActive: true,
      order: 0,
      recommended: false,
      features: [],
    };
    const amountPaise = price * 100;
    const orderId = `order-${key}`;
    const paymentId = `payment-${key}`;
    const purchase = {
      _id: `purchase-${key}`,
      planId: plan._id,
      planName: plan.name,
      billingPeriod,
      amount: price,
      amountPaise,
      status: 'PENDING',
      razorpayOrderId: orderId,
    };
    jest.spyOn(SubscriptionService, 'ensurePlanCatalog').mockResolvedValue();
    jest.spyOn(SubscriptionService, 'getPlan').mockResolvedValue(plan);
    jest.spyOn(SubscriptionPayment, 'exists').mockResolvedValue(null);
    jest.spyOn(WholesalerProfile, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: 'profile-1' }),
    });
    const savedPurchase = jest.spyOn(SubscriptionPayment, 'create').mockResolvedValue(purchase);
    global.fetch = jest.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: orderId, amount: amountPaise, currency: 'INR' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          order_id: orderId,
          amount: amountPaise,
          currency: 'INR',
          status: 'captured',
        }),
      });

    const createdOrder = await SubscriptionService.createOrder('user-1', plan._id);

    expect(JSON.parse(global.fetch.mock.calls[0][1].body).amount).toBe(amountPaise);
    expect(savedPurchase).toHaveBeenCalledWith(expect.objectContaining({
      planId: plan._id,
      planName: name,
      billingPeriod,
      amount: price,
      amountPaise,
    }));
    expect(createdOrder.order).toMatchObject({ id: orderId, amount: amountPaise });

    jest.spyOn(SubscriptionPayment, 'findOne').mockResolvedValue(purchase);
    jest.spyOn(SubscriptionPayment, 'findOneAndUpdate').mockResolvedValue({ ...purchase, status: 'PAID' });
    jest.spyOn(WholesalerSubscription, 'findOne').mockResolvedValue(null);
    const signature = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    await expect(SubscriptionService.verifyPayment('user-1', {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    })).resolves.toBeNull();
    expect(global.fetch).toHaveBeenLastCalledWith(
      `https://api.razorpay.com/v1/payments/${paymentId}`,
      expect.any(Object),
    );
  });

  test('rejects a Razorpay order whose returned amount differs from the selected plan', async () => {
    jest.spyOn(SubscriptionService, 'ensurePlanCatalog').mockResolvedValue();
    jest.spyOn(SubscriptionService, 'getPlan').mockResolvedValue({
      _id: 'plan-basic-monthly',
      key: 'WHOLESALER_MONTHLY',
      name: 'Basic Monthly',
      price: 299,
      billingPeriod: 'MONTHLY',
      isActive: true,
      features: [],
    });
    jest.spyOn(SubscriptionPayment, 'exists').mockResolvedValue(null);
    jest.spyOn(WholesalerProfile, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: 'profile-1' }),
    });
    const savePayment = jest.spyOn(SubscriptionPayment, 'create');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'order-price-mismatch', amount: 100, currency: 'INR' }),
    });

    await expect(SubscriptionService.createOrder('user-1', 'plan-basic-monthly'))
      .rejects.toMatchObject({ code: 'PAYMENT_ORDER_MISMATCH' });
    expect(savePayment).not.toHaveBeenCalled();
  });

  test('records captured payments as awaiting Superadmin approval', async () => {
    const orderId = 'order-verified';
    const paymentId = 'payment-captured';
    const amountPaise = 49900;
    const signature = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    const purchase = {
      _id: 'purchase-1',
      planId: 'plan-1',
      planName: 'Wholesaler Plan',
      amount: 499,
      amountPaise,
      status: 'PENDING',
    };
    jest.spyOn(WholesalerProfile, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: 'profile-1' }),
    });
    jest.spyOn(SubscriptionPayment, 'findOne').mockResolvedValue(purchase);
    const paymentUpdate = jest.spyOn(SubscriptionPayment, 'findOneAndUpdate')
      .mockResolvedValue({ ...purchase, status: 'PAID', approvalStatus: 'PENDING' });
    jest.spyOn(WholesalerSubscription, 'findOne').mockResolvedValue(null);
    const subscriptionUpdate = jest.spyOn(WholesalerSubscription, 'findOneAndUpdate');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        order_id: orderId,
        amount: amountPaise,
        currency: 'INR',
        status: 'captured',
      }),
    });

    const result = await SubscriptionService.verifyPayment('user-1', {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    });

    expect(result).toBeNull();
    expect(paymentUpdate).toHaveBeenCalledWith(
      { _id: 'purchase-1', status: { $in: ['PENDING', 'FAILED', 'CANCELLED'] } },
      { $set: expect.objectContaining({ status: 'PAID', approvalStatus: 'PENDING', razorpayPaymentId: paymentId }) },
      { new: true },
    );
    expect(subscriptionUpdate).not.toHaveBeenCalled();
  });

  test('does not activate when captured amount differs from the saved order amount', async () => {
    const orderId = 'order-mismatch';
    const paymentId = 'payment-mismatch';
    const signature = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    jest.spyOn(WholesalerProfile, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: 'profile-1' }),
    });
    jest.spyOn(SubscriptionPayment, 'findOne').mockResolvedValue({
      _id: 'purchase-2',
      amountPaise: 49900,
      status: 'PENDING',
    });
    jest.spyOn(WholesalerSubscription, 'findOneAndUpdate');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        order_id: orderId,
        amount: 100,
        currency: 'INR',
        status: 'captured',
      }),
    });

    await expect(SubscriptionService.verifyPayment('user-1', {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    })).rejects.toMatchObject({ code: 'PAYMENT_NOT_CAPTURED' });
    expect(WholesalerSubscription.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test('recovers a captured payment after checkout cancellation was recorded', async () => {
    const orderId = 'order-cancel-race';
    const paymentId = 'payment-captured-after-cancel';
    const signature = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    jest.spyOn(WholesalerProfile, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: 'profile-1' }),
    });
    jest.spyOn(SubscriptionPayment, 'findOne').mockResolvedValue({
      _id: 'purchase-cancel-race',
      amountPaise: 49900,
      status: 'CANCELLED',
    });
    jest.spyOn(SubscriptionPayment, 'findOneAndUpdate').mockResolvedValue({
      _id: 'purchase-cancel-race',
      status: 'PAID',
      approvalStatus: 'PENDING',
    });
    jest.spyOn(WholesalerSubscription, 'findOne').mockResolvedValue(null);
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        order_id: orderId,
        amount: 49900,
        currency: 'INR',
        status: 'captured',
      }),
    });

    await expect(SubscriptionService.verifyPayment('user-1', {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    })).resolves.toBeNull();
    expect(SubscriptionPayment.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'purchase-cancel-race', status: { $in: ['PENDING', 'FAILED', 'CANCELLED'] } },
      expect.objectContaining({ $set: expect.objectContaining({ status: 'PAID' }) }),
      { new: true },
    );
  });

  test('extends a renewal from month-end without drifting into the following month', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2025-01-15T12:00:00.000Z'));
    const paymentId = 'payment-month-end';
    const renewalDate = new Date('2025-01-31T12:00:00.000Z');
    jest.spyOn(WholesalerProfile, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: 'profile-1', kycStatus: 'APPROVED' }),
    });
    jest.spyOn(SubscriptionPayment, 'findById').mockResolvedValue({
      _id: 'purchase-month-end',
      userId: 'user-1',
      planId: 'plan-1',
      planName: 'Wholesaler Plan',
      amount: 499,
      billingPeriod: 'MONTHLY',
      status: 'PAID',
      approvalStatus: 'PENDING',
      razorpayOrderId: 'order-month-end',
      razorpayPaymentId: paymentId,
    });
    jest.spyOn(SubscriptionPayment, 'findOneAndUpdate').mockResolvedValue({
      _id: 'purchase-month-end',
      status: 'PAID',
      approvalStatus: 'APPROVED',
      planId: 'plan-1',
      planName: 'Wholesaler Plan',
      amount: 499,
      billingPeriod: 'MONTHLY',
      razorpayOrderId: 'order-month-end',
      razorpayPaymentId: paymentId,
    });
    jest.spyOn(WholesalerSubscription, 'findOne').mockResolvedValue({
      _id: 'subscription-1',
      razorpayPaymentId: 'previous-payment',
      status: 'ACTIVE',
      startedAt: new Date('2024-12-31T12:00:00.000Z'),
      renewalDate,
    });
    jest.spyOn(WholesalerSubscription, 'findOneAndUpdate').mockResolvedValue({ status: 'ACTIVE' });

    await SubscriptionService.approvePayment('purchase-month-end', 'admin-1');

    expect(WholesalerSubscription.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'subscription-1', razorpayPaymentId: 'previous-payment' },
      expect.objectContaining({
        $set: expect.objectContaining({
          currentPeriodStartedAt: renewalDate,
          renewalDate: new Date('2025-02-28T12:00:00.000Z'),
        }),
      }),
      { new: true, runValidators: true },
    );
  });

  test('renews annual purchases for a calendar year and stores the plan period', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2025-03-01T12:00:00.000Z'));
    const paymentId = 'payment-annual';
    jest.spyOn(WholesalerProfile, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: 'profile-1', kycStatus: 'APPROVED' }),
    });
    jest.spyOn(SubscriptionPayment, 'findById').mockResolvedValue({
      _id: 'purchase-annual',
      userId: 'user-1',
      planId: 'annual-plan',
      planName: 'Annual Pro Plan',
      billingPeriod: 'YEARLY',
      amount: 3000,
      status: 'PAID',
      approvalStatus: 'PENDING',
      razorpayOrderId: 'order-annual',
      razorpayPaymentId: paymentId,
      paymentMethod: 'card',
    });
    jest.spyOn(SubscriptionPayment, 'findOneAndUpdate').mockResolvedValue({
      _id: 'purchase-annual',
      status: 'PAID',
      approvalStatus: 'APPROVED',
      planId: 'annual-plan',
      planName: 'Annual Pro Plan',
      amount: 3000,
      billingPeriod: 'YEARLY',
      razorpayOrderId: 'order-annual',
      razorpayPaymentId: paymentId,
    });
    jest.spyOn(WholesalerSubscription, 'findOne').mockResolvedValue(null);
    jest.spyOn(WholesalerSubscription, 'findOneAndUpdate').mockResolvedValue({ status: 'ACTIVE' });

    await SubscriptionService.approvePayment('purchase-annual', 'admin-1');

    expect(WholesalerSubscription.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: 'user-1' },
      expect.objectContaining({
        $set: expect.objectContaining({
          billingPeriod: 'YEARLY',
          currentPeriodStartedAt: new Date('2025-03-01T12:00:00.000Z'),
          renewalDate: new Date('2026-03-01T12:00:00.000Z'),
          amount: 3000,
        }),
      }),
      { new: true, upsert: true, runValidators: true },
    );
  });

  test('requires approved KYC before Superadmin can approve a paid subscription', async () => {
    jest.spyOn(SubscriptionPayment, 'findById').mockResolvedValue({
      _id: 'paid-payment-1',
      userId: 'user-1',
      status: 'PAID',
      approvalStatus: 'PENDING',
      razorpayPaymentId: 'gateway-payment-1',
    });
    jest.spyOn(WholesalerProfile, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: 'profile-1', kycStatus: 'SUBMITTED' }),
    });
    const subscriptionUpdate = jest.spyOn(WholesalerSubscription, 'findOneAndUpdate');
    const paymentUpdate = jest.spyOn(SubscriptionPayment, 'findOneAndUpdate');

    await expect(SubscriptionService.approvePayment('paid-payment-1', 'admin-1')).rejects.toMatchObject({
      code: 'CONFLICT',
      message: 'Wholesaler KYC must be approved before approving a subscription',
    });
    expect(subscriptionUpdate).not.toHaveBeenCalled();
    expect(paymentUpdate).not.toHaveBeenCalled();
  });

  test('records payment failure with error reason and payment method', async () => {
    jest.spyOn(SubscriptionPayment, 'findOne').mockResolvedValue({
      _id: 'payment-failed-1',
      planId: 'plan-1',
      planName: 'Wholesaler Plan',
      amount: 499,
      amountPaise: 49900,
      status: 'PENDING',
      razorpayOrderId: 'order-fail-1',
    });
    jest.spyOn(SubscriptionPayment, 'findOneAndUpdate').mockResolvedValue({
      _id: 'payment-failed-1',
      status: 'FAILED',
      errorReason: 'Payment declined by bank',
      paymentMethod: 'card',
    });

    const result = await SubscriptionService.recordPaymentFailure('user-1', {
      razorpayOrderId: 'order-fail-1',
      razorpayPaymentId: 'pay_failed_123',
      errorReason: 'Payment declined by bank',
      paymentMethod: 'card',
    });

    expect(result.status).toBe('FAILED');
    expect(result.errorReason).toBe('Payment declined by bank');
    expect(result.paymentMethod).toBe('card');
  });

  test('records payment cancellation for pending orders', async () => {
    jest.spyOn(SubscriptionPayment, 'findOne').mockResolvedValue({
      _id: 'payment-cancel-1',
      planId: 'plan-1',
      planName: 'Wholesaler Plan',
      amount: 499,
      amountPaise: 49900,
      status: 'PENDING',
      razorpayOrderId: 'order-cancel-1',
    });
    jest.spyOn(SubscriptionPayment, 'findOneAndUpdate').mockResolvedValue({
      _id: 'payment-cancel-1',
      status: 'CANCELLED',
      errorReason: 'Cancelled by user',
    });

    const result = await SubscriptionService.recordPaymentCancellation('user-1', {
      razorpayOrderId: 'order-cancel-1',
      reason: 'Cancelled by user',
    });

    expect(result.status).toBe('CANCELLED');
    expect(result.errorReason).toBe('Cancelled by user');
  });

  test('prevents duplicate processing if payment already paid', async () => {
    jest.spyOn(WholesalerProfile, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: 'profile-1' }),
    });
    jest.spyOn(SubscriptionPayment, 'findOne').mockResolvedValue({
      _id: 'purchase-already-paid',
      userId: 'user-1',
      status: 'PAID',
      razorpayPaymentId: 'pay_already_123',
    });
    jest.spyOn(WholesalerSubscription, 'findOne').mockResolvedValue({
      status: 'ACTIVE',
      planName: 'Wholesaler Plan',
    });

    const result = await SubscriptionService.verifyPayment('user-1', {
      razorpay_order_id: 'order-dup',
      razorpay_payment_id: 'pay_already_123',
      razorpay_signature: crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET)
        .update('order-dup|pay_already_123')
        .digest('hex'),
    });

    expect(result.status).toBe('ACTIVE');
  });
});
