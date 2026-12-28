import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EncryptedAsyncStorage } from '../services/encryptedStorage';
import {
  User,
  Task,
  ThemeMode,
  Tier,
  CreateTaskPayload,
  AiParsedTaskDraft,
  AppScreen,
  AmbientSound
} from '../types';
import { CapacityApi, clearApiAuthToken } from '../services/api';
import { parseTaskLocally } from '../services/localParser';
import { processOutboxQueue } from '../services/outboxProcessor';
import { useFocusTimerStore } from './useFocusTimerStore';
import { MICROCOPY } from '../constants/microcopy';
import { sensoryFeedback } from '../services/feedback';
import { toBaseUnits, toDisplayUnits, METAPHOR_CONFIGS, DAILY_BASE_CAPACITY } from '../utils/energyNormalization';
import {
  getLogicalDateString,
  getTomorrowLogicalDateString,
  isTaskOnLogicalDay,
  createLocalNineAmIso,
  getBedtimeBoundaryMs
} from '../utils/dateUtils';

const createTodayTime = (hours: number, minutes: number = 0): string => {
  const d = new Date();
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
};

const DEFAULT_USER: User = {
  id: 'local-default-user',
  email: 'friend@cove.app',
  name: 'Alex',
  totalMentalRam: 12,
  xpPoints: 240,
  subscriptionTier: 'FREE',
  trialExpiresAt: null,
  aiSparksRemaining: 50,
  cloudAiEnabled: false,
  dayRolloverHour: 4,
  createdAt: new Date().toISOString()
};

const DEFAULT_TASKS: Task[] = [
  {
    id: 'seed-task-1',
    userId: 'local-default-user',
    title: 'Drink 500ml water and take morning medication',
    startTime: createTodayTime(8, 30),
    durationMinutes: 15,
    ramCost: 1,
    baseUnits: 20,
    category: 'REST',
    isCompleted: true,
    isRolledOver: false,
    isSurvivalTask: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'seed-task-2',
    userId: 'local-default-user',
    title: 'Morning inbox triage and priority sorting',
    startTime: createTodayTime(9, 0),
    durationMinutes: 30,
    ramCost: 2,
    baseUnits: 40,
    category: 'ADMIN',
    isCompleted: false,
    isRolledOver: false,
    isSurvivalTask: false,
    createdAt: new Date().toISOString()
  },
  {
    id: 'seed-task-3',
    userId: 'local-default-user',
    title: 'Deep Focus: Core feature architecture and coding',
    startTime: createTodayTime(9, 45),
    durationMinutes: 90,
    ramCost: 6,
    baseUnits: 120,
    category: 'FOCUS',
    isCompleted: false,
    isRolledOver: false,
    isSurvivalTask: false,
    createdAt: new Date().toISOString()
  },
  {
    id: 'seed-task-4',
    userId: 'local-default-user',
    title: 'Product alignment sync call',
    startTime: createTodayTime(11, 30),
    durationMinutes: 30,
    ramCost: 3,
    baseUnits: 60,
    category: 'MEETINGS',
    isCompleted: false,
    isRolledOver: false,
    isSurvivalTask: false,
    createdAt: new Date().toISOString()
  },
  {
    id: 'seed-task-5',
    userId: 'local-default-user',
    title: 'Sensory decompression lunch and quiet break',
    startTime: createTodayTime(12, 15),
    durationMinutes: 45,
    ramCost: 1,
    baseUnits: 20,
    category: 'REST',
    isCompleted: false,
    isRolledOver: false,
    isSurvivalTask: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'seed-inbox-1',
    userId: 'local-default-user',
    title: 'Reply to client contract message',
    startTime: null,
    plannedDate: null,
    durationMinutes: 20,
    ramCost: 2,
    baseUnits: 40,
    category: 'ADMIN',
    isCompleted: false,
    isRolledOver: false,
    isSurvivalTask: false,
    createdAt: new Date().toISOString()
  },
  {
    id: 'seed-inbox-2',
    userId: 'local-default-user',
    title: 'Order household essentials and groceries',
    startTime: null,
    plannedDate: null,
    durationMinutes: 15,
    ramCost: 1,
    baseUnits: 20,
    category: 'ADMIN',
    isCompleted: false,
    isRolledOver: false,
    isSurvivalTask: true,
    createdAt: new Date().toISOString()
  }
];

export interface OutboxItem {
  id: string;
  userId: string;
  type: 'CREATE' | 'UPDATE' | 'DELETE' | 'TOGGLE';
  taskId: string;
  payload?: any;
  timestamp: number;
  retryCount?: number;
}

export interface CapacityState {
  user: User;
  tasks: Task[];
  guestTasksBackup: Task[];
  outbox: OutboxItem[];
  deadLetterQueue: OutboxItem[];
  themeMode: ThemeMode;
  badDayMode: boolean;
  activeTaskId: string | null;
  statusBanner: string | null;
  isOffline: boolean;
  isLoading: boolean;
  showRamModal: boolean;
  showPremiumModal: boolean;
  manualFallbackDraft: AiParsedTaskDraft | null;
  capacityMetaphor: 'SPOONS' | 'ENERGY' | 'FUEL';
  activeScreen: AppScreen;
  ambientSound: AmbientSound;
  isAuthenticated: boolean;
  isOnboarded: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  notificationsEnabled: boolean;
  toggleNotificationsEnabled: () => Promise<void>;
  sendTestNotification: () => Promise<void>;

  // Actions
  initializeApp: () => Promise<void>;
  flushOutbox: () => Promise<void>;
  setActiveScreen: (screen: AppScreen) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setCapacityMetaphor: (metaphor: 'SPOONS' | 'ENERGY' | 'FUEL') => void;
  setUserName: (name: string) => void;
  toggleSoundEnabled: () => void;
  toggleHapticsEnabled: () => void;
  toggleCloudAiEnabled: () => void;
  completeOnboarding: (name: string, theme: ThemeMode, metaphor: 'SPOONS' | 'ENERGY' | 'FUEL') => void;
  loginUser: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  registerUser: (email: string, password: string, name?: string) => Promise<{ success: boolean; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ success: boolean; message: string }>;
  resetPasswordWithToken: (email: string, code: string, newPassword: string) => Promise<{ success: boolean; message: string }>;
  lastReferralShareTime: string | null;
  claimReferralShare: () => { success: boolean; message: string; cooldownRemainingHours?: number };
  logoutUser: () => Promise<void>;
  deleteAccount: () => Promise<boolean>;
  setAmbientSound: (sound: AmbientSound) => void;
  resetToSampleTasks: () => void;
  setActiveTaskId: (id: string | null) => void;
  setStatusBanner: (msg: string | null) => void;
  setShowRamModal: (visible: boolean) => void;
  setShowPremiumModal: (visible: boolean) => void;
  setManualFallbackDraft: (draft: AiParsedTaskDraft | null) => void;

