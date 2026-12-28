import { Router } from 'express';
import prisma from '../db/prisma.js';
import { Prisma } from '@prisma/client';
import { authenticate, requireAccount, AuthenticatedRequest } from '../middleware/auth.js';
import { z } from 'zod';
import { getUserLocalDateStr, getUserNineAmUtc } from '../utils/dateUtils.js';

const router = Router();

const taskIdParamSchema = z.string().min(1).max(128);

const taskCreateSchema = z.object({
  id: z.string().min(1).max(128).optional(),
  clientId: z.string().min(1).max(128).optional(),
  title: z.string().min(1).max(255),
  description: z.string().max(2000).optional(),
  category: z.enum(['FOCUS', 'ADMIN', 'MEETINGS', 'REST']),
  baseUnits: z.number().int().min(1).max(240).optional().default(30),
  ramCost: z.number().int().positive().optional().default(2),
  ramCostGb: z.number().positive().optional(),
  plannedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  startTime: z.string().datetime().nullable().optional(),
  durationMinutes: z.number().int().positive().max(1440).optional().default(30),
  durationMin: z.number().int().positive().max(1440).optional(),
  isSurvivalTask: z.boolean().optional().default(false)
});

const taskUpdateSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().max(2000).optional(),
  category: z.enum(['FOCUS', 'ADMIN', 'MEETINGS', 'REST']).optional(),
  baseUnits: z.number().int().min(1).max(240).optional(),
  ramCost: z.number().int().positive().optional(),
  ramCostGb: z.number().positive().optional(),
  plannedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  startTime: z.string().datetime().nullable().optional(),
  durationMinutes: z.number().int().positive().max(1440).optional(),
  durationMin: z.number().int().positive().max(1440).optional(),
  isSurvivalTask: z.boolean().optional(),
  isRolledOver: z.boolean().optional(),
  isCompleted: z.boolean().optional()
});

const snowplowSchema = z.object({
  plannedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  timezoneOffsetMinutes: z.number().int().min(-840).max(840).optional()
});

const hyperfocusSchema = z.object({
  taskId: z.string().min(1),
  extraMinutes: z.number().int().min(5).max(120).optional().default(15),
  timezoneOffsetMinutes: z.number().int().min(-840).max(840).optional()
});

const toggleSchema = z.object({
  isCompleted: z.boolean().optional()
});


// Helper: Resolve task by either internal primary key (id) OR client-generated offline ID (clientId)
// Strictly scoped to the authenticated userId to prevent cross-tenant access.
export const findOwnedTask = (userId: string, key: string) =>
  prisma.task.findFirst({
    where: {
      userId,
      OR: [{ id: key }, { clientId: key }]
    }
  });

// GET /tasks – list authenticated user's tasks
router.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.id;
    const { timelineOnly, plannedDate } = req.query;

    const whereClause: Prisma.TaskWhereInput = { userId };
    if (timelineOnly === 'true') {
      whereClause.startTime = { not: null };
    }
    if (typeof plannedDate === 'string') {
      whereClause.plannedDate = plannedDate;
    }

    const tasks = await prisma.task.findMany({
      where: whereClause,
      orderBy: { createdAt: 'asc' }
    });
    res.json({ success: true, data: tasks });
  } catch (error) {
    console.error('[GET /tasks] error:', error);
    res.status(500).json({ success: false, error: 'Failed to retrieve tasks' });
  }
});

// GET /tasks/timeline – timeline scheduled tasks scoped to userId
router.get('/timeline', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.id;
    const tasks = await prisma.task.findMany({
      where: { userId, startTime: { not: null } },
      orderBy: { startTime: 'asc' }
    });
    res.json({ success: true, data: tasks });
  } catch (error) {
    console.error('[GET /tasks/timeline] error:', error);
    res.status(500).json({ success: false, error: 'Failed to retrieve timeline' });
  }
});

