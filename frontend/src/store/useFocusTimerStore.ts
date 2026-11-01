import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EncryptedAsyncStorage } from '../services/encryptedStorage';

interface FocusTimerState {
  isRunning: boolean;
  totalSeconds: number; // Planned block duration (e.g. 25m = 1500s)
  endsAt: number | null; // epoch timestamp in ms for background resilience
  activeTaskId: string | null;

  startTimer: (durationMinutes?: number, taskId?: string | null) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  resetTimer: (durationMinutes?: number) => void;
  extendTimer: (extraMinutes?: number) => void;
  getRemainingSeconds: () => number;
}

export const useFocusTimerStore = create<FocusTimerState>()(
  persist(
    (set, get) => ({
      isRunning: false,
      totalSeconds: 25 * 60,
      endsAt: null,
      activeTaskId: null,

      startTimer: (durationMinutes = 25, taskId = null) => {
        const totalSec = Math.max(1, Math.round(durationMinutes * 60));
        const endsAt = Date.now() + totalSec * 1000;
        set({
          isRunning: true,
          totalSeconds: totalSec,
          endsAt,
          activeTaskId: taskId
        });
      },

      pauseTimer: () => {
        const remaining = get().getRemainingSeconds();
        set({
          isRunning: false,
          totalSeconds: remaining,
          endsAt: null
        });
      },

      resumeTimer: () => {
        const remaining = get().totalSeconds;
        if (remaining <= 0) return;
        set({
          isRunning: true,
          endsAt: Date.now() + remaining * 1000
        });
      },

      resetTimer: (durationMinutes = 25) => {
        const totalSec = Math.max(1, Math.round(durationMinutes * 60));
        set({
          isRunning: false,
          totalSeconds: totalSec,
          endsAt: null
        });
      },

      extendTimer: (extraMinutes = 15) => {
        const state = get();
        const extraSec = extraMinutes * 60;
        const currentRemaining = state.getRemainingSeconds();
        const newRemaining = currentRemaining + extraSec;
        // Increment totalSeconds so progress ring does not artificially jump back to 100% full
        const newTotalSeconds = state.totalSeconds + extraSec;

        if (state.isRunning) {
          set({
            endsAt: Date.now() + newRemaining * 1000,
            totalSeconds: newTotalSeconds
          });
        } else {
          set({
            totalSeconds: newTotalSeconds
          });
        }
      },

      getRemainingSeconds: () => {
        const state = get();
        if (!state.isRunning || !state.endsAt) {
          return state.totalSeconds;
        }
        const diffMs = state.endsAt - Date.now();
        if (diffMs <= 0) {
          // Timer expired: stop running and set to 0 cleanly
          if (state.isRunning) {
            set({ isRunning: false, endsAt: null, totalSeconds: 0 });
          }
          return 0;
        }
        return Math.ceil(diffMs / 1000);
      }
    }),
    {
      name: 'capacity-focus-timer-v1',
      storage: createJSONStorage(() => EncryptedAsyncStorage),
      partialize: (state) => ({
        endsAt: state.endsAt,
        activeTaskId: state.activeTaskId,
        totalSeconds: state.totalSeconds,
        isRunning: state.isRunning
      })
    }
  )
);
