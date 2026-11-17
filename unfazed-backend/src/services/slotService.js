const { addMinutes, addDays, parseISO, isBefore, isAfter } = require('date-fns');
const { fromZonedTime, formatInTimeZone } = require('date-fns-tz');
const Availability = require('../models/Availability');
const Session = require('../models/Session');
const Waitlist = require('../models/Waitlist');

const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/**
 * Checks whether a candidate time interval overlaps with any blocked date.
 */
const isDateBlocked = (date, blockedDates, timezone) => {
  if (!blockedDates || blockedDates.length === 0) return false;
  const dateFormatted = formatInTimeZone(date, timezone, 'yyyy-MM-dd');

  return blockedDates.some((b) => {
    const startFormatted = formatInTimeZone(new Date(b.startDate), timezone, 'yyyy-MM-dd');
    const endFormatted = formatInTimeZone(new Date(b.endDate), timezone, 'yyyy-MM-dd');
    return dateFormatted >= startFormatted && dateFormatted <= endFormatted;
  });
};

/**
 * Checks whether a candidate slot overlaps with an existing session.
 * Standard interval overlap: startA < endB && endA > startB
 */
const hasSessionOverlap = (slotStart, slotEnd, sessions) => {
  return sessions.some((sess) => {
    const sessStart = new Date(sess.slotStart);
    const sessEnd = new Date(sess.slotEnd);
    return slotStart < sessEnd && slotEnd > sessStart;
  });
};

/**
 * Generates all discrete slots for a therapist across a date range.
 * Respects weekly availability, multiple daily ranges, blocked dates, buffers, and existing bookings.
 */
const generateAvailableSlots = async ({
  therapistId,
  startDate,
  endDate,
  durationMinutes = 50,
}) => {
  // 1. Fetch therapist availability configuration (or use defaults)
  let availability = await Availability.findOne({ therapist: therapistId });
  const timezone = availability?.timezone || DEFAULT_TIMEZONE;
  const bufferMinutes =
    typeof availability?.bufferTimeMinutes === 'number'
      ? availability.bufferTimeMinutes
      : 10;
  const blockedDates = availability?.blockedDates || [];

  const weeklySchedule =
    availability?.weeklySchedule && availability.weeklySchedule.length > 0
      ? availability.weeklySchedule
      : [
          { dayOfWeek: 1, isActive: true, timeRanges: [{ start: '09:00', end: '17:00' }] },
          { dayOfWeek: 2, isActive: true, timeRanges: [{ start: '09:00', end: '17:00' }] },
          { dayOfWeek: 3, isActive: true, timeRanges: [{ start: '09:00', end: '17:00' }] },
          { dayOfWeek: 4, isActive: true, timeRanges: [{ start: '09:00', end: '17:00' }] },
          { dayOfWeek: 5, isActive: true, timeRanges: [{ start: '09:00', end: '17:00' }] },
          { dayOfWeek: 6, isActive: false, timeRanges: [] },
          { dayOfWeek: 0, isActive: false, timeRanges: [] },
        ];

  // 2. Fetch all active sessions in the requested range
  const startRange = typeof startDate === 'string' ? parseISO(startDate) : new Date(startDate);
  const endRange = typeof endDate === 'string' ? parseISO(endDate) : new Date(endDate);

  const sessionQuery = Session.find({
    therapist: therapistId,
    status: { $ne: 'cancelled' },
    slotStart: { $gte: startRange },
    slotEnd: { $lte: addDays(endRange, 1) },
  });
  const waitlistQuery = Waitlist.find({
    therapist: therapistId,
    status: 'waiting',
    slotStart: { $gte: startRange },
  });

  const [activeSessions, waitlistEntries] = await Promise.all([
    typeof sessionQuery.select === 'function' ? sessionQuery.select('slotStart slotEnd status') : sessionQuery,
    typeof waitlistQuery.select === 'function' ? waitlistQuery.select('slotStart status') : waitlistQuery,
  ]);

  const slotsByDate = {};
  const now = new Date();

  // Iterate day by day from startDate to endDate
  let currentDay = new Date(startRange);
  while (!isAfter(currentDay, endRange)) {
    const dateStr = formatInTimeZone(currentDay, timezone, 'yyyy-MM-dd');
    slotsByDate[dateStr] = [];

    // Check if the whole date is blocked
    if (!isDateBlocked(currentDay, blockedDates, timezone)) {
      // Day of week in therapist timezone: 0 = Sunday, 1 = Monday, ..., 6 = Saturday
      const dayOfWeekNum = parseInt(formatInTimeZone(currentDay, timezone, 'c'), 10) - 1;
      const daySchedule = weeklySchedule.find((d) => d.dayOfWeek === dayOfWeekNum);

      if (daySchedule && daySchedule.isActive && Array.isArray(daySchedule.timeRanges)) {
        for (const range of daySchedule.timeRanges) {
          if (!range.start || !range.end) continue;

          // Parse start and end as zoned time
          const rangeStart = fromZonedTime(`${dateStr} ${range.start}:00`, timezone);
          const rangeEnd = fromZonedTime(`${dateStr} ${range.end}:00`, timezone);

          let slotCursor = new Date(rangeStart);

          while (true) {
            const candidateEnd = addMinutes(slotCursor, durationMinutes);
            if (isAfter(candidateEnd, rangeEnd)) break;

            const slotStart = new Date(slotCursor);
            const slotEnd = new Date(candidateEnd);

            // Check if slot has already passed
            const isPast = isBefore(slotStart, now);

            // Check if slot overlaps with an existing booking
            const isBooked = hasSessionOverlap(slotStart, slotEnd, activeSessions);

            // Check waitlist count for this slot
            const waitlistCount = waitlistEntries.filter(
              (w) => new Date(w.slotStart).getTime() === slotStart.getTime()
            ).length;

            const startTimeDisplay = formatInTimeZone(slotStart, timezone, 'HH:mm');
            const endTimeDisplay = formatInTimeZone(slotEnd, timezone, 'HH:mm');

            slotsByDate[dateStr].push({
              slotStart: slotStart.toISOString(),
              slotEnd: slotEnd.toISOString(),
              displayTime: `${startTimeDisplay} - ${endTimeDisplay}`,
              isAvailable: !isPast && !isBooked,
              isPast,
              isBooked,
              waitlistCount,
              canWaitlist: isBooked && !isPast,
            });

            // Advance cursor by duration + buffer
            slotCursor = addMinutes(slotEnd, bufferMinutes);
          }
        }
      }
    }

    currentDay = addDays(currentDay, 1);
  }

  return {
    timezone,
    durationMinutes,
    slotsByDate,
  };
};

module.exports = {
  generateAvailableSlots,
  isDateBlocked,
  hasSessionOverlap,
};
