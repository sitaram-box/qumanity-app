/**
 * Collective Board for one level (same data and rules as the website board):
 * opens on Live voting; the ❄ Frozen button (right of the voting rule) switches to frozen
 * and elevated posts with scores, dates and comments. The message box stays at
 * the bottom: free text in the Village, paid text on Tehsil → Zone.
 *
 * 2026-12-07, the voting lock and translation (website board_lock_core / board_translate_core):
 * a live post the member hasn't voted on shows a short preview and "Open to read and vote". Opening
 * it (POST /api/board/<id>/open) locks it until they vote; closing it asks for the vote first
 * (components/BoardLock). A post set aside waits in the bar above the composer. Every card can carry
 * "Translate to {mother tongue}" when the website sends translate_to.
 */

import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Q from '@/api/qumanity';
import { dismissReleased, refreshPending, setPending, useBoardPending } from '@/state/boardPending';
import { colors, fonts, radius, space, tint } from '@/theme';
import { Avatar } from './Avatar';
import { PostSheet, TranslateLine, usePostTranslation, VotePopup, WaitingBar } from './BoardLock';
import { cardPreview, closeNeedsVote, LOCK_TEXT, pendingFromError, pendingLabel, votesOnCard, type VoteValue } from './boardLock.logic';
import { ErrorText } from './ui';

const MAX_POST = 1000;

