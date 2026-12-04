/**
 * "Keep your key" (website static/js/welcome.js, 2026-12-02): shown once to a new member while
 * GET /api/onboarding says welcome = "pending". It shows the 9-digit Private ID with Copy and a
 * warning, and Continue unlocks only when the member types its last 3 digits. Then
 * POST /api/onboarding/welcome marks it done and the first sign-in continues: tour, then rating.
 *
 * The Private ID comes from memory when this phone has just registered the member
 * (lib/welcomeCode). Otherwise (assisted sign-up, website sign-up, app restarted) the member types
 * their PIN and it comes from POST /api/user/private-code, as on the Private tab. It is never
 * stored on the phone.
 *
 * "Not now" leaves the welcome pending, so it comes back next time: never trap anyone here.
 */

import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Q from '@/api/qumanity';
import { CodeInput } from '@/components/CodeInput';
import { formatPrivateId, matchesLastThree, nextOnboardingStep } from '@/components/onboarding.logic';
import { Button, ErrorText, Field, Lead, Screen, Title } from '@/components/ui';
import { takeWelcomeCode } from '@/lib/welcomeCode';
import { colors, fonts, radius, space } from '@/theme';

export default function KeepKey() {
  const router = useRouter();
  const [code, setCode] = useState<string | null>(() => takeWelcomeCode());
  const [pin, setPin] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const [last3, setLast3] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const matches = !!code && matchesLastThree(code, last3);
  const wrong = !!code && last3.length === 3 && !matches;

  async function reveal(value: string) {
    if (pinBusy || value.length !== 5) return;
    setPinBusy(true);
    setPinError(undefined);
    try {
      setCode((await Q.revealPrivateId(value)).private_code);
    } catch (e) {
      setPinError((e as Error).message);
    } finally {
      setPin('');
      setPinBusy(false);
    }
  }

  async function finish() {
    if (!matches) return;
    setBusy(true);
    setError(undefined);
    try {
      const next = nextOnboardingStep(await Q.welcomeDone());
      if (next === 'tour') router.replace('/tour');
      else if (next === 'rate') router.replace('/rate');
      else router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      footer={
        <View style={{ gap: space.sm }}>
          <Button title="Continue" icon="checkmark" onPress={finish} disabled={!matches} busy={busy} />
          <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={10} style={styles.later}>
            <Text style={styles.laterText}>Not now</Text>
          </Pressable>
        </View>
      }
    >
      <Title>Keep your key</Title>
      <Lead>This is your Private ID. You sign in with it and your PIN.</Lead>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>YOUR PRIVATE ID</Text>
        {code ? (
          <>
            <Text style={styles.id} selectable accessibilityLabel={`Private ID ${code.split('').join(' ')}`}>
              {formatPrivateId(code)}
            </Text>
            <Button
              title={copied ? 'Copied' : 'Copy'}
              icon={copied ? 'checkmark' : 'copy-outline'}
              variant="ghost"
              size="sm"
              onPress={async () => {
                await Clipboard.setStringAsync(code);
                setCopied(true);
              }}
            />
          </>
        ) : (
          <>
            <Text style={styles.pinHint}>Type your PIN to see it.</Text>
            <CodeInput
              length={5}
              secure
              value={pin}
              onChange={(v) => {
                setPin(v);
                if (v.length === 5) reveal(v);
              }}
              autoFocus={false}
              accessibilityLabel="PIN"
            />
            <ErrorText>{pinError}</ErrorText>
          </>
        )}
      </View>

      <Text style={styles.warn}>
        Your Private ID and PIN open your account. Qumanity will never ask you for them. Don't share them with anyone.
      </Text>

      {code && (
        <Field
          label="Type the last 3 digits of your Private ID to show you saved it"
          value={last3}
          onChangeText={(t) => setLast3(t.replace(/\D/g, '').slice(0, 3))}
          keyboardType="number-pad"
          maxLength={3}
          autoComplete="off"
          style={styles.last3}
          accessibilityLabel="Last 3 digits of your Private ID"
          error={wrong ? "That doesn't match. Look at the last 3 digits above." : undefined}
        />
      )}
      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: space.sm,
    padding: space.lg,
    marginVertical: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.gold,
    backgroundColor: colors.panel,
  },
  cardLabel: { color: colors.dim, fontFamily: fonts.medium, fontSize: 12, letterSpacing: 1 },
  id: { color: colors.gold, fontFamily: fonts.bold, fontSize: 30, letterSpacing: 2 },
  pinHint: { color: colors.text, fontFamily: fonts.body },
  warn: { color: colors.dim, fontFamily: fonts.body, fontSize: 13.5, marginBottom: space.lg },
  last3: { width: 110, textAlign: 'center', fontSize: 20, letterSpacing: 4 },
  later: { alignSelf: 'center', paddingVertical: space.xs },
  laterText: { color: colors.gold, fontFamily: fonts.medium },
});
