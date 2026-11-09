import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextInput } from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { THEME_PALETTES, CATEGORY_CONFIG, CAPACITY_METAPHORS } from '../constants/theme';
import { MICROCOPY } from '../constants/microcopy';
import { CapacityApi } from '../services/api';

export const UniversalInbox: React.FC = () => {
  const {
    tasks,
    themeMode,
    badDayMode,
    capacityMetaphor,
    scheduleInboxTaskForToday,
    deleteTask,
    addTask,
    setStatusBanner
  } = useCapacityStore();

  const [confirmOverrideId, setConfirmOverrideId] = useState<string | null>(null);

  const handleApplyRoutinePack = async (packType: 'MORNING' | 'EVENING' | 'RESET'): Promise<void> => {
    let packTasks: Array<{ title: string; durationMinutes: number; category: any; isSurvivalTask?: boolean; ramCost: number }> = [];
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

  const colors = THEME_PALETTES[themeMode];
  const meta = CAPACITY_METAPHORS[capacityMetaphor || 'SPOONS'];
  const [searchQuery, setSearchQuery] = useState('');
  const inboxTasks = tasks.filter(
    (t) => t.startTime === null && (!badDayMode || t.isSurvivalTask)
  );
  const filteredTasks = inboxTasks.filter((t) =>
    searchQuery.trim() === '' ? true : t.title.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {MICROCOPY.INBOX_TITLE} ({inboxTasks.length})
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {MICROCOPY.INBOX_SUBTITLE}
          </Text>
        </View>
      </View>

      
      {inboxTasks.length > 2 && (
        <View style={styles.searchWrap}>
          <TextInput
            style={[
              styles.searchInput,
              {
                backgroundColor: colors.background,
                color: colors.textPrimary,
                borderColor: colors.border
              }
            ]}
            placeholder="🔍 Filter parked tasks..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      )}
      {/* Unscheduled Inbox Task Cards */}
      {inboxTasks.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Text style={styles.emptyIcon}>📦</Text>
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            Universal Inbox is Clear
          </Text>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            Unscheduled tasks rest here without guilt until you have Mental RAM.
          </Text>
          <View style={styles.routinePacksEmptyWrap}>
            <Text style={[styles.routinePacksEmptyTitle, { color: colors.textPrimary }]}>
              ✨ Need a starting spark? 1-Tap Routines:
            </Text>
            <View style={styles.routineButtonsRow}>
              <TouchableOpacity
                style={[styles.routineButton, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                onPress={() => handleApplyRoutinePack('MORNING')}
              >
                <Text style={[styles.routineButtonText, { color: colors.textPrimary }]}>🌅 Morning Launchpad</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.routineButton, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                onPress={() => handleApplyRoutinePack('EVENING')}
              >
                <Text style={[styles.routineButtonText, { color: colors.textPrimary }]}>🌙 Evening Wind-down</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.routineButton, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                onPress={() => handleApplyRoutinePack('RESET')}
              >
                <Text style={[styles.routineButtonText, { color: colors.textPrimary }]}>🧠 3-Step Reset</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ) : filteredTasks.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Text style={styles.emptyIcon}>🔍</Text>
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            No Matches Found
          </Text>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            No parked tasks match "{searchQuery}".
          </Text>
          <TouchableOpacity
            style={[styles.clearSearchBtn, { backgroundColor: colors.accent }]}
            onPress={() => setSearchQuery('')}
            accessibilityRole="button"
            accessibilityLabel="Clear Search"
          >
            <Text style={styles.clearSearchBtnText}>Clear Search Filter</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.inboxList}>
          {filteredTasks.map((task) => {
            const cat = CATEGORY_CONFIG[task.category];
            return (
              <View
                key={task.id}
                style={[
                  styles.inboxCard,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border
                  }
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={styles.tagsRow}>
                    <View style={[styles.catBadge, { backgroundColor: cat.pastelColor }]}>
                      <Text style={[styles.catBadgeText, { color: cat.darkText }]}>
                        {cat.label}
                      </Text>
                    </View>
                    <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>
                      {task.durationMinutes ?? 30}m • {meta.symbol} {task.ramCost} {meta.unit}
                    </Text>
                  </View>

                  <View style={styles.actionsRow}>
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
                        {confirmOverrideId === task.id ? '⚡ Add Anyway' : MICROCOPY.SCHEDULE_NOW_BUTTON}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.removeBtn, { backgroundColor: colors.surfaceElevated }]}
                      onPress={() => deleteTask(task.id)}
                    >
                      <Text style={[styles.removeBtnText, { color: colors.textSecondary }]}>
                        Remove
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={[styles.taskTitle, { color: colors.textPrimary }]}>
                  {task.title}
                </Text>
              </View>
            );
          })}
        </View>
      )}

          </View>
  );
};

const styles = StyleSheet.create({
  searchWrap: {
    marginBottom: 10
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13
  },

  container: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20
  },
  headerRow: {
    marginBottom: 12
  },
  title: {
    fontSize: 18,
    fontWeight: '700'
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2
  },
  emptyBox: {
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center'
  },
  emptyIcon: {
    fontSize: 28,
    marginBottom: 6
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center'
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 320
  },
  clearSearchBtn: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8
  },
  clearSearchBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700'
  },
  inboxList: {
    gap: 8
  },
  inboxCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden'
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
  metaLabel: {
    fontSize: 12,
    fontWeight: '600'
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 6
  },
  scheduleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8
  },
  scheduleBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#232E1E'
  },
  removeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8
  },
  removeBtnText: {
    fontSize: 12,
    fontWeight: '600'
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '600'
  },
  integrationsSection: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1
  },
  integrationsHeader: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8
  },
  providersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  providerCard: {
    flex: 1,
    minWidth: 110,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1
  },
  providerName: {
    fontSize: 13,
    fontWeight: '700'
  },
  providerScope: {
    fontSize: 11,
    marginVertical: 3
  },
  routinePacksEmptyWrap: {
    width: '100%',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center'
  },
  routinePacksEmptyTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8
  },
  routineButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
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
  syncAction: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2
  }
});
