/**
 * App 2.0.0: the whole app is the website's own pages in a WebView, so the app and the website are
 * always the same (owner, 26 Dec 2026). The only native parts are the ones a phone needs: the back
 * button, links that belong in other apps, downloads, a "No internet" page and the status bar.
 * The decisions themselves live in shell.logic.ts (unit-tested).
 *
 * Signing in, the language, the device number (qm_device cookie) and everything else are the
 * website's own: the WebView keeps the website's cookies like any browser.
 */

import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import type { FileDownloadEvent, ShouldStartLoadRequest, WebViewOpenWindowEvent } from 'react-native-webview/lib/WebViewTypes';
import { currentServer } from '@/api/client';
import { BRAND_OCEAN, BRAND_WHITE } from '@/brand/brand';
import { BrandLockup, BrandMantra } from '@/components/BrandLockup';
import { appUserAgent, backGoesBack, linkAction, startUrl } from './shell.logic';

// The website's paper and ink (static/css/vedic.css), so the edges of the screen match the pages.
const PAPER = '#FBFAF6';
// Owner 27 Dec 2026: the app's own opening, loading and "No internet" screens are deep ocean blue,
// and everything on them (logo, text, symbols) is white.
const OCEAN = BRAND_OCEAN;
const WHITE = BRAND_WHITE;

