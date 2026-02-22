import { google } from 'googleapis';
import { getOAuthClient } from '../utils/oauth.js';

const TIMEZONE = 'Asia/Kolkata';
const CALENDAR_ID = 'primary';

// ── Helpers ──────────────────────────────────────────────────────────────────

function getCalendarClient() {
  const auth = getOAuthClient();
  return google.calendar({ version: 'v3', auth });
}

// ── Tool implementations ─────────────────────────────────────────────────────

/**
 * Lists the next `maxResults` events from the user's primary calendar.
 */
export async function listEvents(maxResults = 10) {
  const calendar = getCalendarClient();

  const response = await calendar.events.list({
    calendarId: CALENDAR_ID,
    timeMin: new Date().toISOString(),
    maxResults,
    singleEvents: true,
    orderBy: 'startTime',
    timeZone: TIMEZONE,
  });

  const events = response.data.items ?? [];

  if (events.length === 0) return 'No upcoming events found.';

  return events.map((e) => {
    const start = e.start?.dateTime ?? e.start?.date ?? 'Unknown';
    const end = e.end?.dateTime ?? e.end?.date ?? 'Unknown';
    return `• ${e.summary ?? 'Untitled'} | ${start} → ${end}`;
  }).join('\n');
}

/**
 * Creates a new calendar event.
 * @param {string} summary     - Event title
 * @param {string} startTime   - ISO 8601 datetime string
 * @param {string} endTime     - ISO 8601 datetime string
 * @param {string} [description]
 * @param {string} [location]
 */
export async function createEvent(summary, startTime, endTime, description = '', location = '') {
  const calendar = getCalendarClient();

  const event = {
    summary,
    description,
    location,
    start: { dateTime: startTime, timeZone: TIMEZONE },
    end: { dateTime: endTime, timeZone: TIMEZONE },
  };

  const response = await calendar.events.insert({
    calendarId: CALENDAR_ID,
    requestBody: event,
  });

  const created = response.data;
  return `Event created: "${created.summary}" on ${created.start.dateTime}. Link: ${created.htmlLink}`;
}

/**
 * Checks whether the user is free during a given time window.
 * @param {string} startTime - ISO 8601 datetime string
 * @param {string} endTime   - ISO 8601 datetime string
 */
export async function checkAvailability(startTime, endTime) {
  const calendar = getCalendarClient();

  const response = await calendar.freebusy.query({
    requestBody: {
      timeMin: startTime,
      timeMax: endTime,
      timeZone: TIMEZONE,
      items: [{ id: CALENDAR_ID }],
    },
  });

  const calData = response.data.calendars?.[CALENDAR_ID] ??
                  Object.values(response.data.calendars ?? {})[0] ??
                  { busy: [] };
  const busySlots = calData.busy ?? [];

  if (busySlots.length === 0) {
    return `You are FREE between ${startTime} and ${endTime}.`;
  }

  const slots = busySlots.map((s) => `  • Busy: ${s.start} → ${s.end}`).join('\n');
  return `You have ${busySlots.length} conflict(s) between ${startTime} and ${endTime}:\n${slots}`;
}
