import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { Task, TimelineItem, TransitionBuffer } from '../types/index.js';

export class TaskService {
  /**
   * Fetch all tasks for a user, sorted by startTime
   */
  static async getTasks(userId: string, dateStr?: string, badDayMode: boolean = false) {
    let whereClause: Prisma.TaskWhereInput = { userId };

    if (badDayMode) {
      // In Bad Day mode, only show survival routine tasks
      whereClause.isSurvivalTask = true;
    }

    if (dateStr) {
      const targetDate = new Date(dateStr);
      const startOfDay = new Date(targetDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(targetDate);
      endOfDay.setHours(23, 59, 59, 999);

      // Return tasks scheduled for this day OR unscheduled inbox tasks
      whereClause = {
        ...whereClause,
        OR: [
          {
            startTime: {
              gte: startOfDay,
              lte: endOfDay
            }
          },
          {
            startTime: null
          }
        ]
      };
    }

    const tasks = await prisma.task.findMany({
      where: whereClause,
      orderBy: [
        { startTime: 'asc' },
        { createdAt: 'asc' }
      ]
    });

    return tasks;
  }

  /**
   * Calculate Mental RAM stats:
   * Total budget, scheduled RAM used, remaining RAM, and whether budget is exceeded
   */
  static calculateRamBudget(tasks: Task[], totalBudget: number) {
    // Only scheduled tasks drain daily RAM
    const scheduledTasks = tasks.filter(t => t.startTime !== null);
    const usedRam = scheduledTasks.reduce((acc, t) => acc + t.ramCost, 0);
    const remainingRam = Math.max(0, totalBudget - usedRam);
    const isExceeded = usedRam > totalBudget;
    const usagePercentage = totalBudget > 0 ? Math.min(100, Math.round((usedRam / totalBudget) * 100)) : 100;

    return {
      totalBudget,
      usedRam,
      remainingRam,
      isExceeded,
      usagePercentage,
      overBudgetBy: isExceeded ? usedRam - totalBudget : 0
    };
  }

  /**
   * Injects 15-minute "Transition Buffers" between any two consecutive scheduled tasks
   * that change category (context switch).
   */
  static buildTimelineWithBuffers(scheduledTasks: Task[]): TimelineItem[] {
    const timeline: TimelineItem[] = [];

    // Sort strictly by startTime
    const sorted = [...scheduledTasks].sort((a, b) => {
      const timeA = a.startTime ? new Date(a.startTime).getTime() : 0;
      const timeB = b.startTime ? new Date(b.startTime).getTime() : 0;
      return timeA - timeB;
    });

    for (let i = 0; i < sorted.length; i++) {
      const current = sorted[i];
      timeline.push(current);

      const next = sorted[i + 1];
      if (next && current.startTime && next.startTime) {
        // If the context/category changes between consecutive tasks, inject a 15-minute transition buffer
        if (current.category !== next.category) {
          const currentEnd = new Date(new Date(current.startTime).getTime() + (current.durationMinutes || 30) * 60000);
          const buffer: TransitionBuffer = {
            id: `buffer-${current.id}-${next.id}`,
            isBuffer: true,
            startTime: currentEnd,
            durationMinutes: 15,
            previousTaskId: current.id,
            nextTaskId: next.id,
            label: '15m Transition Buffer - Breathe'
          };
          timeline.push(buffer);
        }
      }
    }

    return timeline;
  }

  /**
   * The Snowplow (Guilt-Free Rollover)
   * Unfinished tasks NEVER turn red or say Overdue.
   * A single click rolls over all incomplete tasks to tomorrow.
   */
  static async snowplowIncompleteTasks(userId: string) {
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    // Find all incomplete scheduled tasks up to today
    const incompleteTasks = await prisma.task.findMany({
      where: {
        userId,
        isCompleted: false,
        startTime: {
          not: null,
          lte: todayEnd
        }
      }
    });

    if (incompleteTasks.length === 0) {
      return { rolledOverCount: 0, message: 'No incomplete tasks to roll over' };
    }

    const updatedTasks: Task[] = [];
    for (const task of incompleteTasks) {
      if (!task.startTime) continue;
      const currentStart = new Date(task.startTime);
      // Advance by 1 day
      const nextDayStart = new Date(currentStart);
      nextDayStart.setDate(nextDayStart.getDate() + 1);

      const updated = await prisma.task.update({
        where: { id: task.id },
        data: {
          startTime: nextDayStart,
          isRolledOver: true
        }
      });
      updatedTasks.push(updated);
    }

    return {
      rolledOverCount: updatedTasks.length,
      tasks: updatedTasks,
      message: `${updatedTasks.length} tasks rolled over to tomorrow with zero guilt`
    };
  }

  /**
   * Hyperfocus ("Riding the Wave")
   * Extends the active task's duration by extraMinutes and silently pushes
   * all subsequent tasks forward in the timeline so they don't overlap.
   */
  static async applyHyperfocus(taskId: string, extraMinutes: number = 15) {
    const task = await prisma.task.findUnique({
      where: { id: taskId }
    });

    if (!task) {
      throw new Error('Task not found');
    }

    if (!task.startTime) {
      throw new Error('Cannot apply hyperfocus to an unscheduled task');
    }

    const currentDuration = task.durationMinutes || 30;
    const newDuration = currentDuration + extraMinutes;

    // Original end time before extension
    const oldEndTime = new Date(new Date(task.startTime).getTime() + currentDuration * 60000);

    // Update active task duration
    const updatedTask = await prisma.task.update({
      where: { id: taskId },
      data: { durationMinutes: newDuration }
    });

    // Find all subsequent tasks for this user scheduled after or at the same time as oldEndTime
    const subsequentTasks = await prisma.task.findMany({
      where: {
        userId: task.userId,
        id: { not: taskId },
        startTime: {
          gte: new Date(task.startTime)
        }
      },
      orderBy: { startTime: 'asc' }
    });

    // Push each subsequent task forward by extraMinutes
    const shiftedTasks: Task[] = [];
    for (const subTask of subsequentTasks) {
      if (subTask.startTime && new Date(subTask.startTime) >= oldEndTime) {
        const currentStart = new Date(subTask.startTime);
        const newStart = new Date(currentStart.getTime() + extraMinutes * 60000);

        const shifted = await prisma.task.update({
          where: { id: subTask.id },
          data: { startTime: newStart }
        });
        shiftedTasks.push(shifted);
      }
    }

    return {
      activeTask: updatedTask,
      shiftedCount: shiftedTasks.length,
      shiftedTasks,
      message: `Hyperfocus active: Extended by ${extraMinutes} mins. Subsequent tasks shifted forward.`
    };
  }

  /**
   * Anti-Streak XP System:
   * Completing tasks awards XP. XP never resets even after prolonged absence.
   */
  static async toggleTaskCompletion(taskId: string) {
    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task) throw new Error('Task not found');

    const nextState = !task.isCompleted;
    const xpChange = nextState ? Math.max(10, task.ramCost * 10) : -(Math.max(10, task.ramCost * 10));

    const [updatedTask, updatedUser] = await prisma.$transaction([
      prisma.task.update({
        where: { id: taskId },
        data: { isCompleted: nextState }
      }),
      prisma.user.update({
        where: { id: task.userId },
        data: {
          xpPoints: {
            increment: xpChange
          }
        }
      })
    ]);

    return {
      task: updatedTask,
      xpEarned: nextState ? xpChange : 0,
      totalXp: updatedUser.xpPoints
    };
  }
}
