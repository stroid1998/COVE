import React, { useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput } from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { THEME_PALETTES, CAPACITY_METAPHORS } from '../constants/theme';

export const RamBudgetModal: React.FC = () => {
  const {
    user,
    themeMode,
    capacityMetaphor,
    showRamModal,
    setShowRamModal,
    updateMentalRamBudget,
    setActiveScreen
  } = useCapacityStore();

  const colors = THEME_PALETTES[themeMode];
  const activeMetaphorKey = capacityMetaphor || 'SPOONS';
  const activeConfig = CAPACITY_METAPHORS[activeMetaphorKey];

  const [customValue, setCustomValue] = useState<string>(String(user.totalMentalRam));

  // Step parameters based on metaphor
  const stepSize = activeMetaphorKey === 'ENERGY' ? 5 : 1;
  const stepMin = activeMetaphorKey === 'ENERGY' ? 10 : 1;
  const stepMax = activeMetaphorKey === 'ENERGY' ? 500 : 60;

  const handleSelectBudget = async (val: number): Promise<void> => {
    const clamped = Math.max(stepMin, Math.min(stepMax, val));
    await updateMentalRamBudget(clamped);
    setShowRamModal(false);
  };

  const handleAdjustCustom = (delta: number): void => {
    const curr = parseInt(customValue, 10) || user.totalMentalRam;
    const next = Math.max(stepMin, Math.min(stepMax, curr + delta));
    setCustomValue(String(next));
  };

  const handleApplyCustom = async (): Promise<void> => {
    const parsed = parseInt(customValue, 10);
    if (!isNaN(parsed) && parsed > 0) {
      await handleSelectBudget(parsed);
    }
  };

  const handleOpenSettings = (): void => {
    setShowRamModal(false);
    setActiveScreen('settings');
  };

  return (
    <Modal
      visible={showRamModal}
      transparent
      animationType="fade"
      onRequestClose={() => setShowRamModal(false)}
    >
      <View style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {activeConfig.symbol} Daily Energy Check-in
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            How is your battery feeling today? Pick a quick preset or dial in a custom budget.
          </Text>

          {/* Quick Presets */}
          <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
            Quick Presets ({activeConfig.unit}):
          </Text>

          <View style={styles.presetsGrid}>
            {activeConfig.presets.map((preset) => {
              const selected = user.totalMentalRam === preset.value;
              return (
                <TouchableOpacity
                  key={preset.value}
                  style={[
                    styles.presetCard,
                    {
                      backgroundColor: selected ? colors.accent : colors.background,
                      borderColor: selected ? colors.accent : colors.border
                    }
                  ]}
                  onPress={() => {
                    setCustomValue(String(preset.value));
                    handleSelectBudget(preset.value);
                  }}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.presetTitle,
                      { color: selected ? '#FFFFFF' : colors.textPrimary }
                    ]}
                  >
                    {activeConfig.symbol} {preset.label}
                  </Text>
                  <Text
                    style={[
                      styles.presetDesc,
                      { color: selected ? 'rgba(255,255,255,0.9)' : colors.textSecondary }
                    ]}
                  >
                    {preset.description}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Custom Number Stepper */}
          <View style={[styles.customSection, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={[styles.customSectionLabel, { color: colors.textPrimary }]}>
              Custom Energy Budget
            </Text>
            <View style={styles.stepperRow}>
              <TouchableOpacity
                style={[styles.stepBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                onPress={() => handleAdjustCustom(-stepSize)}
                activeOpacity={0.7}
              >
                <Text style={[styles.stepBtnText, { color: colors.textPrimary }]}>−</Text>
              </TouchableOpacity>

              <View style={[styles.customInputBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <TextInput
                  style={[styles.customInput, { color: colors.textPrimary }]}
                  keyboardType="numeric"
                  value={customValue}
                  onChangeText={(txt) => setCustomValue(txt.replace(/[^0-9]/g, ''))}
                  selectTextOnFocus
                />
                <Text style={[styles.customUnitText, { color: colors.textSecondary }]}>
                  {activeConfig.unit}
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.stepBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                onPress={() => handleAdjustCustom(stepSize)}
                activeOpacity={0.7}
              >
                <Text style={[styles.stepBtnText, { color: colors.textPrimary }]}>+</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.applyBtn, { backgroundColor: colors.accent }]}
                onPress={handleApplyCustom}
                activeOpacity={0.8}
              >
                <Text style={styles.applyBtnText}>Apply Budget</Text>
              </TouchableOpacity>
            </View>
            <Text style={[styles.stepperHelperText, { color: colors.textSecondary }]}>
              Set your target daily capacity units. Tasks will calculate against this limit.
            </Text>
          </View>

          {/* Quick Settings hint */}
          <TouchableOpacity
            style={styles.settingsHintRow}
            onPress={handleOpenSettings}
            activeOpacity={0.7}
          >
            <Text style={[styles.settingsHintText, { color: colors.textMuted }]}>
              Tracking in {activeConfig.name} ({activeConfig.unit}).{' '}
              <Text style={{ color: colors.accent, fontWeight: '600' }}>Change type in Settings →</Text>
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
            onPress={() => setShowRamModal(false)}
          >
            <Text style={[styles.closeBtnText, { color: colors.textPrimary }]}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(28, 28, 30, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  dialog: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '90%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 20
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 6,
    letterSpacing: -0.2
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 16,
    lineHeight: 20
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  presetsGrid: {
    gap: 8,
    marginBottom: 16
  },
  presetCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5
  },
  presetTitle: {
    fontSize: 15,
    fontWeight: '700'
  },
  presetDesc: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16
  },
  customSection: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14
  },
  customSectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  stepBtnText: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 22
  },
  customInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    height: 40,
    paddingHorizontal: 10,
    justifyContent: 'center'
  },
  customInput: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    minWidth: 40,
    padding: 0
  },
  customUnitText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4
  },
  applyBtn: {
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center'
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14
  },
  stepperHelperText: {
    fontSize: 11,
    marginTop: 8,
    lineHeight: 15,
    textAlign: 'center'
  },
  settingsHintRow: {
    paddingVertical: 6,
    marginBottom: 10,
    alignItems: 'center'
  },
  settingsHintText: {
    fontSize: 12,
    textAlign: 'center'
  },
  closeBtn: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center'
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: '600'
  }
});
