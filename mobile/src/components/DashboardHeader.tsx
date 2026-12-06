/**
 * Persistent header for the signed-in timelines, laid out like the website's dashboard header
 * (templates/dashboard.html, 2026-12-01 redesign; rebuilt here 2026-12-07, U4):
 *
 *   [Orbital Q lockup]                          (search) (language) (bell) (power)
 *   Name · 4060 2408 5969 ⧉   ← tap the Public ID to copy it
 *   [ Mon, 07 Dec 2026 · 15:39 · ☉ Sagittarius · ☾ Aries ]   ← tap for the Sky screen
 *
 * The bell counts unread Personal-timeline chats + pending people-requests (polled every 30s).
 * Per the user's explicit correction, registering a new member is never offered from inside the
 * dashboard — a person must sign out first, then use Welcome's "Create my Qumanity account".
 */

import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Q from '@/api/qumanity';
import { formatPublicId } from '@/components/publicId.logic';
import { clockIn, shortDate, signOnly } from '@/components/timePill.logic';
import { Lockup } from '@/components/ui';
import { useApp } from '@/state/app';
import { chrome, colors, fonts, space } from '@/theme';

const POLL_MS = 30000;
/** The time box is fetched again this often (the date and signs move slowly); the clock ticks locally. */
const TIMEBOX_MS = 15 * 60 * 1000;
const TICK_MS = 20000;

export default function DashboardHeader() {
  const insets = useSafeAreaInsets();
  const { me, signOut } = useApp();
  const [total, setTotal] = useState(0);
  const [publicId, setPublicId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [tb, setTb] = useState<Q.TimeBox | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [langOpen, setLangOpen] = useState(false);

  useEffect(() => {
    let live = true;
    const refresh = () => Q.notificationSummary().then((s) => live && setTotal(s.total), () => undefined);
    refresh();
    const t = setInterval(refresh, POLL_MS);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    let live = true;
    Q.peopleMe().then((p) => live && setPublicId(p.public_id || null), () => undefined);
    const load = () => Q.timebox().then((d) => live && setTb(d), () => undefined);
    load();
    const fetchT = setInterval(load, TIMEBOX_MS);
    const tickT = setInterval(() => setNow(new Date()), TICK_MS);
    return () => {
      live = false;
      clearInterval(fetchT);
      clearInterval(tickT);
    };
  }, []);

  async function copyPublicId() {
    if (!publicId) return;
    await Clipboard.setStringAsync(publicId);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function confirmSignOut() {
    const doSignOut = () => {
      signOut();
    };
    if (Platform.OS === 'web') {
      // Alert.alert has no buttons on web; fall back to a plain confirm.
      if (globalThis.confirm?.('Sign out of Qumanity?')) doSignOut();
      return;
    }
    Alert.alert('Sign out', 'Sign out of Qumanity on this device?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: doSignOut },
    ]);
  }

  const date = tb ? shortDate(tb.date) : '—';
  const time = tb ? clockIn(tb.timezone, tb.time, now) : '—';
  const sun = tb ? signOnly(tb.panchang.surya_maas) : '—';
  const moon = tb ? signOnly(tb.panchang.chandra_rashi) : '—';

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 6 }]}>
      <View style={styles.top}>
        <Lockup height={40} />
        <View style={styles.actions}>
          <Dot icon="search" label="Search places and people" onPress={() => router.push('/search')} />
          <Dot icon="globe-outline" label="Language" onPress={() => setLangOpen(true)} />
          <Dot icon="notifications-outline" label={total > 0 ? `Notifications, ${total} new` : 'Notifications'} onPress={() => router.push('/notifications')}>
            {total > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{total > 99 ? '99+' : total}</Text>
              </View>
            )}
          </Dot>
          <Dot icon="power" label="Sign out" onPress={confirmSignOut} />
        </View>
      </View>

      {/* The member's identity (.qm-dash-brand-id): name, then the Public ID, which copies on tap. */}
      <View style={styles.identity}>
        <Text style={styles.name} numberOfLines={1}>
          {me?.name ?? ''}
        </Text>
        <Pressable
          onPress={copyPublicId}
          disabled={!publicId}
          hitSlop={8}
          style={styles.pid}
          accessibilityRole="button"
          accessibilityLabel={copied ? 'Public ID copied' : `Copy your Public ID ${publicId ?? ''}`}
        >
          <Text style={[styles.pidText, copied && { color: colors.gold }]}>{copied ? 'Copied!' : publicId ? formatPublicId(publicId) : '…'}</Text>
          <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={12} color={copied ? colors.gold : colors.dim} />
        </Pressable>
      </View>

      {/* The time pill (.qm-timebox-box): Day, Date, Time, Sun sign, Moon sign; opens the Sky screen. */}
      <Pressable
        onPress={() => router.push('/sky')}
        style={({ pressed }) => [styles.pill, pressed && { backgroundColor: '#354052' }]}
        accessibilityRole="button"
        accessibilityLabel={`${date}, ${time}, Sun in ${sun}, Moon in ${moon}. Open the sky and Vedic calendar`}
      >
        <Text style={styles.pillText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {`${date}   ${time}   ☉ ${sun}   ☾ ${moon}`}
        </Text>
      </Pressable>

      <LanguageMenu visible={langOpen} onClose={() => setLangOpen(false)} top={insets.top + 50} />
    </View>
  );
}

