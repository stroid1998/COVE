import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput
} from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { useFocusTimerStore } from '../store/useFocusTimerStore';
import { THEME_PALETTES, CATEGORY_CONFIG, CAPACITY_METAPHORS } from '../constants/theme';
import { AmbientSound } from '../types';
import { ambientSoundEngine } from '../services/ambientSoundEngine';
import { sensoryFeedback } from '../services/sensoryFeedback';

interface SoundOption {
  id: AmbientSound;
  label: string;
  icon: string;
  desc: string;
  isPro?: boolean;
}

const SOUNDS: ReadonlyArray<SoundOption> = [
  // Free / Core Tier
  { id: 'BROWN_NOISE', label: 'Brown Noise', icon: '🍂', desc: 'Clinically favored for ADHD focus' },
  { id: 'GENTLE_RAIN', label: 'Gentle Rain', icon: '🌧️', desc: 'Soft continuous rainfall' },
  { id: 'WHITE_NOISE', label: 'White Noise', icon: '🌊', desc: 'Even masking for open rooms' },
  { id: 'SILENCE', label: 'Silence', icon: '🤫', desc: 'Pure quiet sensory mode' },

  // Pro Tier Options (Functional & Previewable)
  { id: 'PINK_NOISE', label: 'Pink Noise', icon: '🌸', desc: 'Balanced gentle rustle', isPro: true },
  { id: 'OCEAN_WAVES', label: 'Ocean Waves', icon: '🌊', desc: 'Rhythmic tide breathing', isPro: true },
  { id: 'LOFI_CHILL', label: 'Lo-Fi Chill', icon: '🎹', desc: 'Warm Rhodes electric piano', isPro: true },
  { id: 'COFFEE_SHOP', label: 'Coffee Shop', icon: '☕', desc: 'Warm ambient room acoustic', isPro: true }
];

