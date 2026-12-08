import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

const ONBOARDING_STORAGE_KEY = '@voiceshield/onboarding_completed_v1';

let hasCompletedOnboardingGlobal = false;
let isHydratedGlobal = false;
let hydrationPromise: Promise<boolean> | null = null;

type OnboardingListener = (completed: boolean, hydrated: boolean) => void;
const listeners = new Set<OnboardingListener>();

function notifyListeners(): void {
  listeners.forEach((listener) =>
    listener(hasCompletedOnboardingGlobal, isHydratedGlobal)
  );
}

export function hydrateOnboardingState(): Promise<boolean> {
  if (isHydratedGlobal) {
    return Promise.resolve(hasCompletedOnboardingGlobal);
  }
  if (!hydrationPromise) {
    hydrationPromise = AsyncStorage.getItem(ONBOARDING_STORAGE_KEY)
      .then((value) => {
        hasCompletedOnboardingGlobal = value === 'true';
        isHydratedGlobal = true;
        notifyListeners();
        return hasCompletedOnboardingGlobal;
      })
      .catch(() => {
        isHydratedGlobal = true;
        notifyListeners();
        return hasCompletedOnboardingGlobal;
      });
  }
  return hydrationPromise;
}

export function getOnboardingCompleted(): boolean {
  return hasCompletedOnboardingGlobal;
}

export async function setOnboardingCompleted(completed: boolean): Promise<void> {
  hasCompletedOnboardingGlobal = completed;
  isHydratedGlobal = true;
  notifyListeners();

  try {
    if (completed) {
      await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    } else {
      await AsyncStorage.removeItem(ONBOARDING_STORAGE_KEY);
    }
  } catch {
    // Keep in-memory state updated even if persistent storage write fails
  }
}

export function useOnboardingCompleted(): [
  boolean,
  (completed: boolean) => Promise<void>,
  boolean,
] {
  const [completed, setCompleted] = useState(hasCompletedOnboardingGlobal);
  const [isHydrated, setIsHydrated] = useState(isHydratedGlobal);

  useEffect(() => {
    const listener: OnboardingListener = (newCompleted, newHydrated) => {
      setCompleted(newCompleted);
      setIsHydrated(newHydrated);
    };
    listeners.add(listener);

    if (!isHydratedGlobal) {
      hydrateOnboardingState();
    }

    return () => {
      listeners.delete(listener);
    };
  }, []);

  return [completed, setOnboardingCompleted, isHydrated];
}