  updateMentalRamBudget: (ram: number) => Promise<void>;
  toggleBadDayMode: () => void;
  addTask: (
    payload: CreateTaskPayload,
    scheduleForTomorrowIfFull?: boolean,
    bypassBudgetCheck?: boolean
  ) => Promise<{ saved: boolean; ramExceeded: boolean; message: string }>;
  toggleTaskCompletion: (taskId: string) => Promise<void>;
  toggleTaskSurvival: (taskId: string) => Promise<void>;
  toggleTaskFixed: (taskId: string) => Promise<void>;
  updateTaskDetails: (taskId: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  moveTaskToTomorrow: (taskId: string) => Promise<void>;
  scheduleInboxTaskForToday: (taskId: string, bypassBudget?: boolean) => Promise<{ scheduled: boolean; ramExceeded: boolean }>;
  snowplowIncompleteTasks: () => Promise<number>;
  applyHyperfocus: (taskId: string, extraMinutes?: number) => Promise<void>;
  reshuffleTimelineFromNow: () => Promise<void>;
  breakdownTaskIntoSubtasks: (taskId: string) => Promise<void>;
  toggleSubTask: (taskId: string, subtaskId: string) => void;
  parseInputWithAiOrFallback: (prompt: string) => Promise<{
    usedAi: boolean;
    requiresManualForm: boolean;
    draft: AiParsedTaskDraft;
  }>;
  upgradeSubscriptionTier: (tier: Tier) => Promise<void>;
  addRestorationXp: (amount: number, reason: string) => void;
  importBackupData: (backupJson: string) => { success: boolean; count?: number; error?: string };
}

let isFlushingOutbox = false;

export const useCapacityStore = create<CapacityState>()(
  persist(
    (set, get) => ({
      user: DEFAULT_USER,
      tasks: DEFAULT_TASKS,
      guestTasksBackup: DEFAULT_TASKS,
      outbox: [],
      deadLetterQueue: [],
      themeMode: 'light',
      badDayMode: false,
      activeTaskId: 'seed-task-3',
      statusBanner: null,
      isOffline: false,
      isLoading: false,
      showRamModal: false,
      showPremiumModal: false,
      manualFallbackDraft: null,
      capacityMetaphor: 'SPOONS',
      activeScreen: 'home',
      ambientSound: 'BROWN_NOISE',
      isAuthenticated: false,
      isOnboarded: false,
      soundEnabled: true,
      hapticsEnabled: true,
      notificationsEnabled: false,
      lastReferralShareTime: null,

      initializeApp: async () => {
        set({ isLoading: true });
        try {
          if (!get().isAuthenticated) {
            // Guest Mode: 100% local-first on-device privacy
            set({
              isLoading: false,
              activeScreen: get().isOnboarded ? get().activeScreen : 'onboarding'
            });
            return;
          }

          // Try flushing any pending outbox items upon connection
          await get().flushOutbox();

          const [remoteUser, remoteTasks] = await Promise.all([
            CapacityApi.getUser(),
            CapacityApi.getTasks(false)
          ]);

          if (remoteUser && remoteTasks) {
            // Index remote tasks by canonical CUID id and client-generated clientId
            const remoteById = new Map<string, Task>();
            const remoteByClientId = new Map<string, Task>();
            for (const rt of remoteTasks) {
              remoteById.set(rt.id, rt);
              if (rt.clientId) {
                remoteByClientId.set(rt.clientId, rt);
              }
            }

            const localTasks = get().tasks;
            const matchedRemoteIds = new Set<string>();

            const merged = localTasks.map((lt) => {
              // Match by clientId first (reconciles offline tasks with server CUID), then by id
              const remote = (lt.clientId ? remoteByClientId.get(lt.clientId) : null) ||
                             remoteByClientId.get(lt.id) ||
                             remoteById.get(lt.id);
              if (remote) {
                matchedRemoteIds.add(remote.id);
                return {
                  ...remote,
                  clientId: lt.clientId || lt.id,
                  subtasks: lt.subtasks || remote.subtasks
                };
              }
              return lt;
            });

            // Append remote tasks not already reconciled into local state
            for (const rt of remoteTasks) {
              if (!matchedRemoteIds.has(rt.id)) {
                merged.push(rt);
              }
            }

            const firstIncompleteScheduled = merged.find(
              (t) => t.startTime !== null && !t.isCompleted
            );
            set({
              user: remoteUser,
              tasks: merged,
              activeTaskId: firstIncompleteScheduled ? firstIncompleteScheduled.id : get().activeTaskId,
              isOffline: false,
              isLoading: false,
              activeScreen: get().isOnboarded ? get().activeScreen : 'onboarding'
            });
          } else {
            set({
              isOffline: true,
              isLoading: false,
              activeScreen: get().isOnboarded ? get().activeScreen : 'onboarding'
            });
          }
        } catch {
          set({
            isOffline: true,
            isLoading: false,
            activeScreen: get().isOnboarded ? get().activeScreen : 'onboarding'
          });
        }
      },

      flushOutbox: async () => {
        if (isFlushingOutbox) return;
        isFlushingOutbox = true;
        try {
          const state = get();
          if (!state.isAuthenticated || state.outbox.length === 0) return;

          const currentUserId = state.user.id;
          const userItems = state.outbox.filter((item) => !item.userId || item.userId === currentUserId);
          const otherUserItems = state.outbox.filter((item) => item.userId && item.userId !== currentUserId);

          const remainingUserItems: OutboxItem[] = [];
          const newlyDeadLetters: OutboxItem[] = [];

          for (let i = 0; i < userItems.length; i++) {
            const item = userItems[i];
            try {
              let res: any = null;
              if (item.type === 'CREATE') {
                res = await CapacityApi.createTask(item.payload);
              } else if (item.type === 'UPDATE') {
                res = await CapacityApi.updateTask(item.taskId, item.payload);
              } else if (item.type === 'DELETE') {
                res = await CapacityApi.deleteTask(item.taskId);
              } else if (item.type === 'TOGGLE') {
                res = await CapacityApi.toggleTaskCompletion(item.taskId, item.payload?.isCompleted);
              }

              if (!res) {
                // Transient network failure / offline: keep queued without advancing drop counter
                remainingUserItems.push(item);
              }
            } catch (err: any) {
              if (err?.status === 401) {
                // 401 Unauthorized: token expired. Pause sync queue immediately without dropping
                set({ statusBanner: 'Session expired. Please sign in to resume sync.' });
                for (let j = i; j < userItems.length; j++) {
                  remainingUserItems.push(userItems[j]);
                }
                break;
              } else if (err?.isClientError || (err?.status >= 400 && err?.status < 500)) {
                // 4xx Client Error: increment retry count
                const retries = (item.retryCount || 0) + 1;
                if (retries >= 5) {
                  console.warn(`[flushOutbox] Moving unrecoverable item ${item.id} to Dead-Letter Queue`);
                  newlyDeadLetters.push({ ...item, retryCount: retries });
                } else {
                  remainingUserItems.push({ ...item, retryCount: retries });
                }
              } else {
                // Transient 5xx or network exception: keep queued
                remainingUserItems.push(item);
              }
            }
          }

          set((prev) => ({
            outbox: [...otherUserItems, ...remainingUserItems],
            deadLetterQueue: [...prev.deadLetterQueue, ...newlyDeadLetters],
            ...(newlyDeadLetters.length > 0
              ? { statusBanner: `${newlyDeadLetters.length} item(s) could not sync and were moved to review.` }
              : {})
          }));
        } finally {
          isFlushingOutbox = false;
        }
      },

      setActiveScreen: (screen: AppScreen) => set({ activeScreen: screen }),

      setThemeMode: (mode: ThemeMode) => set({ themeMode: mode }),

      setAmbientSound: (sound: AmbientSound) => {
        const soundNames: Record<AmbientSound, string> = {
          SILENCE: 'Silence (Quiet mode)',
          BROWN_NOISE: 'Brown Noise (Deep grounding)',
          GENTLE_RAIN: 'Gentle Rain (Calming drops)',
          WHITE_NOISE: 'White Noise (Static focus)',
          PINK_NOISE: 'Pink Noise (Balanced acoustic)',
          OCEAN_WAVES: 'Ocean Waves (Rhythmic tide)',
          LOFI_CHILL: 'Lo-Fi Chill (Piano Rhodes chords)',
          COFFEE_SHOP: 'Coffee Shop (Warm room ambiance)'
        };
        set({
          ambientSound: sound,
          statusBanner: 'Focus Sound: ' + (soundNames[sound] || sound)
        });
      },

      resetToSampleTasks: () => {
        set({
          tasks: DEFAULT_TASKS,
          statusBanner: 'Sample schedule reloaded'
        });
      },

      setUserName: (name: string) => {
        set((prev) => ({
          user: { ...prev.user, name }
        }));
      },

      toggleSoundEnabled: () => {
        const next = !get().soundEnabled;
        set({
          soundEnabled: next,
          statusBanner: next ? 'Sensory sounds turned ON' : 'Sensory sounds muted'
        });
        sensoryFeedback.setSoundEnabled(next);
      },

      toggleNotificationsEnabled: async () => {
        const { notificationService } = await import('../services/notificationService');
        const next = !get().notificationsEnabled;
        if (next) {
          const granted = await notificationService.requestPermissions();
          if (granted) {
            await notificationService.scheduleDailyReminders();
            set({ notificationsEnabled: true, statusBanner: '🌿 Gentle Daily Check-ins scheduled (9am & 9pm)' });
          } else {
            set({ notificationsEnabled: false, statusBanner: '⚠️ Notification permission was not granted by your device' });
          }
        } else {
          await notificationService.cancelAllDailyReminders();
          set({ notificationsEnabled: false, statusBanner: 'Daily Check-in reminders turned OFF' });
        }
      },

      sendTestNotification: async () => {
        const { notificationService } = await import('../services/notificationService');
        const sent = await notificationService.sendTestNotification();
        if (sent) {
          set({ statusBanner: '🌿 Test reminder sent! Check your notification center in 3s.' });
        } else {
          set({ statusBanner: '⚠️ Please enable notification permissions in your device settings.' });
        }
      },

      toggleHapticsEnabled: () => {
        const next = !get().hapticsEnabled;
        set({
          hapticsEnabled: next,
          statusBanner: next ? 'Tactile vibration turned ON' : 'Tactile vibration turned OFF'
        });
        sensoryFeedback.setHapticsEnabled(next);
      },

      toggleCloudAiEnabled: () => {
        const current = get().user.cloudAiEnabled ?? false;
        const next = !current;
        set((prev) => ({
          user: { ...prev.user, cloudAiEnabled: next },
          statusBanner: next
            ? 'Cloud AI Assist enabled (optional Google Gemini processing)'
            : '100% on-device local parsing active (zero cloud transmission)'
        }));
      },

      completeOnboarding: (name: string, theme: ThemeMode, metaphor: 'SPOONS' | 'ENERGY' | 'FUEL') => {
        const defaultBudgets = {
          SPOONS: 12,
          ENERGY: 20,
          FUEL: 16
        };
        set((prev) => ({
          user: {
            ...prev.user,
            name: name.trim() || 'Explorer',
            totalMentalRam: defaultBudgets[metaphor]
          },
          themeMode: theme,
          capacityMetaphor: metaphor,
          isOnboarded: true,
          activeScreen: 'home',
          statusBanner: `Welcome to Cove, ${name.trim() || 'friend'}!`
        }));
      },

      claimReferralShare: () => {
        const state = get();
        const now = Date.now();
        const COOLDOWN_MS = 24 * 60 * 60 * 1000;
        if (state.lastReferralShareTime) {
          const lastTime = new Date(state.lastReferralShareTime).getTime();
          const elapsed = now - lastTime;
          if (elapsed < COOLDOWN_MS) {
            const remainingHours = Math.ceil((COOLDOWN_MS - elapsed) / (60 * 60 * 1000));
            return {
              success: false,
              message: 'Referral reward claimed today. Next reward available in ' + remainingHours + 'h.',
              cooldownRemainingHours: remainingHours
            };
          }
        }
        get().addRestorationXp(250, 'Shared peace of mind with a fellow warrior');
        set({ lastReferralShareTime: new Date().toISOString() });
        return {
          success: true,
          message: 'ðŸŽ +250 XP â€¢ Thank you for sharing Cove with a fellow warrior!'
        };
      },

      loginUser: async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
        try {
          const res = await CapacityApi.login(email, password);
          if (!res || !res.user) {
            return { success: false, error: 'Incorrect email or password. Please verify your credentials and try again.' };
          }
          const state = get();
          const shouldCaptureGuestBackup = !state.isAuthenticated;
          const newGuestBackup = shouldCaptureGuestBackup ? state.tasks : state.guestTasksBackup;

          set({
            user: res.user,
            guestTasksBackup: newGuestBackup,
            isAuthenticated: true,
            activeScreen: 'home',
            statusBanner: 'Logged in as ' + res.user.email
          });
          await get().initializeApp();
          return { success: true };
        } catch (err: any) {
          return { success: false, error: err?.message || 'Login failed. Please check your network connection and try again.' };
        }
      },

      requestPasswordReset: async (email: string): Promise<{ success: boolean; message: string }> => {
        try {
          return await CapacityApi.forgotPassword(email);
        } catch (err: any) {
          return { success: false, message: err?.message || 'Failed to request password reset. Please check your network connection and try again.' };
        }
      },

      resetPasswordWithToken: async (email: string, code: string, newPassword: string): Promise<{ success: boolean; message: string }> => {
        try {
          return await CapacityApi.resetPassword(email, code, newPassword);
        } catch (err: any) {
          return { success: false, message: err?.message || 'Failed to reset password. Please check your verification code and try again.' };
        }
      },

      registerUser: async (email: string, password: string, name?: string): Promise<{ success: boolean; error?: string }> => {
        try {
          const res = await CapacityApi.register(email, password, name);
          if (!res || !res.user) {
            return { success: false, error: 'Registration failed. This email is already associated with an account, or invalid details were provided.' };
          }
          const state = get();
          const shouldCaptureGuestBackup = !state.isAuthenticated;
          const newGuestBackup = shouldCaptureGuestBackup ? state.tasks : state.guestTasksBackup;

          if ((res as any).requiresVerification || !(res as any).token) {
            set({
              isAuthenticated: false,
              activeScreen: 'auth',
              statusBanner: 'Account created! Please check your email to verify your account before signing in.'
            });
            return { success: true };
          }

          set({
            user: res.user,
            guestTasksBackup: newGuestBackup,
            isAuthenticated: true,
            activeScreen: 'home',
            statusBanner: 'Welcome to Cove, ' + (res.user.name || res.user.email)
          });
          await get().initializeApp();
          return { success: true };
        } catch (err: any) {
          return { success: false, error: err?.message || 'Registration failed. Please check your network connection and try again.' };
        }
      },

      logoutUser: async () => {
        const state = get();
        // Flush any pending outbox items before signing out
        if (state.outbox.length > 0) {
          try {
            await state.flushOutbox();
          } catch (e) {
            console.warn('[logoutUser] Failed to flush outbox during signout:', e);
          }
        }

        // Clear API auth token in memory
        clearApiAuthToken();

        // Reset and clear focus timer
        try {
          useFocusTimerStore.getState().resetTimer();
        } catch {
          // ignore
        }

        // Restore guest tasks backup so the guest does not lose their original data
        const restoredGuestTasks = state.guestTasksBackup.length > 0 ? state.guestTasksBackup : DEFAULT_TASKS;

        set({
          user: DEFAULT_USER,
          tasks: restoredGuestTasks,
          outbox: get().outbox,
          deadLetterQueue: get().deadLetterQueue,
          isAuthenticated: false,
          activeScreen: 'auth',
          statusBanner: 'Signed out securely'
        });
      },

      deleteAccount: async (): Promise<boolean> => {
        const state = get();
        if (state.isAuthenticated) {
          const success = await CapacityApi.deleteAccount();
          if (!success) {
            // FIX: If cloud deletion fails, DO NOT wipe device! Report error so user data is not orphaned
            set({
              statusBanner: 'Cloud deletion failed. Please check your connection and try again.'
            });
            return false;
          }
        }

        clearApiAuthToken();

        // 1. Reset in-memory state completely
        set({
          user: DEFAULT_USER,
          tasks: [],
          guestTasksBackup: [],
          outbox: [],
          deadLetterQueue: [],
          isAuthenticated: false,
          isOnboarded: false,
          activeScreen: 'onboarding',
          statusBanner: 'Account and all data completely deleted.'
        });

        // 2. Clear focus timer storage and reset state
        try {
          useFocusTimerStore.persist.clearStorage();
          useFocusTimerStore.getState().resetTimer();
        } catch {
          // ignore
        }

        // 3. Clear persistent storage to prevent zustand persist rewrites
        try {
          useCapacityStore.persist.clearStorage();
        } catch {
          try {
            await AsyncStorage.removeItem('capacity-neurodivergent-storage-v1');
          } catch {
            // ignore
          }
        }

        return true;
      },

      setCapacityMetaphor: (metaphor: 'SPOONS' | 'ENERGY' | 'FUEL') => {
        const currentMetaphor = get().capacityMetaphor || 'SPOONS';
        if (currentMetaphor === metaphor) return;

        // Lossless normalization using LCM(240):
        const scaledTasks = get().tasks.map((t) => {
          const base = t.baseUnits ?? toBaseUnits(t.ramCost, currentMetaphor);
          return {
            ...t,
            baseUnits: base,
            ramCost: toDisplayUnits(base, metaphor)
          };
        });

        const newBudget = METAPHOR_CONFIGS[metaphor].maxDisplayQuota;
        const labels = {
          SPOONS: 'Spoon Theory (ðŸ¥„)',
          ENERGY: 'Energy Battery (âš¡)',
          FUEL: 'Focus Fuel (ðŸ’§)'
        };

        set((prev) => ({
          capacityMetaphor: metaphor,
          tasks: scaledTasks,
          user: { ...prev.user, totalMentalRam: newBudget },
          statusBanner: `Tracking metaphor updated to ${labels[metaphor]} (LCM 240 lossless normalization)`
        }));

        if (get().isAuthenticated) {
          CapacityApi.updateRamBudget(newBudget).catch(() => {});
        }
      },

      setActiveTaskId: (id: string | null) => set({ activeTaskId: id }),

      setStatusBanner: (msg: string | null) => set({ statusBanner: msg }),

      setShowRamModal: (visible: boolean) => set({ showRamModal: visible }),

      setShowPremiumModal: (visible: boolean) => set({ showPremiumModal: visible }),

      setManualFallbackDraft: (draft: AiParsedTaskDraft | null) => set({ manualFallbackDraft: draft }),

      updateMentalRamBudget: async (ram: number) => {
        const currentUser = get().user;
        const optimisticUser: User = { ...currentUser, totalMentalRam: ram };
        set({
          user: optimisticUser,
          statusBanner: `Daily Energy budget set to ${ram}`
        });

        if (get().isAuthenticated) {
          const updated = await CapacityApi.updateRamBudget(ram);
          if (updated) {
            set({ user: updated });
          }
        }
      },

      toggleBadDayMode: () => {
        const nextBadDay = !get().badDayMode;
        set({
          badDayMode: nextBadDay,
          statusBanner: nextBadDay
            ? MICROCOPY.BAD_DAY_ACTIVE_BANNER
            : MICROCOPY.BAD_DAY_RESTORE
        });
      },

      addTask: async (
        payload: CreateTaskPayload,
        scheduleForTomorrowIfFull: boolean = false,
        bypassBudgetCheck: boolean = false
      ) => {
        const state = get();
        const rolloverHour = state.user.dayRolloverHour ?? 4;
        const todayLogicalStr = getLogicalDateString(new Date(), rolloverHour);
        const tomorrowLogicalStr = getTomorrowLogicalDateString(todayLogicalStr);

        let targetStartTime = payload.startTime ?? null;
        let isRolledOver = false;

        if (scheduleForTomorrowIfFull) {
          targetStartTime = createLocalNineAmIso(tomorrowLogicalStr);
          isRolledOver = true;
        }

        // FIX 1: Set plannedDate ONLY for scheduled tasks! Parked inbox tasks (startTime: null) have plannedDate: null.
        const targetPlannedDate = targetStartTime !== null
          ? (scheduleForTomorrowIfFull ? tomorrowLogicalStr : todayLogicalStr)
          : null;

        // FIX 3: Capacity budget gate uses sum(baseUnits) against 240 (or 120 in Bad Day Mode)!
        const effectiveMaxBase = state.badDayMode
          ? DAILY_BASE_CAPACITY / 2
          : DAILY_BASE_CAPACITY;

        const taskBaseUnits = payload.baseUnits ?? toBaseUnits(payload.ramCost, state.capacityMetaphor);

        if (targetStartTime !== null && !scheduleForTomorrowIfFull && !bypassBudgetCheck) {
          const targetCheckDate = scheduleForTomorrowIfFull ? tomorrowLogicalStr : todayLogicalStr;
          const currentUsedBaseUnits = state.tasks
            .filter((t) => t.startTime !== null && isTaskOnLogicalDay(t, targetCheckDate, rolloverHour) && (!state.badDayMode || t.isSurvivalTask))
            .reduce((sum, t) => sum + (t.baseUnits ?? toBaseUnits(t.ramCost, state.capacityMetaphor)), 0);

          if (currentUsedBaseUnits + taskBaseUnits > effectiveMaxBase) {
            return {
              saved: false,
              ramExceeded: true,
              message: MICROCOPY.SCHEDULE_FULL
            };
          }
        }

        const clientTaskId = payload.id || `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const finalPayloadWithId: CreateTaskPayload = {
          ...payload,
          id: clientTaskId,
          startTime: targetStartTime,
          plannedDate: targetPlannedDate,
          baseUnits: taskBaseUnits
        };

        const newTask: Task = {
          id: clientTaskId,
          userId: state.user.id,
          title: finalPayloadWithId.title,
          startTime: finalPayloadWithId.startTime ?? null,
          plannedDate: targetPlannedDate,
          durationMinutes: finalPayloadWithId.durationMinutes ?? 30,
          ramCost: toDisplayUnits(taskBaseUnits, state.capacityMetaphor),
          baseUnits: taskBaseUnits,
          category: finalPayloadWithId.category,
          isCompleted: false,
          isRolledOver,
          isSurvivalTask: Boolean(finalPayloadWithId.isSurvivalTask),
          survivalOverrideSource: finalPayloadWithId.survivalOverrideSource || 'auto',
          createdAt: new Date().toISOString()
        };

        set((prev) => ({
          tasks: [...prev.tasks, newTask],
          statusBanner: scheduleForTomorrowIfFull
            ? MICROCOPY.MOVE_TO_TOMORROW
            : MICROCOPY.TASK_SAVED
        }));

        sensoryFeedback.playTaskCreatedSound();

        // Queue in outbox if authenticated
        if (state.isAuthenticated) {
          try {
            const remoteTask = await CapacityApi.createTask(finalPayloadWithId);
            if (remoteTask) {
              set((prev) => ({
                tasks: prev.tasks.map((t) => (t.id === newTask.id ? remoteTask : t))
              }));
            } else {
              // Add to outbox for offline sync
              set((prev) => ({
                outbox: [...prev.outbox, { id: `outbox-${Date.now()}`, userId: state.user.id, type: 'CREATE', taskId: newTask.id, payload: finalPayloadWithId, timestamp: Date.now(), retryCount: 0 }]
              }));
            }
          } catch {
            set((prev) => ({
              outbox: [...prev.outbox, { id: `outbox-${Date.now()}`, userId: state.user.id, type: 'CREATE', taskId: newTask.id, payload: finalPayloadWithId, timestamp: Date.now(), retryCount: 0 }]
            }));
          }
        }

        return {
          saved: true,
          ramExceeded: false,
          message: MICROCOPY.TASK_SAVED
        };
      },

      toggleTaskCompletion: async (taskId: string) => {
        const state = get();
        const target = state.tasks.find((t) => t.id === taskId);
        if (!target) return;

        const nextCompleted = !target.isCompleted;
        const baseUnits = target.baseUnits ?? toBaseUnits(target.ramCost, state.capacityMetaphor);
        const earnedXp = Math.max(10, Math.round(baseUnits / 2));
        const xpDelta = nextCompleted ? earnedXp : -earnedXp;
        const nextXp = Math.max(0, state.user.xpPoints + xpDelta);

        set((prev) => ({
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, isCompleted: nextCompleted } : t
          ),
          user: { ...prev.user, xpPoints: nextXp },
          statusBanner: nextCompleted
            ? `${MICROCOPY.TASK_COMPLETED} (+${earnedXp} XP)`
            : MICROCOPY.TASK_REOPENED
        }));

        if (nextCompleted) {
          sensoryFeedback.playTaskCompletionSound();
        } else {
          sensoryFeedback.triggerHapticTick(20);
        }

        if (state.isAuthenticated) {
          // FIX 5: Send explicit { isCompleted: nextCompleted } for idempotent toggle!
          try {
            const remoteResult = await CapacityApi.toggleTaskCompletion(taskId, nextCompleted);
            if (remoteResult) {
              set((prev) => ({
                user: { ...prev.user, xpPoints: remoteResult.totalXp }
              }));
            } else {
              set((prev) => ({
                outbox: [...prev.outbox, { id: `outbox-${Date.now()}`, userId: state.user.id, type: 'TOGGLE', taskId, payload: { isCompleted: nextCompleted }, timestamp: Date.now(), retryCount: 0 }]
              }));
            }
          } catch {
            set((prev) => ({
              outbox: [...prev.outbox, { id: `outbox-${Date.now()}`, userId: state.user.id, type: 'TOGGLE', taskId, payload: { isCompleted: nextCompleted }, timestamp: Date.now(), retryCount: 0 }]
            }));
          }
        }
      },

      
      toggleTaskFixed: async (taskId: string) => {
        const state = get();
        const updated = state.tasks.map((t) =>
          t.id === taskId ? { ...t, isFixed: !t.isFixed } : t
        );
        const task = updated.find((t) => t.id === taskId);
        set({
          tasks: updated,
          statusBanner: task?.isFixed
            ? 'ðŸ”’ Task anchored: Snowplow will not move it.'
            : 'ðŸ”“ Anchor released.'
        });
        sensoryFeedback.playTaskCreatedSound();
        if (state.isAuthenticated) {
          CapacityApi.updateTask(taskId, { isFixed: task?.isFixed }).catch(() => {});
        }
      },
      toggleTaskSurvival: async (taskId: string) => {
        const state = get();
        const target = state.tasks.find((t) => t.id === taskId);
        if (!target) return;

        const nextSurvival = !target.isSurvivalTask;
        set((prev) => ({
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, isSurvivalTask: nextSurvival, survivalOverrideSource: 'user' } : t
          ),
          statusBanner: nextSurvival
            ? 'Marked as Essential Routine (never hidden in Bad Day Mode)'
            : 'Unmarked from Essential Routines'
        }));

        if (state.isAuthenticated) {
          await CapacityApi.updateTask(taskId, { isSurvivalTask: nextSurvival });
        }
      },

      
      updateTaskDetails: async (taskId: string, updates: Partial<Task>) => {
        const state = get();
        const updatedTasks = state.tasks.map((t) => {
          if (t.id === taskId) {
            const nextDuration = updates.durationMinutes !== undefined ? updates.durationMinutes : t.durationMinutes;
            const nextCategory = updates.category !== undefined ? updates.category : t.category;
            const nextRamCost = updates.ramCost !== undefined ? updates.ramCost : t.ramCost;
            let nextBaseUnits = updates.baseUnits !== undefined ? updates.baseUnits : t.baseUnits;

            if (updates.ramCost !== undefined && updates.baseUnits === undefined) {
              nextBaseUnits = toBaseUnits(updates.ramCost, state.capacityMetaphor || 'SPOONS');
            }

            return {
              ...t,
              ...updates,
              durationMinutes: nextDuration,
              category: nextCategory,
              ramCost: nextRamCost,
              baseUnits: nextBaseUnits
            };
          }
          return t;
        });

        sensoryFeedback.playTaskCreatedSound();
        set({
          tasks: updatedTasks,
          statusBanner: 'Task updated'
        });

        if (state.isAuthenticated) {
          try {
            const res = await CapacityApi.updateTask(taskId, updates);
            if (!res) throw new Error('Update failed or offline');
          } catch {
            set((prev) => ({
              outbox: [
                ...prev.outbox,
                {
                  id: `outbox-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  userId: prev.user.id,
                  type: 'UPDATE',
                  taskId,
                  payload: updates,
                  timestamp: Date.now()
                }
              ]
            }));
          }
        }
      },

      deleteTask: async (taskId: string) => {
        set((prev) => ({
          tasks: prev.tasks.filter((t) => t.id !== taskId),
          statusBanner: MICROCOPY.TASK_DELETED
        }));
        if (get().isAuthenticated) {
          try {
            const res = await CapacityApi.deleteTask(taskId);
            if (!res) {
              set((prev) => ({
                outbox: [...prev.outbox, { id: `outbox-${Date.now()}`, userId: get().user.id, type: 'DELETE', taskId, timestamp: Date.now(), retryCount: 0 }]
              }));
            }
          } catch {
            set((prev) => ({
              outbox: [...prev.outbox, { id: `outbox-${Date.now()}`, userId: get().user.id, type: 'DELETE', taskId, timestamp: Date.now(), retryCount: 0 }]
            }));
          }
        }
      },

      moveTaskToTomorrow: async (taskId: string) => {
        const state = get();
        const target = state.tasks.find((t) => t.id === taskId);
        if (!target) return;

        const rolloverHour = state.user.dayRolloverHour ?? 4;
        const currentLogicalDateStr = getLogicalDateString(new Date(), rolloverHour);
        const tomorrowLogicalStr = getTomorrowLogicalDateString(currentLogicalDateStr);

        const tomorrowTasks = state.tasks
          .filter((t) => t.id !== taskId && t.startTime !== null && isTaskOnLogicalDay(t, tomorrowLogicalStr, rolloverHour))
          .sort((a, b) => new Date(a.startTime!).getTime() - new Date(b.startTime!).getTime());

        let targetStartTimeIso: string;
        if (tomorrowTasks.length === 0) {
          targetStartTimeIso = createLocalNineAmIso(tomorrowLogicalStr);
        } else {
          const lastTomorrowTask = tomorrowTasks[tomorrowTasks.length - 1];
          const lastEndMs = new Date(lastTomorrowTask.startTime!).getTime() + (lastTomorrowTask.durationMinutes ?? 30) * 60000;
          const nextStartMs = lastEndMs + 10 * 60000;
          targetStartTimeIso = new Date(nextStartMs).toISOString();
        }

        set((prev) => ({
          tasks: prev.tasks.map((t) =>
            t.id === taskId
              ? { ...t, startTime: targetStartTimeIso, plannedDate: tomorrowLogicalStr, isRolledOver: true }
              : t
          ),
          statusBanner: MICROCOPY.MOVE_TO_TOMORROW
        }));

        if (get().isAuthenticated) {
          await CapacityApi.updateTask(taskId, {
            startTime: targetStartTimeIso,
            plannedDate: tomorrowLogicalStr,
            isRolledOver: true
          });
        }
      },

      scheduleInboxTaskForToday: async (taskId: string, bypassBudget: boolean = false) => {
        const state = get();
        const target = state.tasks.find((t) => t.id === taskId);
        if (!target) return { scheduled: false, ramExceeded: false };

        const rolloverHour = state.user.dayRolloverHour ?? 4;
        const todayLogicalStr = getLogicalDateString(new Date(), rolloverHour);

        // FIX 3: Capacity budget check uses sum(baseUnits) against 240!
        const effectiveMaxBase = state.badDayMode
          ? DAILY_BASE_CAPACITY / 2
          : DAILY_BASE_CAPACITY;

        const targetBaseUnits = target.baseUnits ?? toBaseUnits(target.ramCost, state.capacityMetaphor);

        const usedBaseToday = state.tasks
          .filter((t) => t.startTime !== null && isTaskOnLogicalDay(t, todayLogicalStr, rolloverHour) && (!state.badDayMode || t.isSurvivalTask))
          .reduce((sum, t) => sum + (t.baseUnits ?? toBaseUnits(t.ramCost, state.capacityMetaphor)), 0);

        if (!bypassBudget && usedBaseToday + targetBaseUnits > effectiveMaxBase) {
          set({ statusBanner: "Today's gentle energy budget is full. Tap 'Schedule for Today' again to add in Gentle Overdrive (âš¡), or send to Tomorrow." });
          return { scheduled: false, ramExceeded: true };
        }

        const scheduledToday = state.tasks
          .filter((t) => t.startTime !== null && isTaskOnLogicalDay(t, todayLogicalStr, rolloverHour))
          .sort((a, b) => new Date(a.startTime!).getTime() - new Date(b.startTime!).getTime());

        let nextSlot = new Date();
        nextSlot.setMinutes(Math.ceil(nextSlot.getMinutes() / 15) * 15, 0, 0);

        if (scheduledToday.length > 0) {
          const lastTask = scheduledToday[scheduledToday.length - 1];
          const lastEndMs =
            new Date(lastTask.startTime!).getTime() + (lastTask.durationMinutes ?? 30) * 60000;
          const bufferMs = lastTask.category !== target.category ? 15 * 60000 : 0;
          nextSlot = new Date(Math.max(nextSlot.getTime(), lastEndMs + bufferMs));
        }

        const nextIso = nextSlot.toISOString();

        set((prev) => ({
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, startTime: nextIso, plannedDate: todayLogicalStr } : t
          ),
          statusBanner: MICROCOPY.TASK_SAVED
        }));

        if (state.isAuthenticated) {
          await CapacityApi.updateTask(taskId, { startTime: nextIso, plannedDate: todayLogicalStr });
        }
        return { scheduled: true, ramExceeded: false };
      },

      snowplowIncompleteTasks: async () => {
        const state = get();
        const now = new Date();
        const rolloverHour = state.user.dayRolloverHour ?? 4;

        const currentLogicalDateStr = getLogicalDateString(now, rolloverHour);
        const nextPlannedDate = getTomorrowLogicalDateString(currentLogicalDateStr);

        // FIX 1: Filter requires t.startTime !== null! Parked Universal Inbox tasks NEVER roll over!
        // In-Progress Protection: Candidate tasks for today only roll if their scheduled block has fully ended (endMs <= now).
        // Handles legacy null plannedDate by deriving task's logical date from its startTime.
        const incompleteScheduled = state.tasks
          .filter((t) => {
            if (!t.startTime || t.isCompleted || t.isFixed) return false;
            const startMs = new Date(t.startTime).getTime();
            const endMs = startMs + (t.durationMinutes || 30) * 60000;
            const taskLogicalDate = t.plannedDate || getLogicalDateString(new Date(t.startTime), rolloverHour);
            if (taskLogicalDate === currentLogicalDateStr) {
              return endMs <= now.getTime();
            }
            return taskLogicalDate < currentLogicalDateStr;
          });

        if (incompleteScheduled.length === 0) {
          set({ statusBanner: MICROCOPY.SNOWPLOW_EMPTY });
          return 0;
        }

        // FIX 5: Sort survival tasks FIRST so capacity overflow protection never parks survival commitments!
        const sortedToRoll = [...incompleteScheduled].sort((a, b) => {
          if (a.isSurvivalTask && !b.isSurvivalTask) return -1;
          if (!a.isSurvivalTask && b.isSurvivalTask) return 1;
          return new Date(a.startTime!).getTime() - new Date(b.startTime!).getTime();
        });

        let cursor = new Date(createLocalNineAmIso(nextPlannedDate));
        const bedtime = new Date(cursor);
        bedtime.setHours(21, 0, 0, 0);

        const existingTomorrow = state.tasks.filter((t) =>
          t.startTime !== null &&
          !t.isCompleted &&
          isTaskOnLogicalDay(t, nextPlannedDate, rolloverHour)
        );

        if (existingTomorrow.length > 0) {
          const sortedExisting = [...existingTomorrow].sort(
            (a, b) => new Date(a.startTime!).getTime() - new Date(b.startTime!).getTime()
          );
          const last = sortedExisting[sortedExisting.length - 1];
          const lastEndMs = new Date(last.startTime!).getTime() + (last.durationMinutes || 30) * 60000;
          cursor = new Date(Math.max(cursor.getTime(), lastEndMs + 10 * 60000));
        }

        const existingCapacityUsed = existingTomorrow.reduce((sum, t) => sum + (t.baseUnits || 30), 0);
        const maxCapacityUnits = 240;
        let remainingCapacity = Math.max(0, maxCapacityUnits - existingCapacityUsed);

        let scheduledToTomorrowCount = 0;
        let parkedToInboxCount = 0;

        const updatedTaskMap = new Map<string, { startTime: string | null; plannedDate: string | null }>();

        for (const t of sortedToRoll) {
          const taskBaseUnits = t.baseUnits || 30;
          const dur = t.durationMinutes || 30;
          const endMs = cursor.getTime() + dur * 60000;

          if (taskBaseUnits <= remainingCapacity && endMs <= bedtime.getTime()) {
            const taskStart = new Date(cursor);
            cursor = new Date(endMs + 10 * 60000);
            remainingCapacity -= taskBaseUnits;
            scheduledToTomorrowCount++;

            updatedTaskMap.set(t.id, {
              startTime: taskStart.toISOString(),
              plannedDate: nextPlannedDate
            });
          } else {
            parkedToInboxCount++;
            updatedTaskMap.set(t.id, {
              startTime: null,
              plannedDate: null
            });
          }
        }

        const updatedTasks = state.tasks.map((t) => {
          const update = updatedTaskMap.get(t.id);
          if (update) {
            return {
              ...t,
              startTime: update.startTime,
              plannedDate: update.plannedDate,
              isRolledOver: true
            };
          }
          return t;
        });

        const bannerMsg = parkedToInboxCount > 0
          ? `${scheduledToTomorrowCount} scheduled for tomorrow; ${parkedToInboxCount} parked in Universal Inbox to protect your energy.`
          : `${scheduledToTomorrowCount} ${MICROCOPY.SNOWPLOW_SUCCESS.toLowerCase()}`;

        set({
          tasks: updatedTasks,
          statusBanner: bannerMsg
        });

        sensoryFeedback.playSnowplowSound();

        if (state.isAuthenticated) {
          await CapacityApi.snowplowTasks(currentLogicalDateStr, new Date().getTimezoneOffset());
        }
        return incompleteScheduled.length;
      },

      applyHyperfocus: async (taskId: string, extraMinutes: number = 15) => {
        const state = get();
        const activeTask = state.tasks.find((t) => t.id === taskId);
        if (!activeTask || !activeTask.startTime) return;

        const rolloverHour = state.user.dayRolloverHour ?? 4;
        const activeLogicalDate = getLogicalDateString(activeTask.startTime, rolloverHour);

        const currentDuration = activeTask.durationMinutes ?? 30;
        const oldEndMs = new Date(activeTask.startTime).getTime() + currentDuration * 60000;
        const boundaryMs = getBedtimeBoundaryMs(activeTask.startTime, rolloverHour);

        let autoSnowplowedCount = 0;

        const updatedTasks = state.tasks.map((t) => {
          if (t.id === taskId) {
            return {
              ...t,
              durationMinutes: currentDuration + extraMinutes
            };
          }
          if (t.startTime !== null && isTaskOnLogicalDay(t, activeLogicalDate, rolloverHour)) {
            const taskStartMs = new Date(t.startTime).getTime();
            if (taskStartMs >= oldEndMs) {
              const newStartMs = taskStartMs + extraMinutes * 60000;
              if (newStartMs >= boundaryMs) {
                autoSnowplowedCount++;
                return {
                  ...t,
                  startTime: null,
                  plannedDate: null,
                  isRolledOver: true
                };
              }
              return {
                ...t,
                startTime: new Date(newStartMs).toISOString()
              };
            }
          }
          return t;
        });

        const bannerMsg = autoSnowplowedCount > 0
          ? `Extended by ${extraMinutes}m. ${autoSnowplowedCount} task(s) pushed past bedtime (4:00 AM) were safely moved to your Universal Inbox.`
          : MICROCOPY.HYPERFOCUS_APPLIED;

        set({
          tasks: updatedTasks,
          statusBanner: bannerMsg
        });

        if (state.isAuthenticated) {
          await CapacityApi.triggerHyperfocus(taskId, extraMinutes);
        }
      },

      reshuffleTimelineFromNow: async () => {
        const state = get();
        const rolloverHour = state.user.dayRolloverHour ?? 4;
        const currentLogicalDateStr = getLogicalDateString(new Date(), rolloverHour);

        const incompleteScheduled = state.tasks
          .filter((t) => t.startTime !== null && !t.isCompleted && isTaskOnLogicalDay(t, currentLogicalDateStr, rolloverHour))
          .sort((a, b) => new Date(a.startTime!).getTime() - new Date(b.startTime!).getTime());

        if (incompleteScheduled.length === 0) {
          set({ statusBanner: 'No incomplete scheduled tasks to reshuffle today.' });
          return;
        }

        let cursorTime = new Date();
        cursorTime.setMinutes(Math.ceil(cursorTime.getMinutes() / 5) * 5, 0, 0);

        const updatedMap = new Map<string, string>();
        for (let i = 0; i < incompleteScheduled.length; i++) {
          const current = incompleteScheduled[i];
          const newStartIso = cursorTime.toISOString();
          updatedMap.set(current.id, newStartIso);

          const dur = current.durationMinutes ?? 30;
          cursorTime = new Date(cursorTime.getTime() + dur * 60000);

          const next = incompleteScheduled[i + 1];
          if (next && current.category !== next.category) {
            cursorTime = new Date(cursorTime.getTime() + 15 * 60000);
          }
        }

        const updatedTasks = state.tasks.map((t) => {
          if (updatedMap.has(t.id)) {
            return {
              ...t,
              startTime: updatedMap.get(t.id)!
            };
          }
          return t;
        });

        set({
          tasks: updatedTasks,
          statusBanner: MICROCOPY.RESHUFFLE_SUCCESS
        });

        if (state.isAuthenticated) {
          for (const [id, startTime] of updatedMap.entries()) {
            CapacityApi.updateTask(id, { startTime }).catch(() => {});
          }
        }
      },

            breakdownTaskIntoSubtasks: async (taskId: string) => {
        const state = get();
        const task = state.tasks.find((t) => t.id === taskId);
        if (!task) return;

        let generatedSteps: string[] = [];

        // 1. Try Cloud AI if enabled and authenticated
        if (state.user.cloudAiEnabled && state.isAuthenticated) {
          try {
            const aiRes = await CapacityApi.breakdownTask(task.title, task.category);
            if (aiRes && aiRes.steps && aiRes.steps.length > 0) {
              generatedSteps = aiRes.steps;
            }
          } catch {}
        }

        // 2. Deterministic Neurodivergent Heuristics Fallback
        if (generatedSteps.length === 0) {
          const lower = task.title.toLowerCase();

          if (lower.includes('tax') || lower.includes('bill') || lower.includes('invoice') || lower.includes('bank') || lower.includes('finance')) {
            generatedSteps = [
              'Log into portal or gather tax/bill documents',
              'Open statement and write down the single key amount',
              'Submit one payment or fill in first section',
              'Save confirmation receipt and close portal'
            ];
          } else if (lower.includes('doc') || lower.includes('appointment') || lower.includes('dentist') || lower.includes('therapy') || lower.includes('clinic')) {
            generatedSteps = [
              'Find office phone number or portal link',
              'Jot down 2 open time slots and reason for visit',
              'Call clinic or submit booking request',
              'Lock confirmed date into schedule'
            ];
          } else if (lower.includes('code') || lower.includes('program') || lower.includes('build') || lower.includes('architect') || lower.includes('bug')) {
            generatedSteps = [
              'Open editor and write down 2 bullet goals',
              'Write initial interfaces or reproduce the issue',
              'Write and test the smallest working piece',
              'Commit progress and step away for 5 mins'
            ];
          } else if (lower.includes('email') || lower.includes('contract') || lower.includes('reply') || lower.includes('message') || lower.includes('slack')) {
            generatedSteps = [
              'Read the message once without pressure to reply',
              'Write 2 simple bullet points answering the main question',
              'Review tone and click Send'
            ];
          } else if (lower.includes('clean') || lower.includes('desk') || lower.includes('room') || lower.includes('organize') || lower.includes('laundry')) {
            generatedSteps = [
              'Put on calm music or noise cancelling',
              'Pick up only trash/cups first (2 mins)',
              'Group loose items into a single tidy pile',
              'Wipe surface with a damp cloth'
            ];
          } else if (lower.includes('study') || lower.includes('read') || lower.includes('write') || lower.includes('essay') || lower.includes('research')) {
            generatedSteps = [
              'Open blank doc/book and close unused tabs',
              'Skim the outline or jot 3 core bullet points',
              'Write freely for 10 minutes without judging',
              'Take a 2-minute stretch break and hydrate'
            ];
          } else if (lower.includes('groceries') || lower.includes('shop') || lower.includes('order') || lower.includes('cook')) {
            generatedSteps = [
              'Check pantry/fridge for 3 essential items',
              'Draft quick 5-item shopping list',
              'Order online or grab reusable bags',
              'Put items away and hydrate'
            ];
          } else if (lower.includes('pack') || lower.includes('travel') || lower.includes('trip') || lower.includes('flight')) {
            generatedSteps = [
              'Lay open suitcase on clean floor',
              'Pack essentials: chargers, medication, ID/wallet',
              'Pack clothing bundles and toiletries',
              'Zip bag and place by the doorway'
            ];
          } else {
            generatedSteps = [
              'Set up materials and eliminate 1 distraction',
              'Work on the very first 5 minutes only',
              'Review progress and celebrate initiation',
              'Pause, hydrate, and assess next step'
            ];
          }
        }

        const subtasks = generatedSteps.map((title, idx) => ({
          id: `sub-${taskId}-${idx}`,
          title,
          isCompleted: false
        }));

        const updatedTasks = state.tasks.map((t) =>
          t.id === taskId ? { ...t, subtasks } : t
        );

        sensoryFeedback.playTaskCreatedSound();
        set({
          tasks: updatedTasks,
          statusBanner: MICROCOPY.BREAKDOWN_SUCCESS
        });
      },

      toggleSubTask: (taskId: string, subtaskId: string) => {
        const state = get();
        const updatedTasks = state.tasks.map((t) => {
          if (t.id === taskId && t.subtasks) {
            return {
              ...t,
              subtasks: t.subtasks.map((st) =>
                st.id === subtaskId ? { ...st, isCompleted: !st.isCompleted } : st
              )
            };
          }
          return t;
        });

        set({ tasks: updatedTasks });
      },

      parseInputWithAiOrFallback: async (prompt: string) => {
        const state = get();

        if (!state.isAuthenticated || !state.user.cloudAiEnabled) {
          const localDraft = parseTaskLocally(prompt, new Date(), state.capacityMetaphor || 'SPOONS');
          return {
            usedAi: false,
            requiresManualForm: false,
            draft: localDraft
          };
        }

        // Zero-Paywall Protocol: Unlimited on-device NLP parsing forever
        if (!state.user.cloudAiEnabled || !state.isAuthenticated) {
          const localDraft = parseTaskLocally(prompt, new Date(), state.capacityMetaphor || 'SPOONS');
          return {
            usedAi: false,
            requiresManualForm: false,
            draft: localDraft
          };
        }

        const aiResponse = await CapacityApi.parseTaskWithAi(prompt);

        if (aiResponse.success && aiResponse.data) {
          const nextSparks =
            typeof aiResponse.aiSparksRemaining === 'number'
              ? aiResponse.aiSparksRemaining
              : Math.max(0, state.user.aiSparksRemaining - 1);

          set((prev) => ({
            user: { ...prev.user, aiSparksRemaining: nextSparks }
          }));

          return {
            usedAi: true,
            requiresManualForm: false,
            draft: aiResponse.data
          };
        }

        const fallbackDraft = parseTaskLocally(prompt, new Date(), state.capacityMetaphor || 'SPOONS');
        set({
          manualFallbackDraft: fallbackDraft,
          statusBanner: MICROCOPY.FALLBACK_FORM_NOTICE
        });

        return {
          usedAi: false,
          requiresManualForm: true,
          draft: fallbackDraft
        };
      },

      
      addRestorationXp: (amount: number, reason: string) => {
        const state = get();
        const nextXp = state.user.xpPoints + amount;
        sensoryFeedback.playTaskCreatedSound();
        set((prev) => ({
          user: { ...prev.user, xpPoints: nextXp },
          statusBanner: `âœ¨ +${amount} XP â€¢ ${reason}`
        }));
      },
      upgradeSubscriptionTier: async (tier: Tier) => {
        if (!get().isAuthenticated) {
          set({
            showPremiumModal: false,
            statusBanner: 'Please sign in or create an account to manage subscriptions.'
          });
          return;
        }

        try {
          const updatedUser = await CapacityApi.upgradeSubscription(tier);
          if (updatedUser) {
            set({
              user: updatedUser,
              showPremiumModal: false,
              statusBanner: `Subscription upgraded to ${tier}.`
            });
          } else {
            set({
              showPremiumModal: false,
              statusBanner: 'In-app purchases will be enabled upon App Store launch.'
            });
          }
        } catch {
          set({
            showPremiumModal: false,
            statusBanner: 'Subscription service temporarily unavailable.'
          });
        }
      },
      importBackupData: (backupJson: string) => {
        try {
          const parsed = JSON.parse(backupJson);
          if (parsed.tasks && Array.isArray(parsed.tasks)) {
            set({
              tasks: parsed.tasks,
              statusBanner: `Successfully restored ${parsed.tasks.length} task(s) from backup.`
            });
            return { success: true, count: parsed.tasks.length };
          }
          return { success: false, error: 'Backup file does not contain valid task records.' };
        } catch {
          return { success: false, error: 'Failed to parse JSON backup file.' };
        }
      }
    }),
    {
      name: 'capacity-neurodivergent-storage-v1',
      storage: createJSONStorage(() => EncryptedAsyncStorage),
      onRehydrateStorage: () => (rehydratedState) => {
        if (rehydratedState) {
          sensoryFeedback.setSoundEnabled(rehydratedState.soundEnabled ?? true);
          sensoryFeedback.setHapticsEnabled(rehydratedState.hapticsEnabled ?? true);
        }
      },
      partialize: (state) => ({
        user: state.user,
        tasks: state.tasks,
        guestTasksBackup: state.guestTasksBackup,
        outbox: state.outbox,
        deadLetterQueue: state.deadLetterQueue,
        themeMode: state.themeMode,
        badDayMode: state.badDayMode,
        activeTaskId: state.activeTaskId,
        capacityMetaphor: state.capacityMetaphor,
        isOnboarded: state.isOnboarded,
        soundEnabled: state.soundEnabled,
        notificationsEnabled: state.notificationsEnabled,
        hapticsEnabled: state.hapticsEnabled
      })
    }
  )
);


// Rebranded alias for forward compatibility
export const useCoveStore = useCapacityStore;
