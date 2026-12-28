import React, { useState, useEffect } from 'react';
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
import { Category, CreateTaskPayload } from '../types';
import { useResponsive } from '../hooks/useResponsive';
import { RamSlider } from './RamSlider';
import { parseTaskLocally } from '../services/localParser';

const CATEGORIES: Category[] = ['FOCUS', 'ADMIN', 'MEETINGS', 'REST'];
const DURATION_OPTIONS: number[] = [15, 20, 30, 45, 60, 90];

export const ProgressiveInput: React.FC = () => {
  const {
    themeMode,
    capacityMetaphor,
    manualFallbackDraft,
    setManualFallbackDraft,
    parseInputWithAiOrFallback,
    setStatusBanner,
    addTask
  } = useCapacityStore();

  const { isMobile } = useResponsive();
  const colors = THEME_PALETTES[themeMode];
  const meta = CAPACITY_METAPHORS[capacityMetaphor || 'SPOONS'];

  const [prompt, setPrompt] = useState<string>('');
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [showManualForm, setShowManualForm] = useState<boolean>(false);

  // Manual Fallback Form fields
  const [manualTitle, setManualTitle] = useState<string>('');
  const [manualCategory, setManualCategory] = useState<Category>('ADMIN');
  const [manualDuration, setManualDuration] = useState<number>(30);
  const [manualRamCost, setManualRamCost] = useState<number>(2);
  const [manualBaseUnits, setManualBaseUnits] = useState<number>(40);
  const [manualHour, setManualHour] = useState<string>('14:00');
  const [scheduleInInbox, setScheduleInInbox] = useState<boolean>(false);
  const [isSurvivalTask, setIsSurvivalTask] = useState<boolean>(false);
  const [userTouchedRam, setUserTouchedRam] = useState<boolean>(false);

  // Gentle RAM budget exceeded prompt state
  const [pendingTaskPayload, setPendingTaskPayload] = useState<CreateTaskPayload | null>(null);

  useEffect(() => {
    if (manualFallbackDraft) {
      setManualTitle(manualFallbackDraft.title);
      setManualCategory(manualFallbackDraft.category);
      setManualDuration(manualFallbackDraft.durationMinutes);
      setManualRamCost(manualFallbackDraft.ramCost);
      setManualBaseUnits(manualFallbackDraft.baseUnits || 40);
      setIsSurvivalTask(manualFallbackDraft.isSurvivalTask);
      setShowManualForm(true);
    }
  }, [manualFallbackDraft]);

  const handleAiSubmit = async (): Promise<void> => {
    const trimmed = prompt.trim();
    if (!trimmed) return;

    setIsParsing(true);
    setPendingTaskPayload(null);

    // Brain Dump Detection: Multi-line or bullet-separated input unbundling
    const rawLines = trimmed
      .split(/[\r\n]+/)
      .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
      .filter((l) => l.length > 0);

    if (rawLines.length > 1) {
      let savedCount = 0;
      for (const line of rawLines) {
        try {
          const parsed = parseTaskLocally(line);
          await addTask({
            title: parsed.title,
            startTime: parsed.startTime,
            durationMinutes: parsed.durationMinutes,
            ramCost: parsed.ramCost,
            baseUnits: parsed.baseUnits,
            category: parsed.category,
            isSurvivalTask: parsed.isSurvivalTask
          }, false);
          savedCount++;
        } catch {}
      }
      setPrompt('');
      setStatusBanner(`✨ Brain Dump Organized: ${savedCount} tasks placed into your schedule without guilt.`);
      setIsParsing(false);
      return;
    }

    try {
      const result = await parseInputWithAiOrFallback(trimmed);

      if (result.requiresManualForm) {
        setManualTitle(result.draft.title);
        setManualCategory(result.draft.category);
        setManualDuration(result.draft.durationMinutes);
        setManualRamCost(result.draft.ramCost);
        setManualBaseUnits(result.draft.baseUnits || 40);
        setIsSurvivalTask(result.draft.isSurvivalTask);
        setShowManualForm(true);
        setIsParsing(false);
        return;
      }

      const payload: CreateTaskPayload = {
        title: result.draft.title,
        startTime: result.draft.startTime,
        durationMinutes: result.draft.durationMinutes,
        ramCost: result.draft.ramCost,
        baseUnits: result.draft.baseUnits,
        category: result.draft.category,
        isSurvivalTask: result.draft.isSurvivalTask
      };

      const saveResult = await addTask(payload, false);
      if (saveResult.ramExceeded) {
        setPendingTaskPayload(payload);
      } else {
        setPrompt('');
        setManualFallbackDraft(null);
        setShowManualForm(false);
      }
    } catch {
      setManualTitle(trimmed);
      setShowManualForm(true);
    } finally {
      setIsParsing(false);
    }
  };

  const handleManualSave = async (): Promise<void> => {
    const titleToUse = manualTitle.trim() || prompt.trim();
    if (!titleToUse) return;

    let computedStartTime: string | null = null;
    if (!scheduleInInbox) {
      const parts = manualHour.split(':');
      const h = parseInt(parts[0] || '14', 10);
      const m = parseInt(parts[1] || '0', 10);
      const d = new Date();
      d.setHours(isNaN(h) ? 14 : h, isNaN(m) ? 0 : m, 0, 0);
      computedStartTime = d.toISOString();
    }

    const payload: CreateTaskPayload = {
      title: titleToUse,
      startTime: computedStartTime,
      durationMinutes: manualDuration,
      ramCost: manualRamCost,
      baseUnits: manualBaseUnits,
      category: manualCategory,
      isSurvivalTask
    };

    const saveResult = await addTask(payload, false);
    if (saveResult.ramExceeded) {
      setPendingTaskPayload(payload);
    } else {
      setPrompt('');
      setManualTitle('');
      setManualFallbackDraft(null);
      setShowManualForm(false);
    }
  };

  const handleMovePendingToTomorrow = async (): Promise<void> => {
    if (!pendingTaskPayload) return;
    await addTask(pendingTaskPayload, true);
    setPendingTaskPayload(null);
    setPrompt('');
    setManualTitle('');
    setShowManualForm(false);
  };

  const handleSavePendingToInbox = async (): Promise<void> => {
    if (!pendingTaskPayload) return;
    await addTask({ ...pendingTaskPayload, startTime: null }, false);
    setPendingTaskPayload(null);
    setPrompt('');
    setManualTitle('');
    setShowManualForm(false);
  };

  const handleAddAnywayToday = async (): Promise<void> => {
    if (!pendingTaskPayload) return;
    await addTask(pendingTaskPayload, false, true);
    setPendingTaskPayload(null);
    setPrompt('');
    setManualTitle('');
    setShowManualForm(false);
  };

  const handlePromptChange = (text: string): void => {
    setPrompt(text);
    if (!userTouchedRam && text.trim().length > 2) {
      const parsed = parseTaskLocally(text, new Date(), capacityMetaphor || 'SPOONS');
      setManualCategory(parsed.category);
      setManualRamCost(parsed.ramCost);
      setManualBaseUnits(parsed.baseUnits || 40);
      setIsSurvivalTask(parsed.isSurvivalTask);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Progressive Disclosure: Single Calm Input */}
      <View style={styles.inputRow}>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.background,
              color: colors.textPrimary,
              borderColor: colors.border
            }
          ]}
          placeholder="What's on your mind? (Single task or multi-line brain dump)"
          multiline={prompt.includes('\n')}
          numberOfLines={prompt.includes('\n') ? 3 : 1}
          placeholderTextColor={colors.textMuted}
          value={prompt}
          onChangeText={handlePromptChange}
          onSubmitEditing={handleAiSubmit}
          accessibilityLabel="Quick task input"
          accessibilityHint="Type a task and optional time or duration to schedule"
        />

        <TouchableOpacity
          style={[
            styles.addBtn,
            { backgroundColor: colors.accent, opacity: isParsing || !prompt.trim() ? 0.6 : 1 }
          ]}
          onPress={handleAiSubmit}
          disabled={isParsing || !prompt.trim()}
          accessibilityRole="button"
          accessibilityLabel="Add Task"
        >
          <Text style={styles.addBtnText}>
            {isParsing ? '...' : '+'}
          </Text>
        </TouchableOpacity>
      </View>
      <Text style={[styles.inputHintText, { color: colors.textSecondary }]}>
        Tip: Type naturally (e.g. "Water plants at 4pm for 15m") or paste multiple lines for a guilt-free brain dump.
      </Text>

      {/* Gentle Budget Exceeded Dialogue */}
      {pendingTaskPayload && (
        <View style={[styles.exceededBox, { backgroundColor: colors.background, borderColor: colors.borderActive }]}>
          <Text style={[styles.exceededTitle, { color: colors.textPrimary }]}>
            ⚡ Today's Energy Budget Reached
          </Text>
          <Text style={[styles.exceededDesc, { color: colors.textSecondary }]}>
            "{pendingTaskPayload.title}" would exceed today's cognitive budget. Protect your energy:
          </Text>

          <View style={styles.exceededActionsRow}>
            <TouchableOpacity
              style={[styles.exceededActionBtn, { backgroundColor: colors.accent }]}
              onPress={handleMovePendingToTomorrow}
              accessibilityRole="button"
            >
              <Text style={styles.exceededActionBtnText}>🌾 Plan for Tomorrow</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.exceededActionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1 }]}
              onPress={handleSavePendingToInbox}
              accessibilityRole="button"
            >
              <Text style={[styles.exceededActionBtnText, { color: colors.textPrimary }]}>📦 Save to Inbox</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.exceededActionBtn, { backgroundColor: 'transparent' }]}
              onPress={handleAddAnywayToday}
              accessibilityRole="button"
            >
              <Text style={[styles.exceededActionBtnText, { color: colors.textSecondary, fontSize: 11 }]}>Add Anyway (Overdrive)</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Manual / Fallback Form */}
      {showManualForm && (
        <View style={[styles.manualForm, { borderTopColor: colors.border }]}>
          <Text style={[styles.formHeading, { color: colors.textPrimary }]}>
            Task Details
          </Text>

          <TextInput
            style={[styles.manualInput, { backgroundColor: colors.background, color: colors.textPrimary, borderColor: colors.border }]}
            value={manualTitle}
            onChangeText={setManualTitle}
            placeholder="Task title"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Task title"
          />

          {/* Category Selector */}
          <View style={styles.optionsRow}>
            {CATEGORIES.map((cat) => {
              const cfg = CATEGORY_CONFIG[cat];
              const isSelected = manualCategory === cat;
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
                  onPress={() => setManualCategory(cat)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.chipText, { color: isSelected ? cfg.darkText : colors.textSecondary }]}>
                    {cfg.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Capacity Weight Slider */}
          <RamSlider
            ramCost={manualRamCost}
            userTouched={userTouchedRam}
            isCalculating={isParsing}
            colors={colors}
            metaphor={capacityMetaphor || 'SPOONS'}
            onSelectRam={(val: number) => {
              setUserTouchedRam(true);
              setManualRamCost(val);
            }}
          />

          {/* Duration Selector */}
          <View style={styles.durationRow}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Duration:</Text>
            <View style={styles.durationPills}>
              {DURATION_OPTIONS.map((d) => (
                <TouchableOpacity
                  key={d}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: manualDuration === d ? colors.accent : colors.surfaceElevated,
                      borderColor: colors.border
                    }
                  ]}
                  onPress={() => setManualDuration(d)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: manualDuration === d }}
                >
                  <Text style={[styles.pillText, { color: manualDuration === d ? '#F7F5F0' : colors.textPrimary }]}>
                    {d}m
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Inbox vs Timeline Placement */}
          <View style={styles.placementRow}>
            <TouchableOpacity
              style={[
                styles.placementBtn,
                {
                  backgroundColor: !scheduleInInbox ? colors.surfaceElevated : 'transparent',
                  borderColor: !scheduleInInbox ? colors.accent : colors.border
                }
              ]}
              onPress={() => setScheduleInInbox(false)}
              accessibilityRole="radio"
              accessibilityState={{ selected: !scheduleInInbox }}
            >
              <Text style={[styles.placementText, { color: colors.textPrimary }]}>📅 Schedule for Today</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.placementBtn,
                {
                  backgroundColor: scheduleInInbox ? colors.surfaceElevated : 'transparent',
                  borderColor: scheduleInInbox ? colors.accent : colors.border
                }
              ]}
              onPress={() => setScheduleInInbox(true)}
              accessibilityRole="radio"
              accessibilityState={{ selected: scheduleInInbox }}
            >
              <Text style={[styles.placementText, { color: colors.textPrimary }]}>📦 Universal Inbox</Text>
            </TouchableOpacity>
          </View>

          {/* Essential Routine Toggle */}
          <TouchableOpacity
            style={[
              styles.survivalToggleRow,
              {
                backgroundColor: isSurvivalTask ? '#A8C6D9' : colors.surfaceElevated,
                borderColor: isSurvivalTask ? '#5B8299' : colors.border
              }
            ]}
            onPress={() => setIsSurvivalTask(!isSurvivalTask)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isSurvivalTask }}
            accessibilityLabel="Essential Routine: never hidden in emergency bad day mode"
          >
            <Text style={{ fontSize: 13, color: isSurvivalTask ? '#1C2D38' : colors.textPrimary, fontWeight: '700' }}>
              🛡️ {isSurvivalTask ? 'Essential Routine (Protected in Bad Day Mode)' : 'Mark as Essential Routine'}
            </Text>
          </TouchableOpacity>
          <Text style={[styles.fieldHintText, { color: colors.textSecondary }]}>
            Essential routines (medication, food, hydration) stay visible even when Bad Day Mode collapses your schedule.
          </Text>

          {/* Form Action Buttons */}
          <View style={styles.formActionsRow}>
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: colors.accent }]}
              onPress={handleManualSave}
              accessibilityRole="button"
              accessibilityLabel="Save Task"
            >
              <Text style={styles.saveBtnText}>Save Task</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: colors.border }]}
              onPress={() => {
                setShowManualForm(false);
                setManualFallbackDraft(null);
              }}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
            >
              <Text style={[styles.cancelBtnText, { color: colors.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 14
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  input: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 14
  },
  inputHintText: {
    fontSize: 12,
    marginTop: 6,
    lineHeight: 16
  },
  fieldHintText: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 4,
    marginBottom: 8
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  addBtnText: {
    color: '#F7F5F0',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 24
  },
  manualForm: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 12
  },
  formHeading: {
    fontSize: 14,
    fontWeight: '700'
  },
  manualInput: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 13
  },
  optionsRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap'
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700'
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap'
  },
  label: {
    fontSize: 12,
    fontWeight: '600'
  },
  durationPills: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap'
  },
  pill: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 6,
    borderWidth: 1
  },
  pillText: {
    fontSize: 11,
    fontWeight: '600'
  },
  placementRow: {
    flexDirection: 'row',
    gap: 8
  },
  placementBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center'
  },
  placementText: {
    fontSize: 12,
    fontWeight: '600'
  },
  survivalToggleRow: {
    padding: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center'
  },
  formActionsRow: {
    flexDirection: 'row',
    gap: 8
  },
  saveBtn: {
    flex: 2,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center'
  },
  saveBtnText: {
    color: '#F7F5F0',
    fontSize: 13,
    fontWeight: '700'
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center'
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600'
  },
  exceededBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    gap: 8
  },
  exceededTitle: {
    fontSize: 13,
    fontWeight: '700'
  },
  exceededDesc: {
    fontSize: 12,
    lineHeight: 16
  },
  exceededActionsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap'
  },
  exceededActionBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center'
  },
  exceededActionBtnText: {
    color: '#F7F5F0',
    fontSize: 12,
    fontWeight: '700'
  }
});
