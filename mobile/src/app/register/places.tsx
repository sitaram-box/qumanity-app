/**
 * Step 2 · Your places (the website's #screen-places, 2026-12-02 redesign; rebuilt here 2026-12-07,
 * U5): the mother tongue, where you were born and where you live now, on one screen.
 *
 *   Mother tongue  — first here (the website has it under "Live in") because the place lists
 *                    below show each place's name in it too, e.g. "Tamil Nadu · தமிழ்நாடு"
 *                    (?lang= → the website's name_local; display only, never sent).
 *   Born in        — anywhere on Earth; in the 10 Sub-continent countries it stops at the State
 *                    (account_core.validate_birth_location refuses District / Tehsil / Village).
 *   Live in        — inside the Sub-continent down to the Village (a Public Account); anywhere
 *                    else just the Country (a Global Account). Which account it is stays the
 *                    server's call (account_access_type()), never decided here.
 *
 * Each place card opens the same drill-down picker as before (components/LocationPicker) in a
 * full-screen sheet, so two long lists never share one scrolling page.
 */

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { LANGUAGE_GROUPS } from '@shared';
import { childrenOf, placeLabel, setPlaceLanguage, SUBCONTINENT_IDS, type Place } from '@/api/locations';
import { CosmicBackground } from '@/components/CosmicBackground';
import { LocationPicker } from '@/components/LocationPicker';
import { FlowCard, FlowFooter, FlowStepper, FlowTitle, rf } from '@/components/RegisterFlow';
import { languageCode } from '@/components/registration.logic';
import { SelectField } from '@/components/SelectField';
import { Button, Screen } from '@/components/ui';
import { useApp } from '@/state/app';
import { colors, fonts, space } from '@/theme';

// Mother tongue choices, grouped as before (each shown in its own script where that differs).
const LANGUAGE_OPTIONS = LANGUAGE_GROUPS.flatMap((g) =>
  g.languages.map((l) => ({ value: l.name, label: l.native === l.name ? l.name : `${l.native} · ${l.name}`, group: g.label })),
);

type Which = 'birth' | 'present';

/** Done without opening the picker: a place abroad (the Country), a birth State, a Village. */
function looksComplete(path: Place[], stopAtState: boolean): boolean {
  const leaf = path[path.length - 1];
  if (!leaf) return false;
  if (leaf.tier === 'country' && !SUBCONTINENT_IDS.includes(leaf.id)) return true;
  return stopAtState ? leaf.tier === 'state' : leaf.tier === 'village';
}

/** "Asia › India › Delhi › … › Rampur · रामपुर": every shown tier, the last one with its native name. */
function summary(path: Place[]): string | null {
  const shown = path.filter((p) => p.label !== null && p.tier !== 'continent');
  if (!shown.length) return null;
  return shown.map((p, i) => (i === shown.length - 1 ? placeLabel(p) : p.name)).join(' › ');
}

