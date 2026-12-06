/**
 * Step 4 · Review (the website's #screen-review, 2026-12-02 redesign; restyled here 2026-12-07,
 * U5: four cards -- You, Places, Sign-in, Language and path -- each with Edit back to its step),
 * create the account, then show the
 * 9-digit Private ID once ("I have saved my Private ID → Dashboard").
 * A member can also register someone else here (e.g. a person without a smartphone): with
 * "I'm registering someone else" on, their own Private ID + PIN make them the referrer, and
 * nobody is signed in afterwards — the new member's Private ID is shown to hand over.
 * There are no referral codes any more (website 2026-10): the only referrer is the member doing the
 * registering. Registration is always free: there is no fee or payment step.
 */

import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { placeLabel, toStruct, type Place } from "@/api/locations";
import { register, type RegisterResult } from "@/api/qumanity";
import { CodeInput } from "@/components/CodeInput";
import {
  Button,
  ErrorText,
  Field,
  Label,
  Lead,
  Screen,
  Title,
} from "@/components/ui";
import { FlowFooter, FlowStepper, FlowTitle, rf } from "@/components/RegisterFlow";
import { rememberedId } from "@/lib/remembered";
import { useApp } from "@/state/app";
import { birthTimeFields, from24h, religionFields, religionLabel } from "@/components/registration.logic";
import { formatPublicId, parsePublicId, publicIdDigits } from "@/components/publicId.logic";
import { LANGUAGE_GROUPS } from "@shared";
import { stashWelcomeCode } from "@/lib/welcomeCode";
import { colors, fonts, radius, space } from "@/theme";

/** "21:05" → "9:05 PM", as it was entered. */
const twelveHour = (tob: string) => {
  const t = from24h(tob);
  return t.period ? `${t.hour}:${t.minute} ${t.period}` : tob;
};

