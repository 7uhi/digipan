'use client';

import { useSyncExternalStore } from 'react';
import { msUntilNextDay, today } from '@/lib/pantry';

function subscribe(onChange: () => void) {
  let timer = 0;
  const schedule = () => {
    window.clearTimeout(timer);
    // A small buffer keeps the refresh safely past midnight.
    timer = window.setTimeout(() => {
      onChange();
      schedule();
    }, msUntilNextDay() + 1000);
  };
  // Timers pause while a phone is asleep, so also re-check when the app returns.
  const onResume = () => {
    onChange();
    schedule();
  };
  schedule();
  window.addEventListener('focus', onResume);
  document.addEventListener('visibilitychange', onResume);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener('focus', onResume);
    document.removeEventListener('visibilitychange', onResume);
  };
}

/** The device's local date as YYYY-MM-DD, or '' while rendering on the server. */
export function useToday() {
  return useSyncExternalStore(subscribe, () => today(), () => '');
}
