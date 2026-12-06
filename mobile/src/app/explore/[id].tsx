/**
 * Explore: any place's Collective Board, read-only (website /explore/<Location ID> +
 * static/js/explore.js, GET /api/explore/<id>, 2026-12-04). Opened from a place in search.
 *
 * - The breadcrumb (Earth › … › this place) and the Public / Global level strip: each opens that
 *   level here.
 * - Official notices, then the board: open for voting first, a toggle to the frozen and elevated
 *   posts (best score first). Tapping a post opens it in full with its comments.
 * - The place's statistics: the same "<5" rule and chart helpers as the stats screen
 *   (components/statsCharts.logic.ts), with "All charts" opening that screen for the sun signs.
 * - No vote, comment, post, edit or delete controls at all. A resident gets "Go to my board",
 *   which opens their own Public or Global tab where posting and voting live.
 * - 503 (the place index is building after a deploy) is retried by itself; 404 says the place is
 *   gone.
 */

import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import * as Q from '@/api/qumanity';
import { Avatar } from '@/components/Avatar';
import { ExplorePostSheet } from '@/components/ExplorePostSheet';
import {
  ago,
  countText,
  exploreProblem,
  levelStrip,
  membersLine,
  myBoardTab,
  plural,
  postBadge,
  postHeading,
  residentLine,
  scoreLine,
  splitPosts,
  statusLine,
  type ExploreProblem,
  type ExploreTab,
} from '@/components/explore.logic';
import { ELEMENT_COLORS, ELEMENT_ORDER, GENDER_COLORS, GENDER_LABELS, GENDER_ORDER, isSuppressed, pctLabel, sliceFraction, type Count } from '@/components/statsCharts.logic';
import { Button, Label } from '@/components/ui';
import { colors, fonts, radius, space, tint } from '@/theme';
import { CosmicBackground } from '@/components/CosmicBackground';

export default function ExploreScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const [data, setData] = useState<Q.Explore | null>(null);
  const [problem, setProblem] = useState<ExploreProblem | null>(null);
  const [tab, setTab] = useState<ExploreTab | null>(null);
  const [frozen, setFrozen] = useState(false);
  const [post, setPost] = useState<Q.ExplorePost | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
    try {
      const d = await Q.explore(id);
      setData(d);
      setProblem(null);
      setTab((t) => t ?? d.tab);
    } catch (e) {
      const p = exploreProblem(e instanceof ApiError ? e.status : 0, (e as Error).message);
      setProblem(p);
      if (p.retryMs) retry.current = setTimeout(load, p.retryMs);
    }
  }, [id]);

  useEffect(() => {
    load();
    return () => {
      if (retry.current) clearTimeout(retry.current);
    };
  }, [load]);

  const open = (crumb: Q.ExploreCrumb) => router.push({ pathname: '/explore/[id]', params: { id: crumb.id, name: crumb.name } });

  const place = data?.place;
  const title = place?.name ?? name ?? id;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <CosmicBackground />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.headSub} numberOfLines={1}>
            {place ? `${place.label} · Location ID ${place.id}` : 'Explore'}
          </Text>
        </View>
        <View style={styles.readPill}>
          <Ionicons name="eye-outline" size={12} color={colors.dim} />
          <Text style={styles.readPillText}>Read only</Text>
        </View>
      </View>

      {!data ? (
        <View style={styles.center}>
          {!problem || problem.kind === 'warming_up' ? <ActivityIndicator color={colors.gold} /> : <Ionicons name="map-outline" size={28} color={colors.faint} />}
          {problem && (
            <Text style={styles.centerText} accessibilityLiveRegion="polite">
              {problem.message}
            </Text>
          )}
          {problem?.kind === 'not_found' && <Button title="Back" variant="ghost" onPress={() => router.back()} />}
          {problem?.kind === 'failed' && <Button title="Try again" variant="ghost" onPress={load} />}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.gold}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
            />
          }
        >
          {/* A refresh that failed keeps the board on screen and says why. */}
          {problem && <Text style={styles.problem}>{problem.message}</Text>}

          <Crumbs crumbs={data.breadcrumb} currentId={data.place.id} onOpen={open} />

          <View style={styles.card}>
            {data.board && (
              <View style={styles.counts}>
                <Text style={styles.count}>👥 {membersLine(data.board.members)}</Text>
                <Text style={styles.count}>🔷 {countText(data.board.qoins)} Qoins</Text>
              </View>
            )}
            <Text style={styles.banner}>{residentLine(data.resident, data.place)}</Text>
            {data.resident && (
              <Button title="Go to my board" icon="arrow-forward" size="sm" onPress={() => router.navigate(myBoardTab(data.place.level))} style={{ alignSelf: 'flex-start' }} />
            )}
          </View>

          <Levels crumbs={data.breadcrumb} place={data.place} tab={tab ?? data.tab} onTab={setTab} onOpen={open} />

          {data.notices.map((n) => (
            <View key={n.id} style={styles.notice}>
              <Text style={styles.noticeTag}>📣 Official notice · {ago(n.at)}</Text>
              {!!n.title && <Text style={styles.noticeTitle}>{n.title}</Text>}
              <Text style={styles.noticeBody}>{n.body}</Text>
            </View>
          ))}

          <BoardSection board={data.board} frozen={frozen} onToggle={() => setFrozen((f) => !f)} onOpen={setPost} />

          <StatsPanel stats={data.stats} place={data.place} />
        </ScrollView>
      )}

      <ExplorePostSheet post={post} placeName={title} onClose={() => setPost(null)} />
    </SafeAreaView>
  );
}

