import React from 'react';
import { StyleSheet, View } from 'react-native';

import { BrandColors } from '@/constants/theme';
import { VoiceShieldMainShell } from '@/features/dashboard/components/VoiceShieldMainShell';
import { OnboardingScreen } from '@/features/onboarding/components/OnboardingScreen';
import { useOnboardingCompleted } from '@/features/onboarding/data/onboardingStore';

export default function HomeScreen() {
  const [hasCompletedOnboarding, setHasCompletedOnboarding, isHydrated] =
    useOnboardingCompleted();

  if (!isHydrated) {
    return <View style={styles.hydratingBackdrop} />;
  }

  if (!hasCompletedOnboarding) {
    return (
      <OnboardingScreen
        onComplete={() => {
          setHasCompletedOnboarding(true);
        }}
      />
    );
  }

  return <VoiceShieldMainShell initialTab="home" />;
}

const styles = StyleSheet.create({
  hydratingBackdrop: {
    flex: 1,
    backgroundColor: BrandColors.primaryBackground,
  },
});
