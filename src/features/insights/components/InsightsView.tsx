import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { BrandColors, Spacing } from '@/constants/theme';
import { DetectionResultModal } from '@/features/detection/components/DetectionResultModal';
import { historyRecordToResponse } from '@/features/history/data/historyStore';
import { useDetectionHistory } from '@/features/history/hooks/useDetectionHistory';
import { DetectionHistoryRecord } from '@/types/detectionTypes';

interface InsightsViewProps {
  onGoHome?: () => void;
}

const CALIBRATED_THRESHOLD = -2.417969;

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function formatSignedScore(score: number): string {
  return `${score >= 0 ? '+' : ''}${score.toFixed(3)}`;
}

export const InsightsView: React.FC<InsightsViewProps> = ({ onGoHome }) => {
  const insets = useSafeAreaInsets();
  const { records, isLoading, error, refresh } = useDetectionHistory();
  const [selectedRecord, setSelectedRecord] =
    useState<DetectionHistoryRecord | null>(null);

  const stats = useMemo(() => {
    const total = records.length;
    if (total === 0) {
      return {
        total: 0,
        authenticCount: 0,
        spoofedCount: 0,
        authenticPct: 0,
        spoofedPct: 0,
        recordingCount: 0,
        uploadCount: 0,
        otherSourceCount: 0,
        avgScore: null as number | null,
      };
    }

    let authenticCount = 0;
    let spoofedCount = 0;
    let recordingCount = 0;
    let uploadCount = 0;
    let otherSourceCount = 0;
    let scoreSum = 0;

    for (const r of records) {
      if (r.verdict === 'AUTHENTIC') authenticCount += 1;
      else spoofedCount += 1;

      if (r.source === 'recording') recordingCount += 1;
      else if (r.source === 'upload') uploadCount += 1;
      else otherSourceCount += 1;

      scoreSum += r.differentialScore;
    }

    return {
      total,
      authenticCount,
      spoofedCount,
      authenticPct: (authenticCount / total) * 100,
      spoofedPct: (spoofedCount / total) * 100,
      recordingCount,
      uploadCount,
      otherSourceCount,
      avgScore: scoreSum / total,
    };
  }, [records]);

  const recentActivity = records.slice(0, 5);

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 24),
            paddingBottom: Math.max(insets.bottom, 24) + 92,
          },
        ]}
        showsVerticalScrollIndicator={false}>
        {/* Header */}
        <Animated.View entering={FadeInDown.duration(320)} style={styles.header}>
          <Text style={styles.headerTitle}>Insights</Text>
          <Text style={styles.headerSubtitle}>
            Computed directly from your local VoiceShield analysis history
          </Text>
        </Animated.View>

        {/* LOADING STATE */}
        {isLoading && records.length === 0 ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={BrandColors.cyanAccent} />
            <Text style={styles.stateBody}>Computing analytics from local history...</Text>
          </View>
        ) : error && records.length === 0 ? (
          /* ERROR STATE */
          <View style={styles.stateCard}>
            <Text style={styles.errorTitle}>Unable to Load Insights</Text>
            <Text style={styles.stateBody}>{error}</Text>
            <Pressable onPress={refresh} style={styles.retryBtn}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : stats.total === 0 ? (
          /* EMPTY STATE */
          <Animated.View
            entering={FadeInDown.delay(60).duration(350)}
            style={styles.stateCard}>
            <View style={styles.emptyIconCircle}>
              <Svg width={44} height={44} viewBox="0 0 64 64" fill="none">
                <Rect x="10" y="36" width="9" height="18" rx="3" fill="#168BFF" />
                <Rect x="23" y="24" width="9" height="30" rx="3" fill="#00D9FF" />
                <Rect x="36" y="14" width="9" height="40" rx="3" fill="#C040FF" />
                <Rect x="49" y="28" width="9" height="26" rx="3" fill="#A020F0" />
              </Svg>
            </View>
            <Text style={styles.emptyTitle}>No Analysis Data Yet</Text>
            <Text style={styles.stateBody}>
              Record or upload an audio clip and run verification to see real Authentic vs Spoofed counts, source breakdown, and average differential scores here.
            </Text>
            {onGoHome && (
              <Pressable onPress={onGoHome} style={styles.homeBtn}>
                <LinearGradient
                  colors={[BrandColors.primaryPurple, BrandColors.electricBlue]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.homeBtnGrad}>
                  <Text style={styles.homeBtnText}>Analyze Audio</Text>
                </LinearGradient>
              </Pressable>
            )}
          </Animated.View>
        ) : (
          /* REAL ANALYTICS CONTENT */
          <>
            {/* Top Summary Tiles */}
            <Animated.View
              entering={FadeInDown.delay(60).duration(350)}
              style={styles.kpiGrid}>
              <View style={styles.kpiTile}>
                <Text style={styles.kpiLabel}>Total Analyses</Text>
                <Text style={styles.kpiValue}>{stats.total}</Text>
                <Text style={styles.kpiHint}>Saved locally</Text>
              </View>

              <View style={styles.kpiTile}>
                <Text style={styles.kpiLabel}>Avg Differential Score</Text>
                <Text
                  style={[
                    styles.kpiValue,
                    {
                      color:
                        (stats.avgScore ?? 0) >= CALIBRATED_THRESHOLD
                          ? '#10B981'
                          : '#EF4444',
                    },
                  ]}>
                  {stats.avgScore !== null
                    ? formatSignedScore(stats.avgScore)
                    : '—'}
                </Text>
                <Text style={styles.kpiHint}>
                  Threshold τ = {CALIBRATED_THRESHOLD.toFixed(3)}
                </Text>
              </View>
            </Animated.View>

            {/* Verdict Distribution Card */}
            <Animated.View
              entering={FadeInDown.delay(120).duration(350)}
              style={styles.card}>
              <Text style={styles.cardTitle}>Verdict Distribution</Text>

              {/* Authentic row */}
              <View style={styles.barBlock}>
                <View style={styles.barLabelRow}>
                  <Text style={[styles.barLabel, { color: '#10B981' }]}>
                    AUTHENTIC
                  </Text>
                  <Text style={styles.barNumbers}>
                    {stats.authenticCount} ({stats.authenticPct.toFixed(1)}%)
                  </Text>
                </View>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${Math.round(stats.authenticPct)}%`,
                        backgroundColor: '#10B981',
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Spoofed row */}
              <View style={styles.barBlock}>
                <View style={styles.barLabelRow}>
                  <Text style={[styles.barLabel, { color: '#EF4444' }]}>
                    SPOOFED
                  </Text>
                  <Text style={styles.barNumbers}>
                    {stats.spoofedCount} ({stats.spoofedPct.toFixed(1)}%)
                  </Text>
                </View>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${Math.round(stats.spoofedPct)}%`,
                        backgroundColor: '#EF4444',
                      },
                    ]}
                  />
                </View>
              </View>
            </Animated.View>

            {/* Recording vs Upload Breakdown */}
            <Animated.View
              entering={FadeInDown.delay(180).duration(350)}
              style={styles.card}>
              <Text style={styles.cardTitle}>Input Source Breakdown</Text>
              <View style={styles.sourceRow}>
                <View style={styles.sourceTile}>
                  <Text style={styles.sourceCount}>{stats.recordingCount}</Text>
                  <Text style={styles.sourceLabel}>Recordings</Text>
                </View>
                <View style={styles.sourceDivider} />
                <View style={styles.sourceTile}>
                  <Text style={styles.sourceCount}>{stats.uploadCount}</Text>
                  <Text style={styles.sourceLabel}>Uploaded Files</Text>
                </View>
                {stats.otherSourceCount > 0 && (
                  <>
                    <View style={styles.sourceDivider} />
                    <View style={styles.sourceTile}>
                      <Text style={styles.sourceCount}>
                        {stats.otherSourceCount}
                      </Text>
                      <Text style={styles.sourceLabel}>Other</Text>
                    </View>
                  </>
                )}
              </View>
            </Animated.View>

            {/* Recent Detection Activity */}
            <Animated.View
              entering={FadeInDown.delay(240).duration(350)}
              style={styles.card}>
              <Text style={styles.cardTitle}>Recent Detection Activity</Text>
              {recentActivity.map((item) => {
                const isAuth = item.verdict === 'AUTHENTIC';
                const badgeColor = isAuth ? '#10B981' : '#EF4444';
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setSelectedRecord(item)}
                    style={({ pressed }) => [
                      styles.activityRow,
                      pressed && { opacity: 0.8 },
                    ]}>
                    <View style={styles.activityLeft}>
                      <Text style={styles.activityFile} numberOfLines={1}>
                        {item.filename}
                      </Text>
                      <Text style={styles.activitySub}>
                        {formatTimestamp(item.analyzedAtIso)} • Score{' '}
                        {formatSignedScore(item.differentialScore)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.miniPill,
                        {
                          borderColor: badgeColor,
                          backgroundColor: isAuth
                            ? 'rgba(16, 185, 129, 0.14)'
                            : 'rgba(239, 68, 68, 0.14)',
                        },
                      ]}>
                      <Text style={[styles.miniPillText, { color: badgeColor }]}>
                        {item.verdict}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </Animated.View>
          </>
        )}

        {/* Honest Model Limitations Card (Always Visible) */}
        <Animated.View
          entering={FadeInDown.delay(280).duration(350)}
          style={styles.limitationsCard}>
          <View style={styles.limitationsHeader}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Path
                d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <Line
                x1="12"
                y1="9"
                x2="12"
                y2="13"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <Circle cx="12" cy="17" r="1" fill="#F59E0B" />
            </Svg>
            <Text style={styles.limitationsTitle}>Model Limitations</Text>
          </View>
          <Text style={styles.limitationsItem}>
            • Only the first 4.0 seconds of audio (at 16 kHz mono) are evaluated by VoiceShield-CMVN-V2.
          </Text>
          <Text style={styles.limitationsItem}>
            • Trained on ASVspoof 2019 Logical Access (Eval EER 8.74%). Performance is strongest on conventional TTS/vocoders and weaker on waveform-filtering and CycleGAN voice conversion attacks.
          </Text>
          <Text style={styles.limitationsItem}>
            • Heavy background noise, aggressive compression, or real-world telephony distortion can shift differential scores. Treat verdicts as advisory signals, not guarantees of authenticity.
          </Text>
        </Animated.View>
      </ScrollView>

      {/* Reopen Full Details for Any Recent Activity Item */}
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
  scrollContent: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  header: {
    marginBottom: 4,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  headerSubtitle: {
    color: BrandColors.secondaryText,
    fontSize: 13,
    fontWeight: '500',
    marginTop: 4,
    lineHeight: 18,
  },
  stateCard: {
    backgroundColor: BrandColors.cardBackground,
    borderRadius: 20,
    padding: Spacing.five,
    borderWidth: 1,
    borderColor: 'rgba(22, 139, 255, 0.2)',
    alignItems: 'center',
    gap: Spacing.three,
  },
  emptyIconCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: 'rgba(13, 18, 48, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(192, 64, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  errorTitle: {
    color: '#FCA5A5',
    fontSize: 18,
    fontWeight: '800',
  },
  stateBody: {
    color: BrandColors.secondaryText,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  retryBtn: {
    paddingVertical: 10,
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
  kpiGrid: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  kpiTile: {
    flex: 1,
    backgroundColor: BrandColors.cardBackground,
    borderRadius: 18,
    padding: Spacing.three,
    borderWidth: 1,
    borderColor: 'rgba(22, 139, 255, 0.22)',
    gap: 4,
  },
  kpiLabel: {
    color: BrandColors.secondaryText,
    fontSize: 11.5,
    fontWeight: '600',
  },
  kpiValue: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
  },
  kpiHint: {
    color: BrandColors.secondaryText,
    fontSize: 10.5,
    fontWeight: '500',
  },
  card: {
    backgroundColor: BrandColors.cardBackground,
    borderRadius: 18,
    padding: Spacing.three,
    borderWidth: 1,
    borderColor: 'rgba(22, 139, 255, 0.2)',
    gap: 12,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
  barBlock: {
    gap: 6,
  },
  barLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  barLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  barNumbers: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  barTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 6,
  },
  sourceTile: {
    alignItems: 'center',
    flex: 1,
    gap: 4,
  },
  sourceCount: {
    color: BrandColors.cyanAccent,
    fontSize: 22,
    fontWeight: '900',
  },
  sourceLabel: {
    color: BrandColors.secondaryText,
    fontSize: 12,
    fontWeight: '600',
  },
  sourceDivider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  activityLeft: {
    flex: 1,
    gap: 2,
  },
  activityFile: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  activitySub: {
    color: BrandColors.secondaryText,
    fontSize: 11.5,
    fontWeight: '500',
  },
  miniPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  miniPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  limitationsCard: {
    backgroundColor: 'rgba(245, 158, 11, 0.09)',
    borderRadius: 18,
    padding: Spacing.three,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    gap: 6,
  },
  limitationsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  limitationsTitle: {
    color: '#FBBF24',
    fontSize: 14,
    fontWeight: '800',
  },
  limitationsItem: {
    color: '#FDE68A',
    fontSize: 12,
    lineHeight: 17.5,
  },
});

export default InsightsView;
