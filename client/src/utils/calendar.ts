/**
 * Calendar (.ics) generation helper for ETIMS 2027 milestones and summit dates.
 */

export interface CalendarEventOptions {
  uid: string;
  summary: string;
  description: string;
  location: string;
  filename: string;
  /** YYYY-MM-DD for all-day milestones, or full UTC stamps when startUtc/endUtc provided */
  dateIso?: string;
  startUtc?: string;
  endUtc?: string;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n?|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function nextDayCompact(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + 1));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

function eventLines(opts: CalendarEventOptions, stamp: string) {
  const dateLines =
    opts.startUtc && opts.endUtc
      ? [`DTSTART:${opts.startUtc}`, `DTEND:${opts.endUtc}`]
      : [
          `DTSTART;VALUE=DATE:${(opts.dateIso || '2027-07-23').replace(/-/g, '')}`,
          `DTEND;VALUE=DATE:${nextDayCompact(opts.dateIso || '2027-07-23')}`,
        ];

  return [
    'BEGIN:VEVENT',
    `UID:${opts.uid}@nsiterp.in`,
    'DTSTAMP:' + stamp,
    ...dateLines,
    `SUMMARY:${escapeIcsText(opts.summary)}`,
    `DESCRIPTION:${escapeIcsText(opts.description)}`,
    `LOCATION:${escapeIcsText(opts.location)}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
  ];
}

export function downloadCalendarIcs(opts: CalendarEventOptions): void {
  downloadAgenda([opts], opts.filename);
}

export function downloadAgenda(events: CalendarEventOptions[], filename: string): void {
  if (!events.length) return;
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z');
  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ETIMS 2027//NSIT Bihta//EN',
    ...events.flatMap((event) => eventLines(event, stamp)),
    'END:VCALENDAR',
    '',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