// POST /tasks – create task for authenticated user
router.post('/', async (req: AuthenticatedRequest, res) => {
  try {
    const parseResult = taskCreateSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ success: false, error: parseResult.error.format() });
    }

    const raw = parseResult.data;
    const ramCost = raw.ramCost ?? (raw.ramCostGb ? Math.round(raw.ramCostGb) : 2);
    const durationMinutes = raw.durationMinutes ?? raw.durationMin ?? 30;

    // FIX 1 & 5: Planned date is strictly set only if task has a scheduled startTime (planned_iff_start invariant)
    let plannedDate: string | null = null;
    if (raw.startTime) {
      plannedDate = raw.plannedDate ?? getUserLocalDateStr(new Date(raw.startTime));
    }

    // M-6 & Idempotency: Scoped client-id upsert on composite key (userId, clientId)
    const clientId = raw.clientId || raw.id;

    let task;
    if (clientId) {
      task = await prisma.task.upsert({
        where: {
          userId_clientId: {
            userId: req.user!.id,
            clientId
          }
        },
        update: {
          title: raw.title,
          description: raw.description,
          category: raw.category,
          baseUnits: raw.baseUnits ?? 30,
          ramCost,
          plannedDate,
          startTime: raw.startTime ? new Date(raw.startTime) : null,
          durationMinutes,
          isSurvivalTask: raw.isSurvivalTask ?? false
        },
        create: {
          userId: req.user!.id,
          clientId,
          title: raw.title,
          description: raw.description,
          category: raw.category,
          baseUnits: raw.baseUnits ?? 30,
          ramCost,
          plannedDate,
          startTime: raw.startTime ? new Date(raw.startTime) : null,
          durationMinutes,
          isSurvivalTask: raw.isSurvivalTask ?? false,
          isCompleted: false,
          isRolledOver: false
        }
      });
    } else {
      task = await prisma.task.create({
        data: {
          userId: req.user!.id,
          title: raw.title,
          description: raw.description,
          category: raw.category,
          baseUnits: raw.baseUnits ?? 30,
          ramCost,
          plannedDate,
          startTime: raw.startTime ? new Date(raw.startTime) : null,
          durationMinutes,
          isSurvivalTask: raw.isSurvivalTask ?? false,
          isCompleted: false,
          isRolledOver: false
        }
      });
    }

    res.status(201).json({ success: true, data: task });
  } catch (error) {
    console.error('[POST /tasks] error:', error);
    res.status(500).json({ success: false, error: 'Failed to create task' });
  }
});

/**
 * POST /tasks/snowplow
 * Capacity-Capped, Timezone-Aware Bounded Snowplow:
 * - Only rolls tasks with startTime !== null (never rolls parked Universal Inbox tasks!)
 * - Survival tasks are sorted first so overflow never parks essential biological commitments!
 * - Caps tomorrow's scheduled load at user capacity (240 base units).
 * - Gracefully parks overflow tasks into the Universal Inbox (startTime: null).
 * - Computes 9:00 AM local time using user timezoneOffsetMinutes.
 * - Checks existing scheduled commitments tomorrow to avoid collisions.
 * - Fully atomic via prisma.$transaction with tenant isolation.
 */
