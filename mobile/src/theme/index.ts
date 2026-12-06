/**
 * Qumanity design system — the website's cosmic theme (static/css/cosmic.css :root and its
 * "shared scoped dark-theme token override", which the Dashboard, Register and Login pages use),
 * copied value for value on 2026-12-06.
 *
 * One scale for the whole app so screens stay compact and consistent:
 *   type   — 5 text sizes (title 21, heading 16, body 14.5, small 12.5, micro 11)
 *   space  — 4-pt grid; screens use `space.lg` (16) side padding
 *   radius — cards 14, controls 12, pills round
 */

export const colors = {
  // surfaces, darkest → lightest
  ink: '#0a0a1a', // app background (--qm-bg-deep)
  inkMid: '#1a1a3a', // middle of the background gradient (--qm-bg-mid)
  panel: '#12122a', // cards, bars (--qm-surface-1)
  panelRaised: '#1f1f42', // controls on cards, pressed rows (--qm-surface-2)
  line: '#d4af3747', // hairlines, borders: gold at 28% (--qm-cosmic-border)
  lineSoft: '#d4af3724', // quieter dividers: gold at 14% (--qm-cosmic-border-soft)
  // text
  text: '#f5f5dc', // cream (--qm-text-primary)
  dim: '#a0a0b0', // (--qm-text-muted)
  faint: '#707088', // captions; the website has no third text level, this is muted dimmed a step
  // brand
  saffron: '#ff9933', // (--qm-accent-saffron)
  gold: '#d4af37', // (--qm-accent-gold)
  goldSoft: '#d4af371f',
  // elements
  fire: '#ff6b4a',
  earth: '#4fcf73',
  air: '#cfd8e6',
  water: '#4aa8ff',
  // accents
  teal: '#2fd4a3',
  violet: '#9486ff',
  danger: '#ff5d5d',
  onAccent: '#1a1205', // text on gold/saffron (the website's active level tab)
} as const;

/**
 * The page background: the website's body gradient (deep → mid at 45% → deep) with a saffron glow
 * top-left (8%) and a gold glow top-right (6%). Drawn by components/CosmicBackground.
 */
export const cosmic = {
  base: [colors.ink, colors.inkMid, colors.ink] as const,
  baseStops: [0, 0.45, 1] as const,
  saffronGlow: ['rgba(255, 153, 51, 0.08)', 'rgba(255, 153, 51, 0)'] as const,
  goldGlow: ['rgba(212, 175, 55, 0.06)', 'rgba(212, 175, 55, 0)'] as const,
};

/**
 * The dashboard's chrome, from the website's static/css/dashboard.css (copied 2026-12-07):
 *   nav*   — .qm-bottom-nav (bar, border-top, button text, the active button's gold tint)
 *   strip* — .qm-location-tabs-row (the #2A3441 bar the level tabs sit in, and their text)
 *   activeGradient — the active level tab's 135° saffron → gold fill (text on it: colors.onAccent)
 *   dot* / pill* — .dq-dot (the header's round buttons) and .qm-timebox-box (the time pill)
 */
export const chrome = {
  navBg: colors.ink, // var(--qm-navy), which cosmic.css sets to --qm-bg-deep
  navBorder: 'rgba(255, 255, 255, 0.08)',
  navText: 'rgba(255, 255, 255, 0.65)',
  navActiveBg: 'rgba(255, 210, 74, 0.16)',
  strip: '#2A3441',
  stripText: 'rgba(255, 255, 255, 0.68)',
  activeGradient: ['#ff8a1f', '#ffd24a'] as const,
  // .dq-dot (the header's round search / language / bell buttons) and .qm-timebox-box (time pill)
  dotBorder: '#B8860B',
  dotBg: 'rgba(255, 210, 74, 0.18)',
  pillText: '#FFD700',
} as const;

export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  bold: 'Inter_700Bold',
} as const;

export const type = {
  title: { fontFamily: fonts.displayBold, fontSize: 21, lineHeight: 27, color: colors.text },
  heading: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21, color: colors.text },
  small: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 17, color: colors.dim },
  micro: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: colors.faint, letterSpacing: 0.3 },
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const radius = { sm: 8, md: 12, lg: 14, xl: 20, pill: 999 } as const;

export const timelineColors = {
  private: colors.violet,
  personal: colors.teal,
  public: colors.saffron,
  global: colors.water,
} as const;

/** A colour at low opacity, for tinted icon backgrounds and selected states. */
export const tint = (hex: string, alpha = '22') => `${hex.slice(0, 7)}${alpha}`;
