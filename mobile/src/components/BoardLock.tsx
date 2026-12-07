/**
 * The Collective Board's voting lock and translation, on the phone (website 2026-12-06/07:
 * board_lock_core.py, board_translate_core.py, static/js/board.js; docs/PHONE_APP_MIGRATION_PLAN.md §7).
 *
 *   PostSheet     an opened post, full screen. While the website says it is `locked`, closing it
 *                 (✕, Android Back) shows the vote popup instead. Full screen on purpose: an iOS
 *                 page sheet can be swiped away, and that swipe can't be stopped.
 *   VotePopup     "Vote to close this post": large +1 Support (green), 0 Neutral (white), −1 Oppose
 *                 (red), each with its word, plus "Back to reading" and "Minimise".
 *   WaitingBar    "1 post is waiting for your vote" with Open, and the one-time "released" notice.
 *   TranslateLine "Translate to {mother tongue}" / "Machine translation from {language} · Show original".
 *
 * Which posts lock, and when the lock ends, is always the website's decision; the app only shows it.
 */

import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import * as Q from '@/api/qumanity';
import { isTranslated, setTranslated } from '@/lib/translatedPosts';
import { colors, fonts, radius, space } from '@/theme';
import { Avatar } from './Avatar';
import { LOCK_TEXT, machineTranslation, pendingLabel, releasedMessage, translateErrorMessage, translateLink, VOTE_CHOICES, type VoteValue } from './boardLock.logic';
import { CosmicBackground } from './CosmicBackground';
import { ErrorText } from './ui';

// ---------- translation ----------

export interface PostTranslation {
  on: boolean;
  busy: boolean;
  /** A message to show under the original text; '' = none. */
  note: string;
  /** false after a 400 (bad language / too long): hide the link. */
  available: boolean;
  head: Q.TranslatedHead | null;
  body: string | null;
  toggle: () => void;
}

/**
 * "Show translated" for one post, remembered on this phone (B5). `withBody`: also translate the body
 * (only once it may be read: an opened post, or a card whose body is shown).
 */