/** Earth › Asia › India › … › this place. Each crumb but the last opens that level. */
function Crumbs({ crumbs, currentId, onOpen }: { crumbs: Q.ExploreCrumb[]; currentId: string; onOpen: (c: Q.ExploreCrumb) => void }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.crumbScroll}
      contentContainerStyle={styles.crumbs}
      onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
    >
      {crumbs.map((c, i) => {
        const current = c.id === currentId;
        return (
          <View key={c.id} style={styles.crumbItem}>
            {i > 0 && <Text style={styles.crumbSep}>›</Text>}
            {current ? (
              <Text style={[styles.crumb, styles.crumbNow]} accessibilityRole="text" accessibilityState={{ selected: true }}>
                {c.name}
              </Text>
            ) : (
              <Pressable onPress={() => onOpen(c)} accessibilityRole="link" accessibilityLabel={`${c.label} ${c.name}`} hitSlop={6}>
                <Text style={styles.crumb}>{c.name}</Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

/** Public (Zone → Village) / Global (Country → Earth): this place's chain on that side. */
function Levels({
  crumbs,
  place,
  tab,
  onTab,
  onOpen,
}: {
  crumbs: Q.ExploreCrumb[];
  place: Q.Explore['place'];
  tab: ExploreTab;
  onTab: (t: ExploreTab) => void;
  onOpen: (c: Q.ExploreCrumb) => void;
}) {
  const shown = levelStrip(crumbs, tab);
  return (
    <View style={styles.levels}>
      <View style={styles.tabs}>
        {(['public', 'global'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => onTab(t)}
            style={[styles.tab, t === tab && styles.tabOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: t === tab }}
          >
            <Text style={[styles.tabText, t === tab && styles.tabTextOn]}>{t === 'public' ? 'Public' : 'Global'}</Text>
          </Pressable>
        ))}
      </View>
      {shown.length === 0 ? (
        <Text style={styles.note}>
          Public levels (Zone down to Village) sit inside a {place.label}. Search for a state, district or village to open one.
        </Text>
      ) : (
        <View style={styles.chips}>
          {shown.map((c) => {
            const current = c.id === place.id;
            return (
              <Pressable
                key={c.id}
                disabled={current}
                onPress={() => onOpen(c)}
                style={[styles.levelChip, current && styles.levelChipNow]}
                accessibilityRole="button"
                accessibilityState={{ selected: current }}
              >
                <Text style={styles.levelLabel}>{c.label}</Text>
                <Text style={[styles.levelName, current && { color: colors.onAccent }]} numberOfLines={1}>
                  {c.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

function BoardSection({ board, frozen, onToggle, onOpen }: { board: Q.ExploreBoard | null; frozen: boolean; onToggle: () => void; onOpen: (p: Q.ExplorePost) => void }) {
  if (!board) return <Text style={styles.note}>This place has no Collective Board.</Text>;
  const { live, done } = splitPosts(board.posts);
  const list = frozen ? done : live;
  return (
    <View style={{ marginTop: space.md }}>
      <View style={styles.boardHead}>
        <Text style={styles.boardTitle} numberOfLines={1}>
          {board.group} · Collective Board
        </Text>
      </View>
      <View style={styles.ruleRow}>
        <View style={[styles.liveDot, { backgroundColor: frozen ? colors.water : colors.earth }]} />
        <Text style={styles.rule}>{frozen ? 'Frozen & elevated · best scores first' : `Open for voting · ${plural(live.length, 'post')}`}</Text>
        <Pressable
          onPress={onToggle}
          style={[styles.toggle, frozen && { backgroundColor: colors.water, borderColor: colors.water }]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={frozen ? 'Back to open posts' : 'Show frozen posts'}
        >
          <Text style={[styles.toggleText, frozen && { color: colors.onAccent }]}>{frozen ? '← Open' : `❄ Frozen (${done.length})`}</Text>
        </Pressable>
      </View>
      {list.length === 0 && (
        <View style={styles.emptyBox}>
          <Ionicons name={frozen ? 'snow-outline' : 'chatbubbles-outline'} size={26} color={colors.faint} />
          <Text style={styles.empty}>{frozen ? 'No closed posts yet.' : 'Nothing is open for voting here right now.'}</Text>
        </View>
      )}
      {list.map((p) => (
        <PostCard key={p.id} post={p} onPress={() => onOpen(p)} />
      ))}
    </View>
  );
}

function PostCard({ post: p, onPress }: { post: Q.ExplorePost; onPress: () => void }) {
  const badge = postBadge(p);
  const scoreColor = p.score > 0 ? colors.earth : p.score < 0 ? colors.danger : colors.dim;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityHint="Opens the full post" style={({ pressed }) => [styles.post, pressed && { backgroundColor: colors.panelRaised }]}>
      <View style={styles.postHead}>
        <Avatar user={p.author_private ? { name: '?' } : { name: p.author, gender: p.author_gender, profile_picture_url: p.author_profile_picture_url }} size={30} />
        <Text style={[styles.author, p.author_private && styles.private]} numberOfLines={1}>
          {p.author}
        </Text>
        <Text style={styles.time}>{ago(p.created_at)}</Text>
      </View>
      {badge && <Text style={styles.badge}>{badge}</Text>}
      <Text style={styles.heading} numberOfLines={3}>
        {postHeading(p)}
      </Text>
      <View style={styles.statusRow}>
        {p.post_kind === 'council_update' ? (
          <Text style={styles.status}>
            👍 {p.reactions?.agree ?? 0} 👎 {p.reactions?.disagree ?? 0}
          </Text>
        ) : (
          <>
            <Text style={styles.status} numberOfLines={1}>
              {statusLine(p)}
            </Text>
            <View style={[styles.scoreBadge, { backgroundColor: tint(scoreColor) }]}>
              <Text style={[styles.score, { color: scoreColor }]} accessibilityLabel={scoreLine(p)}>
                {p.score > 0 ? `+${p.score}` : p.score}
              </Text>
            </View>
          </>
        )}
        {p.comments.length > 0 && (
          <Text style={styles.status}>
            {' '}
            · 💬 {p.comments.length}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

/** One bar: label, share of everyone here, percentage ("<5" stays "<5"). */
function BarRow({ label, value, total, color }: { label: string; value: Count | undefined; total: Count; color: string }) {
  const pct = pctLabel(value, total);
  return (
    <View style={styles.barRow} accessibilityLabel={`${label}: ${pct}`}>
      <Text style={styles.barLabel}>{label}</Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.min(100, sliceFraction(value, total) * 100)}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.barValue}>{pct}</Text>
    </View>
  );
}

function StatsPanel({ stats, place }: { stats: Q.ExploreStats; place: Q.Explore['place'] }) {
  const total = stats.total_humans;
  const hidden = !total || isSuppressed(total);
  return (
    <View style={[styles.card, { marginTop: space.lg }]}>
      <Label>Statistics</Label>
      <Text style={styles.big}>{countText(total)}</Text>
      <Text style={styles.note}>members live here</Text>
      {hidden ? (
        <View style={styles.lockedRow}>
          <Ionicons name={isSuppressed(total) ? 'lock-closed-outline' : 'people-outline'} size={16} color={colors.faint} />
          <Text style={styles.locked}>
            {isSuppressed(total) ? 'Fewer than 5 live here, so the breakdown is hidden to protect their privacy.' : 'Nobody has joined from here yet.'}
          </Text>
        </View>
      ) : (
        <>
          <Text style={styles.statHead}>Gender</Text>
          {GENDER_ORDER.map((g) => (
            <BarRow key={g} label={GENDER_LABELS[g]} value={stats.gender[g] ?? 0} total={total} color={GENDER_COLORS[g]} />
          ))}
          <Text style={styles.statHead}>Age</Text>
          {stats.age_bands.map((a) => (
            <BarRow key={a.code} label={a.label} value={a.count} total={total} color={colors.saffron} />
          ))}
          <Text style={styles.statHead}>Elements</Text>
          {ELEMENT_ORDER.map((e) => (
            <BarRow key={e} label={e} value={stats.elements[e] ?? 0} total={total} color={ELEMENT_COLORS[e]} />
          ))}
        </>
      )}
      {stats.karma_total != null && <Text style={[styles.note, { marginTop: space.sm }]}>{countText(stats.karma_total)} karma earned by members here</Text>}
      <Button
        title="All charts"
        icon="pie-chart-outline"
        variant="ghost"
        size="sm"
        onPress={() => router.push({ pathname: '/place/[level]/[id]', params: { level: place.level, id: place.id, name: place.name } })}
        style={{ alignSelf: 'flex-start', marginTop: space.md }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
  backBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panel },
  headTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 18 },
  headSub: { color: colors.dim, fontFamily: fonts.body, fontSize: 12 },
  readPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 24, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line },
  readPillText: { color: colors.dim, fontFamily: fonts.medium, fontSize: 11 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xl },
  centerText: { color: colors.dim, fontFamily: fonts.body, fontSize: 14, textAlign: 'center' },
  body: { paddingHorizontal: space.lg, paddingBottom: space.xl * 2 },
  problem: { color: colors.danger, fontFamily: fonts.body, fontSize: 13, marginBottom: space.sm },
  crumbScroll: { flexGrow: 0, marginBottom: space.md },
  crumbs: { alignItems: 'center', paddingRight: space.md },
  crumbItem: { flexDirection: 'row', alignItems: 'center' },
  crumbSep: { color: colors.faint, marginHorizontal: 6, fontSize: 13 },
  crumb: { color: colors.gold, fontFamily: fonts.medium, fontSize: 13 },
  crumbNow: { color: colors.text, fontFamily: fonts.bold },
  card: { backgroundColor: colors.panel, borderRadius: radius.lg, padding: space.md, gap: space.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  counts: { flexDirection: 'row', gap: space.lg },
  count: { color: colors.text, fontFamily: fonts.medium, fontSize: 13.5 },
  banner: { color: colors.dim, fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  levels: { marginTop: space.md, gap: space.sm },
  tabs: { flexDirection: 'row', gap: 6 },
  tab: { paddingHorizontal: 14, height: 30, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, justifyContent: 'center', backgroundColor: colors.panel },
  tabOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  tabText: { color: colors.text, fontFamily: fonts.medium, fontSize: 13 },
  tabTextOn: { color: colors.onAccent, fontFamily: fonts.bold },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  levelChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, maxWidth: '48%' },
  levelChipNow: { backgroundColor: colors.gold, borderColor: colors.gold },
  levelLabel: { color: colors.faint, fontFamily: fonts.medium, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 0.4 },
  levelName: { color: colors.text, fontFamily: fonts.bold, fontSize: 13 },
  notice: { marginTop: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: tint(colors.saffron), borderWidth: 1, borderColor: colors.saffron, gap: 4 },
  noticeTag: { color: colors.saffron, fontFamily: fonts.bold, fontSize: 11.5 },
  noticeTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 14.5 },
  noticeBody: { color: colors.text, fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19 },
  boardHead: { marginBottom: 4 },
  boardTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 15 },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: space.sm },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  rule: { flex: 1, color: colors.dim, fontFamily: fonts.medium, fontSize: 11.5 },
  toggle: { height: 26, paddingHorizontal: 10, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: colors.panelRaised, borderWidth: 1, borderColor: colors.line },
  toggleText: { color: colors.text, fontFamily: fonts.bold, fontSize: 11.5 },
  emptyBox: { alignItems: 'center', gap: space.sm, marginVertical: space.lg },
  empty: { color: colors.dim, fontFamily: fonts.body, fontSize: 13, textAlign: 'center' },
  post: { backgroundColor: colors.panel, borderRadius: radius.lg, padding: space.md, marginBottom: space.sm, gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  postHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  author: { flex: 1, color: colors.text, fontFamily: fonts.bold, fontSize: 13.5 },
  private: { fontStyle: 'italic', color: colors.dim },
  time: { color: colors.faint, fontFamily: fonts.body, fontSize: 11 },
  badge: { alignSelf: 'flex-start', color: colors.saffron, fontFamily: fonts.bold, fontSize: 10.5, borderWidth: 1, borderColor: colors.saffron, borderRadius: radius.pill, paddingHorizontal: 7 },
  heading: { color: colors.text, fontFamily: fonts.medium, fontSize: 14.5, lineHeight: 20 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  status: { flexShrink: 1, color: colors.dim, fontFamily: fonts.body, fontSize: 12 },
  scoreBadge: { minWidth: 34, height: 22, borderRadius: 11, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center' },
  score: { fontFamily: fonts.bold, fontSize: 12 },
  note: { color: colors.dim, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 17 },
  big: { color: colors.gold, fontFamily: fonts.displayBold, fontSize: 28 },
  lockedRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 4 },
  locked: { flex: 1, color: colors.faint, fontFamily: fonts.body, fontSize: 13 },
  statHead: { color: colors.faint, fontFamily: fonts.bold, fontSize: 11.5, letterSpacing: 0.5, textTransform: 'uppercase', marginTop: space.sm },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginVertical: 3 },
  barLabel: { width: 96, color: colors.dim, fontFamily: fonts.body, fontSize: 13 },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.ink, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
  barValue: { width: 44, textAlign: 'right', color: colors.text, fontFamily: fonts.medium, fontSize: 13 },
});