const GENDER = {
  male: "Male",
  female: "Female",
  both: "Third gender",
  "": "—",
} as const;
export default function Review() {
  const { draft, setDraft, acceptToken, resetDraft } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<RegisterResult | null>(null);
  const [copied, setCopied] = useState(false);

  const helperDigits = draft.helperId.replace(/\D/g, "");
  const helping = draft.helping;
  const helperReady =
    !helping || (helperDigits.length === 9 && draft.helperPin.length === 5);

  // On a phone that remembers a member, registering someone else is the usual case: pre-fill it.
  useEffect(() => {
    if (draft.helperId) return;
    rememberedId().then(
      (id) => id && setDraft({ helping: true, helperId: id }),
      () => undefined,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "Referred By" is entered (and pre-filled) on step 3, Sign-in. Only used when NOT registering
  // someone else — then the helper is the referrer.
  const referredDigits = publicIdDigits(draft.referredBy);

  async function create() {
    setBusy(true);
    setError(undefined);
    try {
      const r = await register({
        name: draft.name,
        middle_name: draft.middleName || undefined,
        gender: draft.gender as "male" | "female" | "both",
        dob: draft.dob,
        ...birthTimeFields(draft.tob, draft.tobUnknown),
        ...religionFields(draft.religion),
        pin: draft.pin,
        language: draft.language,
        email: draft.email || undefined,
        phone: draft.phone || undefined,
        birth_location: toStruct(draft.birth),
        present_location: toStruct(draft.present),
        ...(!helping && parsePublicId(referredDigits)
          ? { referred_by_public_id: referredDigits }
          : {}),
        ...(helping
          ? {
              assisted: true,
              helper_private_id: helperDigits,
              helper_pin: draft.helperPin,
            }
          : {}),
      });
      // Signing up for yourself goes straight in, where "Keep your key" shows the new Private ID
      // and asks for its last 3 digits (as the website does). The ID is handed over in memory
      // only. Without a token (an older website), the Private ID screen below is still shown.
      if (!r.assisted && r.token) {
        stashWelcomeCode(r.private_code);
        await acceptToken(r.token);
        resetDraft();
        return;
      }
      setResult(r);
    } catch (e) {
      setError((e as Error).message);
      if (helping) setDraft({ helperPin: "" });
    } finally {
      setBusy(false);
    }
  }

  if (result?.assisted) {
    const code = result.private_code;
    const again = (to: "/register" | "/welcome") => {
      resetDraft();
      router.replace(to);
    };
    return (
      <Screen
        footer={
          <View style={{ gap: space.sm }}>
            <Button
              title="Register another member"
              icon="person-add-outline"
              onPress={() => again("/register")}
            />
            <Button
              title="Done"
              variant="ghost"
              onPress={() => again("/welcome")}
            />
          </View>
        }
      >
        <Title>{draft.name.split(" ")[0]} is registered</Title>
        <Lead>
          Write this Private ID on paper and give it to them, with the PIN they
          chose. They sign in with both — Qumanity cannot send it to them again.
          You are recorded as their referrer.
        </Lead>
        <View style={styles.idCard}>
          <Text
            style={styles.id}
            selectable
            accessibilityLabel={`Private ID ${code.split("").join(" ")}`}
          >
            {code.slice(0, 3)} {code.slice(3, 6)} {code.slice(6)}
          </Text>
          <Button
            title={copied ? "Copied" : "Copy"}
            variant="ghost"
            onPress={async () => {
              await Clipboard.setStringAsync(code);
              setCopied(true);
            }}
          />
        </View>
      </Screen>
    );
  }

  if (result) {
    const code = result.private_code;
    return (
      <Screen
        footer={
          <Button
            title="I have saved my Private ID → Dashboard"
            onPress={async () => {
              if (result.token) await acceptToken(result.token);
              resetDraft();
            }}
          />
        }
      >
        <Title>Your Private ID</Title>
        <Lead>
          Write it down and keep it secret. You sign in with it and your PIN.
          Qumanity cannot send it to you again.
        </Lead>
        <View style={styles.idCard}>
          <Text
            style={styles.id}
            selectable
            accessibilityLabel={`Private ID ${code.split("").join(" ")}`}
          >
            {code.slice(0, 3)} {code.slice(3, 6)} {code.slice(6)}
          </Text>
          <Button
            title={copied ? "Copied" : "Copy"}
            variant="ghost"
            onPress={async () => {
              await Clipboard.setStringAsync(code);
              setCopied(true);
            }}
          />
        </View>
        <ErrorText>{error}</ErrorText>
        {result.zodiac && (
          <Text style={styles.meta}>
            Sun {result.zodiac.sun_sign} ({result.zodiac.sun_element}) · Moon{" "}
            {result.zodiac.moon_sign} · Ascendant {result.zodiac.ascendant_sign}
          </Text>
        )}
      </Screen>
    );
  }

  const path = (places: Place[]) => {
    // Every shown tier (no continent), the last one with its native name when there is one.
    const shown = places.filter((p) => p.label !== null && p.tier !== "continent");
    return shown.map((p, i) => (i === shown.length - 1 ? placeLabel(p) : p.name)).join(" › ");
  };
  const native = LANGUAGE_GROUPS.flatMap((g) => g.languages).find((l) => l.name === draft.language)?.native;
  const tongue = native && native !== draft.language ? `${native} · ${draft.language}` : draft.language;

  const cards: { title: string; step: "/register" | "/register/places" | "/register/signin"; rows: [string, string][] }[] = [
    {
      title: "You",
      step: "/register",
      rows: [
        ["Name", draft.name],
        ...(draft.middleName ? ([["Middle name", draft.middleName]] as [string, string][]) : []),
        ["Gender", GENDER[draft.gender]],
        ["Born", draft.tobUnknown ? `${draft.dob} (birth time not known)` : `${draft.dob} at ${twelveHour(draft.tob)}`],
      ],
    },
    {
      // 2026-11-08 (Phase 2): Birth Location and Present Location, which together with the
      // backend's own account_access_type() decide Global vs Public -- never fabricated tiers.
      title: "Places",
      step: "/register/places",
      rows: [
        ["Born in", path(draft.birth)],
        ["Live in", path(draft.present)],
      ],
    },
    {
      title: "Sign-in",
      step: "/register/signin",
      rows: [
        ["PIN", "•••••"],
        ...(draft.email ? ([["Email", draft.email]] as [string, string][]) : []),
        ...(draft.phone ? ([["Phone", draft.phone]] as [string, string][]) : []),
        ["Referred by", helping ? "You (registering them)" : referredDigits ? formatPublicId(referredDigits) : "Nobody"],
      ],
    },
    {
      title: "Language and path",
      step: "/register/places",
      rows: [
        ["Mother tongue", tongue],
        ["Spiritual path", draft.religion ? `${religionLabel(draft.religion)} (private)` : "Not answered"],
      ],
    },
  ];

  return (
    <Screen
      footer={
        <FlowFooter
          onBack={() => router.back()}
          onNext={create}
          nextTitle={helping ? "Create their account" : "Create my account"}
          busy={busy}
          disabled={!helperReady || (!helping && referredDigits.length > 0 && !parsePublicId(referredDigits))}
        />
      }
    >
      <FlowStepper at={4} />
      <FlowTitle title="Check and create" sub="Tap Edit to change anything." />

      {cards.map((c) => (
        <View key={c.title} style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardTitle}>{c.title}</Text>
            {/* dismissTo: back to that step's screen already in the stack, not a second copy. */}
            <Pressable onPress={() => router.dismissTo(c.step)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Edit ${c.title}`}>
              <Text style={styles.edit}>Edit</Text>
            </Pressable>
          </View>
          {c.rows.map(([k, v]) => (
            <View key={k} style={styles.rowKV}>
              <Text style={styles.k}>{k}</Text>
              <Text style={styles.v}>{v}</Text>
            </View>
          ))}
        </View>
      ))}

      <View style={styles.toggle}>
        <View style={{ flex: 1 }}>
          <Text style={styles.v}>I&apos;m registering someone else</Text>
          <Text style={styles.hint}>
            For a person without a smartphone. You become their referrer.
          </Text>
        </View>
        <Switch
          value={helping}
          onValueChange={(v) => setDraft({ helping: v, helperPin: "" })}
          trackColor={{ true: colors.gold, false: colors.line }}
          accessibilityLabel="I'm registering someone else"
        />
      </View>
      {helping && (
        <View style={styles.card}>
          <Field
            label="Your own Private ID"
            value={draft.helperId}
            onChangeText={(t) =>
              setDraft({ helperId: t.replace(/[^\d ]/g, "").slice(0, 11) })
            }
            keyboardType="number-pad"
            placeholder="123 456 789"
          />
          <Label>Your PIN — confirms it&apos;s you</Label>
          <CodeInput
            length={5}
            secure
            value={draft.helperPin}
            onChange={(v) => setDraft({ helperPin: v })}
            autoFocus={false}
            accessibilityLabel="Your PIN"
          />
          <Text style={styles.hint}>
            Only checked by the Qumanity website, never stored on this phone.
          </Text>
        </View>
      )}

      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // .qm-rv-card: the flow card, with its title and an Edit link on one line
  card: {
    backgroundColor: rf.panel,
    borderWidth: 1,
    borderColor: rf.line,
    borderRadius: 14,
    padding: space.lg,
    marginBottom: space.md,
  },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  cardTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 15.5 },
  edit: { color: colors.gold, fontFamily: fonts.medium, fontSize: 14 },
  rowKV: { paddingVertical: 4 },
  k: {
    color: colors.dim,
    fontFamily: fonts.medium,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  v: { color: colors.text, fontFamily: fonts.body, fontSize: 16 },
  hint: {
    color: colors.dim,
    fontFamily: fonts.body,
    fontSize: 13,
    marginTop: 2,
  },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    marginBottom: space.lg,
  },
  idCard: {
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    padding: space.xl,
    alignItems: "center",
    gap: space.lg,
    borderWidth: 1,
    borderColor: colors.gold,
  },
  id: {
    color: colors.gold,
    fontFamily: fonts.displayBold,
    fontSize: 34,
    letterSpacing: 3,
  },
  meta: {
    color: colors.dim,
    fontFamily: fonts.body,
    marginTop: space.lg,
    textAlign: "center",
  },
});
