/**
 * One post on a visited board, in full (website explore.js "openRead"): author, title, the whole
 * text, how it is doing, and its comments. Read only: no vote, comment, edit or delete controls
 * (the server sends every one of those flags as false here anyway).
 */

import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type * as Q from '@/api/qumanity';
import { colors, fonts, radius, space } from '@/theme';
import { Avatar } from './Avatar';
import { BottomSheet } from './BottomSheet';
import { ago, countText, originLine, plural, postBadge, scoreLine, statusLine } from './explore.logic';
import { publicIdLine } from './search.logic';

export function ExplorePostSheet({ post, placeName, onClose }: { post: Q.ExplorePost | null; placeName: string; onClose: () => void }) {
  if (!post) return <BottomSheet visible={false} onClose={onClose}>{null}</BottomSheet>;
  const p = post;
  const badge = postBadge(p);
  const origin = originLine(p.origin);
  const idLine = p.author_private ? null : publicIdLine(p.author_public_id);
  const council = p.post_kind === 'council_update';

  return (
    <BottomSheet visible onClose={onClose} style={styles.sheet}>
      <View style={styles.head}>
        <Avatar user={p.author_private ? { name: '?' } : { name: p.author, gender: p.author_gender, profile_picture_url: p.author_profile_picture_url }} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.author, p.author_private && styles.private]} numberOfLines={1}>
            {p.author}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {[idLine, ago(p.created_at)].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
          <Ionicons name="close" size={22} color={colors.dim} />
        </Pressable>
      </View>

      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.sm }} showsVerticalScrollIndicator={false}>
        {badge && <Text style={styles.badge}>{badge}</Text>}
        {!!p.title && <Text style={styles.title}>{p.title}</Text>}
        <Text style={styles.body} selectable>
          {p.content}
        </Text>

        <View style={styles.facts}>
          {origin && <Text style={styles.fact}>⬆️ {origin}</Text>}
          {council ? (
            <Text style={styles.fact}>
              👍 {p.reactions?.agree ?? 0} 👎 {p.reactions?.disagree ?? 0}
            </Text>
          ) : (
            <Text style={styles.fact}>
              {statusLine(p)} · {scoreLine(p)}
            </Text>
          )}
          {p.reward && (
            <Text style={styles.fact}>
              Earned {countText(p.reward.qoins)} Qoins for {placeName}
            </Text>
          )}
          <Text style={styles.readOnly}>Read only. Voting and comments are for residents.</Text>
        </View>

        {p.comments.length > 0 && (
          <View style={styles.comments}>
            <Text style={styles.section}>{plural(p.comments.length, 'comment')}</Text>
            {p.comments.map((c, i) => (
              <View key={c.id ?? `c${i}`} style={styles.comment}>
                <Avatar user={c.private ? { name: '?' } : { name: c.who, gender: c.gender, profile_picture_url: c.profile_picture_url }} size={24} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.commentHead}>
                    <Text style={[styles.commentWho, c.private && styles.private]}>{c.who}</Text>
                    <Text style={styles.meta}> · {ago(c.at)}</Text>
                  </Text>
                  <Text style={styles.commentText}>{c.text}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { padding: space.lg, gap: space.md, maxHeight: '85%' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  author: { color: colors.text, fontFamily: fonts.bold, fontSize: 15 },
  private: { fontStyle: 'italic', color: colors.dim },
  meta: { color: colors.faint, fontFamily: fonts.body, fontSize: 12 },
  badge: {
    alignSelf: 'flex-start',
    color: colors.saffron,
    fontFamily: fonts.bold,
    fontSize: 11,
    borderWidth: 1,
    borderColor: colors.saffron,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 1,
  },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: 17 },
  body: { color: colors.text, fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  facts: { gap: 4, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  fact: { color: colors.dim, fontFamily: fonts.medium, fontSize: 13 },
  readOnly: { color: colors.faint, fontFamily: fonts.body, fontSize: 12, marginTop: 2 },
  comments: { gap: space.sm, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  section: { color: colors.faint, fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase' },
  comment: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  commentHead: { fontSize: 13 },
  commentWho: { color: colors.text, fontFamily: fonts.bold, fontSize: 13 },
  commentText: { color: colors.text, fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19, marginTop: 1 },
});
