/**
 * Change my profile (the website's Edit Profile).
 *
 * Name, middle name, email and phone (website /api/profile/save, 2026-12-03): the boxes start with
 * what is saved now. Filling an empty one saves at once; changing or clearing a filled one goes to
 * a Mentor as a PC- ticket, and only then is a reason asked for. Only the boxes the member touched
 * are sent. A waiting change shows under the live value, with Withdraw. The website decides
 * add-vs-change again on every save (components/profileEdit.logic.ts mirrors its comparison).
 *
 * Date and time of birth set the sign, IDs and elections, so they keep their own council route
 * (/api/dashboard/edit-request), unchanged.
 */

import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import * as Q from '@/api/qumanity';
import {
  CONTACT_FIELDS,
  FIELD_LABELS,
  changedFields,
  pendingText,
  saveSummary,
  touchedFields,
  type ContactField,
  type ContactValues,
  type ProfileSaveState,
} from '@/components/profileEdit.logic';
import { BackHeader, Button, ErrorText, Field, Lead, Screen, SectionTitle } from '@/components/ui';
import { refreshChecklist } from '@/lib/checklist';
import { useApp } from '@/state/app';
import { colors, fonts, radius, space } from '@/theme';

const EMPTY: ContactValues = { name: '', middle_name: '', email: '', phone: '' };
const MAX_LEN: Record<ContactField, number> = { name: 120, middle_name: 60, email: 200, phone: 30 };

