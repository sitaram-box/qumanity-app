/**
 * The website's cosmic page background (cosmic.css: a deep → mid → deep gradient with a soft
 * saffron glow top-left and a gold glow top-right), drawn behind a screen's content. Each
 * full-screen root draws its own, so a screen sliding in never shows the one beneath it.
 */

import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { cosmic } from '@/theme';

export function CosmicBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={cosmic.base} locations={cosmic.baseStops} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={cosmic.saffronGlow} start={{ x: 0.1, y: 0 }} end={{ x: 0.7, y: 0.45 }} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={cosmic.goldGlow} start={{ x: 0.9, y: 0.05 }} end={{ x: 0.35, y: 0.5 }} style={StyleSheet.absoluteFill} />
    </View>
  );
}