export function BoardView({ level, currency, onLoaded }: { level: Q.BoardLevel; currency: string; onLoaded?: (level: Q.BoardLevel) => void }) {
  const [data, setData] = useState<Q.Board | null>(null);
  // Kept in a ref so a new callback from the parent never reloads the board.
  const loaded = useRef(onLoaded);
  loaded.current = onLoaded;
  const [error, setError] = useState<string>();
  const [frozen, setFrozen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(undefined);
      setData(await Q.board(level));
      loaded.current?.(level);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [level]);

  useEffect(() => {
    setData(null);
    setFrozen(false);
    load();
  }, [load]);

  // ---- the voting lock ----
  const { pending, released } = useBoardPending();
  const [opened, setOpened] = useState<Q.OpenedPost | null>(null);
  const [votedHere, setVotedHere] = useState(false);
  /** 'close': asked to close a locked post; 'pending': tried to open a post while another waits. */
  const [popup, setPopup] = useState<{ mode: 'close' } | { mode: 'pending'; post: Q.BoardPending; after: number | null } | null>(null);
  const [lockBusy, setLockBusy] = useState(false);
  const [lockError, setLockError] = useState<string>();

  useEffect(() => {
    refreshPending();
  }, [level]);

  const openPost = useCallback(async (id: number) => {
    setLockBusy(true);
    setLockError(undefined);
    try {
      const r = await Q.openPost(id);
      setVotedHere(false);
      setOpened(r);
      refreshPending();
    } catch (e) {
      const waiting = pendingFromError(e);
      if (waiting) {
        setPending(waiting);
        setPopup({ mode: 'pending', post: waiting, after: waiting.post_id === id ? null : id });
      } else setError((e as Error).message);
    } finally {
      setLockBusy(false);
    }
  }, []);

  function closeSheet() {
    setOpened(null);
    setPopup(null);
    setLockError(undefined);
  }

  function requestClose() {
    if (popup?.mode === 'close') return setPopup(null);
    if (opened && closeNeedsVote(opened.locked, votedHere)) setPopup({ mode: 'close' });
    else closeSheet();
  }

  async function voteOpened(v: VoteValue) {
    if (!opened) return;
    setLockBusy(true);
    setLockError(undefined);
    try {
      const r = await Q.vote(opened.post.id, v);
      setVotedHere(true);
      setOpened({ ...opened, locked: false, post: { ...opened.post, my_vote: v, score: r.score } });
      if (popup?.mode === 'close') closeSheet();
      refreshPending();
      load();
    } catch (e) {
      setLockError((e as Error).message);
    } finally {
      setLockBusy(false);
    }
  }

  async function minimize() {
    if (!opened) return;
    try {
      await Q.minimizePost(opened.post.id);
    } catch {
      // 404: it no longer waits for a vote (voted elsewhere, window closed) -- just close.
    }
    closeSheet();
    refreshPending();
  }

  async function votePending(v: VoteValue) {
    if (popup?.mode !== 'pending') return;
    setLockBusy(true);
    setLockError(undefined);
    try {
      await Q.vote(popup.post.post_id, v);
      const after = popup.after;
      setPopup(null);
      await refreshPending();
      load();
      if (after) openPost(after);
    } catch (e) {
      setLockError((e as Error).message);
    } finally {
      setLockBusy(false);
    }
  }

  if (!data) {
    return error ? <ErrorText>{error}</ErrorText> : <ActivityIndicator color={colors.gold} style={{ marginTop: space.xl }} />;
  }

  const posts = data.posts
    .filter((p) => (frozen ? p.status === 'freeze' : p.status === 'active'))
    .sort((a, b) => (frozen ? b.score - a.score : 0));
  const canWrite = !frozen && (data.can_post || data.can_pay_post);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.ruleRow}>
        <View style={[styles.liveDot, { backgroundColor: frozen ? colors.water : colors.earth }]} />
        <Text style={styles.rule} numberOfLines={1}>
          {frozen
            ? 'Frozen & elevated · best score first'
            : `Live voting · ${data.window_days} days · lifts at +${data.threshold.toLocaleString()}${data.next ? ` → ${data.next}` : ''}`}
        </Text>
        {/* In the page flow, not floating: it can never cover a post's vote buttons or the composer. */}
        <Pressable
          onPress={() => setFrozen((f) => !f)}
          style={[styles.toggle, frozen && { backgroundColor: colors.water, borderColor: colors.water }]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={frozen ? 'Back to live voting' : 'Show frozen posts'}
        >
          <Text style={[styles.toggleText, frozen && { color: colors.onAccent }]}>{frozen ? '← Live' : '❄ Frozen'}</Text>
        </Pressable>
      </View>
      <FlatList
        data={posts}
        keyExtractor={(p) => String(p.id)}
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
        contentContainerStyle={{ paddingBottom: space.lg }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name={frozen ? 'snow-outline' : 'chatbubbles-outline'} size={28} color={colors.faint} />
            <Text style={styles.empty}>{frozen ? 'No frozen posts yet.' : data.can_post ? 'No posts yet — write the first one below.' : 'No posts open for voting.'}</Text>
          </View>
        }
        renderItem={({ item }) => <PostCard post={item} onChanged={load} onOpen={() => openPost(item.id)} opening={lockBusy} />}
      />
      <ErrorText>{error}</ErrorText>
      <WaitingBar
        pending={opened ? null : pending}
        released={released}
        onOpen={() => pending && openPost(pending.post_id)}
        onDismissReleased={dismissReleased}
      />
      {canWrite && (
        <Composer
          level={level}
          paid={!data.can_post}
          price={data.post_price}
          priceQoins={data.post_price_qoins}
          currency={data.currency_symbol ?? currency}
          onPosted={load}
        />
      )}

      <PostSheet
        opened={opened}
        item={opened ? data.posts.find((p) => p.id === opened.post.id) : undefined}
        busy={lockBusy}
        error={popup ? undefined : lockError}
        onVote={voteOpened}
        onRequestClose={requestClose}
        onMinimize={opened && closeNeedsVote(opened.locked, votedHere) ? minimize : undefined}
        overlay={
          // A locked post being closed: the popup over the opened post.
          <VotePopup
            inline
            visible={popup?.mode === 'close' && !!opened}
            label={opened ? opened.post.title || opened.post.content.slice(0, 90) : ''}
            busy={lockBusy}
            error={lockError}
            onVote={voteOpened}
            onBack={() => setPopup(null)}
            onMinimize={minimize}
          />
        }
      />
      {/* Another post was tapped while one still waits for a vote (409 board.vote_pending). */}
      <VotePopup
        visible={popup?.mode === 'pending' && !opened}
        label={popup?.mode === 'pending' ? pendingLabel(popup.post) : ''}
        busy={lockBusy}
        error={lockError}
        onVote={votePending}
        backLabel={popup?.mode === 'pending' && popup.after ? 'Read it first' : LOCK_TEXT.backToReading}
        onBack={() => {
          const p = popup?.mode === 'pending' ? popup.post : null;
          setPopup(null);
          setLockError(undefined);
          if (p) openPost(p.post_id);
        }}
      />
    </View>
  );
}

