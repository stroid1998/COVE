import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { ThemeColors } from '../constants/theme';
import { useReduceMotion } from '../hooks/useReduceMotion';

interface RamSliderProps {
  ramCost: number;
  userTouched: boolean;
  isCalculating: boolean;
  colors: ThemeColors;
  unitLabel?: string;
  metaphor?: 'SPOONS' | 'ENERGY' | 'FUEL';
  onSelectRam: (value: number, byUser: boolean) => void;
}

const METAPHOR_VALUES: Record<'SPOONS' | 'ENERGY' | 'FUEL', number[]> = {
  SPOONS: [1, 2, 3, 4, 6, 8],
  ENERGY: [1, 2, 4, 6, 10, 15],
  FUEL: [1, 2, 4, 6, 8, 12]
};

/**
 * Invisible AI RamSlider:
 * - Smart defaults auto-suggested ambiently without chat bots or intrusive badges.
 * - Abort switch: if user taps/adjusts, userTouched locks in and background resolves are discarded.
 * - Accessibility guard: respects system-wide Reduce Motion setting for neurodivergent sensory comfort.
 * - Dynamic Metaphor scaling: adapts unit values to Spoons, Battery, or Fuel.
 */
export const RamSlider: React.FC<RamSliderProps> = ({
  ramCost,
  userTouched,
  isCalculating,
  colors,
  unitLabel = 'GB',
  metaphor = 'SPOONS',
  onSelectRam
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const reduceMotion = useReduceMotion();
  const values = METAPHOR_VALUES[metaphor] || METAPHOR_VALUES.SPOONS;

  useEffect(() => {
    if (isCalculating && !reduceMotion) {
      const pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.65,
            duration: 600,
            useNativeDriver: true
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true
          })
        ])
      );
      pulseLoop.start();
      return () => pulseLoop.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isCalculating, reduceMotion]);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>
          Task Weight
        </Text>
        <View style={styles.valueStepperRow}>
          <TouchableOpacity
            style={[styles.miniStepBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={() => onSelectRam(Math.max(1, ramCost - 1), true)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityLabel="Decrease task weight"
          >
            <Text style={[styles.miniStepText, { color: colors.textPrimary }]}>−</Text>
          </TouchableOpacity>

          <Text style={[styles.currentValue, { color: colors.textPrimary }]}>
            {ramCost} {unitLabel} {userTouched ? '(Manual)' : ''}
          </Text>

          <TouchableOpacity
            style={[styles.miniStepBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={() => onSelectRam(Math.min(30, ramCost + 1), true)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityLabel="Increase task weight"
          >
            <Text style={[styles.miniStepText, { color: colors.textPrimary }]}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Animated.View
        style={[
          styles.trackContainer,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
            opacity: reduceMotion ? 1 : pulseAnim
          }
        ]}
      >
        {values.map((val) => {
          const isSelected = ramCost === val;
          return (
            <TouchableOpacity
              key={val}
              activeOpacity={0.8}
              onPress={() => onSelectRam(val, true)}
              style={[
                styles.segment,
                isSelected && {
                  backgroundColor: colors.accent,
                  borderColor: colors.borderActive,
                  elevation: 2
                }
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: isSelected ? '#FFFFFF' : colors.textSecondary },
                  isSelected && styles.segmentTextSelected
                ]}
              >
                {val}
              </Text>
            </TouchableOpacity>
          );
        })}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.2
  },
  valueStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  miniStepBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  miniStepText: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 16
  },
  currentValue: {
    fontSize: 13,
    fontWeight: '700'
  },
  trackContainer: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    justifyContent: 'space-between'
  },
  segment: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600'
  },
  segmentTextSelected: {
    fontWeight: '800'
  }
});
