import { describe, expect, it } from 'vitest';
import { appUserAgent, backGoesBack, isHome, linkAction, normalizeServerInput, sameSite, startUrl } from '../shell.logic';

const S = 'https://qumanity.in';

describe('sameSite', () => {
  it('treats qumanity.in and www.qumanity.in as the same site', () => {
    expect(sameSite('https://qumanity.in/dashboard', S)).toBe(true);
    expect(sameSite('https://www.qumanity.in/about', S)).toBe(true);
  });
  it('rejects other sites, look-alikes and plain http', () => {
    expect(sameSite('https://qumanity.in.evil.com/', S)).toBe(false);
    expect(sameSite('https://evilqumanity.in/', S)).toBe(false);
    expect(sameSite('http://qumanity.in/', S)).toBe(false);
    expect(sameSite('not a url', S)).toBe(false);
  });
  it('matches the development server by host and port', () => {
    expect(sameSite('http://10.0.2.2:5050/register', 'http://10.0.2.2:5050')).toBe(true);
    expect(sameSite('http://10.0.2.2:5051/', 'http://10.0.2.2:5050')).toBe(false);
  });
});

describe('linkAction', () => {
  it('keeps website pages inside the app', () => {
    expect(linkAction('https://qumanity.in/qmail', S)).toBe('inside');
    expect(linkAction('https://qumanity.in/api/me/export', S)).toBe('inside');
    expect(linkAction('about:blank', S)).toBe('inside');
  });
  it('opens email, phone and other sites in their own apps', () => {
    expect(linkAction('mailto:founder@qumanity.in', S)).toBe('outside');
    expect(linkAction('tel:+911234567890', S)).toBe('outside');
    expect(linkAction('https://github.com/sitaram-box/qumanity-web', S)).toBe('outside');
  });
  it('ignores schemes a page should never trigger', () => {
    expect(linkAction('javascript:alert(1)', S)).toBe('ignore');
    expect(linkAction('file:///sdcard/x', S)).toBe('ignore');
    expect(linkAction('intent://scan/#Intent;scheme=zxing;end', S)).toBe('ignore');
  });
});

describe('back button', () => {
  it('goes back one page away from the homepage', () => {
    expect(backGoesBack(true, 'https://qumanity.in/dashboard', S)).toBe(true);
  });
  it('closes the app on the homepage or with no history', () => {
    expect(isHome('https://qumanity.in/', S)).toBe(true);
    expect(isHome('https://qumanity.in/#stats', S)).toBe(true);
    expect(backGoesBack(true, 'https://qumanity.in/', S)).toBe(false);
    expect(backGoesBack(false, 'https://qumanity.in/dashboard', S)).toBe(false);
  });
});

describe('appUserAgent', () => {
  it('names phones and tablets differently', () => {
    expect(appUserAgent('2.0.0', 411, 891)).toBe('QumanityApp/2.0.0');
    expect(appUserAgent('2.0.0', 1280, 800)).toBe('QumanityApp/2.0.0 QumanityTablet');
    expect(appUserAgent('2.0.0', 800, 1280)).toBe('QumanityApp/2.0.0 QumanityTablet');
  });
  it('never sends an empty version', () => {
    expect(appUserAgent(undefined, 400, 800)).toBe('QumanityApp/0');
  });
});

describe('startUrl', () => {
  it('opens the homepage', () => {
    expect(startUrl('https://qumanity.in/')).toBe('https://qumanity.in/');
    expect(startUrl('http://10.0.2.2:5050')).toBe('http://10.0.2.2:5050/');
  });
});

describe('normalizeServerInput (test APK: the Mac address)', () => {
  it('adds http:// and the website port 5050', () => {
    expect(normalizeServerInput('192.168.1.20')).toBe('http://192.168.1.20:5050');
    expect(normalizeServerInput(' 192.168.1.20:5050/ ')).toBe('http://192.168.1.20:5050');
  });
  it('keeps a given port and https', () => {
    expect(normalizeServerInput('http://10.0.0.5:8000')).toBe('http://10.0.0.5:8000');
    expect(normalizeServerInput('https://test.example.org')).toBe('https://test.example.org');
  });
  it('refuses what is not an address', () => {
    expect(normalizeServerInput('')).toBeNull();
    expect(normalizeServerInput('http://192.168.1.20:5050/dashboard')).toBeNull();
    expect(normalizeServerInput('not an address')).toBeNull();
  });
});
