import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet
} from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { THEME_PALETTES, CATEGORY_CONFIG, CAPACITY_METAPHORS } from '../constants/theme';
import { MICROCOPY } from '../constants/microcopy';
import { Category } from '../types';
import { CapacityApi } from '../services/api';

type FilterCategory = 'ALL' | Category;
export const InboxScreen: React.FC = () => {
  const {
    tasks,
    themeMode,
    capacityMetaphor,
    scheduleInboxTaskForToday,
    moveTaskToTomorrow,
    deleteTask,
    addTask,
    breakdownTaskIntoSubtasks,
    toggleSubTask,
    setStatusBanner
  } = useCapacityStore();

  const colors = THEME_PALETTES[themeMode];
  const meta = CAPACITY_METAPHORS[capacityMetaphor || 'SPOONS'];

  const [filter, setFilter] = useState<FilterCategory>('ALL');
  const [newInboxTitle, setNewInboxTitle] = useState<string>('');
  const [newInboxCat, setNewInboxCat] = useState<Category>('ADMIN');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmOverrideId, setConfirmOverrideId] = useState<string | null>(null);

  const inboxTasks = tasks.filter((t) => {
    if (t.startTime !== null) return false;
    if (filter === 'ALL') return true;
    return t.category === filter;
  });

  const filteredTasks = inboxTasks.filter((t) => {
    if (!searchQuery.trim()) return true;
    return t.title.toLowerCase().includes(searchQuery.trim().toLowerCase());
  });

  const handleQuickAddInbox = async (): Promise<void> => {
    const trimmed = newInboxTitle.trim();
    if (!trimmed) return;

    await addTask({
      title: trimmed,
      startTime: null,
      durationMinutes: 30,
      ramCost: newInboxCat === 'FOCUS' ? 3 : newInboxCat === 'REST' ? 1 : 2,
      category: newInboxCat,
      isSurvivalTask: false
    });

    setNewInboxTitle('');
  };

  const handleApplyRoutinePack = async (packType: 'MORNING' | 'EVENING' | 'RESET'): Promise<void> => {
    let packTasks: Array<{ title: string; durationMinutes: number; category: Category; isSurvivalTask?: boolean; ramCost: number }> = [];
    if (packType === 'MORNING') {
      packTasks = [
        { title: '💧 Drink 250ml water & hydrate', durationMinutes: 5, category: 'REST', isSurvivalTask: true, ramCost: 1 },
        { title: '💊 Morning medication & vitamins', durationMinutes: 5, category: 'REST', isSurvivalTask: true, ramCost: 1 },
        { title: '🍳 High-protein fuel & nourishment', durationMinutes: 20, category: 'REST', isSurvivalTask: true, ramCost: 1 },
        { title: "🗺️ Select today's 1 single anchor task", durationMinutes: 10, category: 'ADMIN', ramCost: 1 }
      ];
    } else if (packType === 'EVENING') {
      packTasks = [
        { title: '🔌 Screen sunset & warm lighting', durationMinutes: 15, category: 'REST', ramCost: 1 },
        { title: '🪥 Dental hygiene & wash', durationMinutes: 10, category: 'REST', isSurvivalTask: true, ramCost: 1 },
        { title: "🧺 Set out tomorrow's clothes & essentials", durationMinutes: 5, category: 'ADMIN', ramCost: 1 },
        { title: '📖 15 mins sensory decompression', durationMinutes: 15, category: 'REST', ramCost: 1 }
      ];
    } else {
      packTasks = [
        { title: '🪟 Step outside for fresh air & daylight', durationMinutes: 5, category: 'REST', ramCost: 1 },
        { title: '🫁 60-second physiological sigh breathing', durationMinutes: 2, category: 'REST', ramCost: 1 },
        { title: '📝 3-minute brain dump into inbox', durationMinutes: 5, category: 'ADMIN', ramCost: 1 }
      ];
    }

    for (const t of packTasks) {
      await addTask({
        title: t.title,
        startTime: null,
        durationMinutes: t.durationMinutes,
        ramCost: t.ramCost,
        category: t.category,
        isSurvivalTask: !!t.isSurvivalTask
      });
    }
    const label = packType === 'MORNING' ? 'Morning Launchpad' : packType === 'EVENING' ? 'Evening Wind-Down' : '3-Step Reset';
    setStatusBanner(`Added ${label} routine (+${packTasks.length} tasks)`);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Screen Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          {MICROCOPY.INBOX_TITLE} ({inboxTasks.length})
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          A calm holding zone. Capture thoughts and unscheduled tasks with zero pressure.
        </Text>
      </View>

      {/* Quick Add to Inbox Bar */}
      <View style={[styles.quickAddWrap, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <TextInput
          style={[styles.quickInput, { color: colors.textPrimary }]}
          placeholder="Brain dump task to Universal Inbox..."
          placeholderTextColor={colors.textMuted}
          value={newInboxTitle}
          onChangeText={setNewInboxTitle}
          onSubmitEditing={handleQuickAddInbox}
        />
        <TouchableOpacity
          style={[styles.quickAddBtn, { backgroundColor: '#9CAF88' }]}
          onPress={handleQuickAddInbox}
          disabled={!newInboxTitle.trim()}
        >
          <Text style={styles.quickAddBtnText}>Save to Inbox</Text>
        </TouchableOpacity>
      </View>
      <Text style={[styles.inboxHintText, { color: colors.textSecondary }]}>
        Park tasks here without scheduling pressure. You can assign them to today whenever you have free capacity.
      </Text>

      {/* 1-Tap Starter Routine Packs */}
      <View style={[styles.routinePacksWrap, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
        <Text style={[styles.routinePacksTitle, { color: colors.textSecondary }]}>
          ✨ 1-Tap Starter Routines (Zero-Brain Setup):
        </Text>
        <View style={styles.routineButtonsRow}>
          <TouchableOpacity
            style={[styles.routineButton, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={() => handleApplyRoutinePack('MORNING')}
          >
            <Text style={[styles.routineButtonText, { color: colors.textPrimary }]}>🌅 Morning Launchpad</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.routineButton, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={() => handleApplyRoutinePack('EVENING')}
          >
            <Text style={[styles.routineButtonText, { color: colors.textPrimary }]}>🌙 Evening Wind-down</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.routineButton, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={() => handleApplyRoutinePack('RESET')}
          >
            <Text style={[styles.routineButtonText, { color: colors.textPrimary }]}>🧠 3-Step Reset</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Category Filter Pills & Reset Filter */}
      <View style={styles.filterContainer}>
        <View style={styles.filterRow}>
          {(['ALL', 'FOCUS', 'ADMIN', 'MEETINGS', 'REST'] as FilterCategory[]).map((cat) => {
            const isSelected = filter === cat;
            const bg = isSelected ? (cat === 'ALL' ? '#9CAF88' : CATEGORY_CONFIG[cat].pastelColor) : colors.background;
            const txt = isSelected ? '#232E1E' : colors.textPrimary;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.filterPill, { backgroundColor: bg, borderColor: colors.border }]}
                onPress={() => setFilter(cat)}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${cat}`}
              >
                <Text style={[styles.filterText, { color: txt }]}>
                  {cat === 'ALL' ? 'All Tasks' : CATEGORY_CONFIG[cat].label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {(filter !== 'ALL' || searchQuery.trim().length > 0) && (
          <TouchableOpacity
            style={[styles.resetFiltersBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={() => {
              setFilter('ALL');
              setSearchQuery('');
            }}
            accessibilityRole="button"
            accessibilityLabel="Clear all active filters"
          >
            <Text style={[styles.resetFiltersBtnText, { color: colors.accent }]}>
              ✕ Clear All Filters
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Task List */}
      {inboxTasks.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Text style={styles.emptyIcon}>📦</Text>
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            Universal Inbox is Clear ✨
          </Text>
          <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
            {filter !== 'ALL'
              ? `No parked tasks in ${CATEGORY_CONFIG[filter]?.label || filter}.`
              : 'No parked tasks yet. Tap a Starter Routine above or brain-dump a thought above to park it safely.'}
          </Text>
          {filter !== 'ALL' ? (
            <TouchableOpacity
              style={[styles.emptyActionBtn, { backgroundColor: colors.accent }]}
              onPress={() => setFilter('ALL')}
              accessibilityRole="button"
              accessibilityLabel="View All Tasks"
            >
              <Text style={styles.emptyActionBtnText}>View All Tasks</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.emptyActionBtn, { backgroundColor: '#9CAF88' }]}
              onPress={() => handleApplyRoutinePack('MORNING')}
              accessibilityRole="button"
              accessibilityLabel="Add Morning Launchpad Routine"
            >
              <Text style={[styles.emptyActionBtnText, { color: '#232E1E' }]}>🌅 Add Morning Launchpad</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : filteredTasks.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Text style={styles.emptyIcon}>🔍</Text>
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            No Matches Found
          </Text>
          <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
            No parked tasks match "{searchQuery}".
          </Text>
          <View style={styles.zeroStateChipsRow}>
            <Text style={[styles.zeroStateChipsLead, { color: colors.textMuted }]}>Try quick filters:</Text>
            <TouchableOpacity
              style={[styles.zeroSearchChip, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => setSearchQuery('water')}
            >
              <Text style={[styles.zeroSearchChipText, { color: colors.textPrimary }]}>💧 water</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.zeroSearchChip, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => setSearchQuery('meds')}
            >
              <Text style={[styles.zeroSearchChipText, { color: colors.textPrimary }]}>💊 meds</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.zeroSearchChip, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => setSearchQuery('email')}
            >
              <Text style={[styles.zeroSearchChipText, { color: colors.textPrimary }]}>📧 email</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[styles.emptyActionBtn, { backgroundColor: colors.accent }]}
            onPress={() => setSearchQuery('')}
            accessibilityRole="button"
            accessibilityLabel="Clear Search Filter"
          >
            <Text style={styles.emptyActionBtnText}>Clear Search Filter</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.tasksList}>
          {filteredTasks.map((task) => {
            const cat = CATEGORY_CONFIG[task.category];
            return (
              <View
                key={task.id}
                style={[styles.taskCard, { backgroundColor: colors.background, borderColor: colors.border }]}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.cardTags}>
                    <View style={[styles.catBadge, { backgroundColor: cat.pastelColor }]}>
                      <Text style={[styles.catBadgeText, { color: cat.darkText }]}>{cat.label}</Text>
                    </View>
                    <Text style={[styles.costLabel, { color: colors.textSecondary }]}>
                      {task.durationMinutes ?? 30}m • {meta.symbol} {task.ramCost} {meta.unit}
                    </Text>
                    {task.isSurvivalTask && (
                      <View style={[styles.catBadge, { backgroundColor: '#A8C6D9' }]}>
                        <Text style={[styles.catBadgeText, { color: '#1C2D38' }]}>🛡️ Essential</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      style={[
                        styles.scheduleBtn,
                        { backgroundColor: confirmOverrideId === task.id ? '#D4A373' : '#9CAF88' }
                      ]}
                      onPress={async () => {
                        if (confirmOverrideId === task.id) {
                          await scheduleInboxTaskForToday(task.id, true);
                          setConfirmOverrideId(null);
                        } else {
                          const res = await scheduleInboxTaskForToday(task.id, false);
                          if (res.ramExceeded) {
                            setConfirmOverrideId(task.id);
                          }
                        }
                      }}
                    >
                      <Text style={styles.scheduleBtnText}>
                        {confirmOverrideId === task.id ? '⚡ Add Anyway' : 'Schedule for Today'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.secondaryBtn, { backgroundColor: colors.surfaceElevated }]}
                      onPress={() => moveTaskToTomorrow(task.id)}
                    >
                      <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}>Tomorrow</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.secondaryBtn, { backgroundColor: colors.surfaceElevated }]}
                      onPress={() => deleteTask(task.id)}
                    >
                      <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={[styles.taskTitle, { color: colors.textPrimary }]}>{task.title}</Text>

                {/* Subtasks if generated */}
                {task.subtasks && task.subtasks.length > 0 && (
                  <View style={[styles.subtasksBox, { backgroundColor: colors.surfaceElevated }]}>
                    {task.subtasks.map((st) => (
                      <TouchableOpacity
                        key={st.id}
                        style={styles.subtaskRow}
                        onPress={() => toggleSubTask(task.id, st.id)}
                      >
                        <View
                          style={[
                            styles.subtaskCheckbox,
                            {
                              borderColor: colors.textPrimary,
                              backgroundColor: st.isCompleted ? '#9CAF88' : 'transparent'
                            }
                          ]}
                        >
                          {st.isCompleted && <Text style={{ fontSize: 9, fontWeight: '700' }}>✓</Text>}
                        </View>
                        <Text
                          style={[
                            styles.subtaskTitle,
                            {
                              color: colors.textPrimary,
                              textDecorationLine: st.isCompleted ? 'line-through' : 'none'
                            }
                          ]}
                        >
                          {st.title}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {(!task.subtasks || task.subtasks.length === 0) && (
                  <TouchableOpacity
                    style={styles.breakdownLink}
                    onPress={() => breakdownTaskIntoSubtasks(task.id)}
                  >
                    <Text style={[styles.breakdownLinkText, { color: colors.accent }]}>
                      ✨ Break into micro-steps
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>
      )}

      </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20
  },
  header: {
    marginBottom: 14
  },
  title: {
    fontSize: 20,
    fontWeight: '700'
  },
  subtitle: {
    fontSize: 13,
    marginTop: 3,
    lineHeight: 18
  },
  quickAddWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 6,
    gap: 8
  },
  inboxHintText: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 12,
    paddingHorizontal: 2
  },
  quickInput: {
    flex: 1,
    height: 40,
    paddingHorizontal: 10,
    fontSize: 14
  },
  quickAddBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8
  },
  quickAddBtnText: {
    color: '#232E1E',
    fontWeight: '700',
    fontSize: 13
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14
  },
  filterPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600'
  },
  tasksList: {
    gap: 10
  },
  taskCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden'
  },
  cardHeader: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 8,
    marginBottom: 8
  },
  cardTags: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  catBadgeText: {
    fontSize: 11,
    fontWeight: '700'
  },
  costLabel: {
    fontSize: 12,
    fontWeight: '600'
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexWrap: 'wrap',
    width: '100%'
  },
  scheduleBtn: {
    flex: 1.4,
    minWidth: 120,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  scheduleBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#232E1E',
    textAlign: 'center'
  },
  secondaryBtn: {
    flex: 1,
    minWidth: 75,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  secondaryBtnText: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center'
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 4
  },
  subtasksBox: {
    marginTop: 8,
    padding: 8,
    borderRadius: 8
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 3
  },
  subtaskCheckbox: {
    width: 14,
    height: 14,
    borderRadius: 3,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center'
  },
  subtaskTitle: {
    fontSize: 12
  },
  breakdownLink: {
    marginTop: 6
  },
  breakdownLinkText: {
    fontSize: 12,
    fontWeight: '600'
  },
  emptyBox: {
    padding: 24,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center'
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 8
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 340,
    marginBottom: 12
  },
  emptyActionBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  emptyActionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700'
  },
  filterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12
  },
  resetFiltersBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1
  },
  resetFiltersBtnText: {
    fontSize: 12,
    fontWeight: '700'
  },
  connectorsWrap: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1
  },
  connectorsTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10
  },
  connectorsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  connectorCard: {
    flex: 1,
    minWidth: 130,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1
  },
  connName: {
    fontSize: 13,
    fontWeight: '700'
  },
  connScope: {
    fontSize: 11,
    marginVertical: 3
  },
  routinePacksWrap: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16
  },
  routinePacksTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  routineButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  routineButton: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1
  },
  routineButtonText: {
    fontSize: 12,
    fontWeight: '600'
  },
  connAction: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2
  },
  zeroStateChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 8,
    marginBottom: 14,
    justifyContent: 'center'
  },
  zeroStateChipsLead: {
    fontSize: 12
  },
  zeroSearchChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1
  },
  zeroSearchChipText: {
    fontSize: 12,
    fontWeight: '600'
  }
});
