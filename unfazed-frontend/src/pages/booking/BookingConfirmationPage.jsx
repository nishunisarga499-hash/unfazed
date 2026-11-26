import React, { useEffect, useState } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';
import Spinner from '../../components/ui/Spinner';
import Alert from '../../components/ui/Alert';
import { getSessionByIdAPI, cancelSessionAPI } from '../../api/scheduling';
import { paymentAPI } from '../../api';
import { openRazorpayModal } from '../../utils/razorpay';

const BookingConfirmationPage = () => {
  const { sessionId } = useParams();
  const location = useLocation();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelled, setCancelled] = useState(false);

  // Payment state
  const [paymentInfo, setPaymentInfo] = useState(location.state?.payment || null);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  const handlePayAdvance = async () => {
    setPaying(true);
    setPayError('');
    try {
      // 1. Create order
      const orderRes = await paymentAPI.paymentAPI.createOrder({
        sessionId: session._id,
        therapistId: session.therapist?._id,
      });

      const orderData = orderRes.data.data;

      // 2. Open Razorpay checkout modal
      openRazorpayModal({
        key: orderData.keyId,
        amount: orderData.order.amount,
        currency: 'INR',
        name: session.therapist?.name || 'Unfazed Practice',
        description: `${session.service?.name || 'Therapy Session'} Advance Payment`,
        order_id: orderData.order.id,
        prefill: {
          name: session.clientDetails?.name,
          email: session.clientDetails?.email,
          phone: session.clientDetails?.phone,
        },
        onSuccess: async (rzpResp) => {
          try {
            const verifyRes = await paymentAPI.paymentAPI.verifyPayment({
              razorpayOrderId: rzpResp.razorpay_order_id,
              razorpayPaymentId: rzpResp.razorpay_payment_id,
              razorpaySignature: rzpResp.razorpay_signature,
              paymentId: orderData.paymentId,
            });

            setPaymentInfo(verifyRes.data.data.payment);
            setSession((prev) => ({
              ...prev,
              paymentStatus: 'paid',
              status: 'confirmed',
            }));
          } catch (vErr) {
            setPayError(vErr.response?.data?.message || 'Payment signature verification failed');
          } finally {
            setPaying(false);
          }
        },
        onError: (err) => {
          setPayError(err.message || 'Payment was cancelled or failed.');
          setPaying(false);
        },
      });
    } catch (err) {
      setPayError(err.response?.data?.message || 'Failed to initialize payment gateway');
      setPaying(false);
    }
  };

  useEffect(() => {
    getSessionByIdAPI(sessionId)
      .then((res) => {
        setSession(res.data.data.session);
        if (res.data.data.payment) {
          setPaymentInfo(res.data.data.payment);
        }
        if (res.data.data.session?.status === 'cancelled') {
          setCancelled(true);
        }
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load booking details');
      })
      .finally(() => setLoading(false));
  }, [sessionId]);

  const handleClientCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    setCancelling(true);
    try {
      await cancelSessionAPI(sessionId, {
        cancellationReason: 'Cancelled by client from confirmation screen',
      });
      setCancelled(true);
      alert('Your appointment has been cancelled successfully.');
    } catch (err) {
      alert(err.response?.data?.message || 'Cancellation failed.');
    } finally {
      setCancelling(false);
    }
  };

  const handleDownloadICS = () => {
    if (!session) return;
    const start = new Date(session.slotStart).toISOString().replace(/-|:|\.\d\d\d/g, '');
    const end = new Date(session.slotEnd).toISOString().replace(/-|:|\.\d\d\d/g, '');
    const icsData = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Unfazed//Therapy Session//EN',
      'BEGIN:VEVENT',
      `UID:${session._id}@unfazed.in`,
      `DTSTAMP:${new Date().toISOString().replace(/-|:|\.\d\d\d/g, '')}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:Therapy Session with ${session.therapist?.name || 'Therapist'}`,
      `DESCRIPTION:Session: ${session.service?.name}. Client: ${session.clientDetails?.name}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([icsData], { type: 'text/calendar;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `session-${session._id}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <Spinner size="lg" />
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 max-w-lg mx-auto px-4 py-20 text-center">
          <Alert type="error" message={error || 'Booking record not found'} className="mb-4" />
          <Link to="/" className="btn-primary">Return Home</Link>
        </div>
      </div>
    );
  }

  const therapist = session.therapist || {};
  const service = session.service || {};
  const client = session.clientDetails || {};

  const clientData = location.state?.client;
  const isIntakePending =
    session.isGated ||
    !session.intakeCompleted ||
    clientData?.intakeStatus === 'pending';

  const intakeToken =
    clientData?.intakeToken || session.clientRecord?.intakeToken;
  const intakeUrl = intakeToken ? `/intake/${intakeToken}` : null;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />

      <main className="flex-1 mx-auto max-w-2xl w-full px-4 py-12">
        <div className="card text-center space-y-6">
          <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-green-100 text-4xl shadow-inner mx-auto">
            {cancelled ? '❌' : '🎉'}
          </div>

          <div>
            <span
              className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                cancelled ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-800'
              }`}
            >
              {cancelled ? 'Appointment Cancelled' : 'Booking Confirmed'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-2">
              {cancelled ? 'This session has been cancelled' : 'Your session has been scheduled!'}
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              A confirmation has been recorded for <strong className="text-gray-800">{client.email}</strong>.
            </p>
          </div>

          {/* Mandatory Clinical Intake & Informed Consent Gate Card */}
          {!cancelled && isIntakePending && (
            <div className="card border-2 border-amber-300 bg-amber-50/70 text-left p-5 shadow-xs">
              <div className="flex items-start gap-3">
                <span className="text-2xl mt-0.5">⚠️</span>
                <div className="flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full inline-block mb-1 border border-amber-200">
                    Action Required Before First Session
                  </span>
                  <h3 className="text-base font-bold text-gray-900">
                    Complete Your Clinical Intake & Informed Consent
                  </h3>
                  <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                    Under practice guidelines, new clients must provide emergency contacts, presenting concerns, and sign the digital informed consent agreement before their session.
                  </p>

                  {intakeUrl ? (
                    <div className="mt-3.5">
                      <Link
                        to={intakeUrl}
                        className="btn-primary text-xs py-2 px-4 shadow-sm inline-flex items-center gap-1.5"
                      >
                        <span>📋</span> Complete Intake Form Now →
                      </Link>
                    </div>
                  ) : (
                    <p className="text-xs text-gray-500 italic mt-2">
                      Please check your email for your personal intake link or ask Dr. {therapist.name}.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Session Overview Box */}
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 text-left space-y-4">
            <div className="border-b border-gray-200 pb-3">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Therapist</p>
              <p className="text-lg font-bold text-gray-900 mt-0.5">{therapist.name}</p>
              {therapist.city && <p className="text-xs text-gray-500">📍 {therapist.city}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-gray-200 pb-3">
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Date & Time</p>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">
                  {new Date(session.slotStart).toLocaleDateString('en-IN', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </p>
                <p className="text-xs font-medium text-primary-700">
                  {new Date(session.slotStart).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  -{' '}
                  {new Date(session.slotEnd).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  (IST)
                </p>
              </div>

              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Service & Fee</p>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">{service.name}</p>
                <p className="text-xs text-gray-600">
                  {service.duration} mins • <span className="font-bold text-gray-900">₹{service.price}</span>
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Client Details</p>
              <p className="text-sm font-medium text-gray-800 mt-0.5">{client.name}</p>
              <p className="text-xs text-gray-500">{client.email} • {client.phone}</p>
            </div>
          </div>

          {/* Payment & Invoicing Status Card (Module 4) */}
          {!cancelled && (
            <div className="card text-left p-5 border border-indigo-100 bg-gradient-to-r from-indigo-50/50 to-white shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg">💳</span>
                    <h3 className="text-sm font-bold text-gray-900">
                      Payment & Billing Status
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        session.paymentStatus === 'paid'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-100 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {session.paymentStatus === 'paid' ? '✓ Paid & Confirmed' : '⚠️ Payment Pending'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {session.paymentStatus === 'paid'
                      ? `Fee of ₹${service.price} captured. Official GST-compliant tax invoice generated.`
                      : `Advance session fee of ₹${service.price} is pending. Confirm your spot online.`}
                  </p>
                  {payError && <p className="text-xs text-rose-600 font-semibold mt-1.5">{payError}</p>}
                </div>

                <div>
                  {session.paymentStatus === 'paid' ? (
                    <a
                      href={paymentAPI.paymentAPI.getInvoiceDownloadUrl(
                        paymentInfo?._id || session.payment || `session_${session._id}`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-primary text-xs py-2 px-3.5 inline-flex items-center gap-1.5 shadow-sm"
                    >
                      <span>📄</span> Download Invoice (PDF)
                    </a>
                  ) : (
                    <button
                      onClick={handlePayAdvance}
                      disabled={paying}
                      className="btn-primary text-xs py-2 px-4 inline-flex items-center gap-1.5 shadow-sm bg-indigo-600 hover:bg-indigo-700"
                    >
                      {paying ? <Spinner size="sm" /> : <span>💳</span>}
                      <span>Pay ₹{service.price} Online</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          {!cancelled && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button onClick={handleDownloadICS} className="btn-primary w-full sm:w-auto text-xs py-2.5">
                📅 Add to Google / Apple Calendar (.ics)
              </button>

              <button
                onClick={handleClientCancel}
                disabled={cancelling}
                className="btn-secondary w-full sm:w-auto text-xs py-2.5 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
              >
                {cancelling ? <Spinner size="sm" /> : 'Cancel Session'}
              </button>
            </div>
          )}

          <div className="pt-4 border-t border-gray-100">
            <Link to={therapist.slug ? `/${therapist.slug}` : '/'} className="text-xs font-medium text-primary-600 hover:underline">
              ← Return to Therapist Profile
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};

export default BookingConfirmationPage;
