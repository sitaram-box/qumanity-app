/**
 * App 2.0.0 shows the website's own pages (owner, 26 Dec 2026: "Phone App should work exactly same
 * as website. No differences please."). This file holds the shell's decisions that don't need React
 * Native, so they can be unit-tested under plain vitest: which links stay inside the app, which open
 * in another app, what the back button does, and how the app names itself to the website.
 */

/** The flag that turns the shell on. Off only to fall back to the old native screens in a test build. */
export const QM_WEB_SHELL = !['0', 'false', 'no'].includes(
  (process.env.EXPO_PUBLIC_QM_WEB_SHELL ?? 'true').trim().toLowerCase(),
);

/** A screen whose shorter side is at least this many dp is treated as a tablet (8 to 11 inch). */
export const TABLET_MIN_DP = 600;

export type LinkAction = 'inside' | 'outside' | 'ignore';

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** qumanity.in and www.qumanity.in count as the same site; in development, the exact server address. */
export function sameSite(url: string, server: string): boolean {
  const u = parse(url);
  const s = parse(server);
  if (!u || !s) return false;
  if (u.protocol !== s.protocol) return false;
  const strip = (h: string) => h.replace(/^www\./, '');
  return strip(u.hostname) === strip(s.hostname) && u.port === s.port;
}

/**
 * Where a link goes. Website pages stay inside the app. Email, phone, WhatsApp, maps and other
 * websites open in the phone's own apps (a phone can't show a mail form inside a page). about:blank
 * and data: frames the page makes for itself are left alone. Anything else (javascript:, file:,
 * intent: and unknown schemes) is ignored, so a page can't make the app open something unexpected.
 */
export function linkAction(url: string, server: string): LinkAction {
  if (url === 'about:blank' || url.startsWith('about:srcdoc') || url.startsWith('data:') || url.startsWith('blob:')) {
    return 'inside';
  }
  if (sameSite(url, server)) return 'inside';
  const u = parse(url);
  if (!u) return 'ignore';
  if (['https:', 'http:', 'mailto:', 'tel:', 'sms:', 'whatsapp:', 'geo:'].includes(u.protocol)) return 'outside';
  return 'ignore';
}

/** The homepage (with or without a #section): the back button closes the app from here. */
export function isHome(url: string, server: string): boolean {
  if (!sameSite(url, server)) return false;
  const u = parse(url);
  return !!u && (u.pathname === '/' || u.pathname === '');
}

/**
 * Android back button: go back one page while there is one and we're not on the homepage; on the
 * homepage, or with nowhere to go back to, let Android close the app (returns false).
 */
export function backGoesBack(canGoBack: boolean, url: string, server: string): boolean {
  return canGoBack && !isHome(url, server);
}

/**
 * Added to the WebView's own user agent so the website can tell the app apart from a browser:
 * "QumanityApp/2.0.0" on phones, "QumanityApp/2.0.0 QumanityTablet" on 8-11 inch tablets. The
 * website keeps a phone signed in between app launches, but not a tablet, which many people share.
 */
export function appUserAgent(version: string | null | undefined, width: number, height: number): string {
  const v = (version ?? '').trim() || '0';
  const tablet = Math.min(width, height) >= TABLET_MIN_DP;
  return `QumanityApp/${v}${tablet ? ' QumanityTablet' : ''}`;
}

/** The first page the app opens: the website's homepage (it is the sign-in screen). */
export function startUrl(server: string): string {
  return `${server.replace(/\/+$/, '')}/`;
}

/** Test APK: what the tester typed for the Mac's website ("192.168.1.20", "192.168.1.20:5050" or a
 * full http(s) address) as a clean origin, or null when it isn't an address. Port 5050 is the
 * website's own port and is added when none is given. */
export function normalizeServerInput(input: string): string | null {
  let s = input.trim().replace(/\/+$/, '');
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
  const u = parse(s);
  if (!u || !u.hostname || u.pathname.replace(/\/+$/, '') !== '' || u.search || u.hash) return null;
  if (!/^[a-z0-9.-]+$/i.test(u.hostname)) return null;
  const port = u.port || (/^https:/i.test(s) ? '' : '5050');
  return `${u.protocol}//${u.hostname}${port ? `:${port}` : ''}`;
}
