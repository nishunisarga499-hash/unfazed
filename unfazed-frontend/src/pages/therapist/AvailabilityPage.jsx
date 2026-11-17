import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Alert from '../../components/ui/Alert';
import Spinner from '../../components/ui/Spinner';
import InputField from '../../components/ui/InputField';
import {
  getAvailabilityAPI,
  updateAvailabilityAPI,
  addBlockedDateAPI,
  removeBlockedDateAPI,
} from '../../api/scheduling';

const DAYS_OF_WEEK = [
  { index: 1, label: 'Monday' },
  { index: 2, label: 'Tuesday' },
  { index: 3, label: 'Wednesday' },
  { index: 4, label: 'Thursday' },
  { index: 5, label: 'Friday' },
  { index: 6, label: 'Saturday' },
  { index: 0, label: 'Sunday' },
];

const AvailabilityPage = () => {
  const [weeklySchedule, setWeeklySchedule] = useState([]);
  const [blockedDates, setBlockedDates] = useState([]);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [bufferTimeMinutes, setBufferTimeMinutes] = useState(10);
  const [cancellationWindowHours, setCancellationWindowHours] = useState(24);

  // Blocked Date Form
  const [blockForm, setBlockForm] = useState({
    startDate: '',
    endDate: '',
    reason: '',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addingBlock, setAddingBlock] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    getAvailabilityAPI()
      .then((res) => {
        const avail = res.data.data.availability;
        if (avail) {
          setWeeklySchedule(avail.weeklySchedule || []);
          setBlockedDates(avail.blockedDates || []);
          setTimezone(avail.timezone || 'Asia/Kolkata');
          setBufferTimeMinutes(avail.bufferTimeMinutes ?? 10);
          setCancellationWindowHours(avail.cancellationWindowHours ?? 24);
        }
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load availability settings');
      })
      .finally(() => setLoading(false));
  }, []);

  // Toggle active state for a day
  const handleToggleDay = (dayIndex) => {
    setWeeklySchedule((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek === dayIndex) {
          const isActive = !d.isActive;
          return {
            ...d,
            isActive,
            timeRanges: isActive && (!d.timeRanges || d.timeRanges.length === 0)
              ? [{ start: '09:00', end: '17:00' }]
              : d.timeRanges,
          };
        }
        return d;
      })
    );
  };

  // Add a time range to a day
  const handleAddRange = (dayIndex) => {
    setWeeklySchedule((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek === dayIndex) {
          return {
            ...d,
            timeRanges: [...(d.timeRanges || []), { start: '14:00', end: '18:00' }],
          };
        }
        return d;
      })
    );
  };

  // Update a time range
  const handleRangeChange = (dayIndex, rangeIndex, field, value) => {
    setWeeklySchedule((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek === dayIndex) {
          const ranges = [...(d.timeRanges || [])];
          ranges[rangeIndex] = { ...ranges[rangeIndex], [field]: value };
          return { ...d, timeRanges: ranges };
        }
        return d;
      })
    );
  };

  // Remove a time range from a day
  const handleRemoveRange = (dayIndex, rangeIndex) => {
    setWeeklySchedule((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek === dayIndex) {
          return {
            ...d,
            timeRanges: d.timeRanges.filter((_, idx) => idx !== rangeIndex),
          };
        }
        return d;
      })
    );
  };

  // Save weekly availability
  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      await updateAvailabilityAPI({
        weeklySchedule,
        timezone,
        bufferTimeMinutes: Number(bufferTimeMinutes),
        cancellationWindowHours: Number(cancellationWindowHours),
      });
      setSuccess('Weekly schedule and settings updated successfully!');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update availability schedule.');
    } finally {
      setSaving(false);
    }
  };

  // Add Blocked Date
  const handleAddBlockedDate = async (e) => {
    e.preventDefault();
    if (!blockForm.startDate || !blockForm.endDate) {
      setError('Please select both start and end date for blocked time.');
      return;
    }

    setAddingBlock(true);
    setError('');
    setSuccess('');

    try {
      const res = await addBlockedDateAPI(blockForm);
      setBlockedDates(res.data.data.blockedDates);
      setBlockForm({ startDate: '', endDate: '', reason: '' });
      setSuccess('Blocked date range added successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add blocked date.');
    } finally {
      setAddingBlock(false);
    }
  };

  // Remove Blocked Date
  const handleRemoveBlockedDate = async (id) => {
    try {
      const res = await removeBlockedDateAPI(id);
      setBlockedDates(res.data.data.blockedDates);
      setSuccess('Blocked date removed.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to remove blocked date.');
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex h-64 items-center justify-center">
          <Spinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl pb-16">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Availability & Scheduling Settings</h1>
          <p className="mt-1 text-sm text-gray-500">
            Configure your regular weekly working hours, multiple intervals per day, buffers, and blocked dates.
          </p>
        </div>

        <Alert type="success" message={success} className="mb-4" />
        <Alert type="error" message={error} className="mb-4" />

        <form onSubmit={handleSave} className="space-y-8">
          {/* General Preferences */}
          <div className="card space-y-4">
            <h2 className="text-base font-bold text-gray-900">General Scheduling Rules</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">Timezone</label>
                <input
                  type="text"
                  value={timezone}
                  disabled
                  className="input-field bg-gray-50 text-gray-500 cursor-not-allowed"
                />
                <p className="text-xs text-gray-400 mt-1">Default: Indian Standard Time (IST)</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">Buffer Between Sessions</label>
                <select
                  value={bufferTimeMinutes}
                  onChange={(e) => setBufferTimeMinutes(Number(e.target.value))}
                  className="input-field"
                >
                  <option value={0}>0 minutes (Back to back)</option>
                  <option value={5}>5 minutes</option>
                  <option value={10}>10 minutes</option>
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                </select>
                <p className="text-xs text-gray-400 mt-1">Prevents back-to-back fatigue</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">Cancellation Cut-off Window</label>
                <select
                  value={cancellationWindowHours}
                  onChange={(e) => setCancellationWindowHours(Number(e.target.value))}
                  className="input-field"
                >
                  <option value={12}>12 hours before session</option>
                  <option value={24}>24 hours before session</option>
                  <option value={48}>48 hours before session</option>
                </select>
                <p className="text-xs text-gray-400 mt-1">Client cancellation deadline</p>
              </div>
            </div>
          </div>

          {/* Weekly Schedule Days */}
          <div className="card space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-gray-900">Weekly Operating Hours</h2>
                <p className="text-xs text-gray-500">
                  Select available days and add multiple time ranges (e.g. morning and evening slots).
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {DAYS_OF_WEEK.map(({ index: dayIndex, label }) => {
                const dayConfig = weeklySchedule.find((d) => d.dayOfWeek === dayIndex) || {
                  dayOfWeek: dayIndex,
                  isActive: false,
                  timeRanges: [],
                };

                return (
                  <div
                    key={dayIndex}
                    className={`rounded-xl border p-4 transition-all ${
                      dayConfig.isActive
                        ? 'border-gray-200 bg-white'
                        : 'border-gray-100 bg-gray-50/60 opacity-70'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 w-40">
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={dayConfig.isActive}
                            onChange={() => handleToggleDay(dayIndex)}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                        </label>
                        <span className="font-semibold text-gray-800 text-sm">{label}</span>
                      </div>

                      {dayConfig.isActive ? (
                        <div className="flex-1 space-y-2">
                          {dayConfig.timeRanges.map((range, rIdx) => (
                            <div key={rIdx} className="flex items-center gap-2">
                              <input
                                type="time"
                                value={range.start}
                                onChange={(e) =>
                                  handleRangeChange(dayIndex, rIdx, 'start', e.target.value)
                                }
                                className="input-field py-1 text-sm w-32"
                                required
                              />
                              <span className="text-gray-400 text-xs font-semibold">to</span>
                              <input
                                type="time"
                                value={range.end}
                                onChange={(e) =>
                                  handleRangeChange(dayIndex, rIdx, 'end', e.target.value)
                                }
                                className="input-field py-1 text-sm w-32"
                                required
                              />
                              {dayConfig.timeRanges.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveRange(dayIndex, rIdx)}
                                  className="text-red-500 hover:text-red-700 p-1 text-xs"
                                  title="Remove time range"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400 font-medium italic">Unavailable</span>
                      )}

                      {dayConfig.isActive && (
                        <button
                          type="button"
                          onClick={() => handleAddRange(dayIndex)}
                          className="btn-secondary text-xs py-1 px-2.5 self-start sm:self-auto"
                        >
                          + Add Interval
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="btn-primary px-6 py-2.5 shadow-sm text-sm"
              >
                {saving ? (
                  <>
                    <Spinner size="sm" className="border-white border-t-transparent mr-2" />
                    Saving Hours…
                  </>
                ) : (
                  'Save Operating Hours'
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Blocked Dates (Vacations & Holidays) */}
        <div className="card mt-8 space-y-5">
          <div>
            <h2 className="text-base font-bold text-gray-900">Block Specific Dates / Vacations</h2>
            <p className="text-xs text-gray-500">
              Prevent clients from booking on holidays, leave days, or personal events.
            </p>
          </div>

          <form onSubmit={handleAddBlockedDate} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">From Date *</label>
              <input
                type="date"
                value={blockForm.startDate}
                onChange={(e) => setBlockForm({ ...blockForm, startDate: e.target.value })}
                className="input-field text-xs py-2"
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">To Date *</label>
              <input
                type="date"
                value={blockForm.endDate}
                onChange={(e) => setBlockForm({ ...blockForm, endDate: e.target.value })}
                className="input-field text-xs py-2"
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">Reason</label>
              <input
                type="text"
                placeholder="e.g. Annual Leave, Conference"
                value={blockForm.reason}
                onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
                className="input-field text-xs py-2"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={addingBlock}
                className="btn-secondary w-full text-xs py-2.5 font-medium"
              >
                {addingBlock ? <Spinner size="sm" /> : '+ Block Dates'}
              </button>
            </div>
          </form>

          {blockedDates.length === 0 ? (
            <p className="text-xs text-gray-400 italic pt-2">No blocked dates scheduled.</p>
          ) : (
            <div className="space-y-2 pt-2">
              {blockedDates.map((block) => (
                <div
                  key={block._id}
                  className="flex items-center justify-between rounded-xl bg-gray-50 border border-gray-200 px-4 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-gray-900">
                      {new Date(block.startDate).toLocaleDateString()} -{' '}
                      {new Date(block.endDate).toLocaleDateString()}
                    </span>
                    <span className="text-gray-500 ml-2">({block.reason || 'Unavailable'})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveBlockedDate(block._id)}
                    className="text-red-500 hover:text-red-700 font-semibold text-xs"
                  >
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AvailabilityPage;
