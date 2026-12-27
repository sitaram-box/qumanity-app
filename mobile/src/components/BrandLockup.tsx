/**
 * BrandLockup (owner brief 2026-12-26, revised 09:37 IST): a big Q icon with a smaller red
 * "umanity" beside it (no ".in"), and under that row the brand mantra in black bold Devanagari,
 * smaller and centred with normal word gaps (owner 26 Dec 10:19 IST). Same order, colours
 * and proportions as the website's templates/partials/_brand_lockup.html.
 *
 *   <BrandLockup />                       medium, light background
 *   <BrandLockup size={56} />             icon height in dp; the text follows it
 *   <BrandLockup variant="dark" />        on a dark background: both rows sit on a paper badge
 *   <BrandLockup variant="ocean" />       on the deep ocean blue screens: white chakra, feather and word
 *
 * The Q icon artwork is not drawn here: it is the PNG in assets/brand (handled separately).
 * The mantra is never translated and never read from the locale files.
 */
import { Image, StyleSheet, Text, View } from 'react-native';
import { BRAND_INK, BRAND_MANTRA, BRAND_OCEAN, BRAND_PAPER, BRAND_WHITE, BRAND_WORDMARK } from '@/brand/brand';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const Q_ICON = require('../../assets/brand/q-mark-color.png');
// Same artwork with the chakra and feather in white, for deep ocean blue backgrounds (owner 27 Dec 2026).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Q_ICON_WHITE = require('../../assets/brand/q-mark-white.png');
const Q_ASPECT = 132 / 130; // the icon's width / height

export type BrandLockupProps = {
  /** Icon height in dp; the word and the mantra are sized from it. Default 56. */
  size?: number;
  /** "light" (default) for paper/white backgrounds; "dark" adds a paper badge behind both rows;
   * "ocean" draws the logo in white for the deep ocean blue screens (owner 27 Dec 2026). */
  variant?: 'light' | 'dark' | 'ocean';
  /** Owner 26 Dec 10:26 IST: the logo is shown WITHOUT the mantra; it sits at the bottom of the screen
   * instead (see BrandMantra). Pass true only where the owner asks for the stacked lockup. */
  mantra?: boolean;
};

export function BrandLockup({ size = 56, variant = 'light', mantra: withMantra = false }: BrandLockupProps) {
  const word = size * 0.4; // owner 26 Dec 10:35 IST: a bigger, clearer Q; the word is 0.40 of its height
  const mantra = Math.max(12, size * 0.28);
  const onOcean = variant === 'ocean';
  return (
    <View
      style={[
        styles.wrap,
        { gap: size * 0.08 },
        variant === 'dark' && [styles.badge, { paddingVertical: size * 0.14, paddingHorizontal: size * 0.22 }],
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={withMantra ? `Qumanity. ${BRAND_MANTRA}` : 'Qumanity'}
    >
      <View style={[styles.row, { gap: size * 0.06 }]}>
        <Image source={onOcean ? Q_ICON_WHITE : Q_ICON} style={{ height: size, width: size * Q_ASPECT }} resizeMode="contain" />
        {/* Owner 26 Dec 2026: reads as one word, "Qumanity". The icon's width includes the feather tail
            hanging below-right, so the word starts at the ring, over the tail (same numbers as the
            website's .qm-brand-word: -0.18 and -0.065 of the icon height). */}
        <Text
          style={[styles.word, onOcean && styles.onOcean, { fontSize: word, lineHeight: size, marginLeft: -size * 0.18, top: -size * 0.065 }]}
          numberOfLines={1}
          allowFontScaling={false}
        >
          {BRAND_WORDMARK}
        </Text>
      </View>
      {/* Devanagari in every language; never passed through t(). */}
      {withMantra && (
      <View style={styles.mantraRow}>
        <Text style={[styles.mantra, onOcean && styles.onOcean, { fontSize: mantra, lineHeight: mantra * 1.3 }]} numberOfLines={1} allowFontScaling={false}>
          {BRAND_MANTRA}
        </Text>
      </View>
      )}
    </View>
  );
}

/** The brand mantra on its own line, for the bottom of a screen (owner 26 Dec 10:26 IST).
 * onOcean: white text on the deep ocean blue screens. */
export function BrandMantra({ size = 16, onOcean = false }: { size?: number; onOcean?: boolean }) {
  return (
    <Text
      style={[styles.mantra, onOcean && styles.onOcean, { fontSize: size, lineHeight: size * 1.3, textAlign: 'center' }]}
      numberOfLines={1}
      allowFontScaling={false}
    >
      {BRAND_MANTRA}
    </Text>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'stretch', alignSelf: 'center' },
  badge: { backgroundColor: BRAND_PAPER, borderRadius: 6 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'nowrap' },
  word: { color: BRAND_OCEAN, fontWeight: '700', fontFamily: 'serif', includeFontPadding: false },
  mantraRow: { flexDirection: 'row', justifyContent: 'center' },
  mantra: { color: BRAND_INK, fontWeight: '700' },
  onOcean: { color: BRAND_WHITE },
});
