'use client';

import { useSyncExternalStore } from 'react';
import { CloudOff } from 'lucide-react';

export function subscribeToConnection(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

export function useOnline() {
  return useSyncExternalStore(subscribeToConnection, () => navigator.onLine, () => true);
}

/** A small "Offline" pill, shown only while the device has no connection. */
export function ConnectionStatus({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <span className="offline-pill" role="status" title="Changes still save on this device.">
      <CloudOff size={16} aria-hidden="true" />
      Offline
    </span>
  );
}