function PostCard({ post, onChanged, onOpen, opening }: { post: Q.BoardPost; onChanged: () => void; onOpen: () => void; opening: boolean }) {
  // A live post still to vote on is read in the opened view (the website locks it there).
  const mustOpen = post.can_vote && post.my_vote === null;
  const preview = cardPreview(post);
  const t = usePostTranslation(post.id, !!post.translate_to, !mustOpen && !post.locked_body);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();

  async function vote(v: -1 | 0 | 1) {
    setBusy(true);
    setError(undefined);
    try {
      await Q.vote(post.id, v);
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function sendComment() {
    if (!text.trim()) return;
    setBusy(true);
    try {
      await Q.comment(post.id, text.trim());
      setText('');
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const ends = new Date(post.voting_end);
  const scoreColor = post.score > 0 ? colors.earth : post.score < 0 ? colors.danger : colors.dim;
  const author = post.mine ? 'You' : t.head?.author || post.author;
  const title = t.head && !t.head.untitled ? t.head.title : post.title;
  // An untitled post's translated heading is the start of its text: it stands in for the preview.
  const shown = t.body ?? (t.head?.untitled ? t.head.title : preview);
  return (
    <View style={styles.post}>
      <View style={styles.postHead}>
        <Avatar
          user={{ name: post.author, gender: post.author_gender, profile_picture_url: post.author_profile_picture_url }}
          size={34}
          color={post.mine ? colors.gold : undefined}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.author} numberOfLines={1}>
            {author}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {post.status === 'active'
              ? `Voting ends ${ends.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${ends.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : post.elevated_to
                ? `↑ Elevated to ${post.elevated_to ?? 'next level'}`
                : `❄ Frozen ${ends.toLocaleDateString([], { day: 'numeric', month: 'short' })}`}
          </Text>
        </View>
        <View style={[styles.scoreBadge, { backgroundColor: tint(scoreColor) }]}>
          <Text style={[styles.score, { color: scoreColor }]}>{post.score > 0 ? `+${post.score}` : post.score}</Text>
        </View>
      </View>
      {post.origin && (
        <Text style={styles.origin}>
          ↑ From {post.origin.level} · score {post.origin.score}
        </Text>
      )}
      {title ? <Text style={styles.postTitle}>{title}</Text> : null}
      {shown ? (
        <Text style={styles.content} numberOfLines={mustOpen ? 4 : undefined}>
          {shown}
        </Text>
      ) : null}
      {post.translate_to ? <TranslateLine t={t} target={post.translate_to} source={post.lang_name} /> : null}

      {mustOpen && (
        <Pressable
          onPress={onOpen}
          disabled={opening}
          style={({ pressed }) => [styles.openBtn, (pressed || opening) && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel="Open to read and vote"
        >
          <Ionicons name="reader-outline" size={16} color={colors.onAccent} />
          <Text style={styles.openText}>Open to read and vote</Text>
        </Pressable>
      )}

      {votesOnCard(post) && (
        <View style={styles.votes}>
          {([1, 0, -1] as const).map((v) => {
            const on = post.my_vote === v;
            return (
              <Pressable
                key={v}
                disabled={busy}
                onPress={() => vote(v)}
                style={[styles.voteBtn, on && styles.voteOn]}
                accessibilityRole="button"
                accessibilityLabel={`Vote ${v > 0 ? 'plus one' : v < 0 ? 'minus one' : 'zero'}`}
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.voteText, on && { color: colors.onAccent }]}>{v > 0 ? '+1' : v < 0 ? '−1' : '0'}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {post.can_comment && post.status === 'freeze' && (
        <View style={styles.comments}>
          {post.comments.map((c, i) => (
            <View key={i} style={styles.commentLine}>
              <Avatar user={{ name: c.who, gender: c.gender, profile_picture_url: c.profile_picture_url }} size={22} />
              <Text style={[styles.comment, { flex: 1 }]}>
                <Text style={{ fontFamily: fonts.bold, color: colors.text }}>{c.who} </Text>
                {c.text}
              </Text>
            </View>
          ))}
          <View style={styles.commentRow}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Add a comment…"
              placeholderTextColor={colors.faint}
              style={styles.commentInput}
              maxLength={2000}
              accessibilityLabel="Comment"
            />
            <Pressable onPress={sendComment} disabled={busy || !text.trim()} accessibilityRole="button" accessibilityLabel="Send comment" hitSlop={8}>
              <Ionicons name="send" size={18} color={text.trim() ? colors.gold : colors.faint} />
            </Pressable>
          </View>
        </View>
      )}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

function Composer({
  level,
  paid,
  price,
  priceQoins,
  currency,
  onPosted,
}: {
  level: Q.BoardLevel;
  paid: boolean;
  price: number | null;
  priceQoins: number[] | null;
  currency: string;
  onPosted: () => void;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  // "<currency symbol><amount> | <n> Qoin(s)" -- currency value, a "|" separator, then the real
  // number of Qoins that make it up (e.g. ₹1000 = two 500-value Qoins). No sentence.
  const n = priceQoins?.length ?? 0;
  const priceLabel = `${currency}${(price ?? 0).toLocaleString()} | ${n} Qoin${n === 1 ? '' : 's'}`;

  async function post() {
    setBusy(true);
    setError(undefined);
    try {
      await Q.createPost(level, text.trim());
      setText('');
      onPosted();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function confirm() {
    if (!text.trim()) return;
    if (!paid) return post();
    Alert.alert('Paid post', `${priceLabel} — from your wallet. Continue?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: `Post · ${priceLabel}`, onPress: post },
    ]);
  }

  const ready = !!text.trim() && !busy;
  return (
    <View style={styles.composer}>
      <ErrorText>{error}</ErrorText>
      <View style={styles.composerRow}>
        <View style={styles.inputWrap}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={paid ? 'Write a post…' : 'Write to your village…'}
            placeholderTextColor={colors.faint}
            style={styles.composerInput}
            multiline
            maxLength={MAX_POST}
            accessibilityLabel="New post"
          />
          <Text style={styles.count}>{paid ? priceLabel : text.length ? `${text.length}/${MAX_POST}` : 'Free'}</Text>
        </View>
        <Pressable onPress={confirm} disabled={!ready} style={[styles.send, !ready && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel="Post">
          {busy ? <ActivityIndicator color={colors.onAccent} /> : <Ionicons name="arrow-up" size={20} color={colors.onAccent} />}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: space.sm },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  rule: { flex: 1, color: colors.dim, fontFamily: fonts.medium, fontSize: 11.5 },
  emptyBox: { alignItems: 'center', gap: space.sm, marginTop: space.xxl },
  empty: { color: colors.dim, fontFamily: fonts.body, fontSize: 13, textAlign: 'center' },
  post: {
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    padding: space.md,
    marginBottom: space.sm,
    borderWidth: 1,
    borderColor: colors.line,
  },
  postHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  author: { color: colors.text, fontFamily: fonts.bold, fontSize: 13.5 },
  meta: { color: colors.faint, fontFamily: fonts.body, fontSize: 11 },
  scoreBadge: { minWidth: 38, height: 26, borderRadius: 13, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  score: { fontFamily: fonts.bold, fontSize: 13 },
  origin: { color: colors.saffron, fontFamily: fonts.medium, fontSize: 11, marginTop: 6 },
  content: { color: colors.text, fontFamily: fonts.body, fontSize: 15, lineHeight: 21.5, marginTop: space.sm },
  postTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, marginTop: space.sm },
  openBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: radius.pill, backgroundColor: colors.gold, marginTop: space.md },
  openText: { color: colors.onAccent, fontFamily: fonts.bold, fontSize: 14 },
  votes: { flexDirection: 'row', gap: 6, marginTop: space.md },
  voteBtn: {
    flex: 1,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.panelRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voteOn: { backgroundColor: colors.gold },
  voteText: { color: colors.text, fontFamily: fonts.bold, fontSize: 13.5 },
  commentLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  comments: { marginTop: space.sm, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  comment: { color: colors.dim, fontFamily: fonts.body, fontSize: 13, lineHeight: 18, marginBottom: 4 },
  commentRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 4 },
  commentInput: {
    flex: 1,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    paddingHorizontal: space.md,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 13.5,
  },
  composer: { paddingTop: 6, paddingBottom: 6 },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  inputWrap: {
    flex: 1,
    borderRadius: 20,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: space.md,
    paddingTop: 8,
    paddingBottom: 4,
  },
  composerInput: { maxHeight: 110, minHeight: 22, padding: 0, color: colors.text, fontFamily: fonts.body, fontSize: 14.5 },
  count: { color: colors.faint, fontFamily: fonts.medium, fontSize: 10.5, alignSelf: 'flex-end', marginTop: 2 },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  toggle: {
    height: 26,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    justifyContent: 'center',
    backgroundColor: colors.panelRaised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  toggleText: { color: colors.text, fontFamily: fonts.bold, fontSize: 11.5 },
});