router.post('/snowplow', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.id;
    const bodyParsed = snowplowSchema.safeParse(req.body);
    if (!bodyParsed.success) {
      return res.status(400).json({ success: false, error: bodyParsed.error.format() });
    }

    const tzOffsetMinutes = bodyParsed.data.timezoneOffsetMinutes ?? 0;
    const currentLogicalDate = bodyParsed.data.plannedDate || getUserLocalDateStr(new Date(), 'UTC', tzOffsetMinutes);

    // Query candidates from prior days or today that have started
    const now = new Date();
    const candidateTasks = await prisma.task.findMany({
      where: {
        userId,
        isCompleted: false,
        startTime: { not: null },
        OR: [
          { plannedDate: { lt: currentLogicalDate } },
          { plannedDate: currentLogicalDate, startTime: { lte: now } },
          { plannedDate: null, startTime: { lte: now } }
        ]
      },
      orderBy: { startTime: 'asc' }
    });

    // In-Progress Guard: Exclude tasks that are currently active (startTime <= now < startTime + duration).
    // Only roll tasks whose scheduled block has fully lapsed (endTime <= now) or from prior days.
    // Handles legacy null plannedDate by evaluating task's local date from startTime.
    const tasksToRollRaw = candidateTasks.filter((t) => {
      if (!t.startTime) return false;
      const startMs = t.startTime.getTime();
      const endMs = startMs + (t.durationMinutes || 30) * 60000;
      const taskLocalDate = t.plannedDate || getUserLocalDateStr(t.startTime, 'UTC', tzOffsetMinutes);
      if (taskLocalDate === currentLogicalDate) {
        return endMs <= now.getTime();
      }
      return true;
    });

    if (tasksToRollRaw.length === 0) {
      return res.json({
        success: true,
        rolledOverCount: 0,
        parkedToInboxCount: 0,
        message: 'No incomplete scheduled tasks to snowplow for today.'
      });
    }

    // FIX 5: Sort survival tasks FIRST so capacity overflow protection never parks survival commitments!
    const tasksToRoll = [...tasksToRollRaw].sort((a, b) => {
      if (a.isSurvivalTask && !b.isSurvivalTask) return -1;
      if (!a.isSurvivalTask && b.isSurvivalTask) return 1;
      return (a.startTime?.getTime() ?? 0) - (b.startTime?.getTime() ?? 0);
    });

    // Determine tomorrow's date string YYYY-MM-DD
    const [year, month, day] = currentLogicalDate.split('-').map(Number);
    const logicalCurrent = new Date(Date.UTC(year, month - 1, day));
    logicalCurrent.setUTCDate(logicalCurrent.getUTCDate() + 1);
    const nextPlannedDate = logicalCurrent.toISOString().split('T')[0];

    // Compute 9:00 AM and 9:00 PM cutoff in user's local timezone converted to UTC instant
    const userNineAmUtc = getUserNineAmUtc(nextPlannedDate, tzOffsetMinutes);
    const userNineAmUtcMs = userNineAmUtc.getTime();
    const [nextY, nextM, nextD] = nextPlannedDate.split('-').map(Number);
    const bedtimeUtcMs = Date.UTC(nextY, nextM - 1, nextD, 21, 0, 0, 0) + (tzOffsetMinutes * 60000);

    // Query existing commitments already scheduled for tomorrow to prevent collisions
    const existingTomorrowTasks = await prisma.task.findMany({
      where: {
        userId,
        isCompleted: false,
        startTime: { not: null },
        OR: [
          { plannedDate: nextPlannedDate },
          { startTime: { gte: new Date(userNineAmUtcMs), lte: new Date(bedtimeUtcMs) } }
        ]
      },
      orderBy: { startTime: 'asc' }
    });

    const existingCapacityUsed = existingTomorrowTasks.reduce((acc, t) => acc + (t.baseUnits || 30), 0);
    const maxCapacityUnits = 240;
    let remainingCapacity = Math.max(0, maxCapacityUnits - existingCapacityUsed);

    let cursorMs = userNineAmUtcMs;
    if (existingTomorrowTasks.length > 0) {
      const lastExisting = existingTomorrowTasks[existingTomorrowTasks.length - 1];
      if (lastExisting.startTime) {
        const lastEndMs = new Date(lastExisting.startTime).getTime() + (lastExisting.durationMinutes || 30) * 60000;
        cursorMs = Math.max(cursorMs, lastEndMs + 10 * 60000);
      }
    }

    let scheduledToTomorrowCount = 0;
    let parkedToInboxCount = 0;

    const updates = tasksToRoll.map((t) => {
      const taskBaseUnits = t.baseUnits || 30;
      const dur = t.durationMinutes || 30;

      // Check if tomorrow has remaining energy capacity and has not passed bedtime
      if (taskBaseUnits <= remainingCapacity && (cursorMs + dur * 60000) <= bedtimeUtcMs) {
        const taskStart = new Date(cursorMs);
        cursorMs += (dur + 10) * 60000; // 10m restorative transition buffer
        remainingCapacity -= taskBaseUnits;
        scheduledToTomorrowCount++;

        return prisma.task.update({
          where: { id: t.id },
          data: {
            startTime: taskStart,
            plannedDate: nextPlannedDate,
            isRolledOver: true
          }
        });
      } else {
        // Capacity overflow protection: safely park into Universal Inbox to prevent schedule collapse
        parkedToInboxCount++;
        return prisma.task.update({
          where: { id: t.id },
          data: {
            startTime: null,
            plannedDate: null,
            isRolledOver: true
          }
        });
      }
    });

    await prisma.$transaction(updates);

    const message = parkedToInboxCount > 0
      ? `${scheduledToTomorrowCount} task(s) scheduled for tomorrow; ${parkedToInboxCount} parked in Universal Inbox to protect your energy.`
      : `${scheduledToTomorrowCount} task(s) gently snowplowed to tomorrow with restorative buffers.`;

    res.json({
      success: true,
      rolledOverCount: scheduledToTomorrowCount,
      parkedToInboxCount,
      nextPlannedDate,
      message
    });
  } catch (error) {
    console.error('[POST /tasks/snowplow] error:', error);
    res.status(500).json({ success: false, error: 'Failed to snowplow tasks' });
  }
});

/**
 * POST /tasks/circuit-breaker
 * Emergency Bad Day triage:
 * Returns survival-only commitments scoped to authenticated user.
 */
