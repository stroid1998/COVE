import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { TransitionBuffer, ThemeMode } from '../types';
import { THEME_PALETTES } from '../constants/theme';
import { MICROCOPY } from '../constants/microcopy';
import { useCapacityStore } from '../store/useCapacityStore';

interface TransitionBufferCardProps {
  buffer: TransitionBuffer;
  themeMode: ThemeMode;
}

interface DopamineSnack {
  id: string;
  label: string;
  icon: string;
  xp: number;
}

const RESTORATIVE_SNACKS: DopamineSnack[] = [
  { id: 'water', label: 'Cold Water', icon: '💧', xp: 5 },
  { id: 'eyes', label: '20-20-20 Eye Rest', icon: '🪟', xp: 5 },
  { id: 'breath', label: '60s Grounding Breath', icon: '🫁', xp: 5 },
  { id: 'stretch', label: 'Shoulder Roll', icon: '🤸', xp: 5 }
];

export const TransitionBufferCard: React.FC<TransitionBufferCardProps> = ({
  buffer,
  themeMode
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [completedSnacks, setCompletedSnacks] = useState<string[]>([]);
  const addRestorationXp = useCapacityStore((s) => s.addRestorationXp);

  const colors = THEME_PALETTES[themeMode];
  const timeFormatted = new Date(buffer.startTime).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });

  const handleToggleSnack = (snack: DopamineSnack) => {
    if (completedSnacks.includes(snack.id)) {
      setCompletedSnacks(completedSnacks.filter((id) => id !== snack.id));
    } else {
      setCompletedSnacks([...completedSnacks, snack.id]);
      addRestorationXp(snack.xp, snack.label);
    }
  };

  return (
    <View
      style={[
        styles.bufferBlock,
        {
          backgroundColor: colors.bufferBg,
          borderColor: colors.border
        }
      ]}
    >
      <TouchableOpacity
        style={styles.headerRow}
        onPress={() => setIsExpanded(!isExpanded)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Toggle restorative transition buffer"
      >
        <View style={styles.leftRow}>
          <Text style={[styles.timeText, { color: colors.bufferText }]}>{timeFormatted}</Text>
          <Text style={[styles.label, { color: colors.bufferText }]}>
            {MICROCOPY.BUFFER_LABEL}
          </Text>
        </View>
        <View style={styles.rightRow}>
          <Text style={[styles.durationBadge, { color: colors.bufferText }]}>
            +{buffer.durationMinutes}m buffer
          </Text>
          <Text style={[styles.expandIcon, { color: colors.bufferText }]}>
            {isExpanded ? '▴' : '▾'}
          </Text>
        </View>
      </TouchableOpacity>

      {/* Restorative "Dopamine Menu" Micro-Actions */}
      {isExpanded && (
        <View style={[styles.menuContainer, { borderTopColor: colors.border }]}>
          <Text style={[styles.menuTitle, { color: colors.bufferText }]}>
            🏝️ Restorative Dopamine Snacks (Prevent the Scroll Trap):
          </Text>
          <View style={styles.chipsGrid}>
            {RESTORATIVE_SNACKS.map((snack) => {
              const isDone = completedSnacks.includes(snack.id);
              return (
                <TouchableOpacity
                  key={snack.id}
                  style={[
                    styles.snackChip,
                    {
                      backgroundColor: isDone ? '#9CAF88' : 'rgba(255, 255, 255, 0.4)',
                      borderColor: isDone ? '#232E1E' : colors.border
                    }
                  ]}
                  onPress={() => handleToggleSnack(snack)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isDone }}
                >
                  <Text style={styles.snackIcon}>{snack.icon}</Text>
                  <Text
                    style={[
                      styles.snackLabel,
                      {
                        color: isDone ? '#1C1C1E' : colors.bufferText,
                        fontWeight: isDone ? '700' : '500'
                      }
                    ]}
                  >
                    {snack.label} {isDone ? '✓' : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  bufferBlock: {
    marginVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    overflow: 'hidden'
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 14
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  timeText: {
    fontSize: 12,
    fontWeight: '600'
  },
  label: {
    fontSize: 12,
    fontStyle: 'italic',
    flex: 1
  },
  durationBadge: {
    fontSize: 11,
    fontWeight: '600'
  },
  expandIcon: {
    fontSize: 12,
    fontWeight: '700'
  },
  menuContainer: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1
  },
  menuTitle: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 8
  },
  chipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  snackChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1
  },
  snackIcon: {
    fontSize: 13
  },
  snackLabel: {
    fontSize: 11
  }
});
