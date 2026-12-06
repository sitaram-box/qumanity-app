/**
 * "Getting started" card on the Private tab (website static/js/getting_started.js). Five tasks with
 * a tick for each one done, the held welcome-Qoins line, and "Skip for now" (hidden on this phone
 * until the next sign-in; a small "Getting started 2/5" row brings it back). When the website
 * credits the bonus, the card turns into the celebration until "Thank you".
 * Tapping a task opens the screen where it is done; the website decides when it counts.
 */

import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type * as Q from '@/api/qumanity';
import { dismissCelebration, setChecklistSkipped, useChecklist } from '@/lib/checklist';
import { colors, fonts, radius, space, timelineColors, tint } from '@/theme';
import { bonusLine, creditedText, showChecklist, taskLabel, taskRoute, taskTag, type TaskTag } from './checklist.logic';
import { Button } from './ui';

const TAG_LABEL: Record<TaskTag, string> = { private: 'Private', personal: 'Personal', public: 'Public', global: 'Global' };

export function ChecklistCard({ me }: { me: Q.Me }) {
  const router = useRouter();
  const { state, skipped, celebrate } = useChecklist();

  if (celebrate > 0) {
    return (
      <View style={[styles.card, styles.done]} accessibilityLiveRegion="polite">
        <View style={styles.bigCoin}>
          <Text style={styles.bigCoinN}>{celebrate}</Text>
          <Text style={styles.bigCoinU}>Qoins</Text>
        </View>
        <Text style={[styles.title, { textAlign: 'center' }]}>You're all set</Text>
        <Text style={styles.doneText}>{creditedText(celebrate)}</Text>
        <Button title="Thank you" onPress={dismissCelebration} />
      </View>
    );
  }

  if (!state || state.complete) return null;

  if (!showChecklist(state, skipped)) {
    return (
      <Pressable onPress={() => setChecklistSkipped(false)} accessibilityRole="button" style={styles.resume} hitSlop={6}>
        <Ionicons name="compass-outline" size={16} color={colors.gold} />
        <Text style={styles.resumeText}>
          Getting started {state.done_count}/{state.total}
        </Text>
      </Pressable>
    );
  }

  const g = state.global_account;
  const names = { village: me.present_location_struct?.village?.name, country: me.present_location_struct?.country?.name };
  const bonus = bonusLine(state);

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>Getting started</Text>
        <Text style={styles.count}>
          {state.done_count} of {state.total}
        </Text>
        <Pressable onPress={() => setChecklistSkipped(true)} accessibilityRole="button" accessibilityHint="Hides this until you next sign in" hitSlop={10}>
          <Text style={styles.skip}>Skip for now</Text>
        </Pressable>
      </View>
      <View style={styles.bar}>
        <View style={[styles.barFill, { width: `${(state.done_count / state.total) * 100}%` }]} />
      </View>
      {bonus && (
        <View style={styles.bonus}>
          <View style={styles.coin}>
            <Text style={styles.coinN}>{state.bonus.amount}</Text>
          </View>
          <Text style={styles.bonusText}>{bonus}</Text>
        </View>
      )}
      {state.tasks.map((t) => {
        const label = taskLabel(t.key, g, names);
        const tag = taskTag(t.key, g);
        return (
          <Pressable
            key={t.key}
            onPress={() => router.push(taskRoute(t.key, g) as Href)}
            disabled={t.done}
            style={({ pressed }) => [styles.task, pressed && { backgroundColor: colors.panelRaised }]}
            accessibilityRole="button"
            accessibilityLabel={t.done ? `${label} — done` : label}
            accessibilityState={{ disabled: t.done }}
          >
            <Ionicons name={t.done ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={t.done ? colors.earth : colors.faint} />
            <Text style={[styles.taskLabel, t.done && styles.taskDone]}>{label}</Text>
            <Text style={[styles.tag, { color: timelineColors[tag], backgroundColor: tint(timelineColors[tag]) }]}>{TAG_LABEL[tag]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space.md,
    marginBottom: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tint(colors.gold, '66'),
    backgroundColor: colors.panel,
    gap: space.sm,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: 16 },
  count: { flex: 1, color: colors.dim, fontFamily: fonts.medium, fontSize: 13 },
  skip: { color: colors.gold, fontFamily: fonts.medium, fontSize: 13 },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.line, overflow: 'hidden' },
  barFill: { height: 4, backgroundColor: colors.gold },
  bonus: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  coin: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  coinN: { color: colors.onAccent, fontFamily: fonts.bold, fontSize: 13 },
  bonusText: { flex: 1, color: colors.text, fontFamily: fonts.body, fontSize: 13.5 },
  task: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 9, paddingHorizontal: space.xs, borderRadius: radius.sm },
  taskLabel: { flex: 1, color: colors.text, fontFamily: fonts.medium, fontSize: 14 },
  taskDone: { color: colors.dim, textDecorationLine: 'line-through' },
  tag: { fontFamily: fonts.medium, fontSize: 11, paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill, overflow: 'hidden' },
  resume: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginBottom: space.md },
  resumeText: { color: colors.gold, fontFamily: fonts.medium, fontSize: 13 },
  done: { alignItems: 'stretch', paddingVertical: space.lg },
  bigCoin: {
    alignSelf: 'center',
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  bigCoinN: { color: colors.onAccent, fontFamily: fonts.bold, fontSize: 30, lineHeight: 34 },
  bigCoinU: { color: colors.onAccent, fontFamily: fonts.medium, fontSize: 11 },
  doneText: { color: colors.text, fontFamily: fonts.body, fontSize: 14, textAlign: 'center', marginBottom: space.sm },
});