export const FocusScreen: React.FC = () => {
  const tasks = useCapacityStore((s) => s.tasks);
  const activeTaskId = useCapacityStore((s) => s.activeTaskId);
  const themeMode = useCapacityStore((s) => s.themeMode);
  const capacityMetaphor = useCapacityStore((s) => s.capacityMetaphor);
  const ambientSound = useCapacityStore((s) => s.ambientSound);
  const setAmbientSound = useCapacityStore((s) => s.setAmbientSound);
  const applyHyperfocus = useCapacityStore((s) => s.applyHyperfocus);
  const toggleTaskCompletion = useCapacityStore((s) => s.toggleTaskCompletion);
  const breakdownTaskIntoSubtasks = useCapacityStore((s) => s.breakdownTaskIntoSubtasks);
  const toggleSubTask = useCapacityStore((s) => s.toggleSubTask);
  const setActiveTaskId = useCapacityStore((s) => s.setActiveTaskId);
  const setShowPremiumModal = useCapacityStore((s) => s.setShowPremiumModal);
  const setStatusBanner = useCapacityStore((s) => s.setStatusBanner);
  const user = useCapacityStore((s) => s.user);

  const isRunning = useFocusTimerStore((s) => s.isRunning);
  const totalSeconds = useFocusTimerStore((s) => s.totalSeconds);
  const startTimer = useFocusTimerStore((s) => s.startTimer);
  const pauseTimer = useFocusTimerStore((s) => s.pauseTimer);
  const resumeTimer = useFocusTimerStore((s) => s.resumeTimer);
  const resetTimer = useFocusTimerStore((s) => s.resetTimer);
  const extendTimer = useFocusTimerStore((s) => s.extendTimer);
  const getRemainingSeconds = useFocusTimerStore((s) => s.getRemainingSeconds);

  const [displaySeconds, setDisplaySeconds] = useState(getRemainingSeconds());
  const [isPlayingAudio, setIsPlayingAudio] = useState(ambientSoundEngine.getIsPlaying());
  const [volume, setVolume] = useState(ambientSoundEngine.getVolume());
  const [customMinutes, setCustomMinutes] = useState<string>('25');
  const [showCustomTimer, setShowCustomTimer] = useState<boolean>(false);

  const colors = THEME_PALETTES[themeMode];
  const meta = CAPACITY_METAPHORS[capacityMetaphor || 'SPOONS'];
  const activeTask = tasks.find((t) => t.id === activeTaskId) || tasks.find((t) => t.startTime !== null && !t.isCompleted);
  const cat = activeTask ? CATEGORY_CONFIG[activeTask.category] : null;

  // Sync tick display
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isRunning) {
      interval = setInterval(() => {
        const remaining = getRemainingSeconds();
        setDisplaySeconds(remaining);
        if (remaining <= 0) {
          pauseTimer();
          ambientSoundEngine.stop();
          setIsPlayingAudio(false);
          sensoryFeedback.trigger('TASK_COMPLETE');
          setStatusBanner('✨ Focus block completed! Time for a dopamine snack or 5m rest.');
        }
      }, 1000);
    } else {
      setDisplaySeconds(getRemainingSeconds());
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, getRemainingSeconds]);

  // Clean audio on unmount
  useEffect(() => {
    return () => {
      ambientSoundEngine.stop();
    };
  }, []);

  const formatTimer = (totalSeconds: number): string => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleToggleTimer = (): void => {
    if (isRunning) {
      pauseTimer();
      // Auto-pause audio with timer if running
      if (isPlayingAudio) {
        ambientSoundEngine.stop();
        setIsPlayingAudio(false);
      }
    } else {
      if (displaySeconds <= 0) {
        startTimer(activeTask?.durationMinutes ?? 25, activeTask?.id);
      } else {
        resumeTimer();
      }
      // Auto-start audio if a sound is chosen
      if (ambientSound !== 'SILENCE' && !isPlayingAudio) {
        ambientSoundEngine.play(ambientSound);
        setIsPlayingAudio(true);
      }
    }
  };

  const handleSelectSound = (sound: AmbientSound, isPro?: boolean): void => {
    // If it's a pro sound and user is on free tier without active trial:
    if (isPro && user.subscriptionTier === 'FREE') {
      setShowPremiumModal(true);
      return;
    }

    setAmbientSound(sound);
    if (sound === 'SILENCE') {
      ambientSoundEngine.stop();
      setIsPlayingAudio(false);
    } else {
      ambientSoundEngine.play(sound);
      setIsPlayingAudio(true);
    }
  };

  const handleToggleAudioPlay = (): void => {
    if (isPlayingAudio) {
      ambientSoundEngine.stop();
      setIsPlayingAudio(false);
    } else {
      const soundToPlay = ambientSound === 'SILENCE' ? 'BROWN_NOISE' : ambientSound;
      setAmbientSound(soundToPlay);
      ambientSoundEngine.play(soundToPlay);
      setIsPlayingAudio(true);
    }
  };

  const handleSkipNextSound = (): void => {
    const currentIdx = SOUNDS.findIndex((s) => s.id === ambientSound);
    const nextIdx = (currentIdx + 1) % SOUNDS.length;
    const nextSound = SOUNDS[nextIdx];
    handleSelectSound(nextSound.id, nextSound.isPro);
  };

  const handleAdjustVolume = (delta: number): void => {
    const next = Math.max(0, Math.min(1, Math.round((volume + delta) * 10) / 10));
    setVolume(next);
    ambientSoundEngine.setVolume(next);
  };

  const handleHyperfocus15 = async (): Promise<void> => {
    if (activeTask) {
      await applyHyperfocus(activeTask.id, 15);
      extendTimer(15);
      setDisplaySeconds(getRemainingSeconds());
    }
  };

  const handleApplyCustomMinutes = (): void => {
    const mins = parseInt(customMinutes, 10);
    if (!isNaN(mins) && mins > 0) {
      resetTimer(mins);
      setDisplaySeconds(mins * 60);
      setShowCustomTimer(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Zen Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          🎯 Immersive Focus Mode
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Zero distractions. The rest of your day is paused. Just focus on this single block.
        </Text>
      </View>

      {/* Active Task Hero Card */}
      {activeTask ? (
        <View style={[styles.taskHero, { backgroundColor: cat?.pastelColor || colors.background, borderColor: colors.borderActive }]}>
          <View style={styles.heroTop}>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>CURRENT FOCUS</Text>
            </View>
            <View style={[styles.heroRam, { backgroundColor: colors.background }]}>
              <Text style={[styles.heroRamText, { color: colors.textPrimary }]}>
                {meta.symbol} {activeTask.ramCost} {meta.unit}
              </Text>
            </View>
          </View>

          <Text style={[styles.heroTitle, { color: cat?.darkText || colors.textPrimary }]}>
            {activeTask.title}
          </Text>

          {activeTask.isSurvivalTask && (
            <View style={[styles.survivalPill, { backgroundColor: '#A8C6D9' }]}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#1C2D38' }}>
                🛡️ Essential Routine (Protected)
              </Text>
            </View>
          )}

          {/* Subtasks checklist */}
          {activeTask.subtasks && activeTask.subtasks.length > 0 && (
            <View style={styles.subtasksBox}>
              <Text style={[styles.subtaskHeader, { color: cat?.darkText || colors.textPrimary }]}>
                Next Steps:
              </Text>
              {activeTask.subtasks.map((st) => (
                <TouchableOpacity
                  key={st.id}
                  style={styles.subtaskRow}
                  onPress={() => toggleSubTask(activeTask.id, st.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: st.isCompleted }}
                >
                  <View style={[styles.checkbox, { borderColor: cat?.darkText || colors.textPrimary, backgroundColor: st.isCompleted ? (cat?.darkText || colors.textPrimary) : 'transparent' }]}>
                    {st.isCompleted && <Text style={{ color: colors.surface, fontSize: 10, fontWeight: '700' }}>✓</Text>}
                  </View>
                  <Text style={[styles.subtaskText, { color: cat?.darkText || colors.textPrimary, textDecorationLine: st.isCompleted ? 'line-through' : 'none' }]}>
                    {st.title}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      ) : (
        <View style={[styles.noTaskBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Text style={[styles.noTaskText, { color: colors.textSecondary }]}>
            No scheduled task active right now. Pick one from your timeline below to anchor your focus.
          </Text>
        </View>
      )}

      {/* Focus Timer Display with Visual Time Timer Gauge */}
      <View style={[styles.timerCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text style={[styles.timerHeading, { color: colors.textSecondary }]}>
          VISUAL RESTORATIVE TIME TIMER
        </Text>

        {(() => {
          const total = totalSeconds > 0 ? totalSeconds : 25 * 60;
          const remainingPercent = Math.max(0, Math.min(100, Math.round((displaySeconds / total) * 100)));
          const activeColor = cat?.pastelColor || '#9CAF88';
          return (
            <View style={styles.visualTimerWrapper}>
              <View style={[styles.timerCircleOuter, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}>
                <View style={[styles.timerProgressGaugeTrack, { backgroundColor: 'rgba(0,0,0,0.06)' }]}>
                  <View
                    style={[
                      styles.timerProgressGaugeFill,
                      {
                        width: `${remainingPercent}%`,
                        backgroundColor: activeColor
                      }
                    ]}
                  />
                </View>

                <Text style={[styles.timerDigits, { color: colors.textPrimary }]}>
                  {formatTimer(displaySeconds)}
                </Text>

                <View style={[styles.timerPill, { backgroundColor: activeColor }]}>
                  <Text style={[styles.timerPillText, { color: '#1C1C1E' }]}>
                    ⏳ {remainingPercent}% REMAINING
                  </Text>
                </View>
              </View>
            </View>
          );
        })()}

        {/* Quick Granular Time Presets */}
        <View style={styles.presetsRow}>
          <TouchableOpacity
            style={[styles.presetBtn, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}
            onPress={() => extendTimer(5)}
            accessibilityRole="button"
            accessibilityLabel="Add 5 minutes"
          >
            <Text style={[styles.presetBtnText, { color: colors.textPrimary }]}>+5m</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.presetBtn, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}
            onPress={() => extendTimer(15)}
            accessibilityRole="button"
            accessibilityLabel="Add 15 minutes"
          >
            <Text style={[styles.presetBtnText, { color: colors.textPrimary }]}>+15m</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.presetBtn, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}
            onPress={() => {
              resetTimer(25);
              setDisplaySeconds(25 * 60);
            }}
            accessibilityRole="button"
            accessibilityLabel="Set 25 minutes"
          >
            <Text style={[styles.presetBtnText, { color: colors.textPrimary }]}>25m</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.presetBtn, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}
            onPress={() => {
              resetTimer(45);
              setDisplaySeconds(45 * 60);
            }}
            accessibilityRole="button"
            accessibilityLabel="Set 45 minutes"
          >
            <Text style={[styles.presetBtnText, { color: colors.textPrimary }]}>45m</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.presetBtn,
              {
                borderColor: showCustomTimer ? colors.accent : colors.border,
                backgroundColor: showCustomTimer ? colors.accent : colors.surfaceElevated
              }
            ]}
            onPress={() => setShowCustomTimer(!showCustomTimer)}
            accessibilityRole="button"
            accessibilityLabel="Custom timer duration"
          >
            <Text style={[styles.presetBtnText, { color: showCustomTimer ? '#FFFFFF' : colors.textPrimary }]}>
              Custom ⏱️
            </Text>
          </TouchableOpacity>
        </View>

        {/* Custom Duration Stepper */}
        {showCustomTimer && (
          <View style={{ width: '100%' }}>
            <View style={[styles.customTimerRow, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
              <Text style={[styles.customTimerLabel, { color: colors.textSecondary }]}>
                Duration:
              </Text>
              <TouchableOpacity
                style={[styles.customStepBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => {
                  const cur = parseInt(customMinutes, 10) || 25;
                  setCustomMinutes(String(Math.max(1, cur - 5)));
                }}
                accessibilityLabel="Decrease 5 minutes"
              >
                <Text style={[styles.customStepText, { color: colors.textPrimary }]}>−</Text>
              </TouchableOpacity>
              <View style={[styles.customInputWrapper, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <TextInput
                  style={[styles.customTimerInput, { color: colors.textPrimary }]}
                  keyboardType="numeric"
                  value={customMinutes}
                  onChangeText={(t) => setCustomMinutes(t.replace(/[^0-9]/g, ''))}
                  selectTextOnFocus
                />
                <Text style={[styles.customTimerUnit, { color: colors.textMuted }]}>min</Text>
              </View>
              <TouchableOpacity
                style={[styles.customStepBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => {
                  const cur = parseInt(customMinutes, 10) || 25;
                  setCustomMinutes(String(Math.min(180, cur + 5)));
                }}
                accessibilityLabel="Increase 5 minutes"
              >
                <Text style={[styles.customStepText, { color: colors.textPrimary }]}>+</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.customSetBtn, { backgroundColor: colors.accent }]}
                onPress={handleApplyCustomMinutes}
                accessibilityLabel="Apply custom timer"
              >
                <Text style={styles.customSetBtnText}>Set Duration</Text>
              </TouchableOpacity>
            </View>
            <Text style={[styles.customTimerHelperText, { color: colors.textMuted }]}>
              Set your desired focus block in minutes (between 1 and 180).
            </Text>
          </View>
        )}

        <View style={styles.timerControlsRow}>
          <TouchableOpacity
            style={[styles.timerBtn, { backgroundColor: isRunning ? colors.warningSoft : colors.accent }]}
            onPress={handleToggleTimer}
            accessibilityRole="button"
            accessibilityLabel={isRunning ? 'Pause Timer' : 'Start Focus Timer'}
          >
            <Text style={styles.timerBtnText}>
              {isRunning ? '⏸ Pause' : '▶ Start Focus'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.timerSecondaryBtn, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}
            onPress={() => {
              resetTimer(25);
              setDisplaySeconds(25 * 60);
            }}
            accessibilityRole="button"
            accessibilityLabel="Reset Timer"
          >
            <Text style={[styles.timerSecondaryBtnText, { color: colors.textPrimary }]}>
              ↺ Reset
            </Text>
          </TouchableOpacity>

          {activeTask && (
            <TouchableOpacity
              style={[styles.timerSecondaryBtn, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}
              onPress={handleHyperfocus15}
              accessibilityRole="button"
              accessibilityLabel="Add 15 minutes focus"
            >
              <Text style={[styles.timerSecondaryBtnText, { color: colors.textPrimary }]}>
                ⚡ Hyperfocus (+15m)
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* FULL FOCUS SOUND SANCTUARY & PLAYER */}
      <View style={[styles.soundCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <View style={styles.soundHeaderRow}>
          <View>
            <Text style={[styles.soundHeading, { color: colors.textPrimary }]}>
              🎧 Calming Sound Sanctuary
            </Text>
            <Text style={[styles.soundDesc, { color: colors.textSecondary }]}>
              Continuous zero-gap audio textures for ADHD focus & sensory grounding.
            </Text>
          </View>
        </View>

        {/* Live Audio Player Widget */}
        <View style={[styles.playerBar, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <TouchableOpacity
            style={[styles.playPauseBtn, { backgroundColor: isPlayingAudio ? '#232E1E' : '#9CAF88' }]}
            onPress={handleToggleAudioPlay}
            accessibilityRole="button"
            accessibilityLabel={isPlayingAudio ? 'Pause Sound' : 'Play Sound'}
          >
            <Text style={styles.playPauseBtnText}>
              {isPlayingAudio ? '⏸ Pause' : '▶ Play'}
            </Text>
          </TouchableOpacity>

          <View style={styles.playerInfo}>
            <Text style={[styles.playerNowPlayingLabel, { color: colors.textMuted }]}>
              {isPlayingAudio ? 'PLAYING NOW' : 'SOUND PAUSED'}
            </Text>
            <Text style={[styles.playerTrackName, { color: colors.textPrimary }]} numberOfLines={1}>
              {SOUNDS.find((s) => s.id === ambientSound)?.icon} {SOUNDS.find((s) => s.id === ambientSound)?.label || 'Silence'}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.forwardBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
            onPress={handleSkipNextSound}
            accessibilityRole="button"
            accessibilityLabel="Skip to next sound"
          >
            <Text style={[styles.forwardBtnText, { color: colors.textPrimary }]}>⏭ Next</Text>
          </TouchableOpacity>
        </View>

        {/* Volume Level Controls */}
        <View style={styles.volumeRow}>
          <Text style={[styles.volumeLabel, { color: colors.textSecondary }]}>
            Volume: {Math.round(volume * 100)}%
          </Text>
          <View style={styles.volumeButtons}>
            <TouchableOpacity
              style={[styles.volStepBtn, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleAdjustVolume(-0.1)}
              disabled={volume <= 0}
            >
              <Text style={[styles.volStepText, { color: colors.textPrimary }]}>🔉 -</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.volStepBtn, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleAdjustVolume(0.1)}
              disabled={volume >= 1}
            >
              <Text style={[styles.volStepText, { color: colors.textPrimary }]}>🔊 +</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Sound Selection Grid */}
        <Text style={[styles.soundSectionTitle, { color: colors.textSecondary }]}>
          CHOOSE FOCUS ATMOSPHERE:
        </Text>
        <View style={styles.soundGrid}>
          {SOUNDS.map((s) => {
            const isSelected = ambientSound === s.id;
            return (
              <TouchableOpacity
                key={s.id}
                style={[
                  styles.soundChip,
                  {
                    backgroundColor: isSelected ? '#9CAF88' : colors.surfaceElevated,
                    borderColor: isSelected ? '#232E1E' : colors.border
                  }
                ]}
                onPress={() => handleSelectSound(s.id, s.isPro)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
              >
                <View style={styles.chipTopRow}>
                  <Text style={styles.soundIcon}>{s.icon}</Text>
                  {s.isPro && (
                    <View style={styles.proBadge}>
                      <Text style={styles.proBadgeText}>PRO</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.soundChipText, { color: isSelected ? '#232E1E' : colors.textPrimary }]}>
                  {s.label}
                </Text>
                <Text style={[styles.soundChipDesc, { color: isSelected ? '#232E1E' : colors.textMuted }]} numberOfLines={1}>
                  {s.desc}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Single Task Completion Action */}
      {activeTask && (
        <View style={styles.actionSection}>
          <TouchableOpacity
            style={[styles.completeBtn, { backgroundColor: '#6B8E78' }]}
            onPress={() => toggleTaskCompletion(activeTask.id)}
            accessibilityRole="button"
            accessibilityLabel="Complete Task"
          >
            <Text style={styles.completeBtnText}>
              ✓ Complete Task & Restore Energy
            </Text>
          </TouchableOpacity>

          {(!activeTask.subtasks || activeTask.subtasks.length === 0) && (
            <TouchableOpacity
              style={[styles.breakdownActionBtn, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}
              onPress={() => breakdownTaskIntoSubtasks(activeTask.id)}
              accessibilityRole="button"
              accessibilityLabel="Break into Bite-Sized Steps"
            >
              <Text style={[styles.breakdownActionText, { color: colors.textPrimary }]}>
                Break into 4 Bite-Sized Steps
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Quick Task Switcher */}
      <View style={styles.switcherSection}>
        <Text style={[styles.switcherTitle, { color: colors.textSecondary }]}>
          SWITCH ACTIVE TASK
        </Text>
        {tasks
          .filter((t) => t.startTime !== null && !t.isCompleted)
          .map((t) => {
            const isCurrent = t.id === activeTaskId;
            return (
              <TouchableOpacity
                key={t.id}
                style={[
                  styles.switcherRow,
                  {
                    backgroundColor: isCurrent ? colors.surfaceElevated : colors.surface,
                    borderColor: isCurrent ? colors.borderActive : colors.border
                  }
                ]}
                onPress={() => setActiveTaskId(t.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: isCurrent }}
              >
                <Text style={[styles.switcherRowText, { color: colors.textPrimary, fontWeight: isCurrent ? '700' : '400' }]}>
                  {t.title}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                  {meta.symbol} {t.ramCost} {meta.unit}
                </Text>
              </TouchableOpacity>
            );
          })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20,
    gap: 14
  },
  header: {
    marginBottom: 4
  },
  title: {
    fontSize: 20,
    fontWeight: '700'
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
    lineHeight: 18
  },
  taskHero: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 2
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  heroBadge: {
    backgroundColor: '#232E1E',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  heroBadgeText: {
    color: '#F7F5F0',
    fontSize: 10,
    fontWeight: '800'
  },
  heroRam: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  heroRamText: {
    fontSize: 11,
    fontWeight: '700'
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24
  },
  survivalPill: {
    marginTop: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  subtasksBox: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)'
  },
  subtaskHeader: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 4
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center'
  },
  subtaskText: {
    fontSize: 13
  },
  noTaskBox: {
    padding: 18,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center'
  },
  noTaskText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18
  },
  visualTimerWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12
  },
  timerCircleOuter: {
    width: 210,
    height: 140,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    position: 'relative',
    overflow: 'hidden'
  },
  timerProgressGaugeTrack: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden'
  },
  timerProgressGaugeFill: {
    height: '100%',
    borderRadius: 3
  },
  timerPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    marginTop: 4
  },
  timerPillText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontVariant: ['tabular-nums']
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 10,
    justifyContent: 'center',
    flexWrap: 'wrap',
    width: '100%'
  },
  presetBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  presetBtnText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums']
  },
  customTimerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 4,
    marginBottom: 8
  },
  customTimerLabel: {
    fontSize: 12,
    fontWeight: '600'
  },
  customStepBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  customStepText: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 18
  },
  customInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    height: 30,
    paddingHorizontal: 8
  },
  customTimerInput: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    minWidth: 32,
    padding: 0
  },
  customTimerUnit: {
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 3
  },
  customSetBtn: {
    paddingHorizontal: 12,
    height: 30,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center'
  },
  customSetBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12
  },
  customTimerHelperText: {
    fontSize: 11,
    marginTop: 6,
    textAlign: 'center'
  },
  timerCard: {
    padding: 18,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center'
  },
  timerHeading: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 6
  },
  timerDigits: {
    fontSize: 44,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
    marginBottom: 14
  },
  timerControlsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%'
  },
  timerBtn: {
    flex: 1,
    minWidth: 120,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  timerBtnText: {
    color: '#F7F5F0',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center'
  },
  timerSecondaryBtn: {
    flex: 1,
    minWidth: 100,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  timerSecondaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center'
  },
  soundCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12
  },
  soundHeaderRow: {
    marginBottom: 2
  },
  soundHeading: {
    fontSize: 16,
    fontWeight: '700'
  },
  soundDesc: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16
  },
  playerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10
  },
  playPauseBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  playPauseBtnText: {
    color: '#F7F5F0',
    fontSize: 12,
    fontWeight: '700'
  },
  playerInfo: {
    flex: 1
  },
  playerNowPlayingLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5
  },
  playerTrackName: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 1
  },
  forwardBtn: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  forwardBtnText: {
    fontSize: 11,
    fontWeight: '700'
  },
  volumeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4
  },
  volumeLabel: {
    fontSize: 12,
    fontWeight: '600'
  },
  volumeButtons: {
    flexDirection: 'row',
    gap: 8
  },
  volStepBtn: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1
  },
  volStepText: {
    fontSize: 11,
    fontWeight: '700'
  },
  soundSectionTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5
  },
  soundGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  soundChip: {
    flex: 1,
    minWidth: 135,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1.5
  },
  chipTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4
  },
  soundIcon: {
    fontSize: 16
  },
  proBadge: {
    backgroundColor: '#D4A373',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4
  },
  proBadgeText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#2B231D'
  },
  soundChipText: {
    fontSize: 12,
    fontWeight: '700'
  },
  soundChipDesc: {
    fontSize: 10,
    marginTop: 2
  },
  actionSection: {
    gap: 8
  },
  completeBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center'
  },
  completeBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700'
  },
  breakdownActionBtn: {
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center'
  },
  breakdownActionText: {
    fontSize: 13,
    fontWeight: '600'
  },
  switcherSection: {
    marginTop: 6,
    gap: 6
  },
  switcherTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 2
  },
  switcherRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  switcherRowText: {
    fontSize: 13,
    flex: 1,
    marginRight: 8
  }
});
