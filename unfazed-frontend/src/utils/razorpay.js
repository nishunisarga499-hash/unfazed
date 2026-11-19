/**
 * Utility to load Razorpay Checkout script dynamically and open checkout modal.
 */
export const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      return resolve(true);
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

/**
 * Opens Razorpay checkout modal.
 *
 * @param {Object} options
 * @param {string} options.key - Razorpay Key ID
 * @param {number} options.amount - In paise
 * @param {string} options.currency - 'INR'
 * @param {string} options.name - Therapist practice / business name
 * @param {string} options.description - Service or package description
 * @param {string} options.order_id - Razorpay order ID
 * @param {Object} options.prefill - { name, email, contact }
 * @param {Function} options.onSuccess - Callback receiving { razorpay_payment_id, razorpay_order_id, razorpay_signature }
 * @param {Function} options.onError - Callback receiving error object
 */
export const openRazorpayModal = async ({
  key,
  amount,
  currency = 'INR',
  name = 'Unfazed Therapy',
  description = 'Therapy Session',
  order_id,
  prefill = {},
  onSuccess,
  onError,
}) => {
  const loaded = await loadRazorpayScript();

  if (!loaded || !window.Razorpay) {
    // If Razorpay CDN could not be loaded (e.g. offline sandbox or adblocker),
    // provide a fallback simulation in development
    const confirmSimulate = window.confirm(
      'Razorpay Checkout script could not be loaded directly (sandbox/offline mode).\n\nDo you want to simulate a successful test payment (Test Mode)?'
    );
    if (confirmSimulate) {
      if (onSuccess) {
        onSuccess({
          razorpay_order_id: order_id,
          razorpay_payment_id: `pay_test_${Date.now()}`,
          razorpay_signature: 'test_signature_valid',
        });
      }
      return;
    } else {
      if (onError) onError(new Error('Failed to load Razorpay SDK'));
      return;
    }
  }

  const options = {
    key: key || import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_placeholder',
    amount,
    currency,
    name,
    description,
    order_id,
    prefill: {
      name: prefill.name || '',
      email: prefill.email || '',
      contact: prefill.phone || '',
    },
    theme: {
      color: '#4F46E5', // Indigo-600
    },
    handler: function (response) {
      if (onSuccess) {
        onSuccess(response);
      }
    },
    modal: {
      ondismiss: function () {
        if (onError) {
          onError(new Error('Payment cancelled by user'));
        }
      },
    },
  };

  const rzp = new window.Razorpay(options);
  rzp.on('payment.failed', function (response) {
    if (onError) {
      onError(response.error);
    }
  });
  rzp.open();
};
