/**
 * Family Tree (website family_core "Nuclear Family Units"), phone layout: ONE unit at a time —
 * its parents' units above, the couple in the middle, children and their own units below. Tap a
 * unit to move there (a trail lets you step back). A unit you aren't a member of can be asked to
 * join. Members + "Add by Public ID" (admins) per unit.
 *
 * Until a member has activated, this screen offers "Build your Family Tree", which opens the
 * in-app 6-step Activation wizard (app/family-activate.tsx, mirroring the website's). A member a
 * relative already placed in a tree with parents (linked by Public ID) skips the wizard: the screen
 * completes their activation itself and shows the tree they were linked into.
 *
 * Membership rules are the website's (2026-10-26): you can leave an in-laws' unit any time, but not
 * your own unit (you founded it) or your birth unit while unmarried / while your parents or children
 * are active there — the website says why, and the app shows that message as-is. Admins can remove
 * members (not founders). Anyone who left or was removed needs an admin's invite to come back.
 *
 * Chat opens the unit's own group chat (chat/family/<id>) — from the Chat button, or the chat icon
 * on this unit's card and on any neighbouring unit you're a member of (tapping the card itself
 * still moves through the tree). Tapping any person opens their card (components/FamilyPersonSheet):
 * who they are, "Link to account" for someone alive who isn't on Qumanity yet (by Public ID), and
 * "Add family member" — Child / Sibling / Spouse / Parents, only the options the website accepts for
 * them (components/familyAdd.logic.ts). The website lets an admin of the right unit do these, and
 * explains otherwise. Counts are the website's cascade-aware recursive_member_count; a deceased
 * person shows 🕊️.
 *
 * 2026-12-07 (U6): the Personal tab opens on this view (FamilyTreeView embedded: no screen of its
 * own and no back arrow), as the website's Personal tab opens on its Family Tree sub-tab. The
 * /family-tree route still shows it as its own screen.
 */

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Fragment, useCallback, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '@/api/client';
import * as Q from '@/api/qumanity';
import { Avatar } from '@/components/Avatar';
import { BottomSheet } from '@/components/BottomSheet';
import { MembersSheet } from '@/components/MembersSheet';
import { PublicIdLookup } from '@/components/ProfileCard';
import { PublicIdInvite } from '@/components/PublicIdInvite';
import { BackHeader, Button, ErrorText, Lead, Screen, SectionTitle } from '@/components/ui';
import { colors, fonts, radius, space, timelineColors, tint } from '@/theme';
import { FamilyPersonSheet } from '@/components/FamilyPersonSheet';
import { addOptionsWithCascade, moveItem, type Role } from '@/components/familyAdd.logic';

const ACCENT = timelineColors.personal;

export default function FamilyTree() {
  return <FamilyTreeView />;
}

/**
 * The title row when embedded in the Personal tab: no back arrow (it is a tab, not a pushed screen)
 * and no "Family Tree" title (the sub-tab already says it) -- just the unit you're on and "Whole tree".
 */
