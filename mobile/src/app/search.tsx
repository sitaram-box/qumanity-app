/**
 * Universal search (website static/js/search.js, GET /api/search, 2026-12-04): one box for places
 * and people, opened from the Home tab header and from Personal's "Find & connect".
 *
 * - Typing waits DEBOUNCE_MS after the last key, and only the latest answer is shown.
 * - 503 warming_up (the website's place index is building after a deploy): "Search is getting
 *   ready", retried every few seconds while the box still holds the same text.
 * - 429 rate_limited: "You are searching very fast", then the latest text is sent again after a
 *   second.
 * - Places come first, grouped by level ("Villages", "Tehsils" …); a folded row ("Rampur,
 *   5 tehsils with this name") expands in place; "More villages" pages one level.
 * - People come after. Tapping one opens the profile sheet (Message, Add to Family).
 * - Recent searches are kept on this phone only (lib/recentSearches.ts).
 *
 * Tapping a place (a result or a recent one) opens Explore, its read-only board (app/explore/[id].tsx).
 */

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import * as Q from '@/api/qumanity';
import { Avatar } from '@/components/Avatar';
import { SearchPersonSheet } from '@/components/SearchPersonSheet';
import {
  DEBOUNCE_MS,
  PEOPLE_HINT,
  groupLine,
  levelPlural,
  noResultsLine,
  personLine,
  personName,
  placeLine,
  placeTags,
  queryState,
  readAsLine,
  recentFromPerson,
  recentFromPlace,
  searchProblem,
  showPeopleHint,
  type RecentSearch,
  type SearchProblem,
} from '@/components/search.logic';
import { clearRecent, loadRecent, rememberSearch } from '@/lib/recentSearches';
import { colors, fonts, radius, space } from '@/theme';
import { CosmicBackground } from '@/components/CosmicBackground';

type Row = Q.SearchPlace | Q.SearchGroupRow;
type LevelRows = { level: Q.BoardLevel; items: Row[]; more: boolean; nextOffset: number; loading?: boolean };
type Expanded = { items: Q.SearchPlace[]; more: boolean; nextOffset: number; loading?: boolean };

const rowKey = (r: Row) => (r.type === 'group' ? `g:${r.name}` : r.id);
const groupKey = (g: Q.SearchGroupRow) => `${g.level}:${g.name}`;
const PAGE = 20;

