const Razorpay = require('razorpay');
const crypto = require('crypto');

// Initialize Razorpay SDK instance safely
const getRazorpayInstance = () => {
  const key_id = process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder_key_id';
  const key_secret = process.env.RAZORPAY_KEY_SECRET || 'placeholder_secret';

  return new Razorpay({
    key_id,
    key_secret,
  });
};

/**
 * Creates a Razorpay Order.
 * Note: Razorpay expects amount in smallest currency unit (paise for INR, i.e. amount * 100).
 */
const createOrder = async ({ amount, currency = 'INR', receipt, notes = {} }) => {
  const rzp = getRazorpayInstance();
  const options = {
    amount: Math.round(amount * 100), // convert INR to paise
    currency,
    receipt: receipt || `rcpt_${Date.now()}`,
    notes,
  };

  return rzp.orders.create(options);
};

/**
 * Verifies Razorpay client-side payment signature.
 * HMAC-SHA256 of (order_id + "|" + payment_id) using key_secret.
 */
const verifySignature = ({ orderId, paymentId, signature }) => {
  const secret = process.env.RAZORPAY_KEY_SECRET || 'placeholder_secret';
  const body = `${orderId}|${paymentId}`;

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(body.toString())
    .digest('hex');

  return expectedSignature === signature;
};

/**
 * Verifies Razorpay Webhook signature using raw request body.
 */
const verifyWebhookSignature = ({ rawBody, signature, webhookSecret }) => {
  const secret = webhookSecret || process.env.RAZORPAY_WEBHOOK_SECRET || 'webhook_secret';
  if (!signature) return false;

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');

  return expectedSignature === signature;
};

module.exports = {
  getRazorpayInstance,
  createOrder,
  verifySignature,
  verifyWebhookSignature,
};