router.post('/circuit-breaker', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.id;
    const { enabled } = req.body;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const effectiveBudget = enabled ? Math.max(60, Math.floor(user.capacityBaseUnits / 2)) : user.capacityBaseUnits;

    const tasks = await prisma.task.findMany({
      where: {
        userId,
        startTime: { not: null },
        ...(enabled ? { isSurvivalTask: true } : {})
      }
    });

    res.json({
      success: true,
      circuitBreakerActive: enabled,
      effectiveBudget,
      tasksCount: tasks.length
    });
  } catch (error) {
    console.error('[POST /tasks/circuit-breaker] error:', error);
    res.status(500).json({ success: false, error: 'Failed to execute circuit breaker' });
  }
});

/**
 * POST /tasks/hyperfocus
 * Day-scoped downstream task push (+15m) strictly scoped to the same logical day!
 * Computes 4:00 AM bedtime boundary using client timezoneOffsetMinutes.
 */
router.post('/hyperfocus', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.id;
    const parseResult = hyperfocusSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ success: false, error: parseResult.error.format() });
    }

    const { taskId, extraMinutes, timezoneOffsetMinutes = 0 } = parseResult.data;

    const targetTask = await findOwnedTask(userId, taskId);
    if (!targetTask || !targetTask.startTime) {
      return res.status(404).json({ success: false, error: 'Task not found or not scheduled' });
    }

    const targetPlannedDate = targetTask.plannedDate;
    const oldEndMs = targetTask.startTime.getTime() + targetTask.durationMinutes * 60000;
    const nextDuration = targetTask.durationMinutes + extraMinutes;

    // FIX 5: Compute 4:00 AM bedtime boundary using client timezoneOffsetMinutes
    // Local time = UTC - offsetMinutes => UTC = Local + offsetMinutes
    const localStartMs = targetTask.startTime.getTime() - timezoneOffsetMinutes * 60000;
    const localStartDate = new Date(localStartMs);
    const localBoundary = new Date(localStartDate);
    if (localStartDate.getUTCHours() < 4) {
      localBoundary.setUTCHours(4, 0, 0, 0);
    } else {
      localBoundary.setUTCDate(localBoundary.getUTCDate() + 1);
      localBoundary.setUTCHours(4, 0, 0, 0);
    }
    const boundaryUtcMs = localBoundary.getTime() + timezoneOffsetMinutes * 60000;

    await prisma.$transaction(async (tx) => {
      await tx.task.update({
        where: { id: targetTask.id },
        data: { durationMinutes: nextDuration }
      });

      // Strict scoping: only shift tasks on the same logical day
      const downstream = await tx.task.findMany({
        where: {
          userId,
          startTime: { gte: new Date(oldEndMs), lt: new Date(boundaryUtcMs) },
          id: { not: taskId },
          isCompleted: false,
          ...(targetPlannedDate ? { plannedDate: targetPlannedDate } : {})
        }
      });

      for (const d of downstream) {
        if (d.startTime) {
          const shiftedMs = d.startTime.getTime() + extraMinutes * 60000;
          if (shiftedMs >= boundaryUtcMs) {
            // Push past bedtime moves task safely to Inbox
            await tx.task.update({
              where: { id: d.id },
              data: { startTime: null, plannedDate: null, isRolledOver: true }
            });
          } else {
            await tx.task.update({
              where: { id: d.id },
              data: { startTime: new Date(shiftedMs) }
            });
          }
        }
      }
    });

    res.json({ success: true, message: `Hyperfocus extended by ${extraMinutes}m.` });
  } catch (error) {
    console.error('[POST /tasks/hyperfocus] error:', error);
    res.status(500).json({ success: false, error: 'Failed to apply hyperfocus' });
  }
});

// GET /tasks/:id – single task scoped to authenticated user (supports primary id or clientId)
router.get('/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.params.id || req.params.id.length > 128) return res.status(400).json({ success: false, error: 'Invalid task ID' });
    const key = String(req.params.id);
    const task = await findOwnedTask(req.user!.id, key);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found' });
    res.json({ success: true, data: task });
  } catch (error) {
    console.error('[GET /tasks/:id] error:', error);
    res.status(500).json({ success: false, error: 'Failed to retrieve task' });
  }
});

