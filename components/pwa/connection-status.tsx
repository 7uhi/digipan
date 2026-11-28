'use client';

import { useSyncExternalStore } from 'react';

export function subscribeToConnection(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

export function ConnectionStatus() {
  const online = useSyncExternalStore(subscribeToConnection, () => navigator.onLine, () => true);
  return online ? (
    <span className="personal-label">
      <span />
      My kitchen
    </span>
  ) : (
    <span className="personal-label offline" title="Changes still save on this device.">
      <span />
      Offline
    </span>
  );
}
