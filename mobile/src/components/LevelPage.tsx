/**
 * A timeline page with level tabs (Public: Village → Zone, Global: Country →
 * Earth). Compact by design so the board gets the screen: slim level tabs,
 * one place card (name, members, Qoins, Groups / Q-Punch / Stats), then the
 * Collective Board.
 */

import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Q from '@/api/qumanity';
import { useApp } from '@/state/app';
import { chrome, colors, fonts, radius, space, tint } from '@/theme';
import { reportSeen } from '@/lib/checklist';
import { BoardView } from './Board';
import { seenTasksForBoard } from './checklist.logic';
import { ContactAgentSheet } from './ContactAgentSheet';
import { ElectionSentimentCard } from './ElectionSentimentCard';
import { GroupsSheet } from './GroupsSheet';
import { PerceptionCard } from './PerceptionCard';
import { QPunchSheet } from './QPunchSheet';
import { CosmicBackground } from './CosmicBackground';

const LABEL: Record<Q.BoardLevel, string> = {
  village: 'Village',
  tehsil: 'Tehsil',
  district: 'District',
  state: 'State',
  zone: 'Zone',
  country: 'Country',
  continent: 'Continent',
  earth: 'Earth',
};

/** Id of the person's group at a level ("EARTH" for Earth, as on the website). */
export function placeIdAt(struct: Q.LocationStruct, level: Q.BoardLevel): string | null {
  if (level === 'earth') return 'EARTH';
  return (struct[level]?.id as string | undefined) ?? null;
}

