import { create } from 'zustand';

// Dev-only switches for phone testing; never read outside __DEV__.
export const useDevStore = create<{ openAllMissions: boolean }>(() => ({ openAllMissions: false }));
