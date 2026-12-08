import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { BrandColors, Spacing } from '@/constants/theme';
import { DetectionStatus } from '@/features/detection/hooks/useVoiceDetection';
import {
  DetectionAnalyzeResponse,
  DetectionServiceError,
} from '@/types/detectionTypes';

interface DetectionResultModalProps {
  visible: boolean;
  status: DetectionStatus;
  result: DetectionAnalyzeResponse | null;
  analyzedAtIso?: string | null;
  error: DetectionServiceError | null;
  onCancel?: () => void;
  onRetry?: () => void;
  onClose: () => void;
}

function formatAnalyzedTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0.0s';
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const mins = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

function formatSignedScore(score: number): string {
  return `${score >= 0 ? '+' : ''}${score.toFixed(3)}`;
}

export const DetectionResultModal: React.FC<DetectionResultModalProps> = ({
  visible,
  status,
  result,
  analyzedAtIso,
  error,
  onCancel,
  onRetry,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const isAuthentic = result?.verdict === 'AUTHENTIC';
  const accentColor = isAuthentic ? '#10B981' : '#EF4444';
  const accentSoftBg = isAuthentic
    ? 'rgba(16, 185, 129, 0.14)'
    : 'rgba(239, 68, 68, 0.14)';
  const accentBorder = isAuthentic
    ? 'rgba(16, 185, 129, 0.4)'
    : 'rgba(239, 68, 68, 0.45)';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (status === 'analyzing' && onCancel) {
          onCancel();
        } else {
          onClose();
        }
      }}>
      <View
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom, 20),
          },
        ]}>
        <View style={styles.sheet}>
          {/* LOADING / ANALYZING STATE */}
          {status === 'analyzing' && (
            <View style={styles.stateBox}>
              <View style={styles.spinnerRing}>
                <ActivityIndicator size="large" color={BrandColors.cyanAccent} />
              </View>
              <Text style={styles.stateTitle}>Analyzing Audio</Text>
              <Text style={styles.stateBody}>
                Uploading audio to the configured VoiceShield server and running LFCC neural analysis...
              </Text>
              {onCancel && (
                <Pressable onPress={onCancel} style={styles.cancelBtn}>
                  <Text style={styles.cancelBtnText}>Cancel Request</Text>
                </Pressable>
              )}
            </View>
          )}

          {/* ERROR STATE */}
          {status === 'error' && error && (
            <View style={styles.stateBox}>
              <View style={styles.errorIconCircle}>
                <Svg width={30} height={30} viewBox="0 0 24 24" fill="none">
                  <Circle cx="12" cy="12" r="10" stroke="#EF4444" strokeWidth="2" />
                  <Line
                    x1="12"
                    y1="8"
                    x2="12"
                    y2="13"
                    stroke="#EF4444"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <Circle cx="12" cy="16.5" r="1.2" fill="#EF4444" />
                </Svg>
              </View>

              <Text style={styles.errorTitle}>{error.title}</Text>
              <Text style={styles.stateBody}>{error.message}</Text>

              {error.code === 'NETWORK_ERROR' || error.code === 'MISSING_API_URL' ? (
                <View style={styles.hintBox}>
                  <Text style={styles.hintText}>
                    Tip: Confirm the FastAPI server is running on port 8000 and that EXPO_PUBLIC_API_URL matches your ADB reverse or local Wi-Fi IP.
                  </Text>
                </View>
              ) : null}

              <View style={styles.actionRow}>
                {error.isRetryable && onRetry && (
                  <Pressable onPress={onRetry} style={styles.retryBtn}>
                    <Text style={styles.retryBtnText}>Retry</Text>
                  </Pressable>
                )}
                <Pressable onPress={onClose} style={styles.closeBtnSecondary}>
                  <Text style={styles.closeBtnSecondaryText}>Close</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* SUCCESS / VERDICT RESULT STATE */}
          {status === 'success' && result && (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.resultScroll}>
              {/* Header Bar */}
              <View style={styles.resultHeader}>
                <Text style={styles.resultHeaderTitle}>Verification Result</Text>
                <Pressable onPress={onClose} hitSlop={10} style={styles.iconCloseBtn}>
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M18 6L6 18M6 6L18 18"
                      stroke="#A9B0CC"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </Svg>
                </Pressable>
              </View>

              {/* Prominent Verdict Card */}
              <View
                style={[
                  styles.verdictCard,
                  {
                    backgroundColor: accentSoftBg,
                    borderColor: accentBorder,
                  },
                ]}>
                <View style={[styles.verdictIconBadge, { borderColor: accentBorder }]}>
                  {isAuthentic ? (
                    <Svg width={32} height={32} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
                        stroke="#10B981"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      <Path
                        d="M9 12l2 2 4-4"
                        stroke="#10B981"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  ) : (
                    <Svg width={32} height={32} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
                        stroke="#EF4444"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      <Path
                        d="M15 9l-6 6M9 9l6 6"
                        stroke="#EF4444"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </Svg>
                  )}
                </View>

                <View style={[styles.verdictPill, { backgroundColor: accentColor }]}>
                  <Text style={styles.verdictPillText}>{result.verdict}</Text>
                </View>

                <Text style={styles.verdictHeadline}>
                  {isAuthentic
                    ? 'Likely Authentic Human Speech'
                    : 'Synthetic / Spoofed Speech Detected'}
                </Text>

                <Text style={styles.verdictRuleText}>
                  {isAuthentic
                    ? `Differential score (${formatSignedScore(result.differential_score)}) ≥ threshold (${result.threshold.toFixed(3)})`
                    : `Differential score (${formatSignedScore(result.differential_score)}) < threshold (${result.threshold.toFixed(3)})`}
                </Text>
              </View>

              {/* Warnings Returned by Backend (e.g., 4.0s truncation, resampling) */}
              {result.warnings.length > 0 && (
                <View style={styles.warningCard}>
                  <View style={styles.warningHeader}>
                    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
                        stroke="#F59E0B"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      <Line x1="12" y1="9" x2="12" y2="13" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
                      <Circle cx="12" cy="17" r="1" fill="#F59E0B" />
                    </Svg>
                    <Text style={styles.warningTitle}>Analysis Notes</Text>
                  </View>
                  {result.warnings.map((warning, idx) => (
                    <Text key={idx} style={styles.warningText}>
                      • {warning}
                    </Text>
                  ))}
                </View>
              )}

              {/* Model Metrics Grid */}
              <View style={styles.metricsGrid}>
                <View style={styles.metricTile}>
                  <Text style={styles.metricLabel}>Differential Score</Text>
                  <Text style={[styles.metricValue, { color: accentColor }]}>
                    {formatSignedScore(result.differential_score)}
                  </Text>
                </View>

                <View style={styles.metricTile}>
                  <Text style={styles.metricLabel}>Model Threshold</Text>
                  <Text style={styles.metricValue}>
                    {result.threshold.toFixed(4)}
                  </Text>
                </View>

                <View style={styles.metricTile}>
                  <Text style={styles.metricLabel}>Processing Time</Text>
                  <Text style={styles.metricValue}>
                    {result.processing_time_ms.toFixed(1)} ms
                  </Text>
                </View>

                <View style={styles.metricTile}>
                  <Text style={styles.metricLabel}>Model Version</Text>
                  <Text style={styles.metricValueSmall} numberOfLines={1}>
                    {result.model_version}
                  </Text>
                </View>
              </View>

              {/* Audio Metadata Summary */}
              <View style={styles.metaCard}>
                <Text style={styles.metaCardTitle}>Audio Details</Text>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>File Name</Text>
                  <Text style={styles.metaVal} numberOfLines={1}>
                    {result.audio_metadata.filename}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>Format</Text>
                  <Text style={styles.metaVal}>
                    {result.audio_metadata.original_format.toUpperCase()} •{' '}
                    {(result.audio_metadata.original_sample_rate / 1000).toFixed(1)} kHz
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>Original Duration</Text>
                  <Text style={styles.metaVal}>
                    {formatDuration(result.audio_metadata.original_duration_sec)}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaKey}>Analyzed Window</Text>
                  <Text style={styles.metaVal}>
                    {formatDuration(result.audio_metadata.processed_duration_sec)}
                  </Text>
                </View>
                {result.audio_metadata.source ? (
                  <View style={styles.metaRow}>
                    <Text style={styles.metaKey}>Source</Text>
                    <Text style={styles.metaVal}>
                      {result.audio_metadata.source === 'recording'
                        ? 'Microphone Recording'
                        : 'Uploaded Audio File'}
                    </Text>
                  </View>
                ) : null}
                {analyzedAtIso ? (
                  <View style={styles.metaRow}>
                    <Text style={styles.metaKey}>Analyzed At</Text>
                    <Text style={styles.metaVal}>
                      {formatAnalyzedTimestamp(analyzedAtIso)}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Honest Scientific Disclaimer */}
              <View style={styles.disclaimerBox}>
                <Text style={styles.disclaimerText}>
                  Advisory Notice: This verdict is an automated neural network score from {result.model_version}. It does not guarantee authenticity and may not detect all voice-conversion or manipulation methods.
                </Text>
              </View>

              {/* Done CTA */}
              <Pressable onPress={onClose} style={styles.doneBtn}>
                <LinearGradient
                  colors={[BrandColors.primaryPurple, BrandColors.electricBlue]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.doneBtnGradient}>
                  <Text style={styles.doneBtnText}>Done</Text>
                </LinearGradient>
              </Pressable>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(4, 6, 18, 0.84)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
  },
  sheet: {
    width: '100%',
    maxHeight: '90%',
    backgroundColor: BrandColors.secondaryBackground,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(22, 139, 255, 0.28)',
    overflow: 'hidden',
  },
  stateBox: {
    padding: Spacing.five,
    alignItems: 'center',
    gap: Spacing.three,
  },
  spinnerRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(0, 217, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(0, 217, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  errorTitle: {
    color: '#FCA5A5',
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
  stateBody: {
    color: BrandColors.secondaryText,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  errorIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1.5,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintBox: {
    width: '100%',
    backgroundColor: 'rgba(22, 139, 255, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(22, 139, 255, 0.25)',
    padding: Spacing.three,
  },
  hintText: {
    color: '#BFD9FF',
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  cancelBtn: {
    marginTop: Spacing.one,
    paddingVertical: 11,
    paddingHorizontal: Spacing.four,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  cancelBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    width: '100%',
    marginTop: Spacing.one,
  },
  retryBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: BrandColors.electricBlue,
    alignItems: 'center',
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  closeBtnSecondary: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
  },
  closeBtnSecondaryText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  resultScroll: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultHeaderTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  iconCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verdictCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: Spacing.four,
    alignItems: 'center',
    gap: Spacing.two,
  },
  verdictIconBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(7, 8, 23, 0.55)',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verdictPill: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 12,
  },
  verdictPillText: {
    color: '#070817',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  verdictHeadline: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  verdictRuleText: {
    color: '#D5DCF5',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  warningCard: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    padding: Spacing.three,
    gap: 4,
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  warningTitle: {
    color: '#FBBF24',
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  warningText: {
    color: '#FDE68A',
    fontSize: 12,
    lineHeight: 17,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  metricTile: {
    width: '48%',
    backgroundColor: BrandColors.cardBackground,
    borderRadius: 14,
    padding: Spacing.three,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    gap: 4,
  },
  metricLabel: {
    color: BrandColors.secondaryText,
    fontSize: 11,
    fontWeight: '600',
  },
  metricValue: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  metricValueSmall: {
    color: BrandColors.cyanAccent,
    fontSize: 13,
    fontWeight: '800',
  },
  metaCard: {
    backgroundColor: BrandColors.cardBackground,
    borderRadius: 16,
    padding: Spacing.three,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    gap: 8,
  },
  metaCardTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  metaKey: {
    color: BrandColors.secondaryText,
    fontSize: 12,
    fontWeight: '500',
  },
  metaVal: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    maxWidth: '62%',
    textAlign: 'right',
  },
  disclaimerBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 12,
    padding: Spacing.three,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  disclaimerText: {
    color: BrandColors.secondaryText,
    fontSize: 11.5,
    lineHeight: 16.5,
  },
  doneBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 2,
  },
  doneBtnGradient: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});

export default DetectionResultModal;
