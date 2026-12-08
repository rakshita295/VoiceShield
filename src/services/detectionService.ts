import Constants from 'expo-constants';
import { File } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import {
  AnalyzeAudioInput,
  BackendHealthResponse,
  DetectionAnalyzeResponse,
  DetectionErrorCode,
  DetectionServiceError,
} from '@/types/detectionTypes';

const DEFAULT_ANALYZE_TIMEOUT_MS = 30_000;
const DEFAULT_HEALTH_TIMEOUT_MS = 8_000;

let activeWorkingBaseUrl: string | null = null;

export function setActiveApiBaseUrl(url: string | null): void {
  activeWorkingBaseUrl = url ? url.replace(/\/+$/, '') : null;
}

export function getActiveApiBaseUrl(overrideUrl?: string): string | null {
  if (overrideUrl) return overrideUrl.replace(/\/+$/, '');
  if (activeWorkingBaseUrl) return activeWorkingBaseUrl;
  return getApiBaseUrl();
}

/**
 * Extracts the development host IPv4 address if available from Expo Constants.
 * E.g., if debuggerHost is "192.168.1.17:8083", returns "192.168.1.17".
 */
export function getDevServerHostIp(): string | null {
  try {
    const rawHost =
      Constants.expoConfig?.hostUri ??
      (Constants as unknown as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig?.debuggerHost ??
      (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } }).manifest2?.extra?.expoGo?.debuggerHost;
    if (rawHost && typeof rawHost === 'string') {
      const hostPart = rawHost.split(':')[0]?.trim();
      if (hostPart && hostPart !== 'localhost' && hostPart !== '127.0.0.1') {
        return hostPart;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Given a URL like http://127.0.0.1:8000, returns alternative candidate URLs
 * (e.g., http://192.168.1.17:8000 using the detected Expo dev server host IP).
 */
export function getCandidateApiUrls(primaryUrl: string): string[] {
  const candidates: string[] = [];
  const hostIp = getDevServerHostIp();
  if (hostIp && (primaryUrl.includes('127.0.0.1') || primaryUrl.includes('localhost'))) {
    const lanUrl = primaryUrl.replace(/127\.0\.0\.1|localhost/, hostIp);
    if (lanUrl !== primaryUrl && !candidates.includes(lanUrl)) {
      candidates.push(lanUrl);
    }
  }
  return candidates;
}

const EXTENSION_TO_MIME: Record<string, string> = {
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/x-m4a',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
};

const MIME_TO_EXTENSION: Record<string, string> = {
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/wave': '.wav',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/x-aac': '.aac',
  'audio/flac': '.flac',
  'audio/x-flac': '.flac',
  'audio/ogg': '.ogg',
  'application/ogg': '.ogg',
  'audio/opus': '.opus',
  'audio/x-opus': '.opus',
};

export interface AnalyzeAudioOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  apiBaseUrl?: string;
}

/**
 * Read the VoiceShield FastAPI base URL strictly from EXPO_PUBLIC_API_URL.
 * Never hardcodes a public production URL.
 */
export function getApiBaseUrl(overrideUrl?: string): string | null {
  const raw = (overrideUrl ?? process.env.EXPO_PUBLIC_API_URL ?? '').trim();
  if (!raw) {
    return null;
  }
  return raw.replace(/\/+$/, '');
}

/**
 * Normalize Android content:// and file:// audio URIs for multipart upload.
 */
export function normalizeAudioUri(uri: string): string {
  const trimmed = uri.trim();
  if (!trimmed) {
    throw new DetectionServiceError({
      code: 'INVALID_AUDIO_URI',
      title: 'Missing Audio File',
      message: 'No valid audio file URI was provided for analysis.',
      isRetryable: false,
    });
  }

  if (
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://') ||
    trimmed.startsWith('ph://') ||
    trimmed.startsWith('assets-library://')
  ) {
    return trimmed;
  }

  if (trimmed.startsWith('/')) {
    return `file://${trimmed}`;
  }

  return trimmed;
}

/**
 * Resolve a safe filename (with supported extension) and matching MIME type
 * for WAV, MP3, M4A, AAC, FLAC, OGG, and OPUS files.
 */
export function resolveAudioFileDescriptor(
  fileName: string,
  mimeType?: string
): { name: string; type: string; extension: string } {
  const cleanName = (fileName || '').trim().split(/[\\/]/).pop() || 'audio_sample.m4a';
  const dotIdx = cleanName.lastIndexOf('.');
  let ext = dotIdx !== -1 ? cleanName.substring(dotIdx).toLowerCase() : '';
  const cleanMime = mimeType ? mimeType.split(';')[0].trim().toLowerCase() : '';

  if (!ext && cleanMime && MIME_TO_EXTENSION[cleanMime]) {
    ext = MIME_TO_EXTENSION[cleanMime];
  }

  if (!ext || !EXTENSION_TO_MIME[ext]) {
    throw new DetectionServiceError({
      code: 'UNSUPPORTED_FORMAT',
      title: 'Unsupported Audio Format',
      message: `Format "${ext || 'unknown'}" is not supported. Use WAV, MP3, M4A, AAC, FLAC, OGG, or OPUS.`,
      isRetryable: false,
    });
  }

  const finalName = dotIdx !== -1 ? cleanName : `${cleanName}${ext}`;
  const resolvedMime =
    cleanMime && cleanMime.startsWith('audio/')
      ? cleanMime
      : EXTENSION_TO_MIME[ext];

  return {
    name: finalName,
    type: resolvedMime,
    extension: ext,
  };
}

/**
 * Build a React Native compatible multipart/form-data payload for POST /api/v1/analyze.
 */
export function buildAnalyzeFormData(input: AnalyzeAudioInput): FormData {
  const normalizedUri = normalizeAudioUri(input.uri);
  const descriptor = resolveAudioFileDescriptor(input.fileName, input.mimeType);

  const formData = new FormData();
  formData.append('file', {
    uri: normalizedUri,
    name: descriptor.name,
    type: descriptor.type,
  } as unknown as Blob);

  if (input.source) {
    formData.append('source', input.source);
  }

  return formData;
}

function mapBackendError(
  status: number,
  backendErrorCode?: string,
  backendDetail?: string
): DetectionServiceError {
  const detail = backendDetail?.trim();

  if (status === 413 || backendErrorCode === 'FILE_TOO_LARGE') {
    return new DetectionServiceError({
      code: 'FILE_TOO_LARGE',
      statusCode: status,
      title: 'File Too Large',
      message: detail || 'The audio file exceeds the 25 MB server upload limit.',
      isRetryable: false,
    });
  }

  if (status === 415 || backendErrorCode === 'UNSUPPORTED_FORMAT' || backendErrorCode === 'UNSUPPORTED_MEDIA_TYPE') {
    return new DetectionServiceError({
      code: 'UNSUPPORTED_FORMAT',
      statusCode: status,
      title: 'Unsupported Audio Format',
      message: detail || 'Supported formats are WAV, MP3, M4A, AAC, FLAC, OGG, and OPUS.',
      isRetryable: false,
    });
  }

  if (backendErrorCode === 'EMPTY_FILE') {
    return new DetectionServiceError({
      code: 'EMPTY_FILE',
      statusCode: status,
      title: 'Empty Audio File',
      message: detail || 'The audio file is empty (0 bytes) and cannot be analyzed.',
      isRetryable: false,
    });
  }

  if (backendErrorCode === 'SILENT_AUDIO') {
    return new DetectionServiceError({
      code: 'SILENT_AUDIO',
      statusCode: status,
      title: 'Silence Detected',
      message: detail || 'The audio contains only silence. Please record or select clear speech.',
      isRetryable: false,
    });
  }

  if (status === 422 || status === 400) {
    return new DetectionServiceError({
      code: 'INVALID_AUDIO',
      statusCode: status,
      title: 'Audio Could Not Be Analyzed',
      message: detail || 'The audio file could not be decoded or did not meet minimum duration requirements.',
      isRetryable: false,
    });
  }

  const code: DetectionErrorCode = status >= 500 ? 'SERVER_ERROR' : 'UNKNOWN_ERROR';
  return new DetectionServiceError({
    code,
    statusCode: status,
    title: status >= 500 ? 'Server Error' : 'Analysis Failed',
    message: detail || 'The VoiceShield analysis server encountered an error. Please try again.',
    isRetryable: status >= 500,
  });
}

function formatErrorDetail(err: unknown): string {
  if (err instanceof Error) {
    const cause = (err as { cause?: unknown }).cause;
    const causeStr = cause ? ` (cause: ${cause instanceof Error ? cause.message : String(cause)})` : '';
    return `${err.name}: ${err.message}${causeStr}`;
  }
  if (typeof err === 'object' && err !== null) {
    try {
      return JSON.stringify(err);
    } catch {
      return String(err);
    }
  }
  return String(err);
}

function createTimedAbortSignal(
  timeoutMs: number,
  externalSignal?: AbortSignal
): { signal: AbortSignal; didTimeout: () => boolean; cleanup: () => void } {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

function assertApiBaseUrl(overrideUrl?: string): string {
  const baseUrl = getApiBaseUrl(overrideUrl);
  if (!baseUrl) {
    throw new DetectionServiceError({
      code: 'MISSING_API_URL',
      title: 'Backend URL Not Configured',
      message:
        'EXPO_PUBLIC_API_URL is not set. Configure your local VoiceShield FastAPI server URL in .env and restart Expo.',
      isRetryable: false,
    });
  }
  return baseUrl;
}

/**
 * Query GET /api/v1/health to check backend reachability and model readiness.
 * Tries the primary baseUrl, and if unreachable on a physical device, attempts
 * candidate development host URLs (e.g. LAN IP over Wi-Fi).
 */
export async function checkBackendHealth(
  options: AnalyzeAudioOptions = {}
): Promise<BackendHealthResponse> {
  const initialBaseUrl = options.apiBaseUrl
    ? options.apiBaseUrl.replace(/\/+$/, '')
    : (getActiveApiBaseUrl() ?? assertApiBaseUrl());
  const timeoutMs = options.timeoutMs ?? DEFAULT_HEALTH_TIMEOUT_MS;

  const probe = async (targetUrl: string, signal: AbortSignal): Promise<BackendHealthResponse> => {
    const startTime = Date.now();
    console.log(`[VoiceShield Network] checkBackendHealth: Fetching ${targetUrl}/api/v1/health ...`);

    const response = await fetch(`${targetUrl}/api/v1/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });

    const elapsed = Date.now() - startTime;
    console.log(`[VoiceShield Network] checkBackendHealth responded in ${elapsed}ms: HTTP ${response.status} ${response.statusText}`);

    if (!response.ok) {
      let errBody = '';
      try {
        errBody = await response.text();
      } catch {
        errBody = '(could not read body)';
      }
      throw new DetectionServiceError({
        code: 'SERVER_ERROR',
        statusCode: response.status,
        title: 'Server Error',
        message: `Backend returned HTTP ${response.status}: ${errBody.slice(0, 150)}`,
        isRetryable: true,
      });
    }

    const data = (await response.json()) as BackendHealthResponse;
    return data;
  };

  const { signal, didTimeout, cleanup } = createTimedAbortSignal(timeoutMs, options.signal);
  try {
    try {
      const data = await probe(initialBaseUrl, signal);
      setActiveApiBaseUrl(initialBaseUrl);
      return data;
    } catch (primaryErr: unknown) {
      if (primaryErr instanceof DetectionServiceError && primaryErr.code !== 'NETWORK_ERROR') {
        throw primaryErr;
      }
      // If primary URL failed with a network error, check if a host candidate LAN URL is available
      const candidates = getCandidateApiUrls(initialBaseUrl);
      for (const candidate of candidates) {
        console.log(`[VoiceShield Network] Primary URL ${initialBaseUrl} failed. Trying candidate URL: ${candidate} ...`);
        try {
          const candidateData = await probe(candidate, signal);
          console.log(`[VoiceShield Network] Successfully connected via candidate URL: ${candidate}`);
          setActiveApiBaseUrl(candidate);
          return candidateData;
        } catch (candErr: unknown) {
          console.warn(`[VoiceShield Network] Candidate URL ${candidate} also failed:`, formatErrorDetail(candErr));
        }
      }
      throw primaryErr;
    }
  } catch (err: unknown) {
    const detail = formatErrorDetail(err);
    console.error(`[VoiceShield Network] checkBackendHealth final failure:`, detail, err);

    if (err instanceof DetectionServiceError) {
      throw err;
    }
    if (didTimeout()) {
      throw new DetectionServiceError({
        code: 'TIMEOUT',
        title: 'Server Timed Out',
        message: `Could not reach ${initialBaseUrl} within ${Math.round(timeoutMs / 1000)}s [${detail}].`,
        isRetryable: true,
      });
    }
    if ((err as { name?: string })?.name === 'AbortError') {
      throw new DetectionServiceError({
        code: 'CANCELLED',
        title: 'Health Check Cancelled',
        message: `The connection check was cancelled [${detail}].`,
        isRetryable: true,
      });
    }
    throw new DetectionServiceError({
      code: 'NETWORK_ERROR',
      title: 'Server Unreachable',
      message: `Unable to connect to ${initialBaseUrl} [${detail}]. Ensure the FastAPI backend is running and reachable from this device.`,
      isRetryable: true,
    });
  } finally {
    cleanup();
  }
}

interface UploadExecutionResult {
  status: number;
  body: string;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const len = bytes.byteLength;
  const CHUNK_SIZE = 8192;
  for (let i = 0; i < len; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, Math.min(i + CHUNK_SIZE, len));
    binary += String.fromCharCode.apply(null, Array.from(chunk));
  }
  return btoa(binary);
}

/**
 * Copy an audio asset (whether file:// or content://) into the dedicated app-accessible
 * cache directory (FileSystem.cacheDirectory) so that native upload components have full read permissions.
 * Includes a resilient fallback to read the source bytes via fetch() if FileSystem.copyAsync rejects the location.
 * Verifies that the copied file exists and has non-zero size before upload.
 */
export async function prepareAppAccessibleAudioCopy(
  sourceUri: string,
  descriptor: { name: string; extension: string }
): Promise<string> {
  const cacheDir = FileSystem.cacheDirectory;
  if (!cacheDir) {
    throw new DetectionServiceError({
      code: 'INVALID_AUDIO_URI',
      title: 'App Cache Unavailable',
      message: 'App cache directory is not accessible on this device.',
      isRetryable: false,
    });
  }

  const normalizedCacheDir = cacheDir.endsWith('/') ? cacheDir : `${cacheDir}/`;
  const uniqueId = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const cleanBaseName = descriptor.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const tempFileName = `vs_upload_${uniqueId}_${cleanBaseName}${descriptor.extension}`;
  const targetUri = `${normalizedCacheDir}${tempFileName}`;

  let copySucceeded = false;
  let copyError: unknown = null;

  // Attempt 1: Native FileSystem.copyAsync
  if (typeof FileSystem.copyAsync === 'function') {
    try {
      await FileSystem.copyAsync({
        from: sourceUri,
        to: targetUri,
      });
      copySucceeded = true;
    } catch (err) {
      copyError = err;
      console.warn(
        `[VoiceShield Network] FileSystem.copyAsync failed (${formatErrorDetail(err)}). Falling back to byte-stream copy for URI: ${sourceUri}`
      );
    }
  }

  // Attempt 2: Byte-stream copy via fetch (for URIs restricted by ScopedFilePermissionService, e.g. Expo Go DocumentPicker cache)
  if (!copySucceeded) {
    try {
      const response = await fetch(sourceUri);
      if (!response.ok && response.status !== 0 && response.status !== 200) {
        throw new Error(`Failed to read source audio URI via fetch: HTTP ${response.status}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      if (!arrayBuffer || arrayBuffer.byteLength === 0) {
        throw new DetectionServiceError({
          code: 'EMPTY_FILE',
          title: 'Empty Audio File',
          message: 'The selected audio file is empty (0 bytes) and cannot be analyzed.',
          isRetryable: false,
        });
      }

      let writeSucceeded = false;
      try {
        const destFile = new File(targetUri);
        await destFile.write(new Uint8Array(arrayBuffer));
        writeSucceeded = true;
      } catch (fileWriteErr) {
        console.warn(
          `[VoiceShield Network] File.write failed (${formatErrorDetail(fileWriteErr)}), falling back to writeAsStringAsync Base64.`
        );
      }

      if (!writeSucceeded && typeof FileSystem.writeAsStringAsync === 'function') {
        const base64 = arrayBufferToBase64(arrayBuffer);
        await FileSystem.writeAsStringAsync(targetUri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        writeSucceeded = true;
      }

      if (!writeSucceeded) {
        throw new Error('All file writing methods failed.');
      }
      copySucceeded = true;
    } catch (fallbackErr) {
      if (fallbackErr instanceof DetectionServiceError) {
        throw fallbackErr;
      }
      throw new DetectionServiceError({
        code: 'INVALID_AUDIO',
        title: 'Audio File Not Readable',
        message: `Could not copy selected audio into app cache directory [${formatErrorDetail(copyError || fallbackErr)}].`,
        isRetryable: false,
      });
    }
  }

  // Verification: Verify the copied destination exists and has a non-zero size before uploading
  let exists = false;
  let size = 0;

  if (typeof FileSystem.getInfoAsync === 'function') {
    const info = await FileSystem.getInfoAsync(targetUri);
    exists = info.exists;
    size = (info as { size?: number }).size ?? 0;
  } else {
    try {
      const destFile = new File(targetUri);
      exists = destFile.exists;
      size = destFile.size ?? 0;
    } catch {
      exists = true;
      size = 1;
    }
  }

  if (!exists) {
    throw new DetectionServiceError({
      code: 'INVALID_AUDIO_URI',
      title: 'Audio File Missing',
      message: 'The copied audio file was not found in the app cache.',
      isRetryable: false,
    });
  }

  if (size === 0) {
    if (typeof FileSystem.deleteAsync === 'function') {
      FileSystem.deleteAsync(targetUri, { idempotent: true }).catch(() => {});
    }
    throw new DetectionServiceError({
      code: 'EMPTY_FILE',
      title: 'Empty Audio File',
      message: 'The selected audio file is empty (0 bytes) and cannot be analyzed.',
      isRetryable: false,
    });
  }

  console.log(`[VoiceShield Network] Successfully prepared app-accessible copy: ${targetUri} (${size} bytes)`);
  return targetUri;
}

/**
 * Execute multipart/form-data upload using native FileSystem.uploadAsync / createUploadTask
 * when available (React Native on Android / iOS), avoiding the WinterCG fetch FormData serialization bug.
 * Copies the source audio into the dedicated app cache first to ensure full native readability.
 * Falls back to standard fetch with FormData in Node.js / web environments.
 */
async function executeMultipartAudioUpload(
  targetUrl: string,
  input: AnalyzeAudioInput,
  signal?: AbortSignal
): Promise<UploadExecutionResult> {
  const normalizedUri = normalizeAudioUri(input.uri);
  const descriptor = resolveAudioFileDescriptor(input.fileName, input.mimeType);

  // Check if native FileSystem upload is available in this runtime environment
  const hasNativeUpload =
    typeof FileSystem !== 'undefined' &&
    (typeof FileSystem.createUploadTask === 'function' || typeof FileSystem.uploadAsync === 'function');

  if (hasNativeUpload) {
    let tempCopiedUri: string | null = null;

    try {
      // 1. Copy selected audio into dedicated app-accessible cache directory and verify non-zero size
      tempCopiedUri = await prepareAppAccessibleAudioCopy(normalizedUri, descriptor);

      const uploadUrl = `${targetUrl}/api/v1/analyze`;
      const uploadOptions: FileSystem.FileSystemUploadOptions = {
        httpMethod: 'POST',
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName: 'file',
        mimeType: descriptor.type,
        parameters: input.source ? { source: input.source } : undefined,
        headers: {
          Accept: 'application/json',
        },
      };

      // 2. Upload ONLY the verified copied cache file
      if (typeof FileSystem.createUploadTask === 'function') {
        const task = FileSystem.createUploadTask(uploadUrl, tempCopiedUri, uploadOptions);
        let abortListener: (() => void) | null = null;

        if (signal) {
          if (signal.aborted) {
            throw new DetectionServiceError({
              code: 'CANCELLED',
              title: 'Analysis Cancelled',
              message: 'Voice authenticity analysis was cancelled before starting.',
              isRetryable: true,
            });
          }
          abortListener = () => {
            task.cancelAsync().catch(() => {});
          };
          signal.addEventListener('abort', abortListener, { once: true });
        }

        try {
          const result = await task.uploadAsync();
          if (result == null || signal?.aborted) {
            throw new DetectionServiceError({
              code: 'CANCELLED',
              title: 'Analysis Cancelled',
              message: 'Voice authenticity analysis was cancelled.',
              isRetryable: true,
            });
          }
          return {
            status: result.status,
            body: result.body,
          };
        } catch (taskErr: unknown) {
          if (signal?.aborted) {
            throw new DetectionServiceError({
              code: 'CANCELLED',
              title: 'Analysis Cancelled',
              message: 'Voice authenticity analysis was cancelled.',
              isRetryable: true,
            });
          }
          throw taskErr;
        } finally {
          if (signal && abortListener) {
            signal.removeEventListener('abort', abortListener);
          }
        }
      } else {
        const result = await FileSystem.uploadAsync(uploadUrl, tempCopiedUri, uploadOptions);
        return {
          status: result.status,
          body: result.body,
        };
      }
    } finally {
      // 3. Clean up the temporary copied file after success, failure, timeout, or cancellation.
      // The original audio file is never deleted or touched.
      if (tempCopiedUri && typeof FileSystem.deleteAsync === 'function') {
        try {
          await FileSystem.deleteAsync(tempCopiedUri, { idempotent: true });
        } catch (cleanupErr) {
          console.warn('[VoiceShield Network] Failed to clean up temporary upload file:', cleanupErr);
        }
      }
    }
  }

  // Fallback for Node/web environments without native FileSystem
  const formData = buildAnalyzeFormData(input);
  const response = await fetch(`${targetUrl}/api/v1/analyze`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
    },
    body: formData,
    signal,
  });

  const bodyText = await response.text();
  return {
    status: response.status,
    body: bodyText,
  };
}

/**
 * Send recorded or uploaded audio to POST /api/v1/analyze and return the structured verdict.
 */
export async function analyzeAudio(
  input: AnalyzeAudioInput,
  options: AnalyzeAudioOptions = {}
): Promise<DetectionAnalyzeResponse> {
  const initialBaseUrl = options.apiBaseUrl
    ? options.apiBaseUrl.replace(/\/+$/, '')
    : (getActiveApiBaseUrl() ?? assertApiBaseUrl());
  const timeoutMs = options.timeoutMs ?? DEFAULT_ANALYZE_TIMEOUT_MS;

  const probe = async (targetUrl: string, signal: AbortSignal): Promise<DetectionAnalyzeResponse> => {
    const startTime = Date.now();
    console.log(`[VoiceShield Network] analyzeAudio: Sending multipart POST to ${targetUrl}/api/v1/analyze (file: ${input.fileName}) ...`);

    const uploadResult = await executeMultipartAudioUpload(targetUrl, input, signal);

    const elapsed = Date.now() - startTime;
    console.log(`[VoiceShield Network] analyzeAudio responded in ${elapsed}ms: HTTP ${uploadResult.status}`);

    let parsedBody: Record<string, unknown> | null = null;
    try {
      parsedBody = uploadResult.body ? (JSON.parse(uploadResult.body) as Record<string, unknown>) : null;
    } catch {
      parsedBody = null;
    }

    if (uploadResult.status < 200 || uploadResult.status >= 300) {
      console.warn(`[VoiceShield Network] analyzeAudio non-OK: status=${uploadResult.status}, body=`, parsedBody);
      throw mapBackendError(
        uploadResult.status,
        typeof parsedBody?.error_code === 'string' ? parsedBody.error_code : undefined,
        typeof parsedBody?.detail === 'string' ? parsedBody.detail : undefined
      );
    }

    if (
      !parsedBody ||
      (parsedBody.verdict !== 'AUTHENTIC' && parsedBody.verdict !== 'SPOOFED') ||
      typeof parsedBody.differential_score !== 'number' ||
      typeof parsedBody.threshold !== 'number'
    ) {
      throw new DetectionServiceError({
        code: 'SERVER_ERROR',
        statusCode: uploadResult.status,
        title: 'Unexpected Server Response',
        message: 'The server returned an invalid analysis payload.',
        isRetryable: true,
      });
    }

    return parsedBody as unknown as DetectionAnalyzeResponse;
  };

  const { signal, didTimeout, cleanup } = createTimedAbortSignal(timeoutMs, options.signal);
  try {
    try {
      const result = await probe(initialBaseUrl, signal);
      setActiveApiBaseUrl(initialBaseUrl);
      return result;
    } catch (primaryErr: unknown) {
      if (primaryErr instanceof DetectionServiceError && primaryErr.code !== 'NETWORK_ERROR') {
        throw primaryErr;
      }
      const candidates = getCandidateApiUrls(initialBaseUrl);
      for (const candidate of candidates) {
        console.log(`[VoiceShield Network] analyzeAudio primary ${initialBaseUrl} failed. Trying candidate: ${candidate} ...`);
        try {
          const candidateResult = await probe(candidate, signal);
          console.log(`[VoiceShield Network] analyzeAudio succeeded with candidate: ${candidate}`);
          setActiveApiBaseUrl(candidate);
          return candidateResult;
        } catch (candErr: unknown) {
          console.warn(`[VoiceShield Network] analyzeAudio candidate ${candidate} also failed:`, formatErrorDetail(candErr));
        }
      }
      throw primaryErr;
    }
  } catch (err: unknown) {
    const detail = formatErrorDetail(err);
    console.error(`[VoiceShield Network] analyzeAudio failed:`, detail, err);

    if (err instanceof DetectionServiceError) {
      throw err;
    }
    if (didTimeout()) {
      throw new DetectionServiceError({
        code: 'TIMEOUT',
        title: 'Request Timed Out',
        message: `Audio analysis timed out before the server responded [${detail}]. Check your connection and try again.`,
        isRetryable: true,
      });
    }
    if ((err as { name?: string })?.name === 'AbortError') {
      throw new DetectionServiceError({
        code: 'CANCELLED',
        title: 'Analysis Cancelled',
        message: `Voice authenticity analysis was cancelled [${detail}].`,
        isRetryable: true,
      });
    }

    const lowerDetail = detail.toLowerCase();
    if (
      lowerDetail.includes('formdatapart') ||
      lowerDetail.includes('unsupported formdatapart') ||
      lowerDetail.includes('cannot read property')
    ) {
      throw new DetectionServiceError({
        code: 'INVALID_AUDIO',
        title: 'Upload Preparation Error',
        message: `Failed to prepare audio file for upload [${detail}].`,
        isRetryable: false,
      });
    }

    throw new DetectionServiceError({
      code: 'NETWORK_ERROR',
      title: 'Connection Failed',
      message: `Could not reach the VoiceShield server at ${initialBaseUrl} [${detail}]. Ensure the FastAPI backend is running and your phone can access it.`,
      isRetryable: true,
    });
  } finally {
    cleanup();
  }
}
