import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { BrandColors, Spacing } from '@/constants/theme';
import { DetectionResultModal } from '@/features/detection/components/DetectionResultModal';
import { historyRecordToResponse } from '@/features/history/data/historyStore';
import { useDetectionHistory } from '@/features/history/hooks/useDetectionHistory';
import { DetectionHistoryRecord } from '@/types/detectionTypes';

interface HistoryViewProps {
  onGoHome?: () => void;
}

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const HistoryView: React.FC<HistoryViewProps> = ({ onGoHome }) => {
  const insets = useSafeAreaInsets();
  const { records, isLoading, error, refresh, removeRecord, clearAll } =
    useDetectionHistory();
  const [selectedRecord, setSelectedRecord] =
    useState<DetectionHistoryRecord | null>(null);

  const handleClearAll = () => {
    Alert.alert(
      'Clear History?',
      'Remove all saved detection logs from this device? Audio files are not stored here.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => {
            clearAll();
          },
        },
      ]
    );
  };

  const handleDeleteOne = (record: DetectionHistoryRecord) => {
    Alert.alert(
      'Delete Entry?',
      `Remove the analysis record for "${record.filename}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            removeRecord(record.id);
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top, 24) },
        ]}>
        <View>
          <Text style={styles.headerTitle}>Analysis History</Text>
          <Text style={styles.headerSubtitle}>
            Local metadata log ({records.length}{' '}
            {records.length === 1 ? 'record' : 'records'})
          </Text>
        </View>

        {records.length > 0 && (
          <Pressable onPress={handleClearAll} style={styles.clearBtn}>
            <Text style={styles.clearBtnText}>Clear All</Text>
          </Pressable>
        )}
      </View>

      {/* LOADING STATE */}
      {isLoading && records.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={BrandColors.cyanAccent} />
          <Text style={styles.centerSubtext}>Loading local history...</Text>
        </View>
      ) : error ? (
        /* ERROR STATE */
        <View style={styles.centerBox}>
          <Text style={styles.errorTitle}>Unable to Load History</Text>
          <Text style={styles.centerSubtext}>{error}</Text>
          <Pressable onPress={refresh} style={styles.retryBtn}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </Pressable>
        </View>
      ) : records.length === 0 ? (
        /* EMPTY STATE */
        <Animated.View
          entering={FadeInDown.duration(350)}
          style={styles.centerBox}>
          <View style={styles.emptyIconCircle}>
            <Svg width={48} height={48} viewBox="0 0 64 64" fill="none">
              <Circle
                cx="32"
                cy="32"
                r="26"
                stroke={BrandColors.electricBlue}
                strokeWidth="3"
                fill="#141A36"
              />
              <Path
                d="M 32 18 L 32 32 L 42 38"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>
          <Text style={styles.emptyTitle}>No Analyses Yet</Text>
          <Text style={styles.centerSubtext}>
            Record or upload an audio clip and run verification. Completed results will be saved here automatically.
          </Text>
          {onGoHome && (
            <Pressable onPress={onGoHome} style={styles.homeBtn}>
              <LinearGradient
                colors={[BrandColors.primaryPurple, BrandColors.electricBlue]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.homeBtnGrad}>
                <Text style={styles.homeBtnText}>Go to Home</Text>
              </LinearGradient>
            </Pressable>
          )}
        </Animated.View>
      ) : (
        /* POPULATED HISTORY LIST */
        <ScrollView
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 24) + 90 },
          ]}
          showsVerticalScrollIndicator={false}>
          {records.map((record, index) => {
            const isAuthentic = record.verdict === 'AUTHENTIC';
            const badgeColor = isAuthentic ? '#10B981' : '#EF4444';
            const badgeBg = isAuthentic
              ? 'rgba(16, 185, 129, 0.14)'
              : 'rgba(239, 68, 68, 0.14)';

            return (
              <Animated.View
                key={record.id}
                entering={FadeInDown.delay(Math.min(index * 45, 250)).duration(300)}>
                <Pressable
                  onPress={() => setSelectedRecord(record)}
                  style={({ pressed }) => [
                    styles.card,
                    pressed && styles.cardPressed,
                  ]}>
                  <View style={styles.cardTopRow}>
                    <View
                      style={[
                        styles.verdictBadge,
                        { backgroundColor: badgeBg, borderColor: badgeColor },
                      ]}>
                      <Text style={[styles.verdictText, { color: badgeColor }]}>
                        {record.verdict}
                      </Text>
                    </View>

                    <Text style={styles.timestamp}>
                      {formatDateTime(record.analyzedAtIso)}
                    </Text>
                  </View>

                  <Text style={styles.filename} numberOfLines={1}>
                    {record.filename}
                  </Text>

                  <View style={styles.cardBottomRow}>
                    <Text style={styles.metaLine}>
                      Score: {record.differentialScore >= 0 ? '+' : ''}
                      {record.differentialScore.toFixed(2)} •{' '}
                      {record.originalDurationSec.toFixed(1)}s •{' '}
                      {record.originalFormat.toUpperCase()}
                    </Text>

                    <Pressable
                      onPress={() => handleDeleteOne(record)}
                      hitSlop={10}
                      style={styles.deleteIconBtn}>
                      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"
                          stroke="#94A3B8"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </Pressable>
                  </View>
                </Pressable>
              </Animated.View>
            );
          })}
        </ScrollView>
      )}

      {/* Detail Modal for Tapped History Entry */}
      <DetectionResultModal
        visible={selectedRecord !== null}
        status={selectedRecord ? 'success' : 'idle'}
        result={selectedRecord ? historyRecordToResponse(selectedRecord) : null}
        analyzedAtIso={selectedRecord?.analyzedAtIso}
        error={null}
        onClose={() => setSelectedRecord(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  headerSubtitle: {
    color: BrandColors.secondaryText,
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  clearBtn: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  clearBtnText: {
    color: '#FCA5A5',
    fontSize: 12,
    fontWeight: '700',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.five,
    gap: Spacing.three,
    paddingBottom: 80,
  },
  emptyIconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(13, 18, 48, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(22, 139, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  errorTitle: {
    color: '#FCA5A5',
    fontSize: 18,
    fontWeight: '800',
  },
  centerSubtext: {
    color: BrandColors.secondaryText,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 300,
  },
  retryBtn: {
    paddingVertical: 11,
    paddingHorizontal: Spacing.four,
    borderRadius: 12,
    backgroundColor: BrandColors.electricBlue,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  homeBtn: {
    marginTop: Spacing.one,
    borderRadius: 22,
    overflow: 'hidden',
  },
  homeBtnGrad: {
    paddingVertical: 12,
    paddingHorizontal: Spacing.five,
  },
  homeBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  card: {
    backgroundColor: BrandColors.cardBackground,
    borderRadius: 16,
    padding: Spacing.three,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    gap: 8,
  },
  cardPressed: {
    opacity: 0.85,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  verdictBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  verdictText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  timestamp: {
    color: BrandColors.secondaryText,
    fontSize: 11.5,
    fontWeight: '500',
  },
  filename: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaLine: {
    color: BrandColors.secondaryText,
    fontSize: 12,
    fontWeight: '500',
  },
  deleteIconBtn: {
    padding: 4,
  },
});

export default HistoryView;