function InlineHeader({ subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  if (!subtitle && !right) return null;
  return (
    <View style={styles.inlineHead}>
      <Text style={styles.inlineTitle} numberOfLines={1}>
        {subtitle}
      </Text>
      {right}
    </View>
  );
}

export function FamilyTreeView({ embedded = false }: { embedded?: boolean }) {
  // Embedded: the Personal tab's own Screen holds it, so no second Screen and no back arrow.
  const Shell = embedded ? Fragment : Screen;
  const Header = embedded ? InlineHeader : BackHeader;
  const router = useRouter();
  const [status, setStatus] = useState<Q.FamilyStatus | null>(null);
  const [trail, setTrail] = useState<{ id: number; name: string }[]>([]);
  const [unit, setUnit] = useState<Q.FamilyNeighborhood | null>(null);
  const [outside, setOutside] = useState<{ id: number; name: string } | null>(null); // a unit you're not in
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [members, setMembers] = useState<Q.MemberRow[] | null>(null);
  const [showMembers, setShowMembers] = useState(false);
  const [joinMsg, setJoinMsg] = useState<string>();
  const [leaving, setLeaving] = useState(false);
  const [leaveMsg, setLeaveMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // Linking a "not joined yet" person to their real account
  const [linkFor, setLinkFor] = useState<Q.FamilyPerson | null>(null);
  const [linkCode, setLinkCode] = useState('');
  const [linkFound, setLinkFound] = useState<Q.FoundPerson | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkErr, setLinkErr] = useState<string>();
  // The person sheet (tap anyone in the unit) and a one-line result after adding someone
  const [sheet, setSheet] = useState<{ person: Q.FamilyPerson; role: Role; deceased: boolean } | null>(null);
  const [notice, setNotice] = useState<string>();
  // Reordering the unit's children (eldest first), admins only.
  const [order, setOrder] = useState<Q.FamilyPerson[] | null>(null);
  const [orderBusy, setOrderBusy] = useState(false);
  const [orderMsg, setOrderMsg] = useState<string>();
  // Set once the first unit opens. The focus effect below runs again whenever you come back to this
  // screen (from Whole tree, a chat…); its closure only ever sees the first `unit` (null), so without
  // this it would jump back to your own unit and drop the trail.
  const started = useRef(false);

  const open = useCallback(async (id: number, name: string, mode: 'push' | 'reset' | 'back' = 'push') => {
    setLoading(true);
    setError(undefined);
    setJoinMsg(undefined);
    setOutside(null);
    try {
      const n = await Q.familyNeighborhood(id);
      setUnit(n);
      setTrail((t) => (mode === 'reset' ? [{ id, name: n.name }] : mode === 'back' ? t.slice(0, t.findIndex((x) => x.id === id) + 1) : [...t, { id, name: n.name }]));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setOutside({ id, name }); // exists, but you're not a member
      else setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          let s = await Q.familyStatus();
          if (!s.activated && s.linked_into_tree) {
            await Q.familyActivateLinked(); // already in a tree with parents: no wizard
            s = await Q.familyStatus();
          }
          setStatus(s);
          const mine = s.groups.find((g) => g.is_founder) ?? s.groups[0];
          if (mine && !started.current) {
            started.current = true;
            open(mine.id, mine.name, 'reset');
          }
        } catch (e) {
          setError((e as Error).message);
        }
      })();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  async function showMembersOf(id: number) {
    setMembers(null);
    setShowMembers(true);
    try {
      setMembers((await Q.familyMembers(id)).members);
    } catch (e) {
      setShowMembers(false);
      setError((e as Error).message);
    }
  }

  async function leave(u: Q.FamilyNeighborhood) {
    setLeaving(true);
    setLeaveMsg(null);
    try {
      await Q.familyLeave(u.group_id);
      // Back to a unit you're still in (your own first); this one now 404s for you.
      const s = await Q.familyStatus();
      setStatus(s);
      const next = s.groups.find((g) => g.is_founder) ?? s.groups[0];
      if (next) await open(next.id, next.name, 'reset');
      else setUnit(null);
      setLeaveMsg({ ok: true, text: `You left ${u.name}. Only an admin's invite can bring you back.` });
    } catch (e) {
      // The website's own reason (own unit / birth unit while unmarried / parents or children
      // still active) — shown as-is, nothing to bypass.
      setLeaveMsg({ ok: false, text: (e as Error).message });
    } finally {
      setLeaving(false);
    }
  }

  function confirmLeave(u: Q.FamilyNeighborhood) {
    const text = "You will stop seeing this family's chat. Your place in the family tree stays. Only an admin's invite can bring you back.";
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`Leave ${u.name}?\n${text}`)) leave(u);
      return;
    }
    Alert.alert(`Leave ${u.name}?`, text, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => leave(u) },
    ]);
  }

  // Units you are an approved member of: only these can be chatted in (others answer 404).
  const memberOf = new Set(status?.groups.map((g) => g.id) ?? []);
  const openChat = (groupId: number) => router.push({ pathname: '/chat/[kind]/[id]', params: { kind: 'family', id: String(groupId) } });

  // A unit you're an admin of: the one on screen (freshest), else from your status list.
  const adminOf = (groupId: number) =>
    unit && groupId === unit.group_id ? unit.is_admin : !!status?.groups.find((g) => g.id === groupId)?.is_admin;

  // Whole tree, centred on you if you're in the unit on screen, else on one of its founders.
  function openWholeTree() {
    if (!unit) return;
    const centre = [unit.husband, unit.wife, ...unit.unmarried_children].find((p) => p?.is_viewer) ?? unit.husband ?? unit.wife;
    if (centre) router.push({ pathname: '/family-whole-tree', params: { node: String(centre.id), name: centre.is_viewer ? 'you' : centre.name } });
  }

  // Saves the chosen order as birth order 0, 1, 2… (eldest first), then reloads the unit. A child
  // whose date of birth is known is always placed by it, whatever is chosen here.
  async function saveOrder() {
    if (!order || !unit) return;
    setOrderBusy(true);
    setOrderMsg(undefined);
    try {
      for (let i = 0; i < order.length; i++) await Q.familySetBirthOrder(order[i].id, i);
      const n = await Q.familyNeighborhood(unit.group_id);
      setUnit(n);
      const same = n.unmarried_children.every((c, i) => c.id === order[i]?.id);
      setOrder(null);
      setNotice(same ? 'Order saved.' : 'Order saved. Children whose date of birth is known are placed by it.');
    } catch (e) {
      setOrderMsg((e as Error).message);
    } finally {
      setOrderBusy(false);
    }
  }

  function openPerson(person: Q.FamilyPerson, role: Role, deceased: boolean) {
    setNotice(undefined);
    setSheet({ person, role, deceased });
  }

  // After an add: re-read this unit (and your unit list — a new spouse can found a new unit).
  async function afterAdd(message: string) {
    setSheet(null);
    setNotice(message);
    if (!unit) return;
    try {
      setUnit(await Q.familyNeighborhood(unit.group_id));
      setStatus(await Q.familyStatus());
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function startLink(p: Q.FamilyPerson) {
    setLinkFor(p);
    setLinkCode('');
    setLinkFound(null);
    setLinkErr(undefined);
  }

  async function link() {
    if (!linkFor || !linkFound || !unit) return;
    setLinkBusy(true);
    setLinkErr(undefined);
    try {
      await Q.familyLinkNode(linkFor.id, linkCode);
      setLinkFor(null);
      await open(unit.group_id, unit.name, 'back'); // reload this unit: they now show as themselves
    } catch (e) {
      setLinkErr((e as Error).message);
    } finally {
      setLinkBusy(false);
    }
  }

  async function askToJoin(id: number) {
    try {
      await Q.familyJoinRequest(id);
      setJoinMsg('Request sent. An admin of that family unit will approve it.');
    } catch (e) {
      setJoinMsg((e as Error).message);
    }
  }

  if (!status) {
    return (
      <Shell>
        <Header title="Family Tree" />
        {error ? <ErrorText>{error}</ErrorText> : <ActivityIndicator color={colors.gold} style={{ marginTop: space.xl }} />}
      </Shell>
    );
  }

  if (!status.activated) {
    return (
      <Shell>
        <Header title="Family Tree" />
        <View style={styles.empty}>
          <Ionicons name="git-network-outline" size={40} color={ACCENT} />
          <Text style={styles.emptyTitle}>Build your Family Tree</Text>
          <Lead>
            Six short steps — your parents, your status, your spouse and children — create your family units and find relatives who are
            already here. It takes about two minutes.
          </Lead>
          <Button title="Build your Family Tree" icon="git-network" onPress={() => router.push('/family-activate')} />
        </View>
      </Shell>
    );
  }

  return (
    <Shell>
      <Header
        title="Family Tree"
        subtitle={unit?.name}
        right={
          unit && !outside ? (
            <Pressable onPress={openWholeTree} accessibilityRole="button" accessibilityLabel="Whole tree" hitSlop={10} style={styles.wholeBtn}>
              <Ionicons name="git-network-outline" size={16} color={colors.gold} />
              <Text style={styles.wholeText}>Whole tree</Text>
            </Pressable>
          ) : undefined
        }
      />

      {status.groups.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {status.groups.map((g) => {
            const on = trail[0]?.id === g.id;
            return (
              <Pressable key={g.id} onPress={() => open(g.id, g.name, 'reset')} style={[styles.chip, on && { backgroundColor: ACCENT, borderColor: ACCENT }]}>
                <Text style={[styles.chipText, on && { color: colors.onAccent }]}>
                  {g.is_founder ? 'My family' : g.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {trail.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trail}>
          {trail.map((t, i) => (
            <Pressable key={`${t.id}-${i}`} onPress={() => i < trail.length - 1 && open(t.id, t.name, 'back')} hitSlop={6}>
              <Text style={[styles.trailText, i === trail.length - 1 && { color: colors.text }]}>
                {i > 0 ? '›  ' : ''}
                {t.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      <ErrorText>{error}</ErrorText>
      {loading && <ActivityIndicator color={colors.gold} style={{ marginVertical: space.md }} />}

      {outside && !loading && (
        <View style={styles.outside}>
          <Text style={styles.emptyTitle}>{outside.name}</Text>
          <Text style={styles.meta}>You are not a member of this family unit yet.</Text>
          <Button title="Ask to join" icon="hand-left-outline" variant="ghost" onPress={() => askToJoin(outside.id)} />
          {joinMsg && <Text style={styles.ok}>{joinMsg}</Text>}
          {trail.length > 0 && (
            <Button title={`Back to ${trail[trail.length - 1].name}`} variant="ghost" onPress={() => open(trail[trail.length - 1].id, trail[trail.length - 1].name, 'back')} />
          )}
        </View>
      )}

      {unit && !outside && !loading && (
        <>
          {unit.parent_groups.length > 0 && (
            <>
              <SectionTitle>Parents</SectionTitle>
              <View style={styles.parentRow}>
                {unit.parent_groups.map((p) => (
                  <UnitCard
                    key={p.group_id}
                    unit={p}
                    label={p.side === 'wife' ? "Wife's side" : "Husband's side"}
                    onPress={() => open(p.group_id, p.name)}
                    onChat={memberOf.has(p.group_id) ? () => openChat(p.group_id) : undefined}
                  />
                ))}
              </View>
              <View style={styles.connector} />
            </>
          )}

          <View style={[styles.core, unit.is_dormant && { opacity: 0.55 }]}>
            <View style={styles.coreHead}>
              <Text style={styles.coreLabel}>THIS FAMILY UNIT</Text>
              <ChatIcon name={unit.name} onPress={() => openChat(unit.group_id)} />
            </View>
            <View style={styles.couple}>
              <PersonBadge
                person={unit.husband}
                deceased={unit.founder_is_deceased.husband}
                size={58}
                onPress={(p) => openPerson(p, 'husband', unit.founder_is_deceased.husband)}
              />
              <Ionicons name="heart" size={18} color={colors.fire} style={{ marginTop: 18 }} />
              <PersonBadge person={unit.wife} deceased={unit.founder_is_deceased.wife} size={58} onPress={(p) => openPerson(p, 'wife', unit.founder_is_deceased.wife)} />
            </View>
            <Text style={styles.meta}>
              {memberCount(unit.recursive_member_count)}
              {unit.is_admin ? ' · you are an admin' : ''}
              {unit.is_dormant ? ' · remembered (both founders passed)' : ''}
            </Text>
          </View>

          {(unit.unmarried_children.length > 0 || unit.child_groups.length > 0) && (
            <>
              <View style={styles.connector} />
              {/* Eldest on the left: the website sends children oldest first (date of birth, else the order
                  an admin set here). */}
              <SectionTitle
                right={
                  unit.is_admin && unit.unmarried_children.length > 1 ? (
                    <Pressable
                      onPress={() => {
                        setOrderMsg(undefined);
                        setOrder(unit.unmarried_children);
                      }}
                      accessibilityRole="button"
                      hitSlop={8}
                    >
                      <Text style={styles.close}>Reorder</Text>
                    </Pressable>
                  ) : undefined
                }
              >
                Children
              </SectionTitle>
              {unit.unmarried_children.length > 0 && (
                <View style={styles.childRow}>
                  {unit.unmarried_children.map((c) => (
                    <PersonBadge key={c.id} person={c} size={46} onPress={(p) => openPerson(p, 'child', p.is_deceased)} />
                  ))}
                </View>
              )}
              {unit.child_groups.map((c) => (
                <UnitCard key={c.group_id} unit={c} wide onPress={() => open(c.group_id, c.name)} onChat={memberOf.has(c.group_id) ? () => openChat(c.group_id) : undefined} />
              ))}
            </>
          )}

          <View style={styles.actions}>
            <Button
              title="Chat"
              icon="chatbubbles"
              onPress={() => openChat(unit.group_id)}
              style={{ flex: 1 }}
            />
            <Button title="Members" icon="people" variant="soft" onPress={() => showMembersOf(unit.group_id)} style={{ flex: 1 }} />
            <Button title="Leave" icon="exit-outline" variant="ghost" onPress={() => confirmLeave(unit)} busy={leaving} style={{ flex: 1 }} />
          </View>
          {unit.is_admin && <PublicIdInvite label="Add to this family by Public ID" onInvite={(uid) => Q.familyInvite(unit.group_id, uid)} />}
        </>
      )}

      <BottomSheet visible={!!linkFor} onClose={() => setLinkFor(null)} style={styles.sheet}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>Who is {linkFor?.name}?</Text>
          <Pressable onPress={() => setLinkFor(null)} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
            <Text style={styles.close}>Close</Text>
          </Pressable>
        </View>
        <Text style={styles.metaText}>
          If {linkFor?.name} is already on Qumanity, type the 12-digit Public ID from their Q-Card. Check the card that appears, then tap Link: they appear as themselves in this tree.
        </Text>
        <PublicIdLookup
          code={linkCode}
          onCode={(d) => {
            setLinkCode(d);
            setLinkFound(null);
          }}
          found={linkFound}
          onFound={setLinkFound}
          action={<Button title="Link" icon="link" size="sm" onPress={link} busy={linkBusy} />}
        />
        <ErrorText>{linkErr}</ErrorText>
      </BottomSheet>

      <BottomSheet visible={!!order} onClose={() => setOrder(null)} style={styles.sheet}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>Order of the children</Text>
          <Pressable onPress={() => setOrder(null)} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
            <Text style={styles.close}>Close</Text>
          </Pressable>
        </View>
        <Text style={styles.metaText}>Eldest first. A child whose date of birth is known is always placed by it.</Text>
        {order?.map((c, i) => (
          <View key={c.id} style={styles.orderRow}>
            <Text style={styles.orderNo}>{i + 1}</Text>
            <Text style={styles.orderName} numberOfLines={1}>
              {c.name}
            </Text>
            <Pressable
              onPress={() => setOrder((o) => (o ? moveItem(o, i, -1) : o))}
              disabled={i === 0}
              accessibilityRole="button"
              accessibilityLabel={`Move ${c.name} earlier`}
              hitSlop={6}
              style={[styles.orderBtn, i === 0 && { opacity: 0.3 }]}
            >
              <Ionicons name="arrow-up" size={18} color={colors.gold} />
            </Pressable>
            <Pressable
              onPress={() => setOrder((o) => (o ? moveItem(o, i, 1) : o))}
              disabled={i === order.length - 1}
              accessibilityRole="button"
              accessibilityLabel={`Move ${c.name} later`}
              hitSlop={6}
              style={[styles.orderBtn, i === order.length - 1 && { opacity: 0.3 }]}
            >
              <Ionicons name="arrow-down" size={18} color={colors.gold} />
            </Pressable>
          </View>
        ))}
        <ErrorText>{orderMsg}</ErrorText>
        <Button title="Save order" icon="checkmark" onPress={saveOrder} busy={orderBusy} />
      </BottomSheet>

      <FamilyPersonSheet
        person={sheet?.person ?? null}
        deceased={!!sheet?.deceased}
        optionsFor={(c) => (sheet && unit ? addOptionsWithCascade(sheet.role, unit, adminOf, c) : [])}
        onOpenUnit={(groupId) => {
          setSheet(null);
          if (unit && groupId !== unit.group_id) open(groupId, '');
        }}
        canLink={!!sheet && !sheet.person.claimed && !sheet.deceased}
        onLink={() => {
          const p = sheet?.person;
          setSheet(null);
          if (p) startLink(p);
        }}
        onClose={() => setSheet(null)}
        onAdded={afterAdd}
      />

      {notice && <Text style={[styles.leaveMsg, { color: colors.earth }]}>{notice}</Text>}
      {leaveMsg && <Text style={[styles.leaveMsg, { color: leaveMsg.ok ? colors.earth : colors.danger }]}>{leaveMsg.text}</Text>}

      <MembersSheet
        visible={showMembers}
        onClose={() => setShowMembers(false)}
        title={unit ? `${unit.name} · Members` : 'Members'}
        members={members}
        showMemberCount={false}
        onRemove={
          unit?.is_admin
            ? async (uid) => {
                await Q.familyRemoveMember(unit.group_id, uid);
                // Re-read the unit from the server rather than patching a count locally: leaving the
                // chat doesn't remove anyone from the tree, so the cascade count is the server's call.
                Q.familyNeighborhood(unit.group_id).then(setUnit, () => undefined);
              }
            : undefined
        }
      />
    </Shell>
  );
}

function PersonBadge({
  person,
  size,
  onPress,
  deceased,
}: {
  person: Q.FamilyPerson | null;
  size: number;
  /** Opens the person sheet (who they are, Link to account, Add family member). */
  onPress?: (p: Q.FamilyPerson) => void;
  /** For a unit's founders: the unit's own founder_is_deceased flag. Others use person.is_deceased. */
  deceased?: boolean;
}) {
  if (!person) {
    return (
      <View style={[styles.badge, { width: size + 28 }]}>
        <View style={[styles.unknown, { width: size, height: size, borderRadius: size / 2 }]}>
          <Ionicons name="help" size={size * 0.4} color={colors.faint} />
        </View>
        <Text style={styles.badgeName}>Not added</Text>
      </View>
    );
  }
  // Someone alive who isn't on Qumanity yet can be linked to their real account (from the sheet).
  const dead = deceased ?? person.is_deceased;
  const linkable = !!onPress && !person.claimed && !dead;
  const body = (
    <>
      <View style={linkable ? [styles.dashed, { borderRadius: (size + 8) / 2 }] : undefined}>
        <Avatar user={person} size={size} color={person.is_viewer ? colors.gold : undefined} />
      </View>
      <Text style={styles.badgeName} numberOfLines={2}>
        {person.name}
      </Text>
      {dead ? (
        <Text style={styles.deceasedTag}>🕊️ Deceased</Text>
      ) : person.is_viewer ? (
        <Text style={styles.youTag}>You</Text>
      ) : linkable ? (
        <Text style={styles.linkTag}>Tap to link</Text>
      ) : (
        !person.claimed && <Text style={styles.metaSmall}>not joined yet</Text>
      )}
    </>
  );
  const spoken = `${person.name}${dead ? ', passed away' : linkable ? ', not on Qumanity yet' : ''}`;
  if (onPress) {
    return (
      <Pressable
        onPress={() => onPress(person)}
        style={({ pressed }) => [styles.badge, { width: size + 34 }, dead && { opacity: 0.55 }, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint={linkable ? 'Opens their card: link their account or add a relative' : 'Opens their card'}
      >
        {body}
      </Pressable>
    );
  }
  return (
    <View style={[styles.badge, { width: size + 34 }, dead && { opacity: 0.55 }]} accessibilityLabel={spoken}>
      {body}
    </View>
  );
}

/** Small chat shortcut on a unit card; its own tap target, so the card's tap still navigates. */
function ChatIcon({ name, onPress }: { name: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={styles.chatIcon} accessibilityRole="button" accessibilityLabel={`Chat with ${name}`}>
      <Ionicons name="chatbubbles" size={15} color={colors.gold} />
    </Pressable>
  );
}

function UnitCard({ unit, label, wide, onPress, onChat }: { unit: Q.FamilyUnitBrief; label?: string; wide?: boolean; onPress: () => void; onChat?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.unit, wide ? { marginTop: space.sm } : { flex: 1 }, unit.is_dormant && { opacity: 0.55 }, pressed && { backgroundColor: colors.panelRaised }]}
      accessibilityRole="button"
      accessibilityLabel={`Open ${unit.name}, ${memberCount(unit.recursive_member_count)}${deceasedNote(unit)}`}
    >
      {label && <Text style={styles.unitLabel}>{label}</Text>}
      <View style={styles.unitTop}>
        <View style={{ flexDirection: 'row' }}>
          {unit.husband && <FounderAvatar person={unit.husband} deceased={unit.founder_is_deceased.husband} />}
          {unit.wife && (
            <View style={{ marginLeft: unit.husband ? -8 : 0 }}>
              <FounderAvatar person={unit.wife} deceased={unit.founder_is_deceased.wife} />
            </View>
          )}
        </View>
        {/* Full-width cards keep name + count in this row; half-width parent cards (two side by side)
            stack them below, where they get the card's whole width. */}
        {wide ? <UnitText unit={unit} /> : <View style={{ flex: 1 }} />}
        {onChat && <ChatIcon name={unit.name} onPress={onChat} />}
        <Ionicons name="chevron-forward" size={16} color={colors.faint} />
      </View>
      {!wide && <UnitText unit={unit} />}
    </Pressable>
  );
}

/** A unit card's name (up to two lines) and its cascade member count (one line). */
function UnitText({ unit }: { unit: Q.FamilyUnitBrief }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.unitName} numberOfLines={2}>
        {unit.name}
      </Text>
      <Text style={styles.metaSmall} numberOfLines={1}>
        {memberCount(unit.recursive_member_count)}
      </Text>
    </View>
  );
}

/** "1 member" / "N members" — always from the website's cascade-aware recursive_member_count. */
function memberCount(n: number): string {
  return `${n} ${n === 1 ? 'member' : 'members'}`;
}

/** Spoken on a unit card: which founder(s) have passed away. */
function deceasedNote(unit: Q.FamilyUnitBrief): string {
  const gone = [unit.founder_is_deceased.husband && unit.husband?.name, unit.founder_is_deceased.wife && unit.wife?.name].filter(Boolean);
  return gone.length ? `; ${gone.join(' and ')} passed away` : '';
}

/** A founder's small avatar on a unit card, with a 🕊️ marker when they have passed away. */
function FounderAvatar({ person, deceased }: { person: Q.FamilyPerson; deceased: boolean }) {
  return (
    <View style={deceased ? { opacity: 0.6 } : undefined}>
      <Avatar user={person} size={30} />
      {deceased && (
        <View style={styles.dove}>
          <Text style={styles.doveText}>🕊️</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  inlineHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.md },
  inlineTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  empty: { alignItems: 'center', gap: space.md, marginTop: space.xl, paddingHorizontal: space.md },
  emptyTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: 17, textAlign: 'center' },
  chips: { gap: 6, paddingBottom: space.sm },
  chip: { height: 30, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, justifyContent: 'center' },
  chipText: { color: colors.dim, fontFamily: fonts.medium, fontSize: 12.5 },
  trail: { gap: 8, paddingBottom: space.sm },
  trailText: { color: colors.gold, fontFamily: fonts.medium, fontSize: 12.5 },
  outside: { alignItems: 'center', gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.panel },
  parentRow: { flexDirection: 'row', gap: space.sm },
  connector: { alignSelf: 'center', width: 2, height: 18, backgroundColor: colors.line, marginVertical: 2 },
  core: { alignItems: 'center', padding: space.md, borderRadius: radius.lg, borderWidth: 1.5, borderColor: ACCENT, backgroundColor: tint(ACCENT, '14'), gap: space.sm },
  coreHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch' },
  chatIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.panelRaised, alignItems: 'center', justifyContent: 'center' },
  coreLabel: { color: ACCENT, fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 0.8 },
  couple: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  childRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  badge: { alignItems: 'center', gap: 4 },
  unknown: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  badgeName: { color: colors.text, fontFamily: fonts.medium, fontSize: 12, textAlign: 'center' },
  youTag: { color: colors.gold, fontFamily: fonts.bold, fontSize: 10.5 },
  metaSmall: { color: colors.faint, fontFamily: fonts.body, fontSize: 10.5 },
  meta: { color: colors.dim, fontFamily: fonts.body, fontSize: 12.5, textAlign: 'center' },
  unit: { padding: space.sm, borderRadius: radius.md, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, gap: 4 },
  unitLabel: { color: colors.faint, fontFamily: fonts.bold, fontSize: 10, letterSpacing: 0.5 },
  unitTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  unitName: { color: colors.text, fontFamily: fonts.medium, fontSize: 13 },
  deceasedTag: { color: colors.dim, fontFamily: fonts.medium, fontSize: 10.5 },
  // Top-left: the bottom-right corner holds the avatar's own gender badge, and on a couple the
  // wife's avatar overlaps the husband's right side (Stage 2 visual-check fix).
  dove: {
    position: 'absolute',
    left: -4,
    top: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.panelRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doveText: { fontSize: 9 },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.lg },
  dashed: { padding: 3, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.gold },
  linkTag: { color: colors.gold, fontFamily: fonts.bold, fontSize: 10.5 },
  // The "Who is…?" link sheet; backdrop, colours, corners and the navigation-bar room come from BottomSheet.
  sheet: { padding: space.lg, paddingBottom: space.xl, gap: space.sm },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { flex: 1, color: colors.text, fontFamily: fonts.bold, fontSize: 17 },
  close: { color: colors.gold, fontFamily: fonts.medium },
  orderRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  orderNo: { width: 22, color: colors.faint, fontFamily: fonts.bold, fontSize: 13 },
  orderName: { flex: 1, color: colors.text, fontFamily: fonts.medium, fontSize: 15 },
  orderBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panelRaised },
  wholeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.sm },
  wholeText: { color: colors.gold, fontFamily: fonts.medium, fontSize: 13 },
  metaText: { color: colors.dim, fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  leaveMsg: { fontFamily: fonts.medium, fontSize: 13, textAlign: 'center', marginTop: space.md },
  ok: { color: colors.earth, fontFamily: fonts.medium, fontSize: 13, textAlign: 'center' },
});
