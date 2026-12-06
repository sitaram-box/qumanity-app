/**
 * Step 1 · About you (the website's #screen-private, 2026-12-02 redesign; rebuilt here 2026-12-07,
 * U5): First and Last name (+ an optional Middle name), Gender as a 3-way control, Date of birth
 * as Day / Month / Year menus, Time of birth (12-hour, sent as 24-hour HH:MM; or "don't know"),
 * and an optional private Spiritual path. Places, mother tongue and the PIN come in steps 2 and 3.
 */

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { zodiacPreview } from '@/api/qumanity';
import { FlowCard, FlowFooter, FlowStepper, FlowTitle, Segmented } from '@/components/RegisterFlow';
import { RELIGIONS, from24h, fullName, splitName, to24h, type Religion } from '@/components/registration.logic';
import { SelectField } from '@/components/SelectField';
import { ErrorText, Field, Screen } from '@/components/ui';
import { useApp } from '@/state/app';
import { colors, fonts, space } from '@/theme';

const RELIGION_OPTIONS = RELIGIONS.map((r) => ({ value: r.value, label: r.label }));

const GENDERS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'both', label: 'Third gender' },
] as const;

const pad = (n: number) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => ({ value: pad(i + 1), label: String(i + 1) }));
const MONTH_OPTIONS = MONTHS.map((m, i) => ({ value: pad(i + 1), label: m }));
const THIS_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: THIS_YEAR - 1899 }, (_, i) => ({ value: String(THIS_YEAR - i), label: String(THIS_YEAR - i) }));
const HOUR_OPTIONS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));
const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, i) => ({ value: pad(i), label: pad(i) }));
const PERIODS = [
  { value: 'AM', label: 'AM' },
  { value: 'PM', label: 'PM' },
] as const;

/** A real calendar date, not in the future ("2001-02-30" is not). */
function validDob(y: string, m: string, d: string): boolean {
  if (!y || !m || !d) return false;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return date.getMonth() === Number(m) - 1 && date.getDate() === Number(d) && date <= new Date();
}

