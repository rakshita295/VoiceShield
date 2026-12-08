import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { MainAuthenticityCard } from '@/components/dashboard/MainAuthenticityCard';
import { QuickActionCards } from '@/components/dashboard/QuickActionCards';
import { RecentAnalysesEmptyState } from '@/components/dashboard/RecentAnalysesEmptyState';
import { WelcomeSection } from '@/components/dashboard/WelcomeSection';
import { Spacing } from '@/constants/theme';
import { DetectionResultModal } from '@/features/detection/components/DetectionResultModal';
import { historyRecordToResponse } from '@/features/history/data/historyStore';
import { useDetectionHistory } from '@/features/history/hooks/useDetectionHistory';
import { DetectionHistoryRecord } from '@/types/detectionTypes';

interface HomeDashboardViewProps {
  onNavigateToTab?: (tab: 'history' | 'insights' | 'settings') => void;
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  onNavigateToTab,
}) => {
  const insets = useSafeAreaInsets();
  const {
    records: historyRecords,
    isLoading: isHistoryLoading,
    error: historyError,
  } = useDetectionHistory();
  const [selectedHistoryRecord, setSelectedHistoryRecord] =
    useState<DetectionHistoryRecord | null>(null);

  const handleOpenSettings = () => {
    if (onNavigateToTab) {
      onNavigateToTab('settings');
    } else {
      router.push('/settings');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 24),
            paddingBottom: Math.max(insets.bottom, 24) + 80, // Reserve space for bottom nav bar
          },
        ]}
        showsVerticalScrollIndicator={false}>
        {/* SECTION A: Compact Premium Header */}
        <DashboardHeader onProfilePress={handleOpenSettings} />

        {/* SECTION B: Welcome Message */}
        <WelcomeSection />

        {/* SECTION C: Main Authenticity Card */}
        <MainAuthenticityCard
          onPress={() => router.push('/record')}
        />

        {/* SECTION D: Quick Action Cards (Side-by-Side) */}
        <QuickActionCards
          onRecordPress={() => router.push('/record')}
          onUploadPress={() => router.push('/upload')}
        />

        {/* SECTION E: Recent Analyses (Live Persisted History + Honest Empty State) */}
        <RecentAnalysesEmptyState
          records={historyRecords}
          isLoading={isHistoryLoading}
          error={historyError}
          onSelectRecord={(rec) => setSelectedHistoryRecord(rec)}
          onViewAllPress={() => {
            if (onNavigateToTab) {
              onNavigateToTab('history');
            }
          }}
        />
      </ScrollView>

      {/* Detail Modal for Tapped Recent History Item */}
      <DetectionResultModal
        visible={selectedHistoryRecord !== null}
        status={selectedHistoryRecord ? 'success' : 'idle'}
        result={
          selectedHistoryRecord
            ? historyRecordToResponse(selectedHistoryRecord)
            : null
        }
        analyzedAtIso={selectedHistoryRecord?.analyzedAtIso}
        error={null}
        onClose={() => setSelectedHistoryRecord(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
});

export default HomeDashboardView;

