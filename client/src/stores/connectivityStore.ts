import { create } from 'zustand';

interface ConnectivityState {
  online: boolean;
  /** Last API response came from the offline cache (service worker). */
  servingSavedData: boolean;
  /** A request has been pending for a while (e.g. a free-tier server waking up). */
  waking: boolean;
  setWaking: (v: boolean) => void;
  setOnline: (v: boolean) => void;
  setServingSavedData: (v: boolean) => void;
}

export const useConnectivity = create<ConnectivityState>()((set) => ({
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  servingSavedData: false,
  waking: false,
  setWaking: (waking) => set((s) => (s.waking === waking ? s : { waking })),
  setOnline: (online) => set({ online }),
  setServingSavedData: (servingSavedData) => set((s) => (s.servingSavedData === servingSavedData ? s : { servingSavedData })),
}));

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => useConnectivity.getState().setOnline(true));
  window.addEventListener('offline', () => useConnectivity.getState().setOnline(false));
}