export default function YourPlaces() {
  const { draft, setDraft } = useApp();
  const [open, setOpen] = useState<Which | null>(null);
  const [birthDone, setBirthDone] = useState(() => looksComplete(draft.birth, true));
  const [presentDone, setPresentDone] = useState(() => looksComplete(draft.present, false));
  const [touched, setTouched] = useState(false);

  // Place names in the mother tongue too, for as long as this step is open.
  useEffect(() => {
    setPlaceLanguage(languageCode(draft.language));
  }, [draft.language]);
  useEffect(() => () => setPlaceLanguage(null), []);

  // Asia is pre-selected for both, as on the website -- a convenient start, not a restriction.
  useEffect(() => {
    if (draft.birth.length && draft.present.length) return;
    childrenOf(null).then((continents) => {
      const asia = continents.find((c) => c.id === 'O_AS');
      if (!asia) return;
      setDraft({ ...(draft.birth.length ? {} : { birth: [asia] }), ...(draft.present.length ? {} : { present: [asia] }) });
    }, () => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onBirthComplete = useCallback((v: boolean) => setBirthDone(v), []);
  const onPresentComplete = useCallback((v: boolean) => setPresentDone(v), []);

  const birthLeaf = draft.birth[draft.birth.length - 1];
  const bornInSubcontinent = draft.birth.some((p) => p.tier === 'country' && SUBCONTINENT_IDS.includes(p.id));
  // "Same as where I was born": the birth path is only down to the State, so this copies that much
  // and the member carries on to their District / Tehsil / Village from there.
  const canCopy = birthDone && !!birthLeaf && bornInSubcontinent && !presentDone;

  function next() {
    setTouched(true);
    if (!birthDone || !presentDone || !draft.language) return;
    router.push('/register/signin');
  }

  return (
    <Screen footer={<FlowFooter onBack={() => router.back()} onNext={next} />}>
      <FlowStepper at={2} />
      <FlowTitle title="Your places" sub="Where you were born and where you live now." />

      <FlowCard>
        <SelectField
          label="Language you speak most (Mother tongue)"
          value={draft.language}
          options={LANGUAGE_OPTIONS}
          onChange={(v) => setDraft({ language: v })}
          placeholder="Choose your mother tongue"
          searchable
        />
      </FlowCard>

      <PlaceCard
        title="Born in"
        hint="Your birth place never changes."
        value={summary(draft.birth)}
        done={birthDone}
        error={touched && !birthDone ? 'Choose where you were born.' : undefined}
        onPress={() => setOpen('birth')}
      />
      <PlaceCard
        title="Live in"
        hint="In the 10 Sub-continent countries, down to your village. Anywhere else, just your country."
        value={summary(draft.present)}
        done={presentDone}
        error={touched && !presentDone ? 'Choose where you live now.' : undefined}
        onPress={() => setOpen('present')}
      />
      {canCopy && (
        <Button
          title={`Live in: start from ${birthLeaf.name}`}
          icon="copy-outline"
          variant="ghost"
          size="sm"
          onPress={() => {
            setDraft({ present: draft.birth });
            setOpen('present');
          }}
        />
      )}

      <PickerSheet
        visible={open === 'birth'}
        title="Where were you born?"
        onClose={() => setOpen(null)}
        done={birthDone}
        picker={<LocationPicker path={draft.birth} onChange={(p) => setDraft({ birth: p })} onComplete={onBirthComplete} stopAtState />}
      />
      <PickerSheet
        visible={open === 'present'}
        title="Where do you live now?"
        onClose={() => setOpen(null)}
        done={presentDone}
        picker={<LocationPicker path={draft.present} onChange={(p) => setDraft({ present: p })} onComplete={onPresentComplete} />}
      />
    </Screen>
  );
}

/** The website's .qm-who: a heading, what's chosen so far (or "Not chosen yet") and a tick when done. */
function PlaceCard({ title, hint, value, done, error, onPress }: { title: string; hint: string; value: string | null; done: boolean; error?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.who, done && { borderColor: rf.ok }, error ? { borderColor: rf.bad } : null, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${value ?? 'not chosen yet'}. ${done ? 'Done.' : ''} Tap to choose.`}
    >
      <View style={[styles.dot, done && { backgroundColor: rf.ok }]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.whoTitle}>{title}</Text>
        <Text style={[styles.whoValue, !value && { color: colors.faint }]}>{value ?? 'Not chosen yet'}</Text>
        {!done && <Text style={styles.whoHint}>{hint}</Text>}
        {error ? <Text style={styles.whoError}>{error}</Text> : null}
      </View>
      <Ionicons name={done ? 'checkmark-circle' : 'chevron-forward'} size={done ? 22 : 18} color={done ? rf.ok : colors.dim} />
    </Pressable>
  );
}

/** A full-screen sheet holding one LocationPicker, with Done once the place is complete. */
function PickerSheet({ visible, title, onClose, done, picker }: { visible: boolean; title: string; onClose: () => void; done: boolean; picker: React.ReactNode }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      {/* A Modal is its own native window: it needs its own provider to get the notch insets. */}
      <SafeAreaProvider>
        <SafeAreaView style={styles.sheet} edges={['top', 'bottom']}>
          <CosmicBackground />
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={done ? 'Done' : 'Close'}>
              <Text style={[styles.sheetDone, done && { color: colors.gold, fontFamily: fonts.bold }]}>{done ? 'Done' : 'Close'}</Text>
            </Pressable>
          </View>
          <View style={{ flex: 1, paddingHorizontal: space.lg }}>{picker}</View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    marginBottom: space.md,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: rf.line,
    backgroundColor: rf.panel,
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.saffron },
  whoTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 15.5 },
  whoValue: { color: colors.text, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, marginTop: 2 },
  whoHint: { color: colors.dim, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 17, marginTop: 4 },
  whoError: { color: rf.bad, fontFamily: fonts.body, fontSize: 13, marginTop: 4 },
  sheet: { flex: 1, backgroundColor: colors.ink },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingVertical: space.md },
  sheetTitle: { color: colors.text, fontFamily: fonts.displayBold, fontSize: 20 },
  sheetDone: { color: colors.dim, fontFamily: fonts.medium, fontSize: 16 },
});
