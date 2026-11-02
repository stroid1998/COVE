import { z } from 'zod';

export type Category = 'FOCUS' | 'ADMIN' | 'MEETINGS' | 'REST';
export type Tier = 'FREE' | 'PREMIUM' | 'LIFETIME';

export interface User {
  id: string;
  email: string;
  name: string | null;
  totalMentalRam: number;
  xpPoints: number;
  subscriptionTier: Tier;
  trialExpiresAt: Date | null;
  aiSparksRemaining: number;
  createdAt: Date;
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  startTime: Date | null;
  durationMinutes: number | null;
  ramCost: number;
  category: Category;
  isCompleted: boolean;
  isRolledOver: boolean;
  isSurvivalTask: boolean;
  isFixed?: boolean;
  repeatInterval?: 'NONE' | 'DAILY' | 'WEEKDAYS' | 'WEEKLY';
  createdAt: Date;
}

export interface TransitionBuffer {
  id: string;
  isBuffer: true;
  startTime: Date;
  durationMinutes: number;
  previousTaskId: string;
  nextTaskId: string;
  label: string;
}

export type TimelineItem = (Task & { isBuffer?: false }) | TransitionBuffer;

export const createTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(255, 'Task title cannot exceed 255 characters'),
  startTime: z.string().datetime().nullable().optional(),
  durationMinutes: z.number().int().positive().nullable().optional(),
  ramCost: z.number().int().min(1).max(32).default(1),
  category: z.enum(['FOCUS', 'ADMIN', 'MEETINGS', 'REST']).default('ADMIN'),
  isSurvivalTask: z.boolean().default(false),
  isFixed: z.boolean().optional(),
  repeatInterval: z.enum(['NONE', 'DAILY', 'WEEKDAYS', 'WEEKLY']).optional().default('NONE'),
  userId: z.string().optional()
});

export const updateTaskSchema = z.object({
  title: z.string().min(1).max(255, 'Task title cannot exceed 255 characters').optional(),
  startTime: z.string().datetime().nullable().optional(),
  durationMinutes: z.number().int().positive().nullable().optional(),
  ramCost: z.number().int().min(1).max(32).optional(),
  category: z.enum(['FOCUS', 'ADMIN', 'MEETINGS', 'REST']).optional(),
  isCompleted: z.boolean().optional(),
  isRolledOver: z.boolean().optional(),
  isSurvivalTask: z.boolean().optional(),
  isFixed: z.boolean().optional()
});

export const breakdownTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(255, 'Task title cannot exceed 255 characters'),
  category: z.enum(['FOCUS', 'ADMIN', 'MEETINGS', 'REST']).optional(),
  userId: z.string().optional()
});

export const parseAiTaskSchema = z.object({
  prompt: z.string().min(1, 'Prompt cannot be empty').max(500, 'Prompt cannot exceed 500 characters'),
  userId: z.string().optional(),
  currentDate: z.string().datetime().optional()
});

export const hyperfocusSchema = z.object({
  taskId: z.string().uuid(),
  extraMinutes: z.number().int().positive().default(15)
});

export const snowplowSchema = z.object({
  userId: z.string().optional()
});

export const updateRamBudgetSchema = z.object({
  totalMentalRam: z.number().int().min(4).max(64),
  userId: z.string().optional()
});

export const badDayToggleSchema = z.object({
  userId: z.string().optional(),
  enabled: z.boolean()
});

export interface AiParsedTaskResult {
  title: string;
  startTime: string | null;
  durationMinutes: number;
  ramCost: number;
  category: Category;
  isSurvivalTask: boolean;
  confidenceNotes?: string;
}
