import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Whether the phone asks for reduced motion; the mascot then holds still and LED strips stop running. */
export function useReducedMotion(): boolean {
  const [isReduced, setIsReduced] = useState(false);
  useEffect(() => {
    let isMounted = true;
    // Fails open: if the setting can't be read, animations stay on (they are small and never flash).
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => isMounted && setIsReduced(value))
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setIsReduced);
    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);
  return isReduced;
}

/** A clock in ms that ticks every `stepMs` while `isRunning`; frozen at `stillAt` otherwise. */
export function useTicker(stepMs: number, isRunning: boolean, stillAt = 1000): number {
  const [now, setNow] = useState(stillAt);
  useEffect(() => {
    if (!isRunning) {
      setNow(stillAt);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => setNow(Date.now() - start), stepMs);
    return () => clearInterval(timer);
  }, [stepMs, isRunning, stillAt]);
  return now;
}
