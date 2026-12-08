import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DetectionAnalyzeResponse,
  DetectionHistoryRecord,
} from '@/types/detectionTypes';

const HISTORY_STORAGE_KEY = '@voiceshield/detection_history_v1';
const MAX_HISTORY_RECORDS = 100;

type HistoryListener = (records: DetectionHistoryRecord[]) => void;

let cachedRecords: DetectionHistoryRecord[] | null = null;
const listeners = new Set<HistoryListener>();

function notifyListeners(records: DetectionHistoryRecord[]): void {
  listeners.forEach((listener) => listener(records));
}

export function subscribeHistory(listener: HistoryListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function responseToHistoryRecord(
  response: DetectionAnalyzeResponse
): DetectionHistoryRecord {
  const meta = response.audio_metadata;
  return {
    id: `${response.request_id}_${Date.now()}`,
    requestId: response.request_id,
    verdict: response.verdict,
    isBonafide: response.is_bonafide,
    differentialScore: response.differential_score,
    threshold: response.threshold,
    modelVersion: response.model_version,
    processingTimeMs: response.processing_time_ms,
    filename: meta.filename,
    originalFormat: meta.original_format,
    originalSampleRate: meta.original_sample_rate,
    originalChannels: meta.original_channels,
    originalDurationSec: meta.original_duration_sec,
    processedSampleRate: meta.processed_sample_rate,
    processedSamples: meta.processed_samples,
    processedDurationSec: meta.processed_duration_sec,
    conditioningAction: meta.conditioning_action,
    source: meta.source ?? null,
    warnings: Array.isArray(response.warnings) ? response.warnings : [],
    analyzedAtIso: new Date().toISOString(),
  };
}

export function historyRecordToResponse(
  record: DetectionHistoryRecord
): DetectionAnalyzeResponse {
  return {
    request_id: record.requestId,
    verdict: record.verdict,
    is_bonafide: record.isBonafide,
    differential_score: record.differentialScore,
    threshold: record.threshold,
    model_version: record.modelVersion,
    processing_time_ms: record.processingTimeMs,
    audio_metadata: {
      filename: record.filename,
      original_format: record.originalFormat,
      original_sample_rate: record.originalSampleRate,
      original_channels: record.originalChannels,
      original_duration_sec: record.originalDurationSec,
      processed_sample_rate: record.processedSampleRate,
      processed_samples: record.processedSamples,
      processed_duration_sec: record.processedDurationSec,
      conditioning_action: record.conditioningAction,
      source: record.source ?? null,
    },
    warnings: record.warnings,
  };
}

export async function loadHistoryRecords(): Promise<DetectionHistoryRecord[]> {
  const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
  if (!raw) {
    cachedRecords = [];
    return cachedRecords;
  }

  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) {
    cachedRecords = [];
    return cachedRecords;
  }

  cachedRecords = parsed as DetectionHistoryRecord[];
  return cachedRecords;
}

export function getCachedHistoryRecords(): DetectionHistoryRecord[] {
  return cachedRecords ?? [];
}

async function persistHistoryRecords(records: DetectionHistoryRecord[]): Promise<void> {
  const trimmed = records.slice(0, MAX_HISTORY_RECORDS);
  await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
  cachedRecords = trimmed;
  notifyListeners(trimmed);
}

export async function saveDetectionToHistory(
  response: DetectionAnalyzeResponse
): Promise<DetectionHistoryRecord> {
  const existing = cachedRecords ?? (await loadHistoryRecords());
  const record = responseToHistoryRecord(response);
  await persistHistoryRecords([record, ...existing]);
  return record;
}

export async function deleteHistoryRecordById(id: string): Promise<void> {
  const existing = cachedRecords ?? (await loadHistoryRecords());
  const next = existing.filter((item) => item.id !== id);
  await persistHistoryRecords(next);
}

export async function clearAllHistoryRecords(): Promise<void> {
  await AsyncStorage.removeItem(HISTORY_STORAGE_KEY);
  cachedRecords = [];
  notifyListeners([]);
}