export default function SearchScreen() {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<Q.SearchResult | null>(null);
  const [levels, setLevels] = useState<LevelRows[]>([]);
  const [expanded, setExpanded] = useState<Record<string, Expanded>>({});
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<SearchProblem | null>(null);
  const [note, setNote] = useState<string>();
  const [owner, setOwner] = useState<string | null>(null);
  const [recent, setRecent] = useState<RecentSearch[]>([]);
  const [person, setPerson] = useState<Q.SearchPerson | null>(null);

  const seq = useRef(0);
  // Uncontrolled box (no `value` prop): with a controlled one, fast typing right after the screen
  // opens lost characters while the first re-render was still running (seen in the simulator).
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  // Whose recent searches: the signed-in member's own Public ID.
  useEffect(() => {
    let live = true;
    Q.peopleMe().then(
      async (me) => {
        if (!live || !me.public_id) return;
        setOwner(me.public_id);
        const list = await loadRecent(me.public_id);
        if (live) setRecent(list);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  const run = useCallback((q: string) => {
    const mine = ++seq.current;
    setLoading(true);
    Q.search(q).then(
      (r) => {
        if (mine !== seq.current) return;
        setLoading(false);
        setProblem(null);
        setResult(r);
        setLevels(r.groups.map((g) => ({ level: g.level, items: g.items, more: g.more, nextOffset: 0 })));
        setExpanded({});
      },
      (e) => {
        if (mine !== seq.current) return;
        setLoading(false);
        const p = searchProblem(e instanceof ApiError ? e.status : 0, (e as Error).message);
        setProblem(p);
        setResult(null);
        // Try the same text again later; any new typing bumps seq and cancels this.
        if (p.retryMs) timer.current = setTimeout(() => mine === seq.current && run(q), p.retryMs);
      },
    );
  }, []);

  useEffect(() => {
    stopTimer();
    seq.current++; // any answer still on its way is now stale
    setNote(undefined);
    if (queryState(query) !== 'search') {
      setLoading(false);
      setProblem(null);
      setResult(null);
      return;
    }
    const q = query.trim();
    timer.current = setTimeout(() => run(q), DEBOUNCE_MS);
    return stopTimer;
  }, [query, run]);

  useEffect(() => stopTimer, []);

  async function remember(entry: RecentSearch | null) {
    if (entry && owner) setRecent(await rememberSearch(owner, entry));
  }

  function openPlace(p: { id: string; level: Q.BoardLevel; name: string }) {
    router.push({ pathname: '/explore/[id]', params: { id: p.id, name: p.name } });
  }

  function pickPlace(p: Q.SearchPlace) {
    remember(recentFromPlace(p));
    openPlace(p);
  }

  function pickPerson(p: Q.SearchPerson) {
    remember(recentFromPerson(p));
    setPerson(p);
  }

  async function reopenPerson(publicId: string) {
    setNote(undefined);
    try {
      const r = await Q.searchPersonById(publicId);
      if (r.people[0]) setPerson(r.people[0]);
      else setNote('That person can no longer be found.');
    } catch (e) {
      setNote(searchProblem(e instanceof ApiError ? e.status : 0, (e as Error).message).message);
    }
  }

  async function moreLevel(level: Q.BoardLevel) {
    const at = levels.find((l) => l.level === level);
    if (!at || at.loading) return;
    const q = query.trim();
    setLevels((ls) => ls.map((l) => (l.level === level ? { ...l, loading: true } : l)));
    try {
      const r = await Q.searchLevel(q, level, at.nextOffset);
      const page = r.groups[0];
      setLevels((ls) =>
        ls.map((l) => {
          if (l.level !== level) return l;
          const shown = new Set(l.items.map(rowKey));
          const fresh = (page?.items ?? []).filter((x) => !shown.has(rowKey(x)));
          return { ...l, items: [...l.items, ...fresh], more: !!page?.more, nextOffset: l.nextOffset + PAGE, loading: false };
        }),
      );
    } catch (e) {
      setLevels((ls) => ls.map((l) => (l.level === level ? { ...l, loading: false } : l)));
      setNote(searchProblem(e instanceof ApiError ? e.status : 0, (e as Error).message).message);
    }
  }

  async function expand(g: Q.SearchGroupRow) {
    const key = groupKey(g);
    const at = expanded[key];
    if (at?.loading) return;
    const offset = at?.nextOffset ?? 0;
    setExpanded((x) => ({ ...x, [key]: { items: at?.items ?? [], more: at?.more ?? false, nextOffset: offset, loading: true } }));
    try {
      const r = await Q.searchGroup(g.name, g.level, offset);
      const page = r.groups[0];
      const places = (page?.items ?? []).filter((x): x is Q.SearchPlace => x.type === 'place');
      setExpanded((x) => ({
        ...x,
        [key]: { items: [...(at?.items ?? []), ...places], more: !!page?.more, nextOffset: offset + PAGE, loading: false },
      }));
    } catch (e) {
      setExpanded((x) => {
        const { [key]: _drop, ...rest } = x;
        return at ? { ...rest, [key]: { ...at, loading: false } } : rest;
      });
      setNote(searchProblem(e instanceof ApiError ? e.status : 0, (e as Error).message).message);
    }
  }

  const state = queryState(query);
  const readAs = result ? readAsLine(result.read_as) : null;
  const anyPlace = levels.some((l) => l.items.length > 0);
  const people = result?.people ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <CosmicBackground />
      <View style={styles.bar}>
        <Ionicons name="search" size={18} color={colors.dim} />
        <TextInput
          ref={input}
          onChangeText={setQuery}
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          placeholder="Search a place, or a person by name or Public ID"
          placeholderTextColor={colors.faint}
          style={styles.input}
          accessibilityLabel="Search places and people"
        />
        {!!query && (
          <Pressable
            onPress={() => {
              input.current?.clear();
              setQuery('');
            }}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={10}
          >
            <Ionicons name="close-circle" size={18} color={colors.faint} />
          </Pressable>
        )}
        <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={10}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {note && <Text style={styles.note}>{note}</Text>}

        {state === 'recent' && (
          <>
            {recent.length > 0 ? (
              <>
                <View style={styles.sectionRow}>
                  <Text style={styles.section}>Recent searches</Text>
                  <Pressable
                    onPress={() => {
                      if (owner) clearRecent(owner);
                      setRecent([]);
                    }}
                    accessibilityRole="button"
                    hitSlop={8}
                  >
                    <Text style={styles.link}>Clear</Text>
                  </Pressable>
                </View>
                {recent.map((r) =>
                  r.kind === 'place' ? (
                    <ResultRow key={`p:${r.id}`} icon="time-outline" title={r.name} subtitle={placeLine(r)} onPress={() => openPlace(r)} />
                  ) : (
                    <ResultRow key={`u:${r.public_id}`} icon="time-outline" title={r.name} subtitle="Person" onPress={() => reopenPerson(r.public_id)} />
                  ),
                )}
              </>
            ) : (
              <Text style={styles.note}>Search for a village, tehsil, district, state or country, or a person by name or their 12-digit Public ID.</Text>
            )}
            <Text style={styles.hint}>{PEOPLE_HINT}</Text>
          </>
        )}

        {state === 'short' && <Text style={styles.note}>Keep typing…</Text>}

        {state === 'search' && (
          <>
            {problem && (
              <View style={styles.problem} accessibilityLiveRegion="polite">
                {problem.kind === 'warming_up' && <ActivityIndicator color={colors.gold} size="small" />}
                <Text style={styles.problemText}>{problem.message}</Text>
              </View>
            )}
            {!result && !problem && loading && <ActivityIndicator color={colors.gold} style={{ marginTop: space.xl }} />}

            {result && (
              <>
                {readAs && <Text style={styles.readAs}>{readAs}</Text>}

                {levels
                  .filter((l) => l.items.length > 0)
                  .map((l) => (
                    <View key={l.level}>
                      <Text style={styles.section}>{levelPlural(l.level)}</Text>
                      {l.items.map((item) =>
                        item.type === 'group' ? (
                          <GroupRows key={rowKey(item)} group={item} open={expanded[groupKey(item)]} onExpand={() => expand(item)} onPick={pickPlace} />
                        ) : (
                          <PlaceRow key={item.id} place={item} onPress={() => pickPlace(item)} />
                        ),
                      )}
                      {l.more && (
                        <MoreRow label={`More ${levelPlural(l.level).toLowerCase()}`} loading={l.loading} onPress={() => moreLevel(l.level)} />
                      )}
                    </View>
                  ))}

                {people.length > 0 && (
                  <View>
                    <Text style={styles.section}>People</Text>
                    {people.map((p) => (
                      <Pressable
                        key={`${p.user_id}`}
                        onPress={() => pickPerson(p)}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                      >
                        <Avatar user={p.hidden ? { name: '?', gender: p.gender } : p} size={36} />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.title, p.hidden && styles.private]} numberOfLines={1}>
                            {p.you ? `${personName(p)} (you)` : personName(p)}
                          </Text>
                          {!!personLine(p) && (
                            <Text style={styles.sub} numberOfLines={1}>
                              {personLine(p)}
                            </Text>
                          )}
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={colors.faint} />
                      </Pressable>
                    ))}
                  </View>
                )}

                {!anyPlace && people.length === 0 && <Text style={styles.note}>{noResultsLine(result.detected, result.query)}</Text>}
                {showPeopleHint(result.detected) && <Text style={styles.hint}>{PEOPLE_HINT}</Text>}
              </>
            )}
          </>
        )}
      </ScrollView>

      <SearchPersonSheet person={person} onClose={() => setPerson(null)} />
    </SafeAreaView>
  );
}

function ResultRow({ icon, title, subtitle, tags, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; subtitle?: string; tags?: string[]; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Ionicons name={icon} size={18} color={colors.dim} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={styles.sub} numberOfLines={2}>
            {subtitle}
          </Text>
        )}
        {!!tags?.length && (
          <View style={styles.tags}>
            {tags.map((t) => (
              <Text key={t} style={[styles.tag, t === 'near you' && styles.tagNear]}>
                {t}
              </Text>
            ))}
          </View>
        )}
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.faint} />
    </Pressable>
  );
}

