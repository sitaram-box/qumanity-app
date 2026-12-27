import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import { useRouter } from 'expo-router';
import { useEffect, useRef, type ComponentProps } from 'react';
import * as Q from '@/api/qumanity';
import DashboardHeader from '@/components/DashboardHeader';
import { nextOnboardingStep } from '@/components/onboarding.logic';
import { refreshChecklist } from '@/lib/checklist';
import { hasWelcomeCode } from '@/lib/welcomeCode';
import { useApp } from '@/state/app';
import { chrome, colors, fonts } from '@/theme';

type Icon = ComponentProps<typeof Ionicons>['name'];

// Open on Home (2026-11-25, mobile redesign Step 1 -- was 'public'; matches the website's own
// Chat-as-Dashboard pivot, docs/HANDOVER.md §20.1: "Home ... now the default tab"). Expo Router
// 58's <Tabs> no longer takes an initialRouteName prop (it would be silently ignored and the app
// would open on the first array entry instead); this export is the supported way.
export const unstable_settings = { initialRouteName: 'home' };

/** Home in the middle (2026-11-25, the owner's decision): Global and Public on the left, Personal and
 * Private on the right. Home (formerly "Chat", 2026-11-24 Unified Chat Architecture Step 3) is
 * the one tab that isn't a timeline -- it reads across all of them
 * (chat_core.list_my_conversations()) rather than belonging to just one -- and stays the tab the
 * app opens on (initialRouteName above). */
// Line-style icons (2026-12-07, U3), the same on every tab: the active one is marked by the
// website's gold tint and gold text (.qm-bottom-nav-btn.is-active), not by a per-timeline colour.
const TABS: { name: string; title: string; icon: Icon }[] = [
  { name: 'global', title: 'Global', icon: 'earth-outline' },
  { name: 'public', title: 'Public', icon: 'people-outline' },
  { name: 'home', title: 'Home', icon: 'chatbubbles-outline' },
  { name: 'personal', title: 'Personal', icon: 'heart-outline' },
  { name: 'private', title: 'Private', icon: 'lock-closed-outline' },
];

export default function TabsLayout() {
  // First sign-in: "Keep your key" while the website's welcome is pending (it comes back until the
  // member confirms the last 3 digits of their Private ID), then the app tour (skippable), then the
  // one-time rating. The rating stays offered on each launch until the member answers it or says
  // "No thanks". Each step moves on to the next by itself (keep-key -> tour -> rate).
  // useRouter(), not the global `router`: Expo Router 58 binds the global one only after the root
  // has rendered (and unbinds it on remounts), so calling it from a child's mount-time effect
  // throws "The imperative router is unavailable before the first render has finished". The hook's
  // router queues through React context and is valid as soon as this component renders.
  const router = useRouter();
  const { me } = useApp();
  const checked = useRef(false);
  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    // Just registered on this phone: "Keep your key" opens even if the status can't be fetched,
    // because the new Private ID is only held in memory until then.
    const justRegistered = hasWelcomeCode();
    const go = (s: Q.Onboarding | null) => {
      const next = nextOnboardingStep(s, justRegistered);
      if (next === 'welcome') router.push('/keep-key');
      else if (next === 'tour') router.push('/tour');
      else if (next === 'rate') router.push('/rate');
    };
    Q.onboarding().then(go, () => go(null));
    // Getting started: fetched on every app open, which is also when the website credits the
    // welcome bonus if every task is already done (the Private tab then shows the celebration).
    refreshChecklist();
  }, [router]);

  // 2026-11-08 (Phase 2): a Global Account's Present Location is outside the 10 Public Account
  // countries, so it has no Village/Tehsil/.../Zone group at all -- the website's own Dashboard
  // hides the Public tab/panel entirely for the same reason (templates/dashboard.html's
  // `{% if not profile.is_global_account %}`). `me.is_global_account` is server-derived, never
  // decided here. `unstable_settings.initialRouteName` above stays 'home' regardless (2026-11-25
  // mobile redesign -- was 'public' for a Public Account before that change); a Global Account's
  // actual initial tab is still whichever one is first VISIBLE, since expo-router's <Tabs> falls
  // back to the first rendered screen when the configured initial route isn't present -- not a
  // concern in practice here, since 'home' is never filtered out for a Global Account.
  const tabs = me?.is_global_account ? TABS.filter((t) => t.name !== 'public') : TABS;

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        header: () => <DashboardHeader />,
        // The website's .qm-bottom-nav: deep navy bar, a faint white top border and an upward shadow.
        tabBarStyle: {
          backgroundColor: chrome.navBg,
          borderTopColor: chrome.navBorder,
          height: 56,
          paddingTop: 4,
          shadowColor: '#0a1929',
          shadowOffset: { width: 0, height: -6 },
          shadowOpacity: 0.3,
          shadowRadius: 10,
        },
        // The active tab's gold tint as a rounded tile: the library paints the tint square on the
        // inner button, so the item clips it (overflow) to its own rounded corners.
        tabBarItemStyle: { marginHorizontal: 4, marginBottom: 6, paddingVertical: 0, borderRadius: 12, overflow: 'hidden' },
        tabBarActiveBackgroundColor: chrome.navActiveBg,
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: chrome.navText,
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 0.2, marginTop: -2 },
        sceneStyle: { backgroundColor: colors.ink },
      }}
    >
      {tabs.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color }) => <Ionicons name={t.icon} color={color as string} size={20} />,
          }}
        />
      ))}
    </Tabs>
  );
}
