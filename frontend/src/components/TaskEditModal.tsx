import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView
} from 'react-native';
import { Task, Category, RepeatInterval } from '../types';
import { THEME_PALETTES, CATEGORY_CONFIG, CAPACITY_METAPHORS } from '../constants/theme';
import { useCapacityStore } from '../store/useCapacityStore';

interface TaskEditModalProps {
  task: Task | null;
  visible: boolean;
  onClose: () => void;
}

const CATEGORIES: Category[] = ['FOCUS', 'ADMIN', 'MEETINGS', 'REST'];
const DURATIONS: number[] = [15, 20, 30, 45, 60, 90];
const REPEATS: { id: RepeatInterval; label: string }[] = [
  { id: 'NONE', label: 'None (Once)' },
  { id: 'DAILY', label: 'Daily Habit' },
  { id: 'WEEKDAYS', label: 'Mon – Fri' },
  { id: 'WEEKLY', label: 'Weekly' }
];

export const TaskEditModal: React.FC<TaskEditModalProps> = ({
  task,
  visible,
  onClose
}) => {
  const themeMode = useCapacityStore((s) => s.themeMode);
  const capacityMetaphor = useCapacityStore((s) => s.capacityMetaphor);
  const updateTaskDetails = useCapacityStore((s) => s.updateTaskDetails);

  const colors = THEME_PALETTES[themeMode];
  const meta = CAPACITY_METAPHORS[capacityMetaphor || 'SPOONS'];

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Category>('ADMIN');
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [repeatInterval, setRepeatInterval] = useState<RepeatInterval>('NONE');

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setCategory(task.category);
      setDurationMinutes(task.durationMinutes || 30);
      setRepeatInterval(task.repeatInterval || 'NONE');
    }
  }, [task]);

  if (!task) return null;

  const handleSave = async () => {
    const trimmed = title.trim();
    if (!trimmed) return;

    let ramCost = task.ramCost;
    if (durationMinutes >= 90) ramCost = Math.min(8, ramCost + 1);
    else if (durationMinutes <= 15) ramCost = Math.max(1, ramCost - 1);

    await updateTaskDetails(task.id, {
      title: trimmed,
      category,
      durationMinutes,
      ramCost,
      repeatInterval
    });

    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.headerRow}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                Edit Commitment
              </Text>
              <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
                <Text style={[styles.closeBtn, { color: colors.textSecondary }]}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Title Input */}
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Task Title</Text>
            <TextInput
              style={[
                styles.titleInput,
                {
                  backgroundColor: colors.background,
                  color: colors.textPrimary,
                  borderColor: colors.border
                }
              ]}
              value={title}
              onChangeText={setTitle}
              placeholder="What needs doing?"
              placeholderTextColor={colors.textMuted}
            />
            <Text style={[styles.fieldHelperText, { color: colors.textSecondary }]}>
              Keep it simple and actionable to lower executive burden.
            </Text>

            {/* Category Selector */}
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Category</Text>
            <View style={styles.chipsRow}>
              {CATEGORIES.map((cat) => {
                const cfg = CATEGORY_CONFIG[cat];
                const isSelected = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: isSelected ? cfg.pastelColor : colors.surfaceElevated,
                        borderColor: isSelected ? colors.accent : colors.border
                      }
                    ]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text style={[styles.chipText, { color: isSelected ? cfg.darkText : colors.textPrimary, fontWeight: isSelected ? '700' : '500' }]}>
                      {cfg.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Duration Selector */}
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Planned Duration</Text>
            <View style={styles.chipsRow}>
              {DURATIONS.map((d) => {
                const isSelected = durationMinutes === d;
                return (
                  <TouchableOpacity
                    key={d}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: isSelected ? '#9CAF88' : colors.surfaceElevated,
                        borderColor: isSelected ? '#232E1E' : colors.border
                      }
                    ]}
                    onPress={() => setDurationMinutes(d)}
                  >
                    <Text style={[styles.chipText, { color: isSelected ? '#1C1C1E' : colors.textPrimary, fontWeight: isSelected ? '700' : '500' }]}>
                      {d}m
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Repeat Routine */}
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Recurring Habit Routine</Text>
            <View style={styles.chipsRow}>
              {REPEATS.map((r) => {
                const isSelected = repeatInterval === r.id;
                return (
                  <TouchableOpacity
                    key={r.id}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: isSelected ? '#B5A6C9' : colors.surfaceElevated,
                        borderColor: isSelected ? '#2A2236' : colors.border
                      }
                    ]}
                    onPress={() => setRepeatInterval(r.id)}
                  >
                    <Text style={[styles.chipText, { color: isSelected ? '#2A2236' : colors.textPrimary, fontWeight: isSelected ? '700' : '500' }]}>
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={[styles.fieldHelperText, { color: colors.textSecondary }]}>
              Recurring habits auto-renew when completed, preserving your routines.
            </Text>

            {/* Save Action */}
            <View style={styles.btnRow}>
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: '#232E1E' }]}
                onPress={handleSave}
                accessibilityRole="button"
                accessibilityLabel="Save Changes"
              >
                <Text style={styles.saveBtnText}>Save Changes</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 6
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700'
  },
  closeBtn: {
    fontSize: 18,
    fontWeight: '700',
    padding: 4
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  titleInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15
  },
  fieldHelperText: {
    fontSize: 11,
    marginTop: 4,
    lineHeight: 15
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1
  },
  chipText: {
    fontSize: 12
  },
  btnRow: {
    marginTop: 20,
    marginBottom: 6
  },
  saveBtn: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center'
  },
  saveBtnText: {
    color: '#F7F5F0',
    fontSize: 14,
    fontWeight: '700'
  }
});
