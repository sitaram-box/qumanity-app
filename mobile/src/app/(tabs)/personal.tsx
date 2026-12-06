/**
 * Personal timeline (2026-09-28 restructure): Private / Family / Friends / Business, each opening
 * its own list screen — no chat is ever shown inline here. A single "+" (bottom-right) creates a
 * new group. Private Groups are the 1:1 chats opened by an accepted message request (not a
 * personal_groups category) — see app/private-groups.tsx.
 */

import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Q from '@/api/qumanity';
import { Chip, ErrorText, Label, Screen, TabHeading } from '@/components/ui';
import { colors, fonts, radius, space, timelineColors, tint } from '@/theme';
import { BUCKETS, countFor } from '@/lib/groupBuckets';

export default function PersonalTimeline() {
  const [groups, setGroups] = useState<Q.PersonalGroups | null>(null);
  const [privateCount, setPrivateCount] = useState<number | null>(null);
  const [requests, setRequests] = useState<Q.InboxItem[]>([]);
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    try {
      const [g, r, pc] = await Promise.all([Q.personalGroups(), Q.inbox(), Q.privateChats()]);
      setGroups(g);
      setRequests(r.requests);
      setPrivateCount(pc.chats.length);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function answer(r: Q.InboxItem, decision: 'accept' | 'decline' | 'waiting') {
    try {
      await Q.decide(r.id, decision);
      await load();
      if (decision === 'accept' && r.kind === 'message') router.push('/private-groups');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Screen>
      <TabHeading title="Personal" note="Your own groups and chats" accent={timelineColors.personal} />

      {requests.length > 0 && (
        <View style={styles.section}>
          <Label>Requests</Label>
          {requests.map((r) => (
            <View key={r.id} style={styles.card}>
              <Text style={styles.cardTitle}>
                {r.from_name}{' '}
                {r.kind === 'group'
                  ? `invites you to “${r.group_name}”`
                  : r.kind === 'rejoin'
                    ? `wants back into “${r.chat_name}”`
                    : 'sent you a message'}
              </Text>
              {r.first_message && <Text style={styles.msg}>“{r.first_message}”</Text>}
              {r.status === 'waiting' && <Text style={styles.meta}>On waiting</Text>}
              <View style={styles.actions}>
                <Chip label="Accept" onPress={() => answer(r, 'accept')} />
                <Chip label="Decline" onPress={() => answer(r, 'decline')} />
                {r.status !== 'waiting' && <Chip label="Waiting" onPress={() => answer(r, 'waiting')} />}
              </View>
            </View>
          ))}
        </View>
      )}

      <Pressable style={styles.treeBtn} accessibilityRole="button" accessibilityLabel="Open Family Tree" onPress={() => router.push('/family-tree')}>
        <Ionicons name="git-network" size={20} color={timelineColors.personal} />
        <View style={{ flex: 1 }}>
          <Text style={styles.tileTitle}>Family Tree</Text>
          <Text style={styles.treeSub}>Your family units, members and invitations</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      </Pressable>

      <View style={styles.grid}>
        <Pressable style={[styles.tile, { borderColor: timelineColors.private }]} accessibilityRole="button" onPress={() => router.push('/private-groups')}>
          <View style={[styles.tileIcon, { backgroundColor: tint(timelineColors.private) }]}>
            <Ionicons name="lock-closed" size={19} color={timelineColors.private} />
          </View>
          <Text style={styles.tileTitle}>Self</Text>
          <Text style={styles.tileCount}>{privateCount ?? '…'}</Text>
        </Pressable>
        {BUCKETS.map((b) => (
          <Pressable
            key={b.key}
            style={[styles.tile, { borderColor: b.color }]}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/groups/[category]', params: { category: b.key } })}
          >
            <View style={[styles.tileIcon, { backgroundColor: tint(b.color) }]}>
              <Ionicons name={b.icon} size={19} color={b.color} />
            </View>
            <Text style={styles.tileTitle}>{b.title}</Text>
            <Text style={styles.tileCount}>{groups ? countFor(groups, b.key) : '…'}</Text>
          </Pressable>
        ))}
      </View>

      {/* Find & connect: the universal search (places and people), same as the Home header's. */}
      <Pressable style={styles.findBtn} accessibilityRole="button" accessibilityLabel="Find and connect" onPress={() => router.push('/search')}>
        <Ionicons name="search" size={20} color={timelineColors.personal} />
        <View style={{ flex: 1 }}>
          <Text style={styles.tileTitle}>Find & connect</Text>
          <Text style={styles.treeSub}>Search people by name (in your circles) or Public ID, and places</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.faint} />
      </Pressable>
      <ErrorText>{error}</ErrorText>

      <Pressable style={styles.fab} accessibilityRole="button" accessibilityLabel="Create new group" onPress={() => router.push('/groups/create')}>
        <Ionicons name="add" size={26} color={colors.onAccent} />
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.lg },
  card: { backgroundColor: colors.panel, borderRadius: radius.lg, padding: space.md, marginBottom: space.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  cardTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 14 },
  msg: { color: colors.text, fontFamily: fonts.body, marginTop: 4 },
  meta: { color: colors.faint, fontFamily: fonts.body, fontSize: 12, marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xs },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 3,
    padding: space.md,
    minHeight: 84,
    justifyContent: 'space-between',
  },
  tileIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  findBtn: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: 14, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, marginTop: space.lg },
  treeBtn: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: 14, backgroundColor: colors.panel, borderWidth: 1, borderColor: timelineColors.personal, marginBottom: space.md },
  treeSub: { color: colors.dim, fontFamily: fonts.body, fontSize: 12, marginTop: 2 },
  tileTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 14, marginTop: space.sm },
  tileCount: { color: colors.faint, fontFamily: fonts.body, fontSize: 11.5, marginTop: 1 },
  fab: {
    position: 'absolute',
    right: space.lg,
    bottom: space.lg,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