export default function ProfileChange() {
  const { me, refreshMe } = useApp();

  // ---- name and contact ----
  const [state, setState] = useState<ProfileSaveState | null>(null);
  const [loadError, setLoadError] = useState<string>();
  const [values, setValues] = useState<ContactValues>(EMPTY);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [error, setError] = useState<string>();
  const [summary, setSummary] = useState<string[]>([]);

  function show(s: ProfileSaveState) {
    setState(s);
    setValues(s.values);
  }

  useEffect(() => {
    Q.profileSaveState().then(show, (e) => setLoadError((e as Error).message));
  }, []);

  const initial = state?.values ?? EMPTY;
  const touched = touchedFields(initial, values);
  const changes = changedFields(initial, touched);
  const canSave = !!state && Object.keys(touched).length > 0 && (changes.length === 0 || reason.trim().length > 0);

  async function save() {
    if (!canSave) return;
    setBusy(true);
    setError(undefined);
    setSummary([]);
    try {
      const r = await Q.saveProfile({ ...touched, ...(changes.length ? { reason: reason.trim() } : {}) });
      show(r.state);
      setReason('');
      setSummary(saveSummary(r));
      refreshMe().catch(() => undefined); // an added name/middle name shows at once
      refreshChecklist(); // "Add an email or phone" may now be done
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function withdraw() {
    if (!state?.pending) return;
    Alert.alert('Withdraw this change?', `${state.pending.ref} will be cancelled. Your saved details stay as they are.`, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Withdraw',
        style: 'destructive',
        onPress: async () => {
          setWithdrawing(true);
          setError(undefined);
          setSummary([]);
          try {
            show((await Q.cancelProfileChange()).state);
            setSummary(['Your change was withdrawn.']);
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setWithdrawing(false);
          }
        },
      },
    ]);
  }

  // ---- date and time of birth (council) ----
  const [birth, setBirth] = useState({ dob: '', tob: '', reason: '' });
  const [birthBusy, setBirthBusy] = useState(false);
  const [birthError, setBirthError] = useState<string>();
  const [birthSent, setBirthSent] = useState(false);
  const setB = (k: keyof typeof birth) => (v: string) => setBirth((x) => ({ ...x, [k]: v }));

  async function sendBirth() {
    if (birth.dob && !/^\d{4}-\d{2}-\d{2}$/.test(birth.dob)) return setBirthError('Date of birth as YYYY-MM-DD');
    if (birth.tob && !/^\d{2}:\d{2}$/.test(birth.tob)) return setBirthError('Time of birth as HH:MM');
    setBirthBusy(true);
    setBirthError(undefined);
    try {
      await Q.requestProfileChange({
        ...(birth.dob ? { dob: birth.dob } : {}),
        ...(birth.tob ? { tob: birth.tob } : {}),
        reason: birth.reason.trim(),
      });
      setBirthSent(true);
    } catch (e) {
      setBirthError((e as Error).message);
    } finally {
      setBirthBusy(false);
    }
  }

  const pending = state?.pending;

  return (
    <Screen>
      <BackHeader title="Change my profile" subtitle={me?.name} />

      <SectionTitle>Name and contact</SectionTitle>
      <Lead>Filling in something empty saves at once. Changing or removing something already saved goes to a Mentor first; until then the old value stays.</Lead>

      {!state ? (
        loadError ? <ErrorText>{loadError}</ErrorText> : <ActivityIndicator color={colors.gold} style={{ marginVertical: space.lg }} />
      ) : (
        <>
          {CONTACT_FIELDS.map((f) => (
            <View key={f}>
              <Field
                label={FIELD_LABELS[f] + (f === 'middle_name' ? ' (optional)' : '')}
                value={values[f]}
                onChangeText={(v) => setValues((x) => ({ ...x, [f]: v }))}
                maxLength={MAX_LEN[f]}
                autoCapitalize={f === 'email' ? 'none' : 'words'}
                keyboardType={f === 'email' ? 'email-address' : f === 'phone' ? 'phone-pad' : 'default'}
                autoComplete={f === 'email' ? 'email' : f === 'phone' ? 'tel' : f === 'name' ? 'name' : 'name-middle'}
              />
              {(f === 'email' || f === 'phone') && !!state.values[f] && !state.verified[f] && <Text style={styles.note}>Not verified yet</Text>}
              {pending && f in pending.fields && <Text style={styles.pending}>{pendingText(pending.fields[f])}</Text>}
            </View>
          ))}

          {pending && (
            <View style={styles.pendingCard}>
              <Text style={styles.pendingTitle}>
                Waiting for approval · {pending.ref}
              </Text>
              <Text style={styles.cardNote}>
                Sent {pending.created_at.slice(0, 10)}
                {pending.reason ? ` · “${pending.reason}”` : ''}
              </Text>
              <Button title="Withdraw" variant="ghost" size="sm" icon="close-circle-outline" onPress={withdraw} busy={withdrawing} />
            </View>
          )}

          {changes.length > 0 && (
            <Field
              label={`Why are you changing your ${changes.map((f) => FIELD_LABELS[f].toLowerCase()).join(', ')}?`}
              value={reason}
              onChangeText={setReason}
              maxLength={500}
            />
          )}
          {summary.map((line) => (
            <Text key={line} style={styles.ok}>
              {line}
            </Text>
          ))}
          <ErrorText>{error}</ErrorText>
          <Button title="Save" icon="checkmark" onPress={save} busy={busy} disabled={!canSave} />
        </>
      )}

      <SectionTitle>Date and time of birth</SectionTitle>
      {birthSent ? (
        <Text style={styles.ok}>Sent. The council reviews your request; you'll see the change once it is approved.</Text>
      ) : (
        <>
          <Lead>These set your sign and IDs, so the council checks them first. Fill in only what should change.</Lead>
          <Field label="Date of birth (YYYY-MM-DD)" value={birth.dob} onChangeText={setB('dob')} keyboardType="numbers-and-punctuation" />
          <Field label="Time of birth (HH:MM)" value={birth.tob} onChangeText={setB('tob')} keyboardType="numbers-and-punctuation" />
          <Field label="Why? (for the council)" value={birth.reason} onChangeText={setB('reason')} maxLength={200} />
          <ErrorText>{birthError}</ErrorText>
          <Button
            title="Send to the council"
            icon="send"
            variant="soft"
            onPress={sendBirth}
            busy={birthBusy}
            disabled={!(birth.dob || birth.tob) || !birth.reason.trim()}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { color: colors.dim, fontFamily: fonts.body, fontSize: 12.5, marginTop: -space.sm, marginBottom: space.sm },
  pending: { color: colors.gold, fontFamily: fonts.medium, fontSize: 13, marginTop: -space.sm, marginBottom: space.md },
  pendingCard: {
    gap: space.xs,
    padding: space.md,
    marginBottom: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.gold,
    backgroundColor: colors.panel,
    alignItems: 'flex-start',
  },
  pendingTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 14 },
  cardNote: { color: colors.dim, fontFamily: fonts.body, fontSize: 12.5 },
  ok: { color: colors.earth, fontFamily: fonts.medium, marginBottom: space.sm },
});
