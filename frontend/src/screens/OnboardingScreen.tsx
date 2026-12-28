import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  SafeAreaView
} from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { THEME_PALETTES, CAPACITY_METAPHORS } from '../constants/theme';
import { ThemeMode, CapacityMetaphor } from '../types';

export const OnboardingScreen: React.FC = () => {
  const { user, themeMode, setThemeMode, completeOnboarding, setActiveScreen } = useCapacityStore();
  const colors = THEME_PALETTES[themeMode];

  const [step, setStep] = useState<number>(1);
  const [name, setName] = useState<string>(user?.name || '');
  const [selectedTheme, setSelectedTheme] = useState<ThemeMode>(themeMode);
  const [selectedMetaphor, setSelectedMetaphor] = useState<CapacityMetaphor>('SPOONS');
  const [isAdultConfirmed, setIsAdultConfirmed] = useState<boolean>(false);
  const [isConsentGiven, setIsConsentGiven] = useState<boolean>(false);

  const handleNextStep = () => {
    if (step === 1) {
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    } else if (step === 3) {
      if (!isAdultConfirmed || !isConsentGiven) {
        return;
      }
      completeOnboarding(name, selectedTheme, selectedMetaphor);
    }
  };

  const metaphorsList: CapacityMetaphor[] = ['SPOONS', 'ENERGY', 'FUEL'];
  const canProceed = step !== 3 || (isAdultConfirmed && isConsentGiven);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Connected Progress Line (3 Steps) */}
        <View style={styles.progressContainer}>
          <View style={[styles.progressLineTrack, { backgroundColor: colors.border }]}>
            <View
              style={[
                styles.progressLineFill,
                {
                  backgroundColor: colors.accent,
                  width: step === 1 ? '33.3%' : step === 2 ? '66.6%' : '100%'
                }
              ]}
            />
          </View>
          <View style={styles.progressStepsRow}>
            {[1, 2, 3].map((s) => (
              <View
                key={s}
                style={[
                  styles.stepDot,
                  {
                    backgroundColor: s <= step ? colors.accent : colors.background,
                    borderColor: s <= step ? colors.accent : colors.border
                  }
                ]}
              >
                <Text style={[styles.stepDotText, { color: s <= step ? '#FFFFFF' : colors.textMuted }]}>
                  {s}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Step 1: Welcome & Name */}
        {step === 1 && (
          <View style={styles.stepBox}>
            <Text style={styles.emojiHeading}>🏝️</Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Welcome to Cove
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              A calm planner engineered for executive dysfunction and busy minds. No guilt, no overdue alarms.
            </Text>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textPrimary }]}>
                What should we call you?
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.surface,
                    color: colors.textPrimary,
                    borderColor: colors.border
                  }
                ]}
                placeholder="Your name or nickname"
                placeholderTextColor={colors.textMuted}
                value={name}
                onChangeText={setName}
                autoFocus
              />
              <Text style={[styles.inputHelperText, { color: colors.textSecondary }]}>
                We will use this to address you gently in your morning energy check-ins.
              </Text>
            </View>

            {/* Quick link to login if already an existing user */}
            <View style={styles.loginShortcutRow}>
              <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
                Already have an account?{' '}
              </Text>
              <TouchableOpacity onPress={() => setActiveScreen('auth')}>
                <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 14 }}>
                  Sign In
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Step 2: Theme & Energy Perception */}
        {step === 2 && (
          <View style={styles.stepBox}>
            <Text style={styles.emojiHeading}>⚡</Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              How do you track energy?
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Instead of rigid clock deadlines, Cove balances your daily mental bandwidth.
            </Text>

            <View style={styles.themesCol}>
              {metaphorsList.map((m) => {
                const cfg = CAPACITY_METAPHORS[m];
                const isSelected = selectedMetaphor === m;
                return (
                  <TouchableOpacity
                    key={m}
                    style={[
                      styles.metaphorCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isSelected ? colors.accent : colors.border,
                        borderWidth: isSelected ? 2 : 1
                      }
                    ]}
                    onPress={() => setSelectedMetaphor(m)}
                  >
                    <View style={styles.metaphorRow}>
                      <Text style={styles.metaphorIcon}>{cfg.symbol}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.metaphorTitle, { color: colors.textPrimary }]}>
                          {cfg.name}
                        </Text>
                        <Text style={[styles.metaphorDesc, { color: colors.textSecondary }]}>
                          {cfg.description}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Quick Theme Toggle */}
            <View style={{ marginTop: 20 }}>
              <Text style={[styles.inputLabel, { color: colors.textPrimary, marginBottom: 8 }]}>
                Visual Theme
              </Text>
              <View style={styles.themeToggleRow}>
                <TouchableOpacity
                  style={[
                    styles.themeToggleBtn,
                    {
                      borderColor: selectedTheme === 'light' ? colors.accent : colors.border,
                      borderWidth: selectedTheme === 'light' ? 2 : 1,
                      backgroundColor: colors.surface
                    }
                  ]}
                  onPress={() => {
                    setSelectedTheme('light');
                    setThemeMode('light');
                  }}
                >
                  <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>🌤️ Warm Light</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.themeToggleBtn,
                    {
                      borderColor: selectedTheme === 'dark' ? colors.accent : colors.border,
                      borderWidth: selectedTheme === 'dark' ? 2 : 1,
                      backgroundColor: colors.surface
                    }
                  ]}
                  onPress={() => {
                    setSelectedTheme('dark');
                    setThemeMode('dark');
                  }}
                >
                  <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>🌙 Slate Dark</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Step 3: Privacy & Essentials */}
        {step === 3 && (
          <View style={styles.stepBox}>
            <Text style={styles.emojiHeading}>🛡️</Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Privacy & Self-Care
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Your tasks are stored locally with AES-256 encryption. We never sell or share your data.
            </Text>

            <View style={styles.themesCol}>
              {/* Checkbox 1: Age verification */}
              <TouchableOpacity
                style={[
                  styles.consentCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isAdultConfirmed ? colors.accent : colors.border,
                    borderWidth: isAdultConfirmed ? 2 : 1
                  }
                ]}
                onPress={() => setIsAdultConfirmed(!isAdultConfirmed)}
                activeOpacity={0.8}
              >
                <View style={styles.checkboxRow}>
                  <View
                    style={[
                      styles.checkboxBox,
                      {
                        borderColor: isAdultConfirmed ? colors.accent : colors.border,
                        backgroundColor: isAdultConfirmed ? colors.accent : 'transparent'
                      }
                    ]}
                  >
                    {isAdultConfirmed && <Text style={styles.checkmarkText}>✓</Text>}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.consentTitle, { color: colors.textPrimary }]}>
                      Age Requirement (18+)
                    </Text>
                    <Text style={[styles.consentDesc, { color: colors.textSecondary }]}>
                      I confirm that I am 18 years of age or older.
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>

              {/* Checkbox 2: Consent */}
              <TouchableOpacity
                style={[
                  styles.consentCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isConsentGiven ? colors.accent : colors.border,
                    borderWidth: isConsentGiven ? 2 : 1
                  }
                ]}
                onPress={() => setIsConsentGiven(!isConsentGiven)}
                activeOpacity={0.8}
              >
                <View style={styles.checkboxRow}>
                  <View
                    style={[
                      styles.checkboxBox,
                      {
                        borderColor: isConsentGiven ? colors.accent : colors.border,
                        backgroundColor: isConsentGiven ? colors.accent : 'transparent'
                      }
                    ]}
                  >
                    {isConsentGiven && <Text style={styles.checkmarkText}>✓</Text>}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.consentTitle, { color: colors.textPrimary }]}>
                      Private Self-Care Pacing
                    </Text>
                    <Text style={[styles.consentDesc, { color: colors.textSecondary }]}>
                      I consent to Cove calculating task budgets and energy pacing on my device.
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Bottom Actions */}
        <View style={styles.bottomActions}>
          <TouchableOpacity
            style={[
              styles.primaryBtn,
              {
                backgroundColor: canProceed ? colors.accent : colors.border,
                opacity: canProceed ? 1 : 0.6
              }
            ]}
            onPress={handleNextStep}
            disabled={!canProceed}
          >
            <Text style={styles.primaryBtnText}>
              {step === 3 ? 'Complete Setup & Open Timeline' : step === 1 ? 'Save Name & Continue →' : 'Set Energy Model & Continue →'}
            </Text>
          </TouchableOpacity>

          <View style={styles.subActionsRow}>
            {step > 1 && (
              <TouchableOpacity onPress={() => setStep(step - 1)}>
                <Text style={[styles.subActionText, { color: colors.textSecondary }]}>
                  Back
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  scrollContent: {
    padding: 24,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    flexGrow: 1,
    justifyContent: 'center'
  },
  progressContainer: {
    position: 'relative',
    marginBottom: 28,
    paddingHorizontal: 8
  },
  progressLineTrack: {
    position: 'absolute',
    top: 14,
    left: 20,
    right: 20,
    height: 3,
    borderRadius: 1.5,
    overflow: 'hidden'
  },
  progressLineFill: {
    height: '100%',
    borderRadius: 1.5
  },
  progressStepsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2
  },
  stepDotText: {
    fontSize: 12,
    fontWeight: '800'
  },
  stepBox: {
    marginBottom: 28
  },
  emojiHeading: {
    fontSize: 40,
    marginBottom: 10
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 8,
    letterSpacing: -0.3
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20
  },
  inputGroup: {
    marginTop: 4
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8
  },
  textInput: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 16
  },
  inputHelperText: {
    fontSize: 12,
    marginTop: 6,
    lineHeight: 16
  },
  loginShortcutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18
  },
  themesCol: {
    gap: 12
  },
  themeToggleRow: {
    flexDirection: 'row',
    gap: 12
  },
  themeToggleBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10
  },
  metaphorCard: {
    padding: 14,
    borderRadius: 12
  },
  metaphorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  metaphorIcon: {
    fontSize: 26
  },
  metaphorTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2
  },
  metaphorDesc: {
    fontSize: 12,
    lineHeight: 16
  },
  consentCard: {
    padding: 14,
    borderRadius: 12
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2
  },
  checkmarkText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    lineHeight: 15
  },
  consentTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2
  },
  consentDesc: {
    fontSize: 12,
    lineHeight: 16
  },
  bottomActions: {
    gap: 14
  },
  primaryBtn: {
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center'
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700'
  },
  subActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    paddingHorizontal: 4
  },
  subActionText: {
    fontSize: 14,
    fontWeight: '600'
  }
});
