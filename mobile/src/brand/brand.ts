/**
 * The Qumanity brand (owner brief 2026-12-26), the app's copy of the website's brand_core.py.
 * Keep the two the same: the lockup has the same order and colours everywhere.
 *
 *   [ Q icon ]  umanity           row 1: big icon, then a smaller red "umanity" (no ".in")
 *      <BRAND_MANTRA>              row 2: black bold Devanagari, smaller, centred
 *
 * BRAND_MANTRA is shown in Devanagari whatever language is chosen and is never translated: it has
 * no key in any locale file. (App 2.0.0 shows the website's own pages, which carry the same lockup;
 * this file serves the few native screens: splash, loading and "No internet".)
 */
export const BRAND_MANTRA = 'राम नाम सत्य है';
export const BRAND_WORDMARK = 'umanity'; // owner 26 Dec 09:37: no ".in" in the logo
export const BRAND_RED = '#A52019';
/** Owner 27 Dec 2026: the logo's chakra, feather and "umanity" are deep ocean blue everywhere the logo
 * sits on a light background (the website's dark ocean homepage keeps the red logo). */
export const BRAND_OCEAN = '#0C2D52';
/** Owner 27 Dec 2026: on a deep ocean blue background the logo, text and symbols are white
 * (white chakra and feather; the gold ring and tilak stay gold). */
export const BRAND_WHITE = '#FFFFFF';
export const BRAND_INK = '#111111';
export const BRAND_PAPER = '#FBFAF6';