// PATCH /tasks/:id/toggle – toggle task completion idempotently and update XP based on baseUnits
router.patch('/:id/toggle', async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.params.id || req.params.id.length > 128) return res.status(400).json({ success: false, error: 'Invalid task ID' });
    const key = String(req.params.id);
    const userId = req.user!.id;

    const [task, user] = await Promise.all([
      findOwnedTask(userId, key),
      prisma.user.findUnique({ where: { id: userId } })
    ]);

    if (!task || !user) {
      return res.status(404).json({ success: false, error: 'Task or User not found' });
    }

    const bodyParsed = toggleSchema.safeParse(req.body);
    const nextCompleted = bodyParsed.success && typeof bodyParsed.data.isCompleted === 'boolean'
      ? bodyParsed.data.isCompleted
      : !task.isCompleted;

    if (nextCompleted === task.isCompleted) {
      // FIX 5: Fetch fresh user record so totalXp is never 0 on idempotent no-op!
      return res.json({ success: true, task, totalXp: Math.max(0, user.xpPoints) });
    }

    const baseVal = task.baseUnits || 30;
    const xpDelta = nextCompleted ? Math.max(10, Math.round(baseVal / 2)) : -Math.max(10, Math.round(baseVal / 2));

    const [updatedTask, updatedUser] = await prisma.$transaction([
      prisma.task.update({
        where: { id: task.id },
        data: { isCompleted: nextCompleted }
      }),
      prisma.user.update({
        where: { id: userId },
        data: { xpPoints: { increment: xpDelta } }
      })
    ]);

    res.json({
      success: true,
      task: updatedTask,
      totalXp: Math.max(0, updatedUser.xpPoints)
    });
  } catch (error) {
    console.error('[PATCH /tasks/:id/toggle] error:', error);
    res.status(500).json({ success: false, error: 'Failed to toggle task' });
  }
});

// PATCH /tasks/:id – update task scoped to authenticated user (supports primary id or clientId)
router.patch('/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.params.id || req.params.id.length > 128) return res.status(400).json({ success: false, error: 'Invalid task ID' });
    const key = String(req.params.id);
    const userId = req.user!.id;

    const existing = await findOwnedTask(userId, key);
    if (!existing) return res.status(404).json({ success: false, error: 'Task not found' });

    const parseResult = taskUpdateSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ success: false, error: parseResult.error.format() });
    }

    const raw = parseResult.data;
    const data: Prisma.TaskUpdateInput = {};
    if (raw.title !== undefined) data.title = raw.title;
    if (raw.description !== undefined) data.description = raw.description;
    if (raw.category !== undefined) data.category = raw.category;
    if (raw.baseUnits !== undefined) data.baseUnits = raw.baseUnits;
    if (raw.plannedDate !== undefined) data.plannedDate = raw.plannedDate;
    if (raw.ramCost !== undefined) data.ramCost = raw.ramCost;
    else if (raw.ramCostGb !== undefined) data.ramCost = Math.round(raw.ramCostGb);
    if (raw.durationMinutes !== undefined) data.durationMinutes = raw.durationMinutes;
    else if (raw.durationMin !== undefined) data.durationMinutes = raw.durationMin;
    if (raw.startTime !== undefined) {
      if (raw.startTime === null) {
        data.startTime = null;
        data.plannedDate = null;
      } else {
        const startObj = new Date(raw.startTime);
        data.startTime = startObj;
        // Derive plannedDate automatically from scheduled startTime and user timezone
        data.plannedDate = raw.plannedDate ?? getUserLocalDateStr(startObj, req.user?.timezone || 'UTC');
      }
    }
    if (raw.isSurvivalTask !== undefined) data.isSurvivalTask = raw.isSurvivalTask;
    if (raw.isRolledOver !== undefined) data.isRolledOver = raw.isRolledOver;
    if (raw.isCompleted !== undefined) data.isCompleted = raw.isCompleted;

    const task = await prisma.task.update({
      where: { id: existing.id },
      data
    });
    res.json({ success: true, data: task });
  } catch (error) {
    console.error('[PATCH /tasks/:id] error:', error);
    res.status(500).json({ success: false, error: 'Failed to update task' });
  }
});

// DELETE /tasks/:id – delete task scoped to authenticated user (supports primary id or clientId)
router.delete('/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.params.id || req.params.id.length > 128) return res.status(400).json({ success: false, error: 'Invalid task ID' });
    const key = String(req.params.id);
    const userId = req.user!.id;

    const existing = await findOwnedTask(userId, key);
    if (!existing) return res.status(404).json({ success: false, error: 'Task not found' });

    await prisma.task.delete({ where: { id: existing.id } });
    res.status(204).send();
  } catch (error) {
    console.error('[DELETE /tasks/:id] error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete task' });
  }
});

export default router;