export function usePostTranslation(postId: number, enabled: boolean, withBody: boolean): PostTranslation {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [available, setAvailable] = useState(true);
  const [head, setHead] = useState<Q.TranslatedHead | null>(null);
  const [body, setBody] = useState<string | null>(null);

  // A post read translated before opens translated again.
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    isTranslated(postId).then((v) => live && v && setOn(true));
    return () => {
      live = false;
    };
  }, [postId, enabled]);

  useEffect(() => {
    if (!on || !enabled) return;
    let live = true;
    const fail = (e: unknown) => {
      if (!live) return;
      const msg = translateErrorMessage(e instanceof ApiError ? e.code : undefined);
      if (msg === null) setAvailable(false);
      setNote(msg ?? '');
      setOn(false);
      setTranslated(postId, false);
    };
    (async () => {
      setBusy(true);
      setNote('');
      try {
        if (!head) {
          const h = await Q.translatePost(postId, 'head');
          if (live) setHead(h);
        }
        if (withBody && body === null) {
          const b = await Q.translatePost(postId, 'body');
          if (live) setBody(b.content);
        }
      } catch (e) {
        fail(e);
      } finally {
        if (live) setBusy(false);
      }
    })();
    return () => {
      live = false;
    };
    // head/body are caches: fetching again only when they're missing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, enabled, withBody, postId]);

  const toggle = useCallback(() => {
    setTranslated(postId, !on);
    setOn(!on);
    setNote('');
  }, [postId, on]);

  return { on: on && enabled, busy, note, available: available && enabled, head: on ? head : null, body: on ? body : null, toggle };
}

/** The link, or the "Machine translation" label with "Show original". */
export function TranslateLine({ t, target, source }: { t: PostTranslation; target: Q.BoardLanguage; source: Q.BoardLanguage | null | undefined }) {
  if (!t.available) return null;
  return (
    <View style={styles.trRow}>
      {t.busy ? (
        <Text style={styles.trLabel}>{LOCK_TEXT.translating}</Text>
      ) : t.on ? (
        <>
          <Ionicons name="language-outline" size={13} color={colors.dim} />
          <Text style={styles.trLabel}>{machineTranslation(source?.name)}</Text>
          <Text style={styles.trSep}>·</Text>
          <Pressable onPress={t.toggle} hitSlop={8} accessibilityRole="button">
            <Text style={styles.trLink}>{LOCK_TEXT.showOriginal}</Text>
          </Pressable>
        </>
      ) : (
        <Pressable onPress={t.toggle} hitSlop={8} accessibilityRole="button" accessibilityLabel={translateLink(target.native)}>
          <Text style={styles.trLink}>
            <Ionicons name="language-outline" size={13} color={colors.gold} /> {translateLink(target.native)}
          </Text>
        </Pressable>
      )}
      {t.note ? <Text style={styles.trNote}>{t.note}</Text> : null}
    </View>
  );
}

// ---------- the vote popup ----------

const TONE = {
  support: { bg: colors.earth, fg: colors.ink },
  neutral: { bg: '#f5f5f5', fg: colors.ink },
  oppose: { bg: colors.danger, fg: '#ffffff' },
} as const;

export function VotePopup({
  visible,
  label,
  busy,
  error,
  onVote,
  onBack,
  backLabel = LOCK_TEXT.backToReading,
  onMinimize,
  inline = false,
}: {
  visible: boolean;
  /** The post's title or the start of its text. */
  label: string;
  busy: boolean;
  error?: string;
  onVote: (v: VoteValue) => void;
  /** "Back to reading" (or "Open" for a post that isn't on screen). Android Back does this too. */
  onBack: () => void;
  backLabel?: string;
  onMinimize?: () => void;
  /** Drawn over the opened post instead of in its own Modal: iOS can't show a second Modal on top
   * of a full-screen one that isn't its parent (it silently doesn't appear). */
  inline?: boolean;
}) {
  if (inline && !visible) return null;
  const card = (
      <View style={[styles.popBackdrop, inline && StyleSheet.absoluteFill]}>
        <View style={styles.pop} accessibilityViewIsModal>
          <Text style={styles.popTitle} accessibilityRole="header">
            {LOCK_TEXT.title}
          </Text>
          <Text style={styles.popPost} numberOfLines={2}>
            {label}
          </Text>
          <Text style={styles.popHint}>{LOCK_TEXT.hint}</Text>
          <View style={styles.popVotes}>
            {VOTE_CHOICES.map((c) => (
              <Pressable
                key={c.value}
                disabled={busy}
                onPress={() => onVote(c.value)}
                style={({ pressed }) => [styles.popVote, { backgroundColor: TONE[c.tone].bg }, (pressed || busy) && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel={`${c.sign} ${c.word}`}
              >
                <Text style={[styles.popSign, { color: TONE[c.tone].fg }]}>{c.sign}</Text>
                <Text style={[styles.popWord, { color: TONE[c.tone].fg }]}>{c.word}</Text>
              </Pressable>
            ))}
          </View>
          {busy ? <ActivityIndicator color={colors.gold} style={{ marginTop: space.md }} /> : null}
          <ErrorText>{error}</ErrorText>
          <View style={styles.popActions}>
            <Pressable onPress={onBack} disabled={busy} style={styles.popGhost} accessibilityRole="button">
              <Text style={styles.popGhostText}>{backLabel}</Text>
            </Pressable>
            {onMinimize ? (
              <Pressable onPress={onMinimize} disabled={busy} style={styles.popGhost} accessibilityRole="button">
                <Ionicons name="remove-outline" size={16} color={colors.dim} />
                <Text style={styles.popGhostText}>{LOCK_TEXT.minimize}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
  );
  if (inline) return card;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onBack}>
      {card}
    </Modal>
  );
}

// ---------- the opened post ----------

export function PostSheet({
  opened,
  item,
  busy,
  error,
  onVote,
  onRequestClose,
  onMinimize,
  overlay,
}: {
  opened: Q.OpenedPost | null;
  /** The list's copy, for the author and the translate link; missing when opened from the waiting bar on another board. */
  item?: Q.BoardPost;
  busy: boolean;
  error?: string;
  onVote: (v: VoteValue) => void;
  /** ✕ or Android Back: the board decides whether the vote popup shows first. */
  onRequestClose: () => void;
  onMinimize?: () => void;
  /** The vote popup, drawn over the post (see VotePopup's `inline`). */
  overlay?: React.ReactNode;
}) {
  const post = opened?.post;
  const target = item?.translate_to ?? null;
  const t = usePostTranslation(post?.id ?? 0, !!post && !!target, true);
  const title = t.head && !t.head.untitled ? t.head.title : post?.title;
  const author = item ? (item.mine ? 'You' : t.head?.author || item.author) : null;

  return (
    <Modal visible={!!opened} animationType="slide" presentationStyle="fullScreen" onRequestClose={onRequestClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.sheet} edges={['top', 'bottom']}>
          <CosmicBackground />
          <View style={styles.sheetHead}>
            <Pressable onPress={onRequestClose} hitSlop={10} style={styles.round} accessibilityRole="button" accessibilityLabel="Close post">
              <Ionicons name="close" size={20} color={colors.text} />
            </Pressable>
            <Text style={styles.sheetLevel} numberOfLines={1}>
              {post ? `${post.level[0].toUpperCase()}${post.level.slice(1)} board` : ''}
            </Text>
            {onMinimize ? (
              <Pressable onPress={onMinimize} hitSlop={10} style={styles.round} accessibilityRole="button" accessibilityLabel={LOCK_TEXT.minimize}>
                <Ionicons name="remove" size={20} color={colors.text} />
              </Pressable>
            ) : (
              <View style={{ width: 36 }} />
            )}
          </View>

          {post ? (
            <ScrollView contentContainerStyle={styles.sheetBody} showsVerticalScrollIndicator={false}>
              {item ? (
                <View style={styles.authorRow}>
                  <Avatar user={{ name: item.author, gender: item.author_gender, profile_picture_url: item.author_profile_picture_url }} size={34} />
                  <Text style={styles.author} numberOfLines={1}>
                    {author}
                  </Text>
                </View>
              ) : null}
              {title ? <Text style={styles.title}>{title}</Text> : null}
              <Text style={styles.body} selectable>
                {t.body ?? post.content}
              </Text>
              {target ? <TranslateLine t={t} target={target} source={item?.lang_name} /> : null}

              {opened.can_vote ? (
                <View style={styles.sheetVotes}>
                  {VOTE_CHOICES.map((c) => {
                    const on = post.my_vote === c.value;
                    return (
                      <Pressable
                        key={c.value}
                        disabled={busy}
                        onPress={() => onVote(c.value)}
                        style={[styles.sheetVote, on && { backgroundColor: TONE[c.tone].bg, borderColor: TONE[c.tone].bg }]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        accessibilityLabel={`${c.sign} ${c.word}`}
                      >
                        <Text style={[styles.sheetVoteSign, on && { color: TONE[c.tone].fg }]}>{c.sign}</Text>
                        <Text style={[styles.sheetVoteWord, on && { color: TONE[c.tone].fg }]}>{c.word}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
              <ErrorText>{error}</ErrorText>
            </ScrollView>
          ) : null}
        </SafeAreaView>
        {overlay}
      </SafeAreaProvider>
    </Modal>
  );
}

// ---------- the waiting bar ----------

export function WaitingBar({
  pending,
  released,
  onOpen,
  onDismissReleased,
}: {
  pending: Q.BoardPending | null;
  released: Q.BoardReleased | null;
  onOpen: () => void;
  onDismissReleased: () => void;
}) {
  if (!pending && !released) return null;
  return (
    <View style={{ gap: 6, marginBottom: 6 }}>
      {released ? (
        <View style={[styles.bar, styles.releasedBar]} accessibilityLiveRegion="polite">
          <Ionicons name="information-circle-outline" size={18} color={colors.dim} />
          <Text style={styles.releasedText}>{releasedMessage(released)}</Text>
          <Pressable onPress={onDismissReleased} hitSlop={10} accessibilityRole="button" accessibilityLabel="Dismiss">
            <Ionicons name="close" size={16} color={colors.dim} />
          </Pressable>
        </View>
      ) : null}
      {pending ? (
        <View style={styles.bar} accessibilityLiveRegion="polite">
          <View style={styles.barDot} />
          <View style={{ flex: 1 }}>
            <Text style={styles.barTitle}>{LOCK_TEXT.waitingOne}</Text>
            <Text style={styles.barPost} numberOfLines={1}>
              {pendingLabel(pending)}
            </Text>
          </View>
          <Pressable onPress={onOpen} style={styles.barBtn} accessibilityRole="button" accessibilityLabel={`${LOCK_TEXT.open}: ${pendingLabel(pending)}`}>
            <Text style={styles.barBtnText}>{LOCK_TEXT.open}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // translation
  trRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginTop: 6 },
  trLink: { color: colors.gold, fontFamily: fonts.medium, fontSize: 12.5 },
  trLabel: { color: colors.dim, fontFamily: fonts.body, fontSize: 12 },
  trSep: { color: colors.faint, fontSize: 12 },
  trNote: { width: '100%', color: colors.dim, fontFamily: fonts.body, fontSize: 12, marginTop: 2 },
  // popup
  popBackdrop: { flex: 1, backgroundColor: '#000b', justifyContent: 'center', padding: space.lg },
  pop: { backgroundColor: colors.panel, borderRadius: 24, borderWidth: 1, borderColor: colors.line, padding: space.xl },
  popTitle: { color: colors.text, fontFamily: fonts.displayBold, fontSize: 21, textAlign: 'center' },
  popPost: { color: colors.gold, fontFamily: fonts.medium, fontSize: 14, textAlign: 'center', marginTop: 6 },
  popHint: { color: colors.dim, fontFamily: fonts.body, fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: space.sm },
  popVotes: { flexDirection: 'row', gap: 10, marginTop: space.lg },
  popVote: { flex: 1, height: 96, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 2 },
  popSign: { fontFamily: fonts.bold, fontSize: 30 },
  popWord: { fontFamily: fonts.bold, fontSize: 14 },
  popActions: { flexDirection: 'row', justifyContent: 'center', gap: space.md, marginTop: space.md },
  popGhost: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line },
  popGhostText: { color: colors.text, fontFamily: fonts.medium, fontSize: 14 },
  // opened post
  sheet: { flex: 1, backgroundColor: colors.ink },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingVertical: space.md },
  round: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  sheetLevel: { flex: 1, textAlign: 'center', color: colors.dim, fontFamily: fonts.medium, fontSize: 14 },
  sheetBody: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.md },
  author: { flex: 1, color: colors.text, fontFamily: fonts.bold, fontSize: 15 },
  title: { color: colors.text, fontFamily: fonts.displayBold, fontSize: 22, lineHeight: 28, marginBottom: space.sm },
  body: { color: colors.text, fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  sheetVotes: { flexDirection: 'row', gap: 10, marginTop: space.xl },
  sheetVote: { flex: 1, height: 64, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, alignItems: 'center', justifyContent: 'center' },
  sheetVoteSign: { color: colors.text, fontFamily: fonts.bold, fontSize: 20 },
  sheetVoteWord: { color: colors.dim, fontFamily: fonts.medium, fontSize: 12 },
  // waiting bar
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: 16, backgroundColor: colors.panelRaised, borderWidth: 1, borderColor: colors.gold },
  barDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.saffron },
  barTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 13.5 },
  barPost: { color: colors.dim, fontFamily: fonts.body, fontSize: 12.5, marginTop: 1 },
  barBtn: { paddingHorizontal: 16, height: 34, borderRadius: radius.pill, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  barBtnText: { color: colors.onAccent, fontFamily: fonts.bold, fontSize: 13.5 },
  releasedBar: { borderColor: colors.line, backgroundColor: colors.panel },
  releasedText: { flex: 1, color: colors.dim, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 17 },
});
