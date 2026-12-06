/**
 * Step 3 · Sign-in (the website's #screen-signin, 2026-12-02 redesign; rebuilt here 2026-12-07,
 * U5): the 5-character PIN (twice), optional email and phone, and the optional Referred By Public
 * ID. The secret comes last, right before Review, as on the website.
 */

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { CodeInput } from '@/components/CodeInput';
import { PIN_HINT } from '@/components/pin.logic';
import { formatPublicId, parsePublicId, publicIdDigits } from '@/components/publicId.logic';
import { FlowCard, FlowFooter, FlowStepper, FlowTitle, rf } from '@/components/RegisterFlow';
import { ErrorText, Field, Label, Screen } from '@/components/ui';
import { rememberedPublicId } from '@/lib/remembered';
import { useApp } from '@/state/app';
import { colors, fonts, space } from '@/theme';

export default function SignIn() {
  const { draft, setDraft } = useApp();
  const [pin, setPin] = useState(draft.pin);
  const [pin2, setPin2] = useState(draft.pin);
  const [email, setEmail] = useState(draft.email);
  const [phone, setPhone] = useState(draft.phone);
  const [referred, setReferred] = useState(publicIdDigits(draft.referredBy));
  const [touched, setTouched] = useState(false);

  // "Referred by": pre-filled with the Public ID of the member last signed in on this phone
  // (clearable), as the website pre-fills the signed-in helper's own. Not used when registering
  // someone else (Review): the helper is then the referrer.
  useEffect(() => {
    if (draft.referredBy) return;
    rememberedPublicId().then(
      (code) => code && setReferred(publicIdDigits(code)),
      () => undefined,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const errors: Record<string, string> = {};
  if (pin.length !== 5) errors.pin = 'Choose a 5-character PIN.';
  else if (pin2 !== pin) errors.pin = 'The two PINs do not match.';
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) errors.email = 'That email does not look right.';
  if (referred && !parsePublicId(referred)) errors.referred = 'A Public ID has 12 digits (or leave it empty).';
  const valid = Object.keys(errors).length === 0;
  const show = (k: string) => (touched ? errors[k] : undefined);
  const match = pin.length === 5 && pin2 === pin;

  function next() {
    setTouched(true);
    if (!valid) return;
    setDraft({ pin, email: email.trim(), phone: phone.trim(), referredBy: referred });
    router.push('/register/review');
  }

  return (
    <Screen footer={<FlowFooter onBack={() => router.back()} onNext={next} nextTitle="Review" />}>
      <FlowStepper at={3} />
      <FlowTitle title="Choose your PIN" sub="You'll sign in with your 9-digit Private ID (shown at the end) and this PIN." />

      <FlowCard>
        <Label>5-character PIN</Label>
        <CodeInput length={5} secure value={pin} onChange={setPin} autoFocus={false} accessibilityLabel="New PIN" />
        <Label>Type it again</Label>
        <CodeInput length={5} secure value={pin2} onChange={setPin2} autoFocus={false} accessibilityLabel="Confirm PIN" />
        {match ? <Text style={styles.ok}>✓ PINs match</Text> : <ErrorText>{show('pin')}</ErrorText>}
        <Text style={styles.hint}>{PIN_HINT}</Text>

        <Field label="Email (optional)" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={show('email')} />
        <Field label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />

        <Field
          label="Referred by (optional, 12-digit Public ID)"
          value={formatPublicId(referred)}
          onChangeText={(t) => setReferred(publicIdDigits(t))}
          keyboardType="number-pad"
          placeholder="1234 5678 9012"
          error={show('referred')}
        />
        <Text style={[styles.hint, { marginTop: -space.sm }]}>
          {draft.helping
            ? "You're registering someone else, so you become their referrer and this is not used."
            : 'The member who told you about Qumanity. Leave it blank if nobody referred you.'}
        </Text>
      </FlowCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  ok: { color: rf.ok, fontFamily: fonts.medium, fontSize: 13, marginTop: 2, marginBottom: space.sm },
  hint: { color: colors.dim, fontFamily: fonts.body, fontSize: 13, lineHeight: 18, marginBottom: space.lg },
});
