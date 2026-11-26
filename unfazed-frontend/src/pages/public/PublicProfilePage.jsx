import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { format, addDays, parseISO } from 'date-fns';
import { getPublicProfileAPI } from '../../api/therapist';
import { getPublicSlotsAPI, bookSlotAPI, joinWaitlistAPI } from '../../api/scheduling';
import { paymentAPI } from '../../api';
import { openRazorpayModal } from '../../utils/razorpay';
import Spinner from '../../components/ui/Spinner';
import Alert from '../../components/ui/Alert';
import Navbar from '../../components/layout/Navbar';
import clsx from 'clsx';

const PublicProfilePage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [therapist, setTherapist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Booking widget state
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [slotsData, setSlotsData] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState('');

  // Modals state
  const [bookingSlot, setBookingSlot] = useState(null); // Slot selected for booking
  const [waitlistSlot, setWaitlistSlot] = useState(null); // Slot selected for waitlist

  // Form states
  const [clientForm, setClientForm] = useState({
    name: '',
    email: '',
    phone: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [waitlistSuccess, setWaitlistSuccess] = useState('');

  // Payment & Packages state (Module 4)
  const [packages, setPackages] = useState([]);
  const [paymentMode, setPaymentMode] = useState('online'); // 'online' | 'later'
  const [buyingPackage, setBuyingPackage] = useState(null);
  const [packageBuying, setPackageBuying] = useState(false);
  const [packageSuccess, setPackageSuccess] = useState('');

  // Fetch therapist profile
  useEffect(() => {
    const cleanSlug = slug.replace(/^dr-/, '');

    const fetchProfile = async () => {
      setLoading(true);
      setError('');
      try {
        let res;
        try {
          res = await getPublicProfileAPI(slug);
        } catch {
          try {
            res = await getPublicProfileAPI(`dr-${cleanSlug}`);
          } catch {
            res = await getPublicProfileAPI(cleanSlug);
          }
        }
        const data = res.data.data.therapist;
        setTherapist(data);
        if (data.services && data.services.length > 0) {
          setSelectedService(data.services[0]);
        }

        // Fetch packages for this therapist
        try {
          const pkgRes = await paymentAPI.paymentAPI.getPackages(data.slug);
          setPackages(pkgRes.data.data.packages || []);
        } catch {
          setPackages([]);
        }
      } catch (err) {
        setError(
          err.response?.data?.message ||
            `We couldn't find a public profile for '${slug}'. Please check the link.`
        );
      } finally {
        setLoading(false);
      }
    };

    if (slug) {
      fetchProfile();
    }
  }, [slug]);

  // Fetch available slots for the selected date and service
  const fetchSlots = useCallback(async () => {
    if (!slug) return;
    setSlotsLoading(true);
    setSlotsError('');
    try {
      const res = await getPublicSlotsAPI(slug, {
        startDate: selectedDate,
        endDate: selectedDate,
        duration: selectedService?.duration || 50,
      });
      // Flatten or find the day's slots
      const days = res.data.data.days || [];
      const dayData = days.find((d) => d.date === selectedDate);
      setSlotsData(dayData ? dayData.slots : []);
    } catch (err) {
      setSlotsError(err.response?.data?.message || 'Could not load appointment slots');
      setSlotsData([]);
    } finally {
      setSlotsLoading(false);
    }
  }, [slug, selectedDate, selectedService]);

  useEffect(() => {
    if (therapist) {
      fetchSlots();
    }
  }, [therapist, selectedDate, selectedService, fetchSlots]);

  // Handle client form input
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setClientForm((prev) => ({ ...prev, [name]: value }));
  };

  // Submit appointment booking
  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!clientForm.name.trim() || !clientForm.email.trim() || !clientForm.phone.trim()) {
      setBookingError('Please enter your name, email, and phone number.');
      return;
    }

    setSubmitting(true);
    setBookingError('');

    try {
      const isAdvance = paymentMode === 'online';
      const res = await bookSlotAPI({
        slug: therapist.slug,
        therapistId: therapist._id,
        slotStart: bookingSlot.slotStart,
        slotEnd: bookingSlot.slotEnd,
        advancePaymentRequired: isAdvance,
        service: selectedService || {
          name: 'Consultation',
          duration: 50,
          price: 1500,
        },
        clientDetails: {
          name: clientForm.name.trim(),
          email: clientForm.email.trim(),
          phone: clientForm.phone.trim(),
          notes: clientForm.notes.trim(),
        },
      });

      const session = res.data.data.session;
      const client = res.data.data.client;

      if (isAdvance) {
        // Trigger Razorpay advance payment
        try {
          const orderRes = await paymentAPI.paymentAPI.createOrder({
            sessionId: session._id,
            therapistId: therapist._id,
          });
          const orderData = orderRes.data.data;

          openRazorpayModal({
            key: orderData.keyId,
            amount: orderData.order.amount,
            currency: 'INR',
            name: therapist.name,
            description: `${session.service?.name || 'Therapy'} Advance Booking`,
            order_id: orderData.order.id,
            prefill: {
              name: clientForm.name.trim(),
              email: clientForm.email.trim(),
              phone: clientForm.phone.trim(),
            },
            onSuccess: async (rzpResp) => {
              try {
                const verifyRes = await paymentAPI.paymentAPI.verifyPayment({
                  razorpayOrderId: rzpResp.razorpay_order_id,
                  razorpayPaymentId: rzpResp.razorpay_payment_id,
                  razorpaySignature: rzpResp.razorpay_signature,
                  paymentId: orderData.paymentId,
                });
                setBookingSlot(null);
                navigate(`/booking/confirmed/${session._id}`, {
                  state: {
                    session: { ...session, paymentStatus: 'paid', status: 'confirmed' },
                    therapist,
                    client,
                    payment: verifyRes.data.data.payment,
                  },
                });
              } catch {
                setBookingSlot(null);
                navigate(`/booking/confirmed/${session._id}`, {
                  state: { session, therapist, client },
                });
              }
            },
            onError: () => {
              setBookingSlot(null);
              navigate(`/booking/confirmed/${session._id}`, {
                state: { session, therapist, client },
              });
            },
          });
          return;
        } catch {
          // Fall back to standard confirmation if gateway init fails
        }
      }

      // Close modal and navigate to confirmation screen
      setBookingSlot(null);
      navigate(`/booking/confirmed/${session._id}`, {
        state: { session, therapist, client },
      });
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data?.message;

      if (status === 409) {
        setBookingError(
          '⚠️ This slot was just booked by another client! Please choose another time or join the waitlist.'
        );
      } else {
        const errorList = err.response?.data?.errors;
        if (Array.isArray(errorList) && errorList.length > 0) {
          setBookingError(errorList.join(', '));
        } else {
          setBookingError(msg || 'Failed to complete booking. Please try again.');
        }
      }
      // Re-fetch slots to reflect latest availability
      fetchSlots();
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Waitlist request
  const handleJoinWaitlist = async (e) => {
    e.preventDefault();
    if (!clientForm.name.trim() || !clientForm.email.trim() || !clientForm.phone.trim()) {
      setBookingError('Please enter your name, email, and phone number.');
      return;
    }

    setSubmitting(true);
    setBookingError('');

    try {
      await joinWaitlistAPI({
        slug: therapist.slug,
        therapistId: therapist._id,
        slotStart: waitlistSlot.slotStart,
        slotEnd: waitlistSlot.slotEnd,
        service: selectedService,
        clientDetails: {
          name: clientForm.name.trim(),
          email: clientForm.email.trim(),
          phone: clientForm.phone.trim(),
        },
      });

      setWaitlistSuccess(
        `You have been added to the waitlist for ${format(new Date(waitlistSlot.slotStart), 'h:mm a')}. We'll notify you if the slot opens up!`
      );
      setTimeout(() => {
        setWaitlistSlot(null);
        setWaitlistSuccess('');
      }, 3500);
    } catch (err) {
      setBookingError(err.response?.data?.message || 'Failed to join waitlist.');
    } finally {
      setSubmitting(false);
    }
  };

  // Buy Package handler (Module 4)
  const handleBuyPackage = async (e) => {
    e.preventDefault();
    if (!clientForm.name.trim() || !clientForm.email.trim() || !clientForm.phone.trim()) {
      setBookingError('Please enter your name, email, and phone number.');
      return;
    }

    setPackageBuying(true);
    setBookingError('');

    try {
      // 1. Create client first or find via appointment endpoint/order
      const orderRes = await paymentAPI.paymentAPI.createOrder({
        packageId: buyingPackage._id,
        therapistId: therapist._id,
        clientDetails: {
          name: clientForm.name.trim(),
          email: clientForm.email.trim(),
          phone: clientForm.phone.trim(),
        },
      });

      const orderData = orderRes.data.data;

      // 2. Open Razorpay modal
      openRazorpayModal({
        key: orderData.keyId,
        amount: orderData.order.amount,
        currency: 'INR',
        name: therapist.name,
        description: `${buyingPackage.name} (${buyingPackage.sessionCount} Sessions)`,
        order_id: orderData.order.id,
        prefill: {
          name: clientForm.name.trim(),
          email: clientForm.email.trim(),
          phone: clientForm.phone.trim(),
        },
        onSuccess: async (rzpResp) => {
          try {
            await paymentAPI.paymentAPI.verifyPayment({
              razorpayOrderId: rzpResp.razorpay_order_id,
              razorpayPaymentId: rzpResp.razorpay_payment_id,
              razorpaySignature: rzpResp.razorpay_signature,
              paymentId: orderData.paymentId,
            });
            setPackageSuccess(
              `🎉 Congratulations! You have successfully purchased "${buyingPackage.name}". ${buyingPackage.sessionCount} session credits are now credited to your account!`
            );
            setBuyingPackage(null);
            setTimeout(() => setPackageSuccess(''), 6000);
          } catch {
            setBookingError('Payment verification failed on server.');
          } finally {
            setPackageBuying(false);
          }
        },
        onError: (err) => {
          setBookingError(err.message || 'Payment was cancelled.');
          setPackageBuying(false);
        },
      });
    } catch (err) {
      setBookingError(err.response?.data?.message || 'Failed to initiate package order.');
      setPackageBuying(false);
    }
  };

  // Next 7 days quick buttons
  const dateOptions = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(new Date(), i);
    return {
      dateStr: format(d, 'yyyy-MM-dd'),
      dayName: format(d, 'EEE'),
      dayNum: format(d, 'd'),
      month: format(d, 'MMM'),
    };
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <Spinner size="lg" className="mx-auto mb-3" />
            <p className="text-sm text-gray-500 font-medium">Loading therapist profile…</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !therapist) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 mx-auto max-w-xl px-4 py-20 text-center">
          <div className="text-4xl mb-4">🔍</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Profile Not Found</h2>
          <Alert type="error" message={error} className="mb-6 text-left" />
          <Link to="/therapists" className="btn-primary">
            Explore All Therapists
          </Link>
        </div>
      </div>
    );
  }

  const specializations = Array.isArray(therapist.specialization) ? therapist.specialization : [];
  const languages = Array.isArray(therapist.languages) ? therapist.languages : [];
  const services = Array.isArray(therapist.services) ? therapist.services : [];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />

      <main className="flex-1 mx-auto max-w-5xl w-full px-4 py-8 sm:py-12">
        {/* Header Hero Card */}
        <div className="card mb-8 overflow-hidden relative border border-gray-200">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
            {therapist.profilePhoto ? (
              <img
                src={therapist.profilePhoto}
                alt={therapist.name}
                className="h-28 w-28 rounded-full object-cover border-4 border-white shadow-md flex-shrink-0"
              />
            ) : (
              <div className="h-28 w-28 rounded-full bg-gradient-to-br from-primary-500 to-indigo-600 text-white flex items-center justify-center text-4xl font-bold shadow-md flex-shrink-0">
                {therapist.name?.[0] || 'T'}
              </div>
            )}

            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
                  {therapist.name}
                </h1>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ✓ Verified Practice
                </span>
              </div>

              {therapist.city && (
                <p className="text-sm text-gray-500 mb-3 flex items-center justify-center sm:justify-start gap-1">
                  <span>📍</span> {therapist.city}
                </p>
              )}

              {specializations.length > 0 && (
                <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 mb-3">
                  {specializations.map((spec, i) => (
                    <span
                      key={i}
                      className="text-xs bg-gray-100 text-gray-700 px-3 py-1 rounded-full font-medium"
                    >
                      {spec}
                    </span>
                  ))}
                </div>
              )}

              {languages.length > 0 && (
                <p className="text-xs text-gray-500">
                  <span className="font-semibold text-gray-600">Languages:</span>{' '}
                  {languages.join(', ')}
                </p>
              )}
            </div>

            <div className="sm:self-center">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  alert('Practice link copied to clipboard!');
                }}
                className="btn-secondary text-xs flex items-center gap-1.5 w-full justify-center"
              >
                <span>🔗</span> Share Link
              </button>
            </div>
          </div>
        </div>

        {/* Main Content Layout: Left Bio & Services, Right Scheduling Widget */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Bio & Services (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            {/* Bio Card */}
            <div className="card">
              <h2 className="text-base font-bold text-gray-900 mb-2 flex items-center gap-2">
                <span>🧠</span> About & Approach
              </h2>
              {therapist.bio ? (
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {therapist.bio}
                </p>
              ) : (
                <p className="text-sm text-gray-400 italic">
                  Therapist has not added a detailed bio yet.
                </p>
              )}
            </div>

            {/* Select Consultation Format */}
            <div className="card">
              <h2 className="text-base font-bold text-gray-900 mb-1 flex items-center gap-2">
                <span>💼</span> Consultation Formats
              </h2>
              <p className="text-xs text-gray-500 mb-3">
                Select your preferred session type to view matching slots:
              </p>

              {services.length === 0 ? (
                <p className="text-sm text-gray-400 italic">No services listed currently.</p>
              ) : (
                <div className="space-y-2.5">
                  {services.map((service, index) => {
                    const isSelected =
                      selectedService?.name === service.name ||
                      (!selectedService && index === 0);
                    return (
                      <div
                        key={service._id || index}
                        onClick={() => setSelectedService(service)}
                        className={clsx(
                          'p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between',
                          isSelected
                            ? 'border-primary-600 bg-primary-50/60 ring-2 ring-primary-500/20'
                            : 'border-gray-200 hover:border-gray-300 bg-white'
                        )}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={clsx(
                                'h-3.5 w-3.5 rounded-full border flex items-center justify-center',
                                isSelected ? 'border-primary-600 bg-primary-600' : 'border-gray-300'
                              )}
                            >
                              {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                            </span>
                            <h3 className="font-semibold text-gray-900 text-sm">{service.name}</h3>
                          </div>
                          {service.description && (
                            <p className="text-xs text-gray-500 mt-1 pl-5.5">
                              {service.description}
                            </p>
                          )}
                          <div className="flex items-center gap-2 mt-1.5 pl-5.5 text-xs text-gray-500 font-medium">
                            <span>⏱ {service.duration} mins</span>
                          </div>
                        </div>

                        <div className="text-right flex-shrink-0">
                          <span className="text-sm font-bold text-primary-700">
                            ₹{service.price}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Session Packages Section (Module 4) */}
            <div className="card border-indigo-100 bg-gradient-to-b from-indigo-50/30 to-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  <span>📦</span> Session Packages
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-100/70 px-2 py-0.5 rounded-full">
                  Save up to 20%
                </span>
              </div>
              <p className="text-xs text-gray-500 mb-3.5 leading-relaxed">
                Commit to your mental health journey. Purchase bundles of 3, 6, or 12 sessions and redeem credits as you schedule.
              </p>

              {packageSuccess && (
                <Alert type="success" message={packageSuccess} className="mb-3" />
              )}

              {packages.length === 0 ? (
                <div className="space-y-2.5">
                  {[
                    { count: 3, price: 3999, discount: 10, valid: 90 },
                    { count: 6, price: 7499, discount: 15, valid: 180 },
                    { count: 12, price: 13999, discount: 20, valid: 365 },
                  ].map((pkg, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-gray-200 bg-white hover:border-indigo-300 transition-all flex items-center justify-between shadow-2xs"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-gray-900 text-xs">
                            {pkg.count} Sessions Bundle
                          </span>
                          <span className="text-[9px] font-bold uppercase bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded">
                            {pkg.discount}% OFF
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          Valid {pkg.valid} days • ₹{Math.round(pkg.price / pkg.count)}/session
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          setBuyingPackage({
                            _id: `default_${pkg.count}`,
                            name: `${pkg.count} Sessions Care Package`,
                            sessionCount: pkg.count,
                            price: pkg.price,
                            validityDays: pkg.valid,
                          })
                        }
                        className="btn-primary text-[11px] py-1 px-2.5 shadow-2xs"
                      >
                        Buy ₹{pkg.price.toLocaleString('en-IN')}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {packages.map((pkg) => (
                    <div
                      key={pkg._id}
                      className="p-3.5 rounded-xl border border-indigo-100 bg-white hover:border-indigo-300 transition-all flex items-center justify-between shadow-2xs"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-gray-900 text-xs">{pkg.name}</span>
                          {pkg.discountPercentage > 0 && (
                            <span className="text-[9px] font-bold uppercase bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded">
                              {pkg.discountPercentage}% OFF
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          {pkg.sessionCount} sessions • Valid {pkg.validityDays} days
                        </p>
                      </div>
                      <button
                        onClick={() => setBuyingPackage(pkg)}
                        className="btn-primary text-xs py-1 px-3 shadow-2xs"
                      >
                        Buy ₹{pkg.price.toLocaleString('en-IN')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Practice Details Sidebar Card */}
            <div className="card space-y-3 bg-gray-50/50">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                Direct Practice Info
              </h3>
              <div className="text-xs space-y-2">
                <div>
                  <span className="text-gray-400">Direct booking link:</span>
                  <p className="font-mono text-primary-700 font-medium truncate">
                    unfazed.in/{therapist.slug}
                  </p>
                </div>
                {therapist.phone && (
                  <div>
                    <span className="text-gray-400">Clinic Contact:</span>
                    <p className="text-gray-800 font-medium">{therapist.phone}</p>
                  </div>
                )}
                {therapist.city && (
                  <div>
                    <span className="text-gray-400">Location:</span>
                    <p className="text-gray-800 font-medium">{therapist.city}, India</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Scheduling & Slot Picker (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="card shadow-sm border border-gray-200" id="booking-section">
              <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-4">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">
                    Schedule Your Session
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {selectedService
                      ? `${selectedService.name} (${selectedService.duration} mins • ₹${selectedService.price})`
                      : 'Select a date and an available slot below'}
                  </p>
                </div>
                <span className="text-xs bg-primary-50 text-primary-700 px-2.5 py-1 rounded-full font-medium">
                  IST (UTC+5:30)
                </span>
              </div>

              {/* Date Quick Selector */}
              <div className="mb-6">
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                  Select Date
                </label>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {dateOptions.map((opt) => {
                    const isSelected = selectedDate === opt.dateStr;
                    return (
                      <button
                        key={opt.dateStr}
                        onClick={() => setSelectedDate(opt.dateStr)}
                        className={clsx(
                          'flex flex-col items-center py-2.5 px-1 rounded-xl border text-center transition-all',
                          isSelected
                            ? 'border-primary-600 bg-primary-600 text-white shadow-sm font-semibold'
                            : 'border-gray-200 bg-white text-gray-700 hover:border-primary-300'
                        )}
                      >
                        <span className="text-[10px] uppercase">{opt.dayName}</span>
                        <span className="text-base font-bold my-0.5">{opt.dayNum}</span>
                        <span className="text-[10px] opacity-80">{opt.month}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Or Custom Date input */}
                <div className="mt-3 flex items-center justify-end gap-2">
                  <label htmlFor="custom-date-picker" className="text-xs text-gray-400">
                    Or pick any future date:
                  </label>
                  <input
                    id="custom-date-picker"
                    type="date"
                    min={format(new Date(), 'yyyy-MM-dd')}
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="text-xs border border-gray-300 rounded-lg px-2 py-1 text-gray-700 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                </div>
              </div>

              {/* Slot Availability Section */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Available Slots for {format(parseISO(selectedDate), 'EEEE, MMMM d, yyyy')}
                  </h3>
                  <button
                    onClick={fetchSlots}
                    disabled={slotsLoading}
                    className="text-xs text-primary-600 hover:text-primary-800 font-medium flex items-center gap-1"
                  >
                    <span>↻</span> Refresh
                  </button>
                </div>

                {slotsLoading ? (
                  <div className="py-12 text-center bg-gray-50 rounded-xl">
                    <Spinner size="md" className="mx-auto mb-2" />
                    <p className="text-xs text-gray-500">Checking therapist availability…</p>
                  </div>
                ) : slotsError ? (
                  <Alert type="error" message={slotsError} className="mb-4" />
                ) : slotsData.length === 0 ? (
                  <div className="py-10 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200">
                    <span className="text-3xl block mb-2">🏖️</span>
                    <p className="text-sm font-semibold text-gray-700">No Slots Available</p>
                    <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
                      Dr. {therapist.name} has no open appointment slots on this date. Please choose
                      another day.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {slotsData.map((slot, index) => {
                      const startTime = format(new Date(slot.slotStart), 'h:mm a');
                      const endTime = format(new Date(slot.slotEnd), 'h:mm a');

                      if (!slot.isAvailable) {
                        return (
                          <div
                            key={index}
                            className="p-3 rounded-xl border border-gray-200 bg-gray-100/70 text-gray-400 text-center relative flex flex-col justify-between"
                          >
                            <span className="text-xs font-semibold line-through">
                              {startTime} - {endTime}
                            </span>
                            <div className="mt-2 flex items-center justify-center gap-1">
                              <span className="text-[10px] text-gray-400">Booked</span>
                              <button
                                onClick={() => {
                                  setWaitlistSlot(slot);
                                  setBookingError('');
                                }}
                                className="text-[10px] text-primary-600 hover:underline font-semibold"
                              >
                                • Waitlist
                              </button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={index}
                          onClick={() => {
                            setBookingSlot(slot);
                            setBookingError('');
                          }}
                          className="p-3 rounded-xl border border-primary-200 hover:border-primary-600 bg-primary-50/40 hover:bg-primary-50 text-primary-900 transition-all text-center group shadow-xs hover:shadow-sm"
                        >
                          <span className="text-xs font-bold block text-primary-800 group-hover:text-primary-900">
                            {startTime}
                          </span>
                          <span className="text-[10px] text-gray-500 block mt-0.5">
                            until {endTime}
                          </span>
                          <span className="mt-1.5 inline-block text-[10px] font-semibold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-full">
                            Open Slot
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ── Booking Confirmation Modal ────────────────────────────────────── */}
      {bookingSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => {
                setBookingSlot(null);
                setBookingError('');
              }}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 text-lg"
            >
              ✕
            </button>

            <div className="mb-4">
              <span className="text-xs font-bold text-primary-600 uppercase tracking-wider">
                Confirm Appointment
              </span>
              <h3 className="text-xl font-extrabold text-gray-900 mt-0.5">
                {selectedService?.name || 'Therapy Consultation'}
              </h3>
              <p className="text-xs text-gray-500">with {therapist.name}</p>
            </div>

            {/* Booking Details Summary Pill */}
            <div className="bg-primary-50/70 border border-primary-100 rounded-xl p-3 mb-5 text-xs text-primary-900 space-y-1">
              <div className="flex justify-between font-medium">
                <span>Date:</span>
                <span className="font-bold">
                  {format(new Date(bookingSlot.slotStart), 'EEEE, MMMM d, yyyy')}
                </span>
              </div>
              <div className="flex justify-between font-medium">
                <span>Time:</span>
                <span className="font-bold">
                  {format(new Date(bookingSlot.slotStart), 'h:mm a')} –{' '}
                  {format(new Date(bookingSlot.slotEnd), 'h:mm a')} (IST)
                </span>
              </div>
              <div className="flex justify-between font-medium">
                <span>Session Fee:</span>
                <span className="font-bold text-primary-700">₹{selectedService?.price || 1500}</span>
              </div>
            </div>

            {bookingError && <Alert type="error" message={bookingError} className="mb-4" />}

            {/* Guest Booking Form */}
            <form onSubmit={handleConfirmBooking} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  placeholder="e.g. Ananya Sen"
                  value={clientForm.name}
                  onChange={handleInputChange}
                  className="input-field text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    placeholder="ananya@example.com"
                    value={clientForm.email}
                    onChange={handleInputChange}
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Phone (WhatsApp) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    required
                    placeholder="9876543210"
                    value={clientForm.phone}
                    onChange={handleInputChange}
                    className="input-field text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Session Notes or Chief Concern <span className="text-gray-400 font-normal">(Optional)</span>
                </label>
                <textarea
                  name="notes"
                  rows={2}
                  placeholder="Briefly describe what you'd like to work through..."
                  value={clientForm.notes}
                  onChange={handleInputChange}
                  className="input-field text-sm"
                />
              </div>

              {/* Payment Mode Selector (Module 4) */}
              <div className="border border-indigo-100 bg-indigo-50/40 rounded-xl p-3 space-y-2">
                <span className="text-xs font-bold text-gray-800 block">
                  Select Payment Option:
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label
                    className={clsx(
                      'p-2.5 rounded-lg border cursor-pointer flex flex-col justify-between transition-all',
                      paymentMode === 'online'
                        ? 'border-indigo-600 bg-white shadow-xs font-semibold text-indigo-900 ring-1 ring-indigo-500'
                        : 'border-gray-200 bg-white/70 text-gray-600'
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="radio"
                        name="paymentMode"
                        value="online"
                        checked={paymentMode === 'online'}
                        onChange={() => setPaymentMode('online')}
                        className="text-indigo-600"
                      />
                      <span>💳 Advance Online</span>
                    </div>
                    <span className="text-[10px] text-gray-400 mt-1 pl-4">
                      Razorpay UPI / Card / NetBanking
                    </span>
                  </label>

                  <label
                    className={clsx(
                      'p-2.5 rounded-lg border cursor-pointer flex flex-col justify-between transition-all',
                      paymentMode === 'later'
                        ? 'border-indigo-600 bg-white shadow-xs font-semibold text-indigo-900 ring-1 ring-indigo-500'
                        : 'border-gray-200 bg-white/70 text-gray-600'
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="radio"
                        name="paymentMode"
                        value="later"
                        checked={paymentMode === 'later'}
                        onChange={() => setPaymentMode('later')}
                        className="text-indigo-600"
                      />
                      <span>💵 Pay at Session</span>
                    </div>
                    <span className="text-[10px] text-gray-400 mt-1 pl-4">
                      Pay in clinic / later
                    </span>
                  </label>
                </div>
              </div>

              <p className="text-[11px] text-gray-400">
                🔒 Your consultation request is private & encrypted. Real-time race condition
                protection guarantees your reserved slot cannot be double-booked.
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingSlot(null)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary text-xs flex items-center gap-1.5"
                >
                  {submitting && <Spinner size="sm" />}
                  <span>
                    {paymentMode === 'online'
                      ? `Pay ₹${selectedService?.price || 1500} & Confirm`
                      : 'Confirm Appointment'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Waitlist Modal ────────────────────────────────────────────────── */}
      {waitlistSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => {
                setWaitlistSlot(null);
                setBookingError('');
                setWaitlistSuccess('');
              }}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 text-lg"
            >
              ✕
            </button>

            <div className="mb-4">
              <span className="text-xs font-bold text-amber-600 uppercase tracking-wider">
                Slot Waitlist
              </span>
              <h3 className="text-lg font-bold text-gray-900 mt-0.5">
                Join Queue for {format(new Date(waitlistSlot.slotStart), 'h:mm a')}
              </h3>
              <p className="text-xs text-gray-500">
                {format(new Date(waitlistSlot.slotStart), 'EEEE, MMMM d, yyyy')}
              </p>
            </div>

            {waitlistSuccess ? (
              <Alert type="success" message={waitlistSuccess} />
            ) : (
              <>
                <p className="text-xs text-gray-600 mb-4 bg-amber-50 p-3 rounded-xl border border-amber-200">
                  ⚡ This slot is currently booked. If the client reschedules or cancels, the slot
                  will automatically be offered to you first in line!
                </p>

                {bookingError && <Alert type="error" message={bookingError} className="mb-3" />}

                <form onSubmit={handleJoinWaitlist} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder="e.g. Rahul Verma"
                      value={clientForm.name}
                      onChange={handleInputChange}
                      className="input-field text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      name="email"
                      required
                      placeholder="rahul@example.com"
                      value={clientForm.email}
                      onChange={handleInputChange}
                      className="input-field text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      required
                      placeholder="9876543210"
                      value={clientForm.phone}
                      onChange={handleInputChange}
                      className="input-field text-sm"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setWaitlistSlot(null)}
                      className="btn-secondary text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn-primary text-xs flex items-center gap-1.5"
                    >
                      {submitting && <Spinner size="sm" />}
                      <span>Join Slot Waitlist</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Package Purchase Checkout Modal (Module 4) ──────────────────── */}
      {buyingPackage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => {
                setBuyingPackage(null);
                setBookingError('');
              }}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 text-lg"
            >
              ✕
            </button>

            <div className="mb-4">
              <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
                Multi-Session Package Checkout
              </span>
              <h3 className="text-xl font-extrabold text-gray-900 mt-0.5">
                {buyingPackage.name}
              </h3>
              <p className="text-xs text-gray-500">with {therapist.name}</p>
            </div>

            {/* Package Summary Box */}
            <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-3.5 mb-5 text-xs text-indigo-900 space-y-1.5">
              <div className="flex justify-between font-medium">
                <span>Included Sessions:</span>
                <span className="font-extrabold">{buyingPackage.sessionCount} Sessions</span>
              </div>
              <div className="flex justify-between font-medium">
                <span>Validity Period:</span>
                <span className="font-semibold">{buyingPackage.validityDays} Days</span>
              </div>
              <div className="flex justify-between font-medium pt-1 border-t border-indigo-100/70">
                <span>Total Package Price:</span>
                <span className="font-extrabold text-sm text-indigo-950">
                  ₹{buyingPackage.price.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {bookingError && <Alert type="error" message={bookingError} className="mb-4" />}

            <form onSubmit={handleBuyPackage} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  placeholder="e.g. Arjun Kapoor"
                  value={clientForm.name}
                  onChange={handleInputChange}
                  className="input-field text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    placeholder="arjun@example.com"
                    value={clientForm.email}
                    onChange={handleInputChange}
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Phone (WhatsApp) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    required
                    placeholder="9876543210"
                    value={clientForm.phone}
                    onChange={handleInputChange}
                    className="input-field text-sm"
                  />
                </div>
              </div>

              <p className="text-[11px] text-gray-400">
                🔒 Secured by Razorpay. An automated GST invoice is instantly generated upon payment.
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBuyingPackage(null)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={packageBuying}
                  className="btn-primary text-xs flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700"
                >
                  {packageBuying && <Spinner size="sm" />}
                  <span>Pay ₹{buyingPackage.price.toLocaleString('en-IN')} with Razorpay</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <footer className="border-t border-gray-200 py-6 text-center text-xs text-gray-400 bg-white mt-12">
        Powered by{' '}
        <Link to="/" className="font-semibold text-primary-600 hover:underline">
          Unfazed
        </Link>{' '}
        – Therapist Practice Management SaaS
      </footer>
    </div>
  );
};

export default PublicProfilePage;
