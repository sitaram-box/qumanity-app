import { Stack } from 'expo-router';
import { colors } from '@/theme';

/** Registration wizard, the website's 4 steps (2026-12-02 redesign): About you → Your places → Sign-in → Review. */
export default function RegisterLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ink } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="places" />
      <Stack.Screen name="signin" />
      <Stack.Screen name="review" />
    </Stack>
  );
}
