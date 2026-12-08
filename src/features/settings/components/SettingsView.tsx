import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { BrandColors, Spacing } from '@/constants/theme';
import { useDetectionHistory } from '@/features/history/hooks/useDetectionHistory';
import { setOnboardingCompleted } from '@/features/onboarding/data/onboardingStore';
import {
  checkBackendHealth,
  getActiveApiBaseUrl,
  getApiBaseUrl,
  getDevServerHostIp,
} from '@/services/detectionService';
import {
  BackendHealthResponse,
  DetectionServiceError,
} from '@/types/detectionTypes';

interface SettingsViewProps {
  onGoHome?: () => void;
}

type ConnectionState =
  | 'idle'
  | 'checking'
  | 'connected'
  | 'degraded'
  | 'unconfigured'
  | 'error';

const DEFAULT_MODEL_VERSION = 'VoiceShield-CMVN-V2';
const DEFAULT_THRESHOLD = -2.417969;

export const SettingsView: React.FC<SettingsViewProps> = () => {
  const insets = useSafeAreaInsets();
  const configuredUrl = getApiBaseUrl();
  const activeUrl = getActiveApiBaseUrl();
  const detectedHost = getDevServerHostIp();
  const { records, clearAll } = useDetectionHistory();

  const [connState, setConnState] = useState<ConnectionState>(
    configuredUrl ? 'idle' : 'unconfigured'
  );
  const [healthData, setHealthData] = useState<BackendHealthResponse | null>(
    null
  );
  const [connError, setConnError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [isClearingHistory, setIsClearingHistory] = useState(false);

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const appName = Constants.expoConfig?.name ?? 'voiceshield-mobile';

  const handleTestConnection = useCallback(async () => {
    if (!configuredUrl) {
      setConnState('unconfigured');
      setHealthData(null);
      setConnError(
        'EXPO_PUBLIC_API_URL is not configured. Add it to .env and restart Expo.'
      );
      return;
    }

    try {
      setConnState('checking');
      setConnError(null);
      setActionMessage(null);
      console.log('[VoiceShield Settings] Testing connection to configured URL:', configuredUrl);

      const response = await checkBackendHealth();
      console.log('[VoiceShield Settings] Health check response:', response);
      setHealthData(response);

      if (response.ready && response.model_loaded) {
        setConnState('connected');
      } else {
        setConnState('degraded');
        setConnError(
          'Backend is reachable, but the ML model is not loaded or ready.'
        );
      }
    } catch (err: unknown) {
      console.warn('[VoiceShield Settings] Health check caught error:', err);
      setHealthData(null);
      setConnState('error');
      if (err instanceof DetectionServiceError) {
        setConnError(err.message);
      } else if (err instanceof Error) {
        setConnError(err.message);
      } else {
        setConnError('Unable to reach the configured VoiceShield server.');
      }
    }
  }, [configuredUrl]);

  const handleClearHistory = () => {
    if (records.length === 0) return;

    Alert.alert(
      'Clear Analysis History?',
      `This will permanently remove all ${records.length} saved detection ${records.length === 1 ? 'record' : 'records'} from local storage on this device.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsClearingHistory(true);
              setActionMessage(null);
              await clearAll();
              setActionMessage('Analysis history cleared from this device.');
            } catch {
              setActionMessage('Failed to clear local analysis history.');
            } finally {
              setIsClearingHistory(false);
            }
          },
        },
      ]
    );
  };

  const handleReplayOnboarding = async () => {
    await setOnboardingCompleted(false);
    router.push('/onboarding');
  };

  const statusMeta = (() => {
    switch (connState) {
      case 'connected':
        return {
          label: 'CONNECTED & READY',
          color: '#10B981',
          bg: 'rgba(16, 185, 129, 0.14)',
        };
      case 'degraded':
        return {
          label: 'DEGRADED (MODEL UNLOADED)',
          color: '#F59E0B',
          bg: 'rgba(245, 158, 11, 0.14)',
        };
      case 'checking':
        return {
          label: 'TESTING CONNECTION...',
          color: BrandColors.cyanAccent,
          bg: 'rgba(0, 217, 255, 0.14)',
        };
      case 'unconfigured':
        return {
          label: 'URL NOT CONFIGURED',
          color: '#F59E0B',
          bg: 'rgba(245, 158, 11, 0.14)',
        };
      case 'error':
        return {
          label: 'UNREACHABLE',
          color: '#EF4444',
          bg: 'rgba(239, 68, 68, 0.14)',
        };
      default:
        return {
          label: 'NOT TESTED YET',
          color: BrandColors.secondaryText,
          bg: 'rgba(169, 176, 204, 0.12)',
        };
    }
  })();

  const displayedModel = healthData?.model_version ?? DEFAULT_MODEL_VERSION;
  const displayedThreshold =
    healthData?.threshold !== null && healthData?.threshold !== undefined
      ? healthData.threshold
      : DEFAULT_THRESHOLD;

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
          <Text style={styles.headerTitle}>Settings</Text>
          <Text style={styles.headerSubtitle}>
            Backend connection, model reference, history, and privacy details
          </Text>
        </Animated.View>

        {/* 1. Backend Connection Card */}
        <Animated.View
          entering={FadeInDown.delay(60).duration(350)}
          style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Backend Server</Text>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusMeta.bg, borderColor: statusMeta.color },
              ]}>
              <View
                style={[styles.statusDot, { backgroundColor: statusMeta.color }]}
              />
              <Text style={[styles.statusText, { color: statusMeta.color }]}>
                {statusMeta.label}
              </Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Configured API URL</Text>
            <Text
              style={[
                styles.infoValue,
                !configuredUrl && { color: '#FBBF24' },
              ]}
              numberOfLines={2}>
              {configuredUrl ?? 'Not set (EXPO_PUBLIC_API_URL)'}
            </Text>
          </View>

          {activeUrl && activeUrl !== configuredUrl && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Active Connection</Text>
              <Text style={[styles.infoValue, { color: '#10B981' }]} numberOfLines={2}>
                {activeUrl}
              </Text>
            </View>
          )}

          {detectedHost && (!activeUrl || activeUrl === configuredUrl) && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Host LAN IP</Text>
              <Text style={styles.infoValue} numberOfLines={1}>
                {detectedHost}
              </Text>
            </View>
          )}

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Health Endpoint</Text>
            <Text style={styles.infoValue}>GET /api/v1/health</Text>
          </View>

          {healthData && (
            <>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Inference Device</Text>
                <Text style={styles.infoValue}>
                  {healthData.device.toUpperCase()}
                </Text>
              </View>
              {healthData.checkpoint_epoch !== null && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Checkpoint Epoch</Text>
                  <Text style={styles.infoValue}>
                    Epoch {healthData.checkpoint_epoch}
                  </Text>
                </View>
              )}
            </>
          )}

          {connError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{connError}</Text>
            </View>
          )}

          <Pressable
            onPress={handleTestConnection}
            disabled={connState === 'checking'}
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed && { opacity: 0.85 },
            ]}>
            <LinearGradient
              colors={[BrandColors.primaryPurple, BrandColors.electricBlue]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryBtnGradient}>
              {connState === 'checking' ? (
                <>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Testing Connection...</Text>
                </>
              ) : (
                <>
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M22 12h-4l-3 9L9 3l-3 9H2"
                      stroke="#FFFFFF"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                  <Text style={styles.primaryBtnText}>Test Backend Connection</Text>
                </>
              )}
            </LinearGradient>
          </Pressable>
        </Animated.View>

        {/* 2. Model & Detection Threshold Card */}
        <Animated.View
          entering={FadeInDown.delay(120).duration(350)}
          style={styles.card}>
          <Text style={styles.cardTitle}>Detection Model & Threshold</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Active Model</Text>
            <Text style={[styles.infoValue, { color: BrandColors.cyanAccent }]}>
              {displayedModel}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Architecture</Text>
            <Text style={styles.infoValue}>LFCC-CMVN CNN-BiLSTM</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Calibrated Threshold (τ)</Text>
            <Text style={styles.infoValue}>{displayedThreshold.toFixed(6)}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Decision Rule</Text>
            <Text style={styles.infoValue}>Score ≥ τ → AUTHENTIC</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Analyzed Window</Text>
            <Text style={styles.infoValue}>First 4.0s @ 16 kHz Mono</Text>
          </View>
        </Animated.View>

        {/* 3. Data & App Actions Card */}
        <Animated.View
          entering={FadeInDown.delay(180).duration(350)}
          style={styles.card}>
          <Text style={styles.cardTitle}>Data & Experience</Text>

          {actionMessage && (
            <View style={styles.successBanner}>
              <Text style={styles.successBannerText}>{actionMessage}</Text>
            </View>
          )}

          <Pressable
            onPress={handleClearHistory}
            disabled={records.length === 0 || isClearingHistory}
            style={({ pressed }) => [
              styles.actionRowBtn,
              records.length === 0 && styles.disabledRowBtn,
              pressed && { opacity: 0.8 },
            ]}>
            <View style={styles.actionRowLeft}>
              <View style={styles.dangerIconBox}>
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"
                    stroke="#EF4444"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>
              <View style={styles.actionTextCol}>
                <Text style={styles.actionTitle}>Clear Analysis History</Text>
                <Text style={styles.actionSubtitle}>
                  {records.length === 0
                    ? 'No saved detection records'
                    : `${records.length} metadata ${records.length === 1 ? 'record' : 'records'} stored locally`}
                </Text>
              </View>
            </View>
            {isClearingHistory ? (
              <ActivityIndicator size="small" color="#EF4444" />
            ) : (
              <Text
                style={[
                  styles.dangerActionText,
                  records.length === 0 && { opacity: 0.45 },
                ]}>
                Clear
              </Text>
            )}
          </Pressable>

          <Pressable
            onPress={handleReplayOnboarding}
            style={({ pressed }) => [
              styles.actionRowBtn,
              pressed && { opacity: 0.8 },
            ]}>
            <View style={styles.actionRowLeft}>
              <View style={styles.infoIconBox}>
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M1 4v6h6M23 20v-6h-6M20.49 9A9 9 0 005.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 013.51 15"
                    stroke={BrandColors.cyanAccent}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>
              <View style={styles.actionTextCol}>
                <Text style={styles.actionTitle}>Replay Onboarding</Text>
                <Text style={styles.actionSubtitle}>
                  View the 3-screen VoiceShield introduction again
                </Text>
              </View>
            </View>
            <Text style={styles.cyanActionText}>Open →</Text>
          </Pressable>
        </Animated.View>

        {/* 4. Honest Privacy Disclosure Card */}
        <Animated.View
          entering={FadeInDown.delay(240).duration(350)}
          style={styles.privacyCard}>
          <View style={styles.privacyHeader}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Circle
                cx="12"
                cy="12"
                r="10"
                stroke={BrandColors.cyanAccent}
                strokeWidth="2"
              />
              <Line
                x1="12"
                y1="16"
                x2="12"
                y2="12"
                stroke={BrandColors.cyanAccent}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <Circle cx="12" cy="8" r="1" fill={BrandColors.cyanAccent} />
            </Svg>
            <Text style={styles.privacyTitle}>Privacy & Data Handling</Text>
          </View>
          <Text style={styles.privacyBody}>
            VoiceShield currently performs ML inference on the configured FastAPI server (EXPO_PUBLIC_API_URL), not on-device. Audio files are uploaded only when you tap Verify Voice Authenticity.
          </Text>
          <Text style={styles.privacyBody}>
            Analysis history saved on this device stores verdict metadata only (no audio binaries). Transport encryption and server retention policies depend on how your backend server is hosted and configured.
          </Text>
        </Animated.View>

        {/* 5. App Version Card */}
        <Animated.View
          entering={FadeInDown.delay(300).duration(350)}
          style={styles.card}>
          <Text style={styles.cardTitle}>Application</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>App Name</Text>
            <Text style={styles.infoValue}>{appName}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Version</Text>
            <Text style={styles.infoValue}>v{appVersion}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Platform</Text>
            <Text style={styles.infoValue}>
              {Platform.OS.toUpperCase()} • Expo SDK 58
            </Text>
          </View>
        </Animated.View>
      </ScrollView>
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
  card: {
    backgroundColor: BrandColors.cardBackground,
    borderRadius: 18,
    padding: Spacing.three,
    borderWidth: 1,
    borderColor: 'rgba(22, 139, 255, 0.2)',
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 2,
  },
  infoLabel: {
    color: BrandColors.secondaryText,
    fontSize: 12.5,
    fontWeight: '500',
  },
  infoValue: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
    maxWidth: '58%',
    textAlign: 'right',
  },
  errorBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    padding: 10,
  },
  errorBannerText: {
    color: '#FCA5A5',
    fontSize: 12,
    lineHeight: 17,
  },
  successBanner: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    padding: 10,
  },
  successBannerText: {
    color: '#6EE7B7',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  primaryBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 4,
  },
  primaryBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  actionRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(13, 18, 48, 0.7)',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    gap: 10,
  },
  disabledRowBtn: {
    opacity: 0.6,
  },
  actionRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  dangerIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 217, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTextCol: {
    flex: 1,
    gap: 2,
  },
  actionTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  actionSubtitle: {
    color: BrandColors.secondaryText,
    fontSize: 11.5,
    lineHeight: 16,
  },
  dangerActionText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '800',
  },
  cyanActionText: {
    color: BrandColors.cyanAccent,
    fontSize: 13,
    fontWeight: '800',
  },
  privacyCard: {
    backgroundColor: 'rgba(0, 217, 255, 0.06)',
    borderRadius: 18,
    padding: Spacing.three,
    borderWidth: 1,
    borderColor: 'rgba(0, 217, 255, 0.22)',
    gap: 8,
  },
  privacyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  privacyTitle: {
    color: BrandColors.cyanAccent,
    fontSize: 14,
    fontWeight: '800',
  },
  privacyBody: {
    color: BrandColors.secondaryText,
    fontSize: 12,
    lineHeight: 18,
  },
});

export default SettingsView;
