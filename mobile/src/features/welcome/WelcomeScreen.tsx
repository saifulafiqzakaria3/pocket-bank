import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function WelcomeScreen() {
  return (
    <SafeAreaView style={styles.container}>
      {/* accessibilityRole="header" lets VoiceOver/TalkBack jump to it, and lets tests find it by role */}
      <Text accessibilityRole="header" style={styles.title}>
        Pocket Bank
      </Text>
      <Text style={styles.tagline}>Banking that fits in your pocket.</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
  },
  tagline: {
    fontSize: 17,
    textAlign: 'center',
  },
});
