import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';
import Spinner from '../../components/ui/Spinner';
import Alert from '../../components/ui/Alert';
import { getSessionByIdAPI, cancelSessionAPI } from '../../api/scheduling';

const BookingConfirmationPage = () => {
  const { sessionId } = useParams();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelled, setCancelled] = useState(false);

  useEffect(() => {
    getSessionByIdAPI(sessionId)
      .then((res) => {
        setSession(res.data.data.session);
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
