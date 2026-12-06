/**
 * The header's time pill (2026-12-07, U4): the website's .qm-timebox-box headline fields (Day,
 * Date, Time, ☉ Sun sign, ☾ Moon sign), filled from GET /api/timebox the same way the website's
 * dash_extras.js renderInline() does.
 */

/** "Vrishchika (Scorpio)" → "Scorpio": just the bracketed sign, as the website's signOnly(). */
export function signOnly(rashiAndSign: string | null | undefined): string {
  const m = /\(([^)]+)\)/.exec(rashiAndSign ?? '');
  return m ? m[1] : rashiAndSign || '—';
}

/** The website's "Monday, 07 December 2026" shortened for a phone: "Mon, 07 Dec 2026". */
export function shortDate(date: string | null | undefined): string {
  const m = /^(\w+), (\d{1,2}) (\w+) (\d{4})$/.exec(date ?? '');
  return m ? `${m[1].slice(0, 3)}, ${m[2]} ${m[3].slice(0, 3)} ${m[4]}` : date || '—';
}

/**
 * The time now (HH:MM, 24-hour) in the member's Present Location's time zone, so the pill keeps
 * ticking between fetches; `fallback` (the server's own HH:MM) if the zone isn't known.
 */
export function clockIn(timeZone: string | undefined, fallback: string, now: Date = new Date()): string {
  if (!timeZone) return fallback;
  try {
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone }).format(now);
  } catch {
    return fallback;
  }
}
