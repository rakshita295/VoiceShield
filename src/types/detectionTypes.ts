/**
 * VoiceShield Detection API & History Data Contracts.
 *
 * Strictly mirrors the FastAPI inference backend schemas:
 *   GET  /api/v1/health
 *   POST /api/v1/analyze
 */

export type DetectionVerdict = 'AUTHENTIC' | 'SPOOFED';

export type AudioSourceType = 'recording' | 'upload';

export interface BackendHealthResponse {
  status: 'ok' | 'degraded';
  ready: boolean;
  model_loaded: boolean;
  model_version: string;
  device: string;
  threshold: number | null;
  checkpoint_epoch: number | null;
}

export interface DetectionAudioMetadata {
  filename: string;
  original_format: string;
  original_sample_rate: number;
  original_channels: number;
  original_duration_sec: number;
  processed_sample_rate: number;
  processed_samples: number;
  processed_duration_sec: number;
  conditioning_action: string;
  source?: AudioSourceType | null;
}

export interface DetectionAnalyzeResponse {
  request_id: string;
  verdict: DetectionVerdict;
  is_bonafide: boolean;
  differential_score: number;
  threshold: number;
  model_version: string;
  processing_time_ms: number;
  audio_metadata: DetectionAudioMetadata;
  warnings: string[];
}

export interface AnalyzeAudioInput {
  uri: string;
  fileName: string;
  mimeType?: string;
  source?: AudioSourceType;
}

export type DetectionErrorCode =
  | 'MISSING_API_URL'
  | 'INVALID_AUDIO_URI'
  | 'UNSUPPORTED_FORMAT'
  | 'FILE_TOO_LARGE'
  | 'EMPTY_FILE'
  | 'INVALID_AUDIO'
  | 'SILENT_AUDIO'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'CANCELLED'
  | 'SERVER_ERROR'
  | 'UNKNOWN_ERROR';

export interface DetectionErrorPayload {
  code: DetectionErrorCode;
  statusCode?: number;
  title: string;
  message: string;
  isRetryable: boolean;
}

export class DetectionServiceError extends Error {
  public readonly code: DetectionErrorCode;
  public readonly statusCode?: number;
  public readonly title: string;
  public readonly isRetryable: boolean;

  constructor(payload: DetectionErrorPayload) {
    super(payload.message);
    this.name = 'DetectionServiceError';
    this.code = payload.code;
    this.statusCode = payload.statusCode;
    this.title = payload.title;
    this.isRetryable = payload.isRetryable;
  }
}

/**
 * Lightweight metadata-only record persisted locally in AsyncStorage.
 * Audio binaries are intentionally never stored in history.
 */
export interface DetectionHistoryRecord {
  id: string;
  requestId: string;
  verdict: DetectionVerdict;
  isBonafide: boolean;
  differentialScore: number;
  threshold: number;
  modelVersion: string;
  processingTimeMs: number;
  filename: string;
  originalFormat: string;
  originalSampleRate: number;
  originalChannels: number;
  originalDurationSec: number;
  processedSampleRate: number;
  processedSamples: number;
  processedDurationSec: number;
  conditioningAction: string;
  source?: AudioSourceType | null;
  warnings: string[];
  analyzedAtIso: string;
}