export default function AboutYou() {
  const { draft, setDraft } = useApp();
  const saved = draft.firstName || draft.lastName ? { first: draft.firstName, last: draft.lastName } : splitName(draft.name);
  const [first, setFirst] = useState(saved.first);
  const [last, setLast] = useState(saved.last);
  const [hasMiddle, setHasMiddle] = useState(!!draft.middleName);
  const [middleName, setMiddleName] = useState(draft.middleName);
  const [gender, setGender] = useState(draft.gender);
  const [day, setDay] = useState(draft.dob.slice(8, 10));
  const [month, setMonth] = useState(draft.dob.slice(5, 7));
  const [year, setYear] = useState(draft.dob.slice(0, 4));
  const savedTime = from24h(draft.tob);
  const [hour, setHour] = useState(savedTime.hour);
  const [minute, setMinute] = useState(savedTime.minute);
  const [period, setPeriod] = useState<'AM' | 'PM' | null>(savedTime.period);
  const [tobUnknown, setTobUnknown] = useState(draft.tobUnknown);
  const [religion, setReligion] = useState<Religion>(draft.religion);
  const [sign, setSign] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const dobOk = validDob(year, month, day);
  const dob = dobOk ? `${year}-${month}-${day}` : '';
  const tob = to24h(hour, minute, period) ?? '';

  // The website's checks (register.js): First and Last name at least 2 letters each.
  const errors: Record<string, string> = {};
  if (first.trim().length < 2) errors.first = 'Enter your first name.';
  if (last.trim().length < 2) errors.last = 'Enter your last name.';
  if (!gender) errors.gender = 'Choose one.';
  if (!dobOk) errors.dob = 'Choose a real date of birth.';
  if (!tobUnknown && !tob) errors.tob = 'Choose the hour, minute and AM or PM, or tick "I don\'t know".';
  const valid = Object.keys(errors).length === 0;
  const show = (k: string) => (touched ? errors[k] : undefined);

  useEffect(() => {
    if (!dob) return setSign(null);
    let live = true;
    zodiacPreview(dob).then(
      (z) => live && setSign(`${z.sign} · ${z.element} · ${z.age_name} (${z.age_range})`),
      () => live && setSign(null),
    );
    return () => {
      live = false;
    };
  }, [dob]);

  function next() {
    setTouched(true);
    if (!valid) return;
    setDraft({
      name: fullName(first, last),
      firstName: first.trim(),
      lastName: last.trim(),
      middleName: hasMiddle ? middleName.trim() : '',
      gender,
      dob,
      tob: tobUnknown ? '' : tob,
      tobUnknown,
      religion,
    });
    router.push('/register/places');
  }

  return (
    <Screen footer={<FlowFooter onBack={() => router.back()} onNext={next} />}>
      <FlowStepper at={1} />
      <FlowTitle title="Create your account" sub="Your birth details set your Private ID, so enter them exactly." />

      <FlowCard>
        <Field label="First name" value={first} onChangeText={setFirst} autoComplete="given-name" textContentType="givenName" error={show('first')} />
        {hasMiddle && (
          <Field label="Middle name" value={middleName} onChangeText={setMiddleName} autoComplete="name-middle" textContentType="middleName" maxLength={60} />
        )}
        <Field label="Last name" value={last} onChangeText={setLast} autoComplete="family-name" textContentType="familyName" error={show('last')} />
        <Check label="Add a middle name" checked={hasMiddle} onPress={() => setHasMiddle(!hasMiddle)} />

        <Segmented label="Gender" options={GENDERS} value={gender} onChange={setGender} error={show('gender')} />

        <View style={styles.row}>
          <View style={{ flex: 0.8 }}>
            <SelectField label="Day" value={day} options={DAY_OPTIONS} onChange={setDay} placeholder="Day" compact />
          </View>
          <View style={{ flex: 1 }}>
            <SelectField label="Month" value={month} options={MONTH_OPTIONS} onChange={setMonth} placeholder="Month" compact />
          </View>
          <View style={{ flex: 1.1 }}>
            <SelectField label="Year" value={year} options={YEAR_OPTIONS} onChange={setYear} placeholder="Year" searchable compact />
          </View>
        </View>
        <ErrorText>{show('dob')}</ErrorText>
        {sign && <Text style={styles.sign}>{sign}</Text>}

        {!tobUnknown && (
          <>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <SelectField label="Hour" value={hour} options={HOUR_OPTIONS} onChange={setHour} placeholder="Hour" compact />
              </View>
              <View style={{ flex: 1 }}>
                <SelectField label="Minute" value={minute} options={MINUTE_OPTIONS} onChange={setMinute} placeholder="Min" compact />
              </View>
              <View style={{ flex: 1.1 }}>
                <Segmented label="AM / PM" options={PERIODS} value={period ?? ''} onChange={setPeriod} />
              </View>
            </View>
            <ErrorText>{show('tob')}</ErrorText>
          </>
        )}
        <Check label="I don't know my exact birth time" checked={tobUnknown} onPress={() => setTobUnknown(!tobUnknown)} />

        <SelectField
          label="Spiritual path (optional)"
          value={religion}
          options={RELIGION_OPTIONS}
          onChange={(v) => setReligion(v as Religion)}
          placeholder="Prefer not to answer now"
          clearLabel="Prefer not to answer now"
        />
        <View style={styles.note}>
          <Ionicons name="lock-closed-outline" size={13} color={colors.dim} />
          <Text style={styles.noteText}>Private to you. Once saved, it can only be changed through an Admin request.</Text>
        </View>
      </FlowCard>
    </Screen>
  );
}

/** .qm-check: a tick box with its label. */
function Check({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  return (
    <Pressable style={styles.check} onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked }}>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={21} color={colors.gold} />
      <Text style={styles.checkText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  check: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.lg },
  checkText: { color: colors.text, fontFamily: fonts.body, fontSize: 14.5, flex: 1 },
  sign: { color: colors.gold, fontFamily: fonts.medium, marginBottom: space.md },
  note: { flexDirection: 'row', gap: 6, marginTop: -6, marginBottom: space.md },
  noteText: { flex: 1, color: colors.dim, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 17 },
});