/** The website's .dq-dot: a round, gold-edged, gold-tinted button. */
function Dot({ icon, label, onPress, children }: { icon: ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void; children?: ReactNode }) {
  return (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.dot}>
      <Ionicons name={icon} size={17} color={colors.gold} />
      {children}
    </TouchableOpacity>
  );
}

/**
 * The website's language picker (partials/_lang_picker.html, .dq-menu): the member's own (up to 3)
 * languages, the preferred one filled with the gradient. The choice is saved to the account
 * (POST /api/user/languages) — the website and the Founder's Message follow it; the app's own
 * screens are English for now.
 */
function LanguageMenu({ visible, onClose, top }: { visible: boolean; onClose: () => void; top: number }) {
  const { me, refreshMe } = useApp();
  const [err, setErr] = useState<string>();
  const current = me?.preferred_language || 'en';

  async function pick(code: string) {
    setErr(undefined);
    if (code === current) return onClose();
    try {
      await Q.setPreferredLanguage(code);
      await refreshMe();
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close language menu">
        <Pressable style={[styles.menu, { top }]} onPress={() => undefined}>
          <Text style={styles.menuTitle}>Preferred language</Text>
          {(me?.languages ?? []).map((l) => {
            const on = l.code === current;
            return (
              <Pressable
                key={l.code}
                onPress={() => pick(l.code)}
                style={({ pressed }) => [styles.menuItem, pressed && !on && { backgroundColor: 'rgba(255, 153, 51, 0.12)' }]}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: on }}
              >
                {on ? <LinearGradient colors={chrome.activeGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.3 }} style={styles.menuFill} /> : null}
                <Text style={[styles.menuText, on && styles.menuTextOn]}>{l.native}</Text>
                {on ? <Ionicons name="checkmark" size={15} color={colors.onAccent} /> : null}
              </Pressable>
            );
          })}
          <Text style={styles.menuNote}>Saved to your account: the website and the Founder&apos;s Message use it.</Text>
          {err ? <Text style={styles.menuErr}>{err}</Text> : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    gap: 6,
    backgroundColor: colors.ink,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // .dq-dot-icon: 34 round, 1.5 #B8860B border, gold 18% fill, gold icon
  dot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: chrome.dotBg,
    borderWidth: 1.5,
    borderColor: chrome.dotBorder,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.ink,
  },
  badgeText: { color: '#fff', fontFamily: fonts.bold, fontSize: 9 },
  // .qm-dash-brand-name (700, cream) and .qm-dash-brand-pid (600, muted)
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flexShrink: 1, color: colors.text, fontFamily: fonts.bold, fontSize: 13.5 },
  pid: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pidText: { color: colors.dim, fontFamily: fonts.medium, fontSize: 12, letterSpacing: 0.3 },
  // .qm-timebox-box: 30 tall, round, 1.5 #B8860B border, #2A3441, #FFD700 bold 0.72rem
  pill: {
    height: 30,
    borderRadius: 15,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: chrome.strip,
    borderWidth: 1.5,
    borderColor: chrome.dotBorder,
  },
  pillText: { color: chrome.pillText, fontFamily: fonts.bold, fontSize: 11.5 },
  backdrop: { flex: 1, backgroundColor: 'rgba(10, 16, 28, 0.4)' },
  // .dq-menu: panel, gold 40% border, 14 radius, 6 padding
  menu: {
    position: 'absolute',
    right: space.lg,
    minWidth: 210,
    padding: 6,
    borderRadius: 14,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: 'rgba(201, 150, 12, 0.4)',
    shadowColor: '#0a1929',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 8,
  },
  menuTitle: { color: colors.dim, fontFamily: fonts.medium, fontSize: 11, letterSpacing: 0.4, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 4 },
  menuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 9 },
  menuFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 9 },
  menuText: { color: colors.text, fontFamily: fonts.medium, fontSize: 15 },
  menuTextOn: { color: colors.onAccent, fontFamily: fonts.bold },
  menuNote: { color: colors.faint, fontFamily: fonts.body, fontSize: 11, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 4, maxWidth: 240 },
  menuErr: { color: colors.danger, fontFamily: fonts.body, fontSize: 12, paddingHorizontal: 12, paddingBottom: 4 },
});
