export type Category = 'FOCUS' | 'ADMIN' | 'MEETINGS' | 'REST';
export type Tier = 'FREE' | 'PREMIUM' | 'LIFETIME';
export type ThemeMode = 'light' | 'dark' | 'high_contrast';
export type CapacityMetaphor = 'SPOONS' | 'ENERGY' | 'FUEL';
export type AppScreen = 'home' | 'inbox' | 'focus' | 'stats' | 'settings' | 'auth' | 'onboarding';
export type AmbientSound =
  | 'SILENCE'
  | 'BROWN_NOISE'
  | 'GENTLE_RAIN'
  | 'WHITE_NOISE'
  | 'PINK_NOISE'
  | 'OCEAN_WAVES'
  | 'LOFI_CHILL'
  | 'COFFEE_SHOP';
export type RepeatInterval = 'NONE' | 'DAILY' | 'WEEKDAYS' | 'WEEKLY';

export interface SubTask {
  id: string;
  clientId?: string | null;
  title: string;
  isCompleted: boolean;
}

export interface User {
  id: string;
  email: string;
  name: string | null;
  totalMentalRam: number;
  capacityBaseUnits?: number;
  timezone?: string;
  dayRolloverHour?: number;
  cloudAiEnabled?: boolean;
  xpPoints: number;
  subscriptionTier: Tier;
  trialExpiresAt: string | null;
  aiSparksRemaining: number;
  createdAt: string;
}

export interface Task {
  id: string;
  clientId?: string | null;
  userId: string;
  title: string;
  plannedDate?: string | null;
  startTime: string | null;
  durationMinutes: number | null;
  ramCost: number;
  baseUnits: number;
  category: Category;
  isCompleted: boolean;
  isRolledOver: boolean;
  isSurvivalTask: boolean;
  survivalOverrideSource?: 'auto' | 'user';
  createdAt: string;
  isBuffer?: false;
  isFixed?: boolean;
  repeatInterval?: RepeatInterval;
  subtasks?: SubTask[];
}

export interface TransitionBuffer {
  id: string;
  isBuffer: true;
  startTime: string;
  durationMinutes: number;
  previousTaskId: string;
  nextTaskId: string;
  label: string;
}

export type TimelineItem = Task | TransitionBuffer;

export interface RamStats {
  totalBudget: number;
  usedRam: number;
  remainingRam: number;
  isExceeded: boolean;
  usagePercentage: number;
  overBudgetBy: number;
  isGentleOverdrive?: boolean;
  overdriveDisplayUnits?: number;
}

export interface AiParsedTaskDraft {
  title: string;
  plannedDate?: string | null;
  startTime: string | null;
  durationMinutes: number;
  ramCost: number;
  baseUnits?: number;
  category: Category;
  isSurvivalTask: boolean;
  survivalOverrideSource?: 'auto' | 'user';
  confidenceNotes?: string;
}

export interface CreateTaskPayload {
  id?: string;
  title: string;
  plannedDate?: string | null;
  startTime?: string | null;
  durationMinutes?: number | null;
  ramCost: number;
  baseUnits?: number;
  category: Category;
  isSurvivalTask: boolean;
  survivalOverrideSource?: 'auto' | 'user';
}

export interface IntegrationProviderStatus {
  provider: 'github' | 'upwork' | 'notion';
  connected: boolean;
  status: string;
  supportedFeatures: string[];
}