/** onChangeServer: test APK only; a long press on the "No internet" logo lets the tester change the Mac address. */
export function WebShell({ onChangeServer }: { onChangeServer?: () => void } = {}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // Owner 26 Dec 10:35 IST: the logo on the loading and "No internet" screens is big and clear: the Q is
  // about 40% of the screen width, kept inside the screen (the whole logo is ~2.65 Q-heights wide).
  const logo = Math.round(Math.min(width * 0.4, (width - 64) / 2.65, height * 0.3, 260));
  // Owner 27 Dec 01:50 IST: the mantra at the bottom must be easy to read: 24 on phones, up to 36 on tablets.
  const mantraSize = Math.round(Math.max(24, Math.min(logo * 0.2, 36)));
  // WebView<object>: the library's default type parameter (undefined) turns its props into `never`.
  const web = useRef<WebView<object>>(null);
  const server = currentServer();
  const [url, setUrl] = useState(startUrl(server));
  const [canGoBack, setCanGoBack] = useState(false);
  const [failed, setFailed] = useState(false);
  // True until the first page has loaded: the ocean blue loading screen is showing.
  const [opening, setOpening] = useState(true);
  const onOcean = opening || failed;
  const [keyboard, setKeyboard] = useState(0);
  // The user agent is fixed for the life of the WebView (it is read once when the view is made).
  const userAgent = useMemo(() => appUserAgent(Constants.expoConfig?.version, width, height), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Android draws edge-to-edge and doesn't shrink the window for the keyboard, so the page is lifted
  // by hand (same rule as the old app's root layout): the website then sees a shorter screen and
  // moves its own fields up, exactly as in a phone browser.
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
  // Android reports the keyboard height without the system navigation bar; iOS includes it.
  const bottom = keyboard > 0 ? keyboard + (Platform.OS === 'android' ? insets.bottom : 0) : insets.bottom;

  // Android back button: one page back, or close the app from the homepage.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (failed) {
        setFailed(false);
        web.current?.reload();
        return true;
      }
      if (backGoesBack(canGoBack, url, server)) {
        web.current?.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [canGoBack, url, server, failed]);

  const onNav = useCallback((nav: WebViewNavigation) => {
    setUrl(nav.url);
    setCanGoBack(nav.canGoBack);
  }, []);

  // Website pages load inside; email, phone and other sites open in their own apps; the rest is ignored.
  const onShouldStart = useCallback(
    (req: ShouldStartLoadRequest) => {
      const action = linkAction(req.url, server);
      if (action === 'outside') Linking.openURL(req.url).catch(() => undefined);
      return action === 'inside';
    },
    [server],
  );

  const retry = () => {
    setFailed(false);
    web.current?.reload();
  };

  return (
    <View style={[styles.root, onOcean && styles.ocean, { paddingTop: insets.top, paddingBottom: bottom }]}>
      {/* White status bar icons on the ocean blue screens, dark ones over the website's paper pages. */}
      <StatusBar style={onOcean ? 'light' : 'dark'} />
      <WebView<object>
        ref={web}
        source={{ uri: startUrl(server) }}
        style={styles.web}
        applicationNameForUserAgent={userAgent}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={onShouldStart}
        onNavigationStateChange={onNav}
        // target="_blank" links (e.g. the India data release on GitHub) go through the same rule.
        setSupportMultipleWindows={false}
        onOpenWindow={(e: WebViewOpenWindowEvent) => {
          const target = e.nativeEvent.targetUrl;
          if (linkAction(target, server) === 'inside') web.current?.injectJavaScript(`window.location.href=${JSON.stringify(target)};true;`);
          else if (linkAction(target, server) === 'outside') Linking.openURL(target).catch(() => undefined);
        }}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled={false}
        allowsBackForwardNavigationGestures
        // Photo upload uses the phone's own picker (the website's <input type="file">).
        allowFileAccess={false}
        mediaPlaybackRequiresUserAction
        startInLoadingState
        renderLoading={() => (
          <View style={styles.center}>
            <BrandLockup size={logo} variant="ocean" />
            <ActivityIndicator color={WHITE} />
            <View style={[styles.foot, { bottom: 32 }]}><BrandMantra size={mantraSize} onOcean /></View>
          </View>
        )}
        onLoadEnd={() => setOpening(false)}
        onError={() => setFailed(true)}
        // A page that crashes the WebView's renderer (low memory on old phones) is simply reloaded.
        onRenderProcessGone={() => web.current?.reload()}
        onContentProcessDidTerminate={() => web.current?.reload()}
        webviewDebuggingEnabled={__DEV__}
        // Android downloads (My data, card PDFs) go to the phone's Downloads folder with the sign-in
        // cookie attached (react-native-webview's download listener); iOS hands them to the share sheet.
        onFileDownload={({ nativeEvent }: FileDownloadEvent) => Linking.openURL(nativeEvent.downloadUrl).catch(() => undefined)}
        overScrollMode="never"
        textInteractionEnabled
      />
      {failed && (
        <View style={[StyleSheet.absoluteFill, styles.center, { paddingTop: insets.top }]}>
          <Pressable onLongPress={onChangeServer} disabled={!onChangeServer} delayLongPress={800} accessibilityRole="image">
            <BrandLockup size={logo} variant="ocean" />
          </Pressable>
          <Text style={styles.title}>No internet</Text>
          <Text style={styles.body}>Qumanity needs a connection. Check the signal or Wi-Fi, then try again.</Text>
          <Pressable onPress={retry} style={styles.button} accessibilityRole="button">
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
          <View style={[styles.foot, { bottom: 32 + bottom }]}><BrandMantra size={mantraSize} onOcean /></View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER },
  web: { flex: 1, backgroundColor: PAPER },
  // The mantra at the bottom of the screen, never under the logo (owner 26 Dec 10:26 IST).
  foot: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  ocean: { backgroundColor: OCEAN },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: OCEAN, padding: 32, gap: 14 },
  title: { color: WHITE, fontSize: 22, fontFamily: Platform.select({ android: 'serif', default: 'Georgia' }) },
  body: { color: WHITE, fontSize: 15, textAlign: 'center', maxWidth: 420, lineHeight: 22 },
  // On the ocean blue screen the button is outlined in white with bright white, larger text (owner 27 Dec 2026).
  button: { borderWidth: 2, borderColor: WHITE, backgroundColor: OCEAN, paddingVertical: 14, paddingHorizontal: 28, minHeight: 48 },
  buttonText: { color: WHITE, fontSize: 18, fontWeight: '700' },
});