function PlaceRow({ place, onPress }: { place: Q.SearchPlace; onPress: () => void }) {
  return <ResultRow icon="location-outline" title={place.name} subtitle={placeLine(place)} tags={placeTags(place)} onPress={onPress} />;
}

/** A folded "Rampur, 5 tehsils with this name" row, or once tapped, those places. */
function GroupRows({ group, open, onExpand, onPick }: { group: Q.SearchGroupRow; open?: Expanded; onExpand: () => void; onPick: (p: Q.SearchPlace) => void }) {
  if (!open || (open.loading && open.items.length === 0)) {
    return (
      <Pressable onPress={onExpand} accessibilityRole="button" accessibilityHint="Shows all of them" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <Ionicons name="albums-outline" size={18} color={colors.dim} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {group.name}
          </Text>
          <Text style={styles.sub}>{groupLine(group.count, group.level)} · show all</Text>
        </View>
        {open?.loading ? <ActivityIndicator color={colors.gold} size="small" /> : <Ionicons name="chevron-down" size={16} color={colors.faint} />}
      </Pressable>
    );
  }
  return (
    <>
      {open.items.map((p) => (
        <PlaceRow key={p.id} place={p} onPress={() => onPick(p)} />
      ))}
      {open.more && (
        <MoreRow label={`Show more ${levelPlural(group.level).toLowerCase()} named ${group.name}`} loading={open.loading} onPress={onExpand} />
      )}
    </>
  );
}

