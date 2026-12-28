import { TaskEditModal } from './TaskEditModal';
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Task, ThemeMode } from '../types';
import { CATEGORY_CONFIG, THEME_PALETTES, CAPACITY_METAPHORS } from '../constants/theme';
import { MICROCOPY } from '../constants/microcopy';
import { useCapacityStore } from '../store/useCapacityStore';

interface TaskBlockProps {
  task: Task;
  isActive: boolean;
  themeMode: ThemeMode;
  nextTaskStartTime?: string | null;
  nextTaskTitle?: string | null;
}

export const TaskBlock: React.FC<TaskBlockProps> = ({
  task,
  isActive,
  themeMode,
  nextTaskStartTime,
  nextTaskTitle
}) => {
  // Use granular selectors so store updates elsewhere do not re-render inactive cards!
  const capacityMetaphor = useCapacityStore((s) => s.capacityMetaphor);
  const setActiveTaskId = useCapacityStore((s) => s.setActiveTaskId);
  const toggleTaskCompletion = useCapacityStore((s) => s.toggleTaskCompletion);
  const toggleTaskSurvival = useCapacityStore((s) => s.toggleTaskSurvival);
  const toggleTaskFixed = useCapacityStore((s) => s.toggleTaskFixed);
  const applyHyperfocus = useCapacityStore((s) => s.applyHyperfocus);
  const moveTaskToTomorrow = useCapacityStore((s) => s.moveTaskToTomorrow);
  const deleteTask = useCapacityStore((s) => s.deleteTask);
  const breakdownTaskIntoSubtasks = useCapacityStore((s) => s.breakdownTaskIntoSubtasks);
  const toggleSubTask = useCapacityStore((s) => s.toggleSubTask);

  const colors = THEME_PALETTES[themeMode];
  const catConfig = CATEGORY_CONFIG[task.category];
  const meta = CAPACITY_METAPHORS[capacityMetaphor || 'SPOONS'];

  const startDate = task.startTime ? new Date(task.startTime) : null;
  const duration = task.durationMinutes ?? 30;
  const endDate = startDate ? new Date(startDate.getTime() + duration * 60000) : null;

  // FIX 6: Dedicated 30-second interval ticker for active cards to refresh live remaining time & progress
  const [currentTimeMs, setCurrentTimeMs] = useState(Date.now());
  const [isEditing, setIsEditing] = useState(false);
  useEffect(() => {
    if (!isActive || !startDate || task.isCompleted) return;
    const interval = setInterval(() => {
      setCurrentTimeMs(Date.now());
    }, 30000);
    return () => clearInterval(interval);
  }, [isActive, startDate, task.isCompleted]);

  const formatTime = (d: Date | null): string => {
    if (!d) return '--:--';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Live "Now" progress calculation
  let elapsedMinutes = 0;
  let remainingMinutes = duration;
  let progressRatio = 0;
  if (isActive && startDate) {
    const startMs = startDate.getTime();
    if (currentTimeMs >= startMs) {
      elapsedMinutes = Math.min(duration, Math.max(0, Math.floor((currentTimeMs - startMs) / 60000)));
      remainingMinutes = Math.max(0, duration - elapsedMinutes);
      progressRatio = duration > 0 ? elapsedMinutes / duration : 0;
    }
  }

  // "Now" Anchor styling
  const cardBackgroundColor = isActive ? catConfig.pastelColor : colors.surface;
  const cardBorderColor = isActive ? colors.borderActive : colors.border;
  const cardOpacity = isActive ? 1 : task.isCompleted ? 0.52 : catConfig.mutedOpacity;
  const primaryTextColor = isActive ? catConfig.darkText : colors.textPrimary;
  const secondaryTextColor = isActive ? catConfig.darkText : colors.textSecondary;

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={() => setActiveTaskId(task.id)}
      style={[
        styles.card,
        {
          backgroundColor: cardBackgroundColor,
          borderColor: cardBorderColor,
          borderWidth: isActive ? 2.5 : 1,
          opacity: cardOpacity
        }
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${task.title}, ${task.ramCost} ${meta.unit}`}
    >
      {/* Top Meta Row: Time on left, Category & Capacity tags on right */}
      <View style={styles.topMetaRow}>
        <Text style={[styles.timeRange, { color: primaryTextColor }]}>
          {formatTime(startDate)} - {formatTime(endDate)} ({duration}m)
        </Text>

        <View style={styles.rightPills}>
          <View
            style={[
              styles.categoryTag,
              {
                backgroundColor: isActive ? 'rgba(255,255,255,0.35)' : catConfig.pastelColor
              }
            ]}
          >
            <Text style={[styles.categoryTagText, { color: catConfig.darkText }]}>
              {catConfig.label}
            </Text>
          </View>

          {/* Capacity Tag with active Metaphor */}
          <View style={[styles.ramTag, { backgroundColor: colors.background }]}>
            <Text style={[styles.ramTagText, { color: colors.textPrimary }]}>
              {meta.symbol} {task.ramCost} {meta.unit}
            </Text>
          </View>
        </View>
      </View>

      {/* Dedicated Status Badges Row: Active Now, Rolled Over, and One-Tap Essential Override Shield */}
      <View style={styles.statusBadgesRow}>
        {isActive && (
          <View style={styles.nowAnchorBadge}>
            <Text style={styles.nowAnchorText}>⚡ {MICROCOPY.NOW_ANCHOR_BADGE}</Text>
          </View>
        )}

        {task.isRolledOver && (
          <View style={[styles.metaBadge, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.metaBadgeText, { color: colors.textSecondary }]}>
              🌾 {MICROCOPY.ROLLED_OVER_BADGE}
            </Text>
          </View>
        )}

        {/* One-Tap Essential Override Shield Toggle */}
        <TouchableOpacity
          onPress={() => toggleTaskSurvival(task.id)}
          style={[
            styles.metaBadge,
            {
              backgroundColor: task.isSurvivalTask ? '#A8C6D9' : 'rgba(0,0,0,0.04)',
              borderColor: task.isSurvivalTask ? '#5B8299' : 'transparent'
            }
          ]}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: task.isSurvivalTask }}
          accessibilityLabel={task.isSurvivalTask ? 'Essential routine: never hidden in bad day mode' : 'Mark essential routine'}
        >
          <Text style={[styles.metaBadgeText, { color: task.isSurvivalTask ? '#1C2D38' : colors.textSecondary }]}>
            {task.isSurvivalTask ? `🛡️ ${MICROCOPY.SURVIVAL_BADGE}` : '🛡️ Mark Essential'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Main Task Title Row */}
      <View style={styles.titleRow}>
        <TouchableOpacity
          style={[
            styles.checkCircle,
            {
              borderColor: primaryTextColor,
              backgroundColor: task.isCompleted ? primaryTextColor : 'transparent'
            }
          ]}
          onPress={() => toggleTaskCompletion(task.id)}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: task.isCompleted }}
          accessibilityLabel={task.isCompleted ? 'Mark incomplete' : 'Mark complete'}
        >
          {task.isCompleted && (
            <Text style={{ color: cardBackgroundColor, fontSize: 12, fontWeight: '700' }}>
              ✓
            </Text>
          )}
        </TouchableOpacity>

        <Text
          style={[
            styles.taskTitle,
            {
              color: primaryTextColor,
              textDecorationLine: task.isCompleted ? 'line-through' : 'none'
            }
          ]}
        >
          {task.title}
        </Text>
      </View>

      {/* Active "Now" Progress Bar & Countdown */}
      {isActive && !task.isCompleted && (
        <View style={styles.progressContainer}>
          <View style={styles.progressHeaderRow}>
            <Text style={[styles.progressText, { color: primaryTextColor }]}>
              ⏳ {remainingMinutes > 0 ? `${remainingMinutes}m remaining` : 'Block ending'}
            </Text>
            <Text style={[styles.progressText, { color: secondaryTextColor }]}>
              {elapsedMinutes}m elapsed
            </Text>
          </View>
          <View style={[styles.progressBarTrack, { backgroundColor: 'rgba(0,0,0,0.12)' }]}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${Math.min(100, Math.max(5, progressRatio * 100))}%`,
                  backgroundColor: primaryTextColor
                }
              ]}
            />
          </View>

          {/* Time Blindness "Horizon Pill" */}
          {nextTaskTitle && (
            <View style={styles.horizonPill}>
              <Text style={[styles.horizonText, { color: primaryTextColor }]}>
                🔭 Up Next: <Text style={{ fontWeight: '700' }}>{nextTaskTitle}</Text>
                {nextTaskStartTime ? ` at ${formatTime(new Date(nextTaskStartTime))}` : ''}
              </Text>
            </View>
          )}
        </View>
      )}

      
      {/* Quick Action Badges (Breakdown & Anchor) */}
      {!task.isCompleted && (
        <View style={styles.cardQuickActionsRow}>
          {(!task.subtasks || task.subtasks.length === 0) && (
            <TouchableOpacity
              style={[styles.microActionBtn, { borderColor: primaryTextColor }]}
              onPress={() => breakdownTaskIntoSubtasks(task.id)}
              accessibilityRole="button"
              accessibilityLabel="Break into steps"
            >
              <Text style={[styles.microActionText, { color: primaryTextColor }]}>
                🪄 Break It Down
              </Text>
            </TouchableOpacity>
          )}
          
          <TouchableOpacity
            style={[styles.microActionBtn, { borderColor: primaryTextColor }]}
            onPress={() => setIsEditing(true)}
            accessibilityRole="button"
            accessibilityLabel="Edit task details"
          >
            <Text style={[styles.microActionText, { color: primaryTextColor }]}>
              ✏️ Edit
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.microActionBtn, { borderColor: primaryTextColor }]}
            onPress={() => toggleTaskFixed(task.id)}
            accessibilityRole="button"
            accessibilityLabel={task.isFixed ? "Unlock anchor" : "Lock as anchor"}
          >
            <Text style={[styles.microActionText, { color: primaryTextColor }]}>
              {task.isFixed ? '🔓 Unanchor' : '🔒 Anchor'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Task Micro-Steps Checklist */}
      {task.subtasks && task.subtasks.length > 0 && (
        <View style={[styles.subtasksContainer, { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
          <Text style={[styles.subtasksHeader, { color: primaryTextColor }]}>
            Bite-Sized Steps:
          </Text>
          {task.subtasks.map((st) => (
            <TouchableOpacity
              key={st.id}
              style={styles.subtaskRow}
              onPress={() => toggleSubTask(task.id, st.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: st.isCompleted }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <View
                style={[
                  styles.subtaskCheckbox,
                  {
                    borderColor: primaryTextColor,
                    backgroundColor: st.isCompleted ? primaryTextColor : 'transparent'
                  }
                ]}
              >
                {st.isCompleted && (
                  <Text style={{ color: cardBackgroundColor, fontSize: 10, fontWeight: '700' }}>✓</Text>
                )}
              </View>
              <Text
                style={[
                  styles.subtaskTitle,
                  {
                    color: primaryTextColor,
                    textDecorationLine: st.isCompleted ? 'line-through' : 'none',
                    opacity: st.isCompleted ? 0.6 : 1
                  }
                ]}
              >
                {st.title}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Active "Now" Anchor Controls */}
      {isActive && !task.isCompleted && (
        <View style={styles.activeControlsRow}>
          <TouchableOpacity
            style={styles.hyperfocusBtn}
            onPress={() => applyHyperfocus(task.id, 15)}
            accessibilityRole="button"
            accessibilityLabel="Add 15 minutes hyperfocus"
          >
            <Text style={styles.hyperfocusBtnText}>
              +15m Focus
            </Text>
          </TouchableOpacity>

          {(!task.subtasks || task.subtasks.length === 0) && (
            <TouchableOpacity
              style={styles.breakdownBtn}
              onPress={() => breakdownTaskIntoSubtasks(task.id)}
              accessibilityRole="button"
              accessibilityLabel="Break into bite-sized steps"
            >
              <Text style={styles.breakdownBtnText}>
                Breakdown
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.secondaryActionBtn}
            onPress={() => moveTaskToTomorrow(task.id)}
            accessibilityRole="button"
            accessibilityLabel="Move to tomorrow"
          >
            <Text style={[styles.secondaryActionText, { color: secondaryTextColor }]}>
              Tomorrow
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryActionBtn}
            onPress={() => deleteTask(task.id)}
            accessibilityRole="button"
            accessibilityLabel="Remove task"
          >
            <Text style={[styles.secondaryActionText, { color: secondaryTextColor }]}>
              Remove
            </Text>
          </TouchableOpacity>
        </View>
      )}
      <TaskEditModal
        task={task}
        visible={isEditing}
        onClose={() => setIsEditing(false)}
      />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  fixedBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6
  },
  fixedBadgeText: {
    fontSize: 10,
    fontWeight: '700'
  },
  cardQuickActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
    marginBottom: 4
  },
  microActionBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.2)'
  },
  microActionText: {
    fontSize: 11,
    fontWeight: '600'
  },

  card: {
    padding: 14,
    borderRadius: 14,
    marginVertical: 5,
    overflow: 'hidden'
  },
  topMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    width: '100%',
    gap: 8
  },
  timeRange: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
    fontVariant: ['tabular-nums']
  },
  rightPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0
  },
  statusBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
    width: '100%'
  },
  nowAnchorBadge: {
    backgroundColor: '#232E1E',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  nowAnchorText: {
    color: '#F7F5F0',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5
  },
  metaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  metaBadgeText: {
    fontSize: 10,
    fontWeight: '700'
  },
  categoryTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  categoryTagText: {
    fontSize: 11,
    fontWeight: '700'
  },
  ramTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  ramTagText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums']
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center'
  },
  taskTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1
  },
  progressContainer: {
    marginTop: 10,
    marginBottom: 4
  },
  progressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4
  },
  progressText: {
    fontSize: 11,
    fontWeight: '700'
  },
  progressBarTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden'
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3
  },
  horizonPill: {
    marginTop: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.4)',
    alignSelf: 'flex-start'
  },
  horizonText: {
    fontSize: 11
  },
  subtasksContainer: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10
  },
  subtasksHeader: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 3
  },
  subtaskCheckbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center'
  },
  subtaskTitle: {
    fontSize: 13,
    fontWeight: '500'
  },
  activeControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.12)'
  },
  hyperfocusBtn: {
    flex: 1,
    minWidth: 100,
    backgroundColor: '#232E1E',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  hyperfocusBtnText: {
    color: '#F7F5F0',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center'
  },
  breakdownBtn: {
    flex: 1,
    minWidth: 100,
    backgroundColor: '#6B8E78',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  breakdownBtnText: {
    color: '#F7F5F0',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center'
  },
  secondaryActionBtn: {
    flex: 1,
    minWidth: 90,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  secondaryActionText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center'
  }
});
