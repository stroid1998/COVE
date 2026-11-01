const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, '../frontend/src/store/useCapacityStore.ts');
let content = fs.readFileSync(targetPath, 'utf8');

// 1. Add updateTaskDetails to interface
if (!content.includes('updateTaskDetails: (taskId: string,')) {
  content = content.replace(
    'deleteTask: (taskId: string) => Promise<void>;',
    'updateTaskDetails: (taskId: string, updates: Partial<Task>) => Promise<void>;\n  deleteTask: (taskId: string) => Promise<void>;'
  );
}

// 2. Add recurring habit spawning inside toggleTaskCompletion
const recurringLogic = `
        if (nextCompleted && target.repeatInterval && target.repeatInterval !== 'NONE') {
          const now = new Date();
          let daysToAdd = 1;
          if (target.repeatInterval === 'WEEKLY') {
            daysToAdd = 7;
          } else if (target.repeatInterval === 'WEEKDAYS') {
            const dayOfWeek = now.getDay();
            daysToAdd = dayOfWeek === 5 ? 3 : dayOfWeek === 6 ? 2 : 1;
          }

          const nextDate = new Date(now.getTime() + daysToAdd * 86400000);
          const nextDateStr = nextDate.toISOString().split('T')[0];

          let nextStartTime: string | null = null;
          if (target.startTime) {
            const prevStart = new Date(target.startTime);
            nextStartTime = new Date(Date.UTC(
              nextDate.getUTCFullYear(),
              nextDate.getUTCMonth(),
              nextDate.getUTCDate(),
              prevStart.getUTCHours(),
              prevStart.getUTCMinutes()
            )).toISOString();
          }

          const nextHabitTask: Task = {
            id: \`task-\${Date.now()}-repeat\`,
            userId: target.userId,
            title: target.title,
            plannedDate: nextDateStr,
            startTime: nextStartTime,
            durationMinutes: target.durationMinutes,
            ramCost: target.ramCost,
            baseUnits: target.baseUnits,
            category: target.category,
            isCompleted: false,
            isRolledOver: false,
            isSurvivalTask: target.isSurvivalTask,
            isFixed: target.isFixed,
            repeatInterval: target.repeatInterval,
            createdAt: new Date().toISOString()
          };

          set((prev) => ({
            tasks: [...prev.tasks, nextHabitTask],
            statusBanner: \`\${MICROCOPY.TASK_COMPLETED} (+\${earnedXp} XP) • Next routine habit ready!\`
          }));

          if (state.isAuthenticated) {
            CapacityApi.createTask(nextHabitTask).catch(() => {});
          }
        }
`;

if (!content.includes('nextHabitTask')) {
  content = content.replace(
    'sensoryFeedback.playTaskCompletionSound();\n        } else {',
    'sensoryFeedback.playTaskCompletionSound();' + recurringLogic + '\n        } else {'
  );
}

// 3. Add updateTaskDetails implementation
const updateDetailsImpl = `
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
          CapacityApi.updateTask(taskId, updates).catch(() => {});
        }
      },
`;

if (!content.includes('updateTaskDetails: async (taskId: string,')) {
  content = content.replace(
    'deleteTask: async (taskId: string) => {',
    updateDetailsImpl + '\n      deleteTask: async (taskId: string) => {'
  );
}

fs.writeFileSync(targetPath, content, 'utf8');
console.log('Successfully patched useCapacityStore.ts with updateTaskDetails and recurring habit auto-cloning');
