import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { THEME_PALETTES, CATEGORY_CONFIG } from '../constants/theme';
import { MICROCOPY } from '../constants/microcopy';
import { buildTimelineWithTransitionBuffers } from '../services/localParser';
import { TaskBlock } from './TaskBlock';
import { TransitionBufferCard } from './TransitionBufferCard';
import { ErrorBoundary } from './ErrorBoundary';
import { Category } from '../types';

const ALL_CATEGORIES: Category[] = ['FOCUS', 'ADMIN', 'MEETINGS', 'REST'];

export const TimelineView: React.FC = () => {
  const {
    tasks,
    themeMode,
    badDayMode,
    activeTaskId,
    snowplowIncompleteTasks,
    reshuffleTimelineFromNow,
    setActiveScreen
  } = useCapacityStore();

  const colors = THEME_PALETTES[themeMode];
  const timelineItems = buildTimelineWithTransitionBuffers(tasks, badDayMode);
  const incompleteScheduledCount = tasks.filter(
    (t) => t.startTime !== null && !t.isCompleted && (!badDayMode || t.isSurvivalTask)
  ).length;

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Header Row & Quick Anti-Paralysis Action Buttons */}
      <View style={styles.headerRow}>
        <View style={styles.titleArea}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Visual Timeline & Buffers
          </Text>
          <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
            📅 Today, {new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date())} • {incompleteScheduledCount} {incompleteScheduledCount === 1 ? 'task' : 'tasks'} scheduled
          </Text>
        </View>

        <View style={styles.headerActionsRow}>
          {/* Reshuffle from Now (Catch Up) Button */}
          <TouchableOpacity
            style={[
              styles.reshuffleBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.borderActive
              }
            ]}
            onPress={() => reshuffleTimelineFromNow()}
          >
            <Text style={[styles.reshuffleBtnText, { color: colors.textPrimary }]}>
              ⚡ Catch Up
            </Text>
          </TouchableOpacity>

          {/* The Snowplow Button */}
          <TouchableOpacity
            style={[
              styles.snowplowBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border
              }
            ]}
            onPress={() => snowplowIncompleteTasks()}
          >
            <Text style={[styles.snowplowBtnText, { color: colors.textPrimary }]}>
              🚜 Snowplow ({incompleteScheduledCount})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Soft Structure Pastel Legend */}
      <View style={styles.legendRow}>
        {ALL_CATEGORIES.map((cat) => {
          const cfg = CATEGORY_CONFIG[cat];
          return (
            <View key={cat} style={styles.legendItem}>
              <View style={[styles.colorDot, { backgroundColor: cfg.pastelColor }]} />
              <Text style={[styles.legendLabel, { color: colors.textSecondary }]}>
                {cfg.label}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Wrapped in React Error Boundary for Zero-Crash Resilience */}
      <ErrorBoundary fallbackTitle="Timeline view paused">
        {timelineItems.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={styles.emptyIcon}>🌅</Text>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              Timeline is Clear
            </Text>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              No tasks are scheduled for today yet. Add a task using the input above or pick a task waiting in your Universal Inbox.
            </Text>
            <TouchableOpacity
              style={[styles.emptyCtaBtn, { backgroundColor: colors.accent }]}
              onPress={() => setActiveScreen('inbox')}
              accessibilityRole="button"
              accessibilityLabel="Browse Universal Inbox"
            >
              <Text style={styles.emptyCtaBtnText}>📥 Browse Universal Inbox</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.timelineList}>
            {timelineItems.map((item, idx) => {
              if (item.isBuffer) {
                return (
                  <TransitionBufferCard
                    key={item.id}
                    buffer={item}
                    themeMode={themeMode}
                  />
                );
              }

              // Compute next task for the Time Blindness Horizon Pill
              const nextItem = timelineItems.slice(idx + 1).find((i) => !i.isBuffer);

              return (
                <TaskBlock
                  key={item.id}
                  task={item}
                  isActive={item.id === activeTaskId}
                  themeMode={themeMode}
                  nextTaskTitle={nextItem && !nextItem.isBuffer ? nextItem.title : null}
                  nextTaskStartTime={nextItem && !nextItem.isBuffer ? nextItem.startTime : null}
                />
              );
            })}
          </View>
        )}
      </ErrorBoundary>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14
  },
  headerRow: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 10,
    marginBottom: 12
  },
  titleArea: {
    width: '100%'
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700'
  },
  sectionSubtitle: {
    fontSize: 12,
    marginTop: 2
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%'
  },
  reshuffleBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center'
  },
  reshuffleBtnText: {
    fontSize: 12,
    fontWeight: '700'
  },
  snowplowBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  snowplowBtnText: {
    fontSize: 12,
    fontWeight: '700'
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(140,134,128,0.2)'
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6
  },
  legendLabel: {
    fontSize: 12,
    fontWeight: '500'
  },
  timelineList: {
    gap: 2
  },
  emptyBox: {
    padding: 24,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    marginVertical: 4
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 8
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center'
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 340,
    marginBottom: 14
  },
  emptyCtaBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  emptyCtaBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700'
  }
});
