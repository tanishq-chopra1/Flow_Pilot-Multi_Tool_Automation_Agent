
import { google } from "googleapis";

export async function createCalendarEvent({ summary, description, startISO, endISO, attendees = [] }:{ 
  summary: string, description?: string, startISO: string, endISO: string, attendees?: string[] 
}) {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI, GOOGLE_REFRESH_TOKEN, GOOGLE_CALENDAR_ID } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) {
    throw new Error("Google Calendar not configured");
  }
  
  // Validate ISO date format
  if (!startISO.includes('T') || (!startISO.includes('+') && !startISO.includes('-') && !startISO.endsWith('Z'))) {
    throw new Error(`Invalid startISO format: ${startISO}. Expected ISO 8601 with timezone (e.g., 2025-10-26T16:00:00-05:00)`);
  }
  if (!endISO.includes('T') || (!endISO.includes('+') && !endISO.includes('-') && !endISO.endsWith('Z'))) {
    throw new Error(`Invalid endISO format: ${endISO}. Expected ISO 8601 with timezone (e.g., 2025-10-26T17:00:00-05:00)`);
  }
  
  const oAuth2Client = new google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);
  oAuth2Client.setCredentials({ refresh_token: GOOGLE_REFRESH_TOKEN });
  const calendar = google.calendar({ version: "v3", auth: oAuth2Client });
  const event = await calendar.events.insert({
    calendarId: GOOGLE_CALENDAR_ID || "primary",
    requestBody: {
      summary,
      description,
      start: { dateTime: startISO },
      end: { dateTime: endISO },
      attendees: attendees.map(e => ({ email: e }))
    }
  });
  return { id: event.data.id, htmlLink: event.data.htmlLink };
}