function MoreRow({ label, loading, onPress }: { label: string; loading?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={loading} accessibilityRole="button" style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
      {loading ? <ActivityIndicator color={colors.gold} size="small" /> : <Text style={styles.link}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.lg,
    marginTop: space.sm,
    paddingHorizontal: space.md,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
  },
  input: { flex: 1, color: colors.text, fontFamily: fonts.body, fontSize: 15, height: '100%' },
  cancel: { color: colors.gold, fontFamily: fonts.medium, fontSize: 14 },
  body: { padding: space.lg, paddingBottom: space.xl * 2 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  section: { color: colors.faint, fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase', marginTop: space.md, marginBottom: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, paddingHorizontal: space.xs, borderRadius: radius.md },
  pressed: { backgroundColor: colors.panelRaised },
  title: { color: colors.text, fontFamily: fonts.medium, fontSize: 15 },
  private: { fontStyle: 'italic', color: colors.dim },
  sub: { color: colors.dim, fontFamily: fonts.body, fontSize: 12.5, marginTop: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  tag: { color: colors.dim, fontFamily: fonts.body, fontSize: 11, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  tagNear: { color: colors.earth, borderColor: colors.earth },
  more: { paddingVertical: space.sm, paddingHorizontal: space.xs, borderRadius: radius.md },
  link: { color: colors.gold, fontFamily: fonts.medium, fontSize: 13.5 },
  note: { color: colors.dim, fontFamily: fonts.body, fontSize: 14, marginTop: space.md },
  hint: { color: colors.faint, fontFamily: fonts.body, fontSize: 12, marginTop: space.lg, lineHeight: 17 },
  readAs: { color: colors.gold, fontFamily: fonts.medium, fontSize: 13, marginTop: space.xs },
  problem: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line },
  problemText: { color: colors.text, fontFamily: fonts.body, fontSize: 14, flex: 1 },
});