export function LevelPage({ accent, levels }: { title?: string; note?: string; accent: string; levels: Q.BoardLevel[] }) {
  const { me } = useApp();
  const struct = me?.present_location_struct ?? {};
  // Tiers a country does not have are missing from the location (e.g. Nepal has no zone).
  const available = useMemo(() => levels.filter((l) => placeIdAt(struct, l)), [levels, struct]);
  const [level, setLevel] = useState<Q.BoardLevel>(available[0] ?? levels[0]);
  const [wallet, setWallet] = useState<number | null>(null);
  const [members, setMembers] = useState<number | string | null>(null);
  const [karma, setKarma] = useState<number | null>(null);
  // Only the paid-posting Composer needs a currency value (post prices are paid in Qoins, shown with their rupee reference);
  // the group wallet itself never shows currency, only members + Qoins (docs/qoins_wallet_system.md).
  const [currency, setCurrency] = useState('₹');
  const [council, setCouncil] = useState(false);
  const [groups, setGroups] = useState(false);
  const [contactAgent, setContactAgent] = useState(false);
  const placeId = placeIdAt(struct, level);
  const placeName = level === 'earth' ? 'Earth' : ((struct[level]?.name as string | undefined) ?? LABEL[level]);

  useEffect(() => {
    Q.qoinsConfig().then((c) => setCurrency(c.symbol), () => undefined);
  }, []);

  useEffect(() => {
    setWallet(null);
    setMembers(null);
    setKarma(null);
    if (!placeId) return;
    Q.collectiveKarma(level, placeId).then((k) => setKarma(k.points), () => undefined);
    // The public figure for everyone: how many Qoins the place holds (never its rupee value).
    Q.groupWallet(level, placeId).then((w) => setWallet(w.qoin_count ?? null), () => undefined);
    Q.placeStats(level, placeId).then((s) => setMembers(s.total_humans ?? null), () => undefined);
  }, [level, placeId]);

  return (
    <View style={styles.page}>
      <CosmicBackground />
      {/* The website's level tabs (.qm-location-tabs-row, 2026-12-07 U3): a rounded #2A3441 bar,
          the active tab filled with the saffron → gold gradient, the same on every timeline. The
          band's bottom hairline separates the tabs from the place card and board below. */}
      <View style={styles.tabsBand}>
        <View style={styles.strip}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stripInner}>
            {available.map((l) => {
              const on = l === level;
              return (
                <Pressable
                  key={l}
                  onPress={() => setLevel(l)}
                  style={({ pressed }) => [styles.tab, on && styles.tabOn, pressed && !on && styles.tabPressed]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                >
                  {on ? (
                    <LinearGradient colors={chrome.activeGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tabFill} />
                  ) : null}
                  <Text style={[styles.tabText, on && styles.tabTextOn]}>{LABEL[l]}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      <View style={styles.placeCard}>
        <View style={styles.placeTop}>
          <View style={[styles.placeIcon, { backgroundColor: tint(accent) }]}>
            <Ionicons name={level === 'earth' ? 'earth' : level === 'village' ? 'home' : 'location'} size={17} color={accent} />
          </View>
          {/* The name gets the card's full width (up to two lines): beside the three stats it was squeezed
              to a few letters on a phone with larger text ("Roh / ini …"), so the stats have their own row. */}
          <View style={{ flex: 1 }}>
            <Text style={styles.placeName} numberOfLines={2}>
              {placeName}
            </Text>
            <Text style={styles.placeLevel} numberOfLines={1}>
              {LABEL[level]} group
            </Text>
            {placeId && level !== 'earth' ? <PlaceId id={placeId} /> : null}
          </View>
        </View>
        <View style={styles.stats}>
          <Stat icon="people" value={members} label="members" />
          <Stat qoin value={wallet} label="Qoins" />
          <Stat icon="ribbon" value={karma} label="Karma" />
        </View>
        {/* Contact Agent (2026-11-25) is village-only -- Cases are village-scoped
            (case_core.qumanity_cases.location_level), so it only ever competes for this row's
            space at the one level where it applies. Wraps to a second row of 2 rather than
            squeezing 4 equally-flexed buttons into one -- "Local Areas" already needed
            adjustsFontSizeToFit/minimumFontScale at 3 items. */}
        <View style={[styles.actions, level === 'village' && styles.actionsWrap]}>
          {/* Website naming (2026-11-16): a village has Local Areas inside it; every level above has Sub-Groups. */}
          <Action icon="apps" label={level === 'village' ? 'Local Areas' : 'Sub-Groups'} onPress={() => setGroups(true)} wide={level === 'village'} />
          <Action icon="shield-checkmark" label="Q-Punch" onPress={() => setCouncil(true)} wide={level === 'village'} />
          {level === 'village' && (
            <Action icon="briefcase" label="Contact Agent" onPress={() => setContactAgent(true)} wide />
          )}
          <Action
            icon="stats-chart"
            label="Stats"
            onPress={() => placeId && router.push({ pathname: '/place/[level]/[id]', params: { level, id: placeId, name: placeName } })}
            wide={level === 'village'}
          />
        </View>
      </View>

      {(level === 'country' || level === 'state') && placeId ? <ElectionSentimentCard level={level} id={placeId} /> : null}
      {(level === 'country' || level === 'zone') && placeId ? <PerceptionCard kind={level} id={placeId} name={placeName} /> : null}

      <View style={styles.boardWrap}>
        {/* Getting started: seeing the member's own first Public board (village, or tehsil etc.
            when their location ends above a village; for a Global Account, the country board)
            and any Global board ticks "public" / "global". reportSeen sends each at most once
            per app run, and its reply is the updated checklist, so the task ticks at once. */}
        <BoardView
          level={level}
          currency={currency}
          onLoaded={(l) =>
            seenTasksForBoard(l, !!me?.is_global_account, l === available[0] && Q.PUBLIC_LEVELS.includes(l)).forEach((t) => reportSeen(t))
          }
        />
      </View>

      <QPunchSheet level={level} visible={council} onClose={() => setCouncil(false)} />
      <Modal visible={groups} animationType="slide" onRequestClose={() => setGroups(false)}>
        {/* Its own provider: a Modal is a separate window, so without it the screen didn't know where
            the status bar is — its title and "← Board" sat under the iPhone's clock and icons. */}
        <SafeAreaProvider>
          <GroupsSheet level={level} struct={struct} onClose={() => setGroups(false)} />
        </SafeAreaProvider>
      </Modal>
      <Modal visible={contactAgent} animationType="slide" onRequestClose={() => setContactAgent(false)}>
        <SafeAreaProvider>
          <ContactAgentSheet onClose={() => setContactAgent(false)} />
        </SafeAreaProvider>
      </Modal>
    </View>
  );
}

function Stat({ icon, qoin, value, label }: { icon?: React.ComponentProps<typeof Ionicons>['name']; qoin?: boolean; value: number | string | null | undefined; label: string }) {
  return (
    <View style={styles.stat} accessibilityLabel={`${value ?? 'loading'} ${label}`}>
      <View style={styles.statTop}>
        {qoin ? <Text style={styles.qoin}>💠</Text> : <Ionicons name={icon!} size={13} color={colors.dim} />}
        <Text style={styles.statValue}>{value == null ? '…' : typeof value === 'number' ? value.toLocaleString() : value}</Text>
      </View>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/** The place's Location ID (e.g. CS.DL.3.4.1A), muted, with one-tap copy to share or search. */
function PlaceId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <Pressable
      onPress={() => Clipboard.setStringAsync(id).then(() => setCopied(true), () => undefined)}
      style={styles.idRow}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={copied ? 'Location ID copied' : `Copy location ID ${id}`}
    >
      <Text style={styles.placeId} numberOfLines={1} selectable>
        {id}
      </Text>
      <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={12} color={copied ? colors.earth : colors.faint} />
    </Pressable>
  );
}

function Action({ icon, label, onPress, wide }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void; wide?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.action, wide && styles.actionWide, pressed && { backgroundColor: colors.line }]} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={15} color={colors.gold} />
      {/* One line, shrinking to fit when the phone's text size is large ("Local Areas" overflowed its button). */}
      <Text style={styles.actionText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.ink },
  tabsBand: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  // .qm-location-tabs-row: #2A3441, 12 radius, 5 padding, 4 gap, shadow 0 4px 14px rgba(10,25,41,.25)
  strip: {
    backgroundColor: chrome.strip,
    borderRadius: 12,
    padding: 5,
    shadowColor: '#0a1929',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 7,
    elevation: 4,
  },
  stripInner: { gap: 4 },
  // .qm-panel-tab inside it: 11 x 10 padding, 8 radius, white 68% text at 600 (0.82rem)
  tab: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center' },
  tabPressed: { backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  // .is-active: shadow 0 3px 10px rgba(255,153,51,.35)
  tabOn: { shadowColor: colors.saffron, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 5 },
  tabFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 8 },
  tabText: { color: chrome.stripText, fontFamily: fonts.medium, fontSize: 13 },
  tabTextOn: { color: colors.onAccent, fontFamily: fonts.bold },
  placeCard: {
    marginHorizontal: space.lg,
    marginTop: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.panel,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    gap: space.sm,
  },
  placeTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  placeIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  placeName: { color: colors.text, fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 18 },
  placeLevel: { color: colors.faint, fontFamily: fonts.body, fontSize: 11.5, marginTop: 1 },
  idRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2, alignSelf: 'flex-start' },
  placeId: { color: colors.faint, fontFamily: fonts.medium, fontSize: 10.5, letterSpacing: 0.3 },
  stats: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 2 },
  stat: { alignItems: 'center', minWidth: 52 },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  qoin: { fontSize: 11 },
  statValue: { color: colors.text, fontFamily: fonts.bold, fontSize: 14 },
  statLabel: { color: colors.faint, fontFamily: fonts.body, fontSize: 10.5 },
  actions: { flexDirection: 'row', gap: 6 },
  // Village level has a 4th action (Contact Agent) -- wraps to 2 rows of 2 rather than squeezing
  // 4 equally-flexed buttons into the same single row 3 already needed adjustsFontSizeToFit for.
  actionsWrap: { flexWrap: 'wrap', rowGap: 6 },
  actionWide: { flex: 0, width: '48%' },
  action: {
    flex: 1,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.panelRaised,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
  },
  actionText: { flexShrink: 1, color: colors.text, fontFamily: fonts.medium, fontSize: 12.5 },
  boardWrap: { flex: 1, paddingHorizontal: space.lg, paddingTop: space.sm },
});
