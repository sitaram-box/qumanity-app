/**
 * The registration wizard's look, copied from the website's static/css/register_flow.css
 * (2026-12-07, U5): the 4-part stepper, the translucent form card, the 3-way segmented control
 * (Gender) and the sticky footer with Back and a saffron "Continue" pill.
 */

import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fonts, space } from '@/theme';
import { Label } from './ui';

/** register_flow.css :root (--rf-*). */
export const rf = {
  panel: 'rgba(21, 21, 58, 0.72)',
  line: 'rgba(245, 245, 220, 0.14)',
  lineStrong: 'rgba(245, 245, 220, 0.24)',
  field: 'rgba(10, 10, 26, 0.6)',
  ok: '#3ecf8e',
  bad: '#ff7a7a',
} as const;

export const STEP_NAMES = ['About you', 'Your places', 'Sign-in', 'Review'] as const;

/** .qm-stepper: one bar per step (done green, current saffron → gold, later faint) and "Step 1 of 4 · About you". */
export function FlowStepper({ at }: { at: 1 | 2 | 3 | 4 }) {
  return (
    <View style={styles.stepper} accessibilityRole="progressbar" accessibilityLabel={`Step ${at} of 4, ${STEP_NAMES[at - 1]}`}>
      <View style={styles.bars}>
        {STEP_NAMES.map((_, i) =>
          i + 1 === at ? (
            <LinearGradient key={i} colors={[colors.saffron, colors.gold]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.bar} />
          ) : (
            <View key={i} style={[styles.bar, { backgroundColor: i + 1 < at ? rf.ok : 'rgba(245, 245, 220, 0.12)' }]} />
          ),
        )}
      </View>
      <Text style={styles.stepText}>
        Step {at} of 4 · <Text style={styles.stepName}>{STEP_NAMES[at - 1]}</Text>
      </Text>
    </View>
  );
}

/** .qm-flow-title + .qm-flow-sub */
export function FlowTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <View style={{ marginBottom: space.lg }}>
      <Text style={styles.title}>{title}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

/** .qm-flow-card */
export function FlowCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** .qm-seg: equal buttons in one bordered row; the chosen one tinted saffron with a saffron underline. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | '';
  onChange: (v: T) => void;
  error?: string;
}) {
  return (
    <View style={{ marginBottom: space.md }}>
      <Label>{label}</Label>
      <View style={[styles.seg, error ? { borderColor: rf.bad } : null]} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o, i) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              style={[styles.segBtn, i > 0 && styles.segDivider, on && styles.segOn]}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
            >
              <Text style={[styles.segText, on && styles.segTextOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

/** .qm-flow-actions on a phone: pinned to the bottom, Back on the left, a full-width "Continue" pill. */
export function FlowFooter({
  onBack,
  onNext,
  nextTitle = 'Continue',
  disabled,
  busy,
}: {
  onBack?: () => void;
  onNext: () => void;
  nextTitle?: string;
  disabled?: boolean;
  busy?: boolean;
}) {
  const off = !!(disabled || busy);
  return (
    <View style={styles.footer}>
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={8} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
          <Text style={styles.backText}>Back</Text>
        </Pressable>
      ) : null}
      <Pressable
        onPress={onNext}
        disabled={off}
        style={({ pressed }) => [styles.next, off && { opacity: 0.45 }, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityState={{ disabled: off }}
        accessibilityLabel={nextTitle}
      >
        <LinearGradient colors={['#ff9933', '#ffb24d']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.nextFill} />
        {busy ? <ActivityIndicator color="#1a0e00" /> : <Text style={styles.nextText}>{nextTitle}</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { gap: 8, marginBottom: space.lg },
  bars: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: 4 },
  stepText: { color: colors.dim, fontFamily: fonts.medium, fontSize: 13 },
  stepName: { color: colors.text, fontFamily: fonts.bold },
  title: { color: colors.text, fontFamily: fonts.displayBold, fontSize: 24, lineHeight: 30 },
  sub: { color: colors.dim, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, marginTop: 4 },
  card: {
    backgroundColor: rf.panel,
    borderWidth: 1,
    borderColor: rf.line,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 4,
    marginBottom: space.lg,
  },
  seg: { flexDirection: 'row', borderWidth: 1, borderColor: rf.lineStrong, borderRadius: 10, overflow: 'hidden' },
  segBtn: { flex: 1, minHeight: 46, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: rf.field },
  segDivider: { borderLeftWidth: 1, borderLeftColor: rf.line },
  segOn: { backgroundColor: 'rgba(255, 153, 51, 0.18)', borderBottomWidth: 2, borderBottomColor: colors.saffron },
  segText: { color: colors.dim, fontFamily: fonts.medium, fontSize: 14.5 },
  segTextOn: { color: colors.text, fontFamily: fonts.bold },
  error: { color: rf.bad, fontFamily: fonts.body, fontSize: 13, marginTop: 4 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  back: { paddingVertical: 10, paddingHorizontal: 4 },
  backText: { color: colors.dim, fontFamily: fonts.medium, fontSize: 15 },
  next: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.saffron,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
  },
  nextFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  nextText: { color: '#1a0e00', fontFamily: fonts.bold, fontSize: 16 },
});
