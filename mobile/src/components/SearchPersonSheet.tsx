/**
 * The person a search found (website static/js/search.js profile sheet): avatar, name, Public ID,
 * gender / age group / place, which circle they're in, and two actions.
 *
 * - Message: already sharing a group (`can_open_chat`) opens the private chat at once
 *   (POST /api/people/open-chat); otherwise one message request they can accept or decline
 *   (POST /api/people/message).
 * - Add to Family: an invitation into one of the member's own Family groups
 *   (POST /api/people/invite). With no Family group yet it first makes "My Family", the website's
 *   way: create it as a custom group, then move it to Family (/api/people/groups/create + /move).
 *
 * A hidden member shows as "Private member" and never by the name the website masked.
 */

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Q from '@/api/qumanity';
import { colors, fonts, radius, space } from '@/theme';
import { Avatar } from './Avatar';
import { BottomSheet } from './BottomSheet';
import { PRIVATE_MEMBER, personName, publicIdLine, staffChainLine } from './search.logic';
import { Button, Chip, ErrorText } from './ui';

const GENDER: Record<string, string> = { male: 'Male', female: 'Female', both: 'Third gender' };
const MY_FAMILY = 'My Family';

type Panel = 'none' | 'message' | 'family';

export function SearchPersonSheet({ person, onClose }: { person: Q.SearchPerson | null; onClose: () => void }) {
  const [panel, setPanel] = useState<Panel>('none');
  const [text, setText] = useState('');
  const [families, setFamilies] = useState<Q.PersonalGroup[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();

  // A new person: start clean.
  useEffect(() => {
    setPanel('none');
    setText('');
    setFamilies(null);
    setBusy(false);
    setStatus(undefined);
    setError(undefined);
  }, [person?.user_id]);

  if (!person) return <BottomSheet visible={false} onClose={onClose}>{null}</BottomSheet>;
  const p = person;
  const name = personName(p);
  const facts = [GENDER[p.gender] ?? p.gender, p.age_group, p.location ?? p.place].filter(Boolean).join(' · ');
  const chain = staffChainLine(p.chain);
  const idLine = publicIdLine(p.public_id);

  async function act(fn: () => Promise<void>) {
    setError(undefined);
    setStatus(undefined);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  /** Opening a panel clears the last action's message, so "Invitation sent" doesn't sit under the message box. */
  const show = (next: Panel) => {
    setStatus(undefined);
    setError(undefined);
    setPanel(next);
  };

  const message = () =>
    p.can_open_chat
      ? act(async () => {
          const { chat_id } = await Q.openChatWith(p.user_id);
          onClose();
          router.push({ pathname: '/chat/[kind]/[id]', params: { kind: 'private', id: String(chat_id) } });
        })
      : show('message');

  const sendRequest = () =>
    act(async () => {
      await Q.messageRequest(p.user_id, text.trim());
      setPanel('none');
      setText('');
      setStatus('Sent. You can chat once they accept.');
    });

  const openFamily = () => {
    show('family');
    if (families) return;
    act(async () => {
      const groups = await Q.personalGroups();
      setFamilies(groups.family?.owned ?? []);
    });
  };

  const invite = (groupId: number, groupName: string) =>
    act(async () => {
      await Q.invite(groupId, p.user_id);
      setPanel('none');
      setStatus(`Invitation sent to join ${groupName}.`);
    });

  const createAndInvite = () =>
    act(async () => {
      const { id } = await Q.createGroup('custom', MY_FAMILY);
      await Q.moveGroup(id, 'family');
      setFamilies([{ id, category: 'family', name: MY_FAMILY, members: 1, mine: true, business_name: null, business_sector: null, business_services: null }]);
      await Q.invite(id, p.user_id);
      setPanel('none');
      setStatus(`Invitation sent to join ${MY_FAMILY}.`);
    });

  return (
    <BottomSheet visible onClose={onClose} style={styles.sheet}>
      <View style={styles.head}>
        <Avatar user={p.hidden ? { name: '?', gender: p.gender } : p} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.name, p.hidden && styles.private]} numberOfLines={2}>
            {p.you ? `${name} (you)` : name}
          </Text>
          {idLine && <Text style={styles.meta}>{idLine}</Text>}
        </View>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
          <Ionicons name="close" size={22} color={colors.dim} />
        </Pressable>
      </View>

      {!!facts && <Text style={styles.facts}>{facts}</Text>}
      {p.circle_label && <Text style={styles.circle}>In your {p.circle_label} circle</Text>}
      {p.hidden && <Text style={styles.note}>This member keeps their name private. Their Family can see it.</Text>}
      {chain && <Text style={styles.note}>{chain}</Text>}

      {p.you ? (
        <Text style={styles.note}>This is you.</Text>
      ) : (
        <View style={styles.actions}>
          <Button title="Message" icon={p.can_open_chat ? 'chatbubbles' : 'mail'} onPress={message} disabled={busy} style={{ flex: 1 }} />
          <Button title="Add to Family" icon="people" variant="ghost" onPress={openFamily} disabled={busy} style={{ flex: 1 }} />
        </View>
      )}

      {panel === 'message' && (
        <View style={styles.panel}>
          <Text style={styles.label}>One message to {name}. They can accept or decline it.</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            maxLength={500}
            style={styles.input}
            placeholderTextColor={colors.faint}
            placeholder="Your message"
            accessibilityLabel={`Message to ${name === PRIVATE_MEMBER ? 'this member' : name}`}
          />
          <Button title="Send request" onPress={sendRequest} disabled={busy || !text.trim()} busy={busy} />
        </View>
      )}

      {panel === 'family' && (
        <View style={styles.panel}>
          {!families ? (
            <ActivityIndicator color={colors.gold} />
          ) : families.length === 0 ? (
            <>
              <Text style={styles.label}>You have no Family group yet. Make one called “{MY_FAMILY}” and invite {name}?</Text>
              <Button title="Create and invite" onPress={createAndInvite} disabled={busy} busy={busy} />
            </>
          ) : (
            <>
              <Text style={styles.label}>Invite {name} to:</Text>
              <View style={styles.chips}>
                {families.map((g) => (
                  <Chip key={g.id} label={`${g.name} · ${g.members === 1 ? '1 member' : `${g.members} members`}`} onPress={() => !busy && invite(g.id, g.name)} />
                ))}
              </View>
            </>
          )}
        </View>
      )}

      {status && <Text style={styles.ok} accessibilityLiveRegion="polite">{status}</Text>}
      <ErrorText>{error}</ErrorText>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { color: colors.text, fontFamily: fonts.bold, fontSize: 18 },
  private: { fontStyle: 'italic', color: colors.dim },
  meta: { color: colors.dim, fontFamily: fonts.body, fontSize: 13, marginTop: 2 },
  facts: { color: colors.text, fontFamily: fonts.body, fontSize: 14 },
  circle: { color: colors.gold, fontFamily: fonts.medium, fontSize: 13 },
  note: { color: colors.dim, fontFamily: fonts.body, fontSize: 13 },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  panel: { gap: space.sm, marginTop: space.sm },
  label: { color: colors.text, fontFamily: fonts.body, fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  input: {
    minHeight: 80,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
    padding: space.md,
    color: colors.text,
    fontFamily: fonts.body,
    textAlignVertical: 'top',
  },
  ok: { color: colors.earth, fontFamily: fonts.medium, marginTop: space.xs },
});
