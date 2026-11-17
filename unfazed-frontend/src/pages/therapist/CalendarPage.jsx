import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enUS } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';

import DashboardLayout from '../../components/layout/DashboardLayout';
import Spinner from '../../components/ui/Spinner';
import Alert from '../../components/ui/Alert';
import { listSessionsAPI, cancelSessionAPI } from '../../api/scheduling';

const locales = {
  'en-US': enUS,
};

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }), // Week starts on Monday
  getDay,
  locales,
});

const STATUS_COLORS = {
  confirmed: '#4f46e5', // Indigo
  completed: '#16a34a', // Green
  pending: '#d97706',   // Amber
  cancelled: '#dc2626', // Red
  'no-show': '#6b7280', // Gray
};

const CalendarPage = () => {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedSession, setSelectedSession] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (statusFilter !== 'all') {
        params.status = statusFilter;
      }
      const res = await listSessionsAPI(params);
      setSessions(res.data.data.sessions || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Format sessions into BigCalendar events
  const events = sessions.map((sess) => ({
    id: sess._id,
    title: `${sess.clientDetails?.name || 'Client'} (${sess.service?.name || 'Session'})`,
    start: new Date(sess.slotStart),
    end: new Date(sess.slotEnd),
    resource: sess,
  }));

  const eventStyleGetter = (event) => {
    const status = event.resource?.status || 'confirmed';
    const backgroundColor = STATUS_COLORS[status] || '#4f46e5';

    return {
      style: {
        backgroundColor,
        borderRadius: '8px',
        opacity: status === 'cancelled' ? 0.6 : 1,
        color: 'white',
        border: '0px',
        display: 'block',
        fontSize: '0.8rem',
        fontWeight: '500',
        padding: '2px 6px',
      },
    };
  };

  const handleSelectEvent = (event) => {
    setSelectedSession(event.resource);
    setCancelReason('');
  };

  const handleCancelSession = async () => {
    if (!selectedSession) return;
    setCancelling(true);
    try {
      await cancelSessionAPI(selectedSession._id, {
        cancellationReason: cancelReason || 'Cancelled by therapist via calendar',
      });
      setSelectedSession(null);
      fetchSessions();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel session');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="pb-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Session Calendar</h1>
            <p className="mt-1 text-sm text-gray-500">
              Manage your upcoming, completed, and rescheduled client appointments.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field text-xs py-2 w-36"
            >
              <option value="all">All Statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="pending">Pending</option>
            </select>

            <button onClick={fetchSessions} className="btn-secondary text-xs">
              🔄 Refresh
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-gray-600 mb-4 bg-white p-3 rounded-xl border border-gray-200">
          <span className="text-gray-400 font-semibold">Legend:</span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-indigo-600"></span> Confirmed
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-green-600"></span> Completed
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-amber-500"></span> Pending
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-red-600"></span> Cancelled
          </span>
        </div>

        <Alert type="error" message={error} className="mb-4" />

        <div className="card overflow-hidden bg-white p-4">
          {loading ? (
            <div className="flex h-[600px] items-center justify-center">
              <Spinner size="lg" />
            </div>
          ) : (
            <div className="h-[650px] text-sm">
              <Calendar
                localizer={localizer}
                events={events}
                startAccessor="start"
                endAccessor="end"
                style={{ height: '100%' }}
                eventPropGetter={eventStyleGetter}
                onSelectEvent={handleSelectEvent}
                views={['month', 'week', 'day', 'agenda']}
                defaultView="week"
                step={30}
                showMultiDayTimes
              />
            </div>
          )}
        </div>

        {/* Session Details Modal */}
        {selectedSession && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="card w-full max-w-lg bg-white p-6 shadow-2xl relative space-y-4">
              <div className="flex items-start justify-between border-b border-gray-100 pb-3">
                <div>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider text-white mb-1`}
                    style={{ backgroundColor: STATUS_COLORS[selectedSession.status] || '#4f46e5' }}
                  >
                    {selectedSession.status}
                  </span>
                  <h2 className="text-xl font-bold text-gray-900">
                    {selectedSession.service?.name}
                  </h2>
                </div>
                <button
                  onClick={() => setSelectedSession(null)}
                  className="text-gray-400 hover:text-gray-600 p-1 text-lg font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3 rounded-xl">
                  <div>
                    <p className="text-xs text-gray-400">Date & Time</p>
                    <p className="font-semibold text-gray-800">
                      {new Date(selectedSession.slotStart).toLocaleDateString()}
                    </p>
                    <p className="text-xs text-gray-600">
                      {new Date(selectedSession.slotStart).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      -{' '}
                      {new Date(selectedSession.slotEnd).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Fee & Duration</p>
                    <p className="font-semibold text-primary-700">₹{selectedSession.service?.price}</p>
                    <p className="text-xs text-gray-600">{selectedSession.service?.duration} mins</p>
                  </div>
                </div>

                <div className="border border-gray-100 rounded-xl p-3 space-y-1">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Client Information</p>
                  <p className="font-semibold text-gray-900">{selectedSession.clientDetails?.name}</p>
                  <p className="text-xs text-gray-600">📧 {selectedSession.clientDetails?.email}</p>
                  <p className="text-xs text-gray-600">📞 {selectedSession.clientDetails?.phone}</p>
                  {selectedSession.clientDetails?.notes && (
                    <div className="mt-2 pt-2 border-t border-gray-100">
                      <p className="text-xs text-gray-400">Client Note:</p>
                      <p className="text-xs text-gray-700 italic">{selectedSession.clientDetails.notes}</p>
                    </div>
                  )}
                </div>

                {selectedSession.status === 'confirmed' && (
                  <div className="pt-2 border-t border-gray-100 space-y-2">
                    <label className="text-xs font-semibold text-gray-700 block">
                      Cancel Appointment
                    </label>
                    <input
                      type="text"
                      placeholder="Optional reason for cancellation"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      className="input-field text-xs py-1.5"
                    />
                    <button
                      onClick={handleCancelSession}
                      disabled={cancelling}
                      className="rounded-xl border border-red-300 bg-red-50 text-red-700 hover:bg-red-100 px-3 py-1.5 text-xs font-medium w-full"
                    >
                      {cancelling ? <Spinner size="sm" /> : 'Confirm Cancellation'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default CalendarPage;
