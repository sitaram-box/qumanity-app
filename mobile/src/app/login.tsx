/**
 * Sign in: 9-digit Private ID + 5-character PIN (5 wrong PINs lock the ID for 15 minutes, enforced by the website).
 * The website address is not shown or editable here (2026-11-18): the app always talks to
 * https://qumanity.in (development builds: the Mac running the website — api/client.ts). If it
 * can't be reached, signing in says so.
 *
 * 2026-12-07 (U6): laid out as the website homepage's sign-in card (templates/home.html
 * #hm-signin-slot; cosmic.css .qm-glass-panel / .qm-mandala-panel): a dark glass card with the
 * Q badge, "Already a member? Sign in", the two fields, "Sign in →", "New here? Register", the
 * "Forgot Private ID or PIN?" link that opens the recovery links, and the three trust lines.
 * Sign-in itself, "Remember my Private ID" and the family-member recovery are unchanged.
 */

import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CodeInput } from '@/components/CodeInput';
import { Button, ErrorText, Logo, Screen } from '@/components/ui';
import { rememberedId, setRememberedId } from '@/lib/remembered';
import { useApp } from '@/state/app';
import { colors, fonts, radius, space } from '@/theme';

const TRUST: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }[] = [
  { icon: 'shield-outline', text: 'Built and stewarded by one founder' },
  { icon: 'eye-outline', text: 'Open & auditable' },
  { icon: 'checkmark', text: 'Voluntary by design' },
];

export default function Login() {
  const { signIn } = useApp();
  const [privateId, setPrivateId] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [remember, setRemember] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  const digits = privateId.replace(/\D/g, '');
  const valid = digits.length === 9 && pin.length === 5;

  useEffect(() => {
    rememberedId().then((id) => {
      if (id) {
        setPrivateId(id);
        setRemember(true);
      }
    });
  }, []);

  async function submit() {
    setBusy(true);
    setError(undefined);
    try {
      await signIn(digits, pin);
      await setRememberedId(remember ? digits : null);
    } catch (e) {
      setError((e as Error).message);
      setPin('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} style={styles.back}>
        <Ionicons name="chevron-back" size={20} color={colors.text} />
      </Pressable>

      {/* .qm-glass-panel: a 165° navy glass gradient, gold hairline border, deep shadow */}
      <View style={styles.cardShadow}>
        <LinearGradient
          colors={['rgba(31, 31, 66, 0.55)', 'rgba(10, 10, 26, 0.65)']}
          start={{ x: 0.3, y: 0 }}
          end={{ x: 0.7, y: 1 }}
          style={styles.card}
        >
          <View style={styles.badge}>
            <Logo size={56} />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            Already a member? Sign in
          </Text>

          <Text style={styles.label}>🔢 9-digit Private ID</Text>
          <TextInput
            value={privateId}
            onChangeText={(t) => setPrivateId(t.replace(/[^\d ]/g, '').slice(0, 11))}
            keyboardType="number-pad"
            placeholder="e.g. 583294017"
            placeholderTextColor="rgba(245, 245, 220, 0.35)"
            style={[styles.idInput, !privateId && styles.idEmpty]}
            secureTextEntry={false}
            autoComplete="off"
            accessibilityLabel="9-digit Private ID"
          />

          <Text style={styles.label}>🔑 5-character PIN</Text>
          <CodeInput length={5} secure value={pin} onChange={setPin} autoFocus={false} accessibilityLabel="5-character PIN" />
          <ErrorText>{error}</ErrorText>

          <Pressable
            style={styles.remember}
            onPress={() => setRemember((v) => !v)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: remember }}
            accessibilityLabel="Remember my Private ID on this device"
          >
            <View style={[styles.checkbox, remember && styles.checkboxOn]}>
              {remember && <Ionicons name="checkmark" size={14} color={colors.onAccent} />}
            </View>
            <Text style={styles.rememberText}>Remember my Private ID on this device</Text>
          </Pressable>

          <Button title="Sign in  →" onPress={submit} disabled={!valid} busy={busy} />

          <View style={styles.actions}>
            <Button title="New here? Register" variant="ghost" onPress={() => router.push('/register')} />
            <Pressable
              onPress={() => setShowForgot((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: showForgot }}
              hitSlop={8}
            >
              <Text style={[styles.forgotBtn, showForgot && { color: colors.gold }]}>Forgot Private ID or PIN?</Text>
            </Pressable>
            {showForgot && (
              <View style={styles.forgotLinks}>
                <Pressable onPress={() => router.push('/forgot-pin')} accessibilityRole="link" hitSlop={6}>
                  <Text style={styles.link}>Forgot your PIN?</Text>
                </Pressable>
                <Pressable onPress={() => router.push('/recover-id')} accessibilityRole="link" hitSlop={6}>
                  <Text style={styles.link}>Forgot your Private ID?</Text>
                </Pressable>
                {/* A parent / child / sibling / spouse on Qumanity vouches for you (PIN, Private ID or both). */}
                <Pressable onPress={() => router.push('/recover-family')} accessibilityRole="link" hitSlop={6}>
                  <Text style={styles.link}>Recover via a family member</Text>
                </Pressable>
              </View>
            )}
          </View>

          <View style={styles.trust}>
            {TRUST.map((t) => (
              <View key={t.text} style={styles.trustItem}>
                <Ionicons name={t.icon} size={16} color={colors.earth} />
                <Text style={styles.trustText}>{t.text}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.lg,
  },
  // --qm-shadow-deep: 0 20px 60px rgba(0,0,0,.45)
  cardShadow: { shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 30, shadowOffset: { width: 0, height: 20 }, elevation: 12 },
  // --qm-radius-xl 1.75rem; .qm-mandala-panel padding 2rem (24 here, a phone is narrow)
  card: { borderRadius: 28, borderWidth: 1, borderColor: colors.line, padding: 24, overflow: 'hidden' },
  badge: { alignItems: 'center', marginBottom: space.lg },
  title: { fontFamily: fonts.display, fontSize: 21, color: colors.text, textAlign: 'center', marginBottom: 24 },
  label: { fontFamily: fonts.medium, fontSize: 13, color: colors.dim, letterSpacing: 0.5, marginBottom: 6 },
  idInput: {
    height: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: 'rgba(10, 10, 26, 0.55)',
    paddingHorizontal: space.lg,
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 19,
    letterSpacing: 3,
    marginBottom: space.md,
  },
  // The placeholder in plain body text: the ID's bold, wide spacing is for the digits themselves.
  idEmpty: { fontFamily: fonts.body, fontSize: 16, letterSpacing: 0 },
  remember: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm, marginBottom: space.lg },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  rememberText: { color: colors.dim, fontFamily: fonts.body, fontSize: 13 },
  // .hm-signin-actions: a column, the Register button full width, the forgot link underneath
  actions: { marginTop: space.lg, gap: 10, alignItems: 'stretch' },
  forgotBtn: { fontFamily: fonts.body, fontSize: 13.5, color: colors.dim, textDecorationLine: 'underline', textAlign: 'center' },
  forgotLinks: { gap: 8, alignItems: 'center' },
  link: { color: colors.gold, fontFamily: fonts.medium, fontSize: 13.5 },
  // .hm-trust: green stroke icons, muted text
  trust: { marginTop: 24, gap: 8, alignItems: 'center' },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trustText: { fontFamily: fonts.body, fontSize: 13, color: colors.dim },
});
