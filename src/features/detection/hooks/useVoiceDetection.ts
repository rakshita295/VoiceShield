import { useCallback, useEffect, useRef, useState } from 'react';

import { saveDetectionToHistory } from '@/features/history/data/historyStore';
import { analyzeAudio } from '@/services/detectionService';
import {
  AnalyzeAudioInput,
  DetectionAnalyzeResponse,
  DetectionServiceError,
} from '@/types/detectionTypes';

export type DetectionStatus = 'idle' | 'analyzing' | 'success' | 'error';

export function useVoiceDetection() {
  const [status, setStatus] = useState<DetectionStatus>('idle');
  const [result, setResult] = useState<DetectionAnalyzeResponse | null>(null);
  const [error, setError] = useState<DetectionServiceError | null>(null);
  const [lastInput, setLastInput] = useState<AnalyzeAudioInput | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    cancel();
    setStatus('idle');
    setResult(null);
    setError(null);
  }, [cancel]);

  const analyze = useCallback(
    async (input: AnalyzeAudioInput): Promise<DetectionAnalyzeResponse | null> => {
      cancel();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setLastInput(input);
      setStatus('analyzing');
      setResult(null);
      setError(null);

      try {
        const response = await analyzeAudio(input, {
          signal: controller.signal,
        });

        setResult(response);
        setStatus('success');

        // Persist metadata-only record to local history (non-blocking if storage fails)
        try {
          await saveDetectionToHistory(response);
        } catch {
          // History persistence failure should not hide a completed verdict
        }

        return response;
      } catch (err: unknown) {
        const serviceError =
          err instanceof DetectionServiceError
            ? err
            : new DetectionServiceError({
                code: 'UNKNOWN_ERROR',
                title: 'Analysis Failed',
                message:
                  err instanceof Error
                    ? err.message
                    : 'An unexpected error occurred during analysis.',
                isRetryable: true,
              });

        if (serviceError.code === 'CANCELLED') {
          setStatus('idle');
          setError(null);
          return null;
        }

        setError(serviceError);
        setStatus('error');
        return null;
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [cancel]
  );

  const retry = useCallback(async () => {
    if (!lastInput) return null;
    return analyze(lastInput);
  }, [lastInput, analyze]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  return {
    status,
    result,
    error,
    isModalVisible: status !== 'idle',
    analyze,
    retry,
    cancel,
    reset,
  };
}
