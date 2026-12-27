import { Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import { Inter_400Regular, Inter_500Medium, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Keyboard, Platform, View } from 'react-native';
import { SafeAreaInsetsContext, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import PoemsMarquee from '@/components/PoemsMarquee';
import { UpdateBanner } from '@/components/UpdateBanner';
import { Logo } from '@/components/ui';
import { QM_MARQUEE_ENABLED } from '@/config';
import { AppProvider, useApp } from '@/state/app';
import { colors } from '@/theme';
import { QM_WEB_SHELL } from '@/shell/shell.logic';
import { WebShell } from '@/shell/WebShell';
import { TestServerGate } from '@/shell/TestServer';
import { QM_TEST_BUILD } from '@/api/client';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Fraunces_600SemiBold, Fraunces_700Bold, Inter_400Regular, Inter_500Medium, Inter_700Bold });
  // App 2.0.0 (owner, 26 Dec 2026): the app is the website's own pages, so it works exactly like the
  // website. The native screens below stay in the code for one release, reachable only in a test
  // build with EXPO_PUBLIC_QM_WEB_SHELL=false, and are removed once 2.0.0 is tested on real phones.
  if (QM_WEB_SHELL) {
    return (
      <SafeAreaProvider>
        {/* The test APK (EAS profile "mactest") first asks for the Mac's address; release builds go straight in. */}
        {QM_TEST_BUILD ? <TestServerGate /> : <WebShell />}
        {/* "A new version is available": only a new shell needs a new APK now. */}
        {fontsLoaded && <UpdateBanner />}
      </SafeAreaProvider>
    );
  }
  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="light" />
        <BottomMarqueeLayout showMarquee={fontsLoaded}>
          <Navigator ready={fontsLoaded} />
        </BottomMarqueeLayout>
        {/* "A new version is available" card over every screen (signed in or out); silent if offline. */}
        {fontsLoaded && <UpdateBanner />}
      </AppProvider>
    </SafeAreaProvider>
  );
}

/**
 * The poems marquee is the bottom strip of every screen (signed in or out), under the tab bar,
 * and it never hides: while a keyboard is open the whole app — marquee included — sits above
 * the keyboard, so the message box is above the marquee and the marquee just above the keys.
 * This one place handles the keyboard for every screen (Android draws edge-to-edge and does not
 * resize the window by itself). Screens above no longer touch the bottom edge, so their bottom
 * safe-area inset is 0 (SafeAreaView measures that itself; hook users, like the tab bar, get it
 * from this context).
 */
function BottomMarqueeLayout({ showMarquee, children }: { showMarquee: boolean; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      setKeyboard(e.endCoordinates?.height ?? 0),
    );
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.ink }}>
      <SafeAreaInsetsContext.Provider value={{ ...insets, bottom: 0 }}>
        <View style={{ flex: 1 }}>{children}</View>
      </SafeAreaInsetsContext.Provider>
      {/* Android reports the keyboard height without the system navigation bar; iOS includes it. */}
      <View
        style={{
          paddingBottom: keyboard > 0 ? keyboard + (Platform.OS === 'android' ? insets.bottom : 0) : insets.bottom,
          backgroundColor: colors.panel,
        }}
      >
        {/* Off unless QM_MARQUEE_ENABLED (src/config.ts); the strip collapses to the safe-area inset. */}
        {showMarquee && QM_MARQUEE_ENABLED && <PoemsMarquee />}
      </View>
    </View>
  );
}

/** Signed out: welcome, sign-in, registration, recovery. Signed in: the 4 timelines and their screens. */
function Navigator({ ready }: { ready: boolean }) {
  const { stage } = useApp();
  if (!ready || stage === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', gap: 24 }}>
        <Logo size={120} />
        <ActivityIndicator color={colors.gold} />
      </View>
    );
  }
  const signedIn = stage === 'ready';
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ink } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="founders-message" />
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="forgot-pin" />
        <Stack.Screen name="recover-id" />
        <Stack.Screen name="recover-family" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="keep-key" options={{ animation: 'fade' }} />
        <Stack.Screen name="tour" options={{ animation: 'fade' }} />
        <Stack.Screen name="rate" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="chat/[kind]/[id]" />
        <Stack.Screen name="groups/[category]" />
        <Stack.Screen name="groups/create" />
        <Stack.Screen name="private-groups" />
        <Stack.Screen name="personal-details" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="wallet" />
        <Stack.Screen name="account-ids" />
        <Stack.Screen name="council" />
        <Stack.Screen name="election-history" />
        <Stack.Screen name="sky" />
        <Stack.Screen name="family-tree" />
        {/* Pinch/drag canvas: no edge-swipe back (it would fight a drag); the Back button works. */}
        <Stack.Screen name="family-whole-tree" options={{ gestureEnabled: false }} />
        <Stack.Screen name="family-activate" />
        <Stack.Screen name="profile-change" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="place/[level]/[id]" />
        <Stack.Screen name="search" options={{ animation: 'fade' }} />
        <Stack.Screen name="explore/[id]" />
      </Stack.Protected>
    </Stack>
  );
}
