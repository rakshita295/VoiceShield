import { useCallback, useEffect, useState } from 'react';

import {
  clearAllHistoryRecords,
  deleteHistoryRecordById,
  getCachedHistoryRecords,
  loadHistoryRecords,
  subscribeHistory,
} from '@/features/history/data/historyStore';
import { DetectionHistoryRecord } from '@/types/detectionTypes';

export function useDetectionHistory() {
  const [records, setRecords] = useState<DetectionHistoryRecord[]>(() =>
    getCachedHistoryRecords()
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const loaded = await loadHistoryRecords();
      setRecords(loaded);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load analysis history from local storage.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const unsubscribe = subscribeHistory((nextRecords) => {
      setRecords(nextRecords);
    });
    return unsubscribe;
  }, [refresh]);

  const removeRecord = useCallback(async (id: string) => {
    try {
      setError(null);
      await deleteHistoryRecordById(id);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to delete history entry.'
      );
    }
  }, []);

  const clearAll = useCallback(async () => {
    try {
      setError(null);
      await clearAllHistoryRecords();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to clear history.'
      );
    }
  }, []);

  return {
    records,
    isLoading,
    error,
    refresh,
    removeRecord,
    clearAll,
  };
}
