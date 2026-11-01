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
  const { themeMode, setThemeMode, completeOnboarding, setActiveScreen } = useCapacityStore();
  const colors = THEME_PALETTES[themeMode];

  const [step, setStep] = useState<number>(1);
  const [name, setName] = useState<string>('');
  const [selectedTheme, setSelectedTheme] = useState<ThemeMode>(themeMode);
  const [selectedMetaphor, setSelectedMetaphor] = useState<CapacityMetaphor>('SPOONS');
  const [isAdultConfirmed, setIsAdultConfirmed] = useState<boolean>(false);
  const [isConsentGiven, setIsConsentGiven] = useState<boolean>(false);
  const [hasAcknowledgedOffline, setHasAcknowledgedOffline] = useState<boolean>(true);

  const handleNextStep = () => {
    if (step === 1) {
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    } else if (step === 4) {
      if (!isAdultConfirmed || !isConsentGiven) {
        return;
      }
      completeOnboarding(name, selectedTheme, selectedMetaphor);
    }
  };

  const handleSkipToConsent = () => {
    setStep(4);
  };

  const metaphorsList: CapacityMetaphor[] = ['SPOONS', 'ENERGY', 'FUEL'];

  const canProceed = step !== 4 || (isAdultConfirmed && isConsentGiven);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header Indicator */}
        <View style={styles.progressRow}>
          {[1, 2, 3, 4].map((s) => (
            <View
              key={s}
              style={[
                styles.progressBar,
                {
                  backgroundColor: s <= step ? colors.accent : colors.border,
                  flex: 1
                }
              ]}
            />
          ))}
        </View>

        {/* Step 1: Greeting & Name */}
        {step === 1 && (
          <View style={styles.stepBox}>
            <Text style={styles.emojiHeading}>🏝️</Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Welcome to Cove
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              A calm planner engineered for executive dysfunction, ADHD, and busy minds. No guilt, no overdue alarms.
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
            </View>
          </View>
        )}

        {/* Step 2: Theme Selection */}
        {step === 2 && (
          <View style={styles.stepBox}>
            <Text style={styles.emojiHeading}>🎨</Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Choose Your Visual Comfort
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Pick the lighting that feels best for your eyes and nervous system. You can change this anytime.
            </Text>

            <View style={styles.themesCol}>
              <TouchableOpacity
                style={[
                  styles.themeCard,
                  {
                    backgroundColor: '#F7F5F0',
                    borderColor: selectedTheme === 'light' ? '#4A5D4E' : '#DCD7CE',
                    borderWidth: selectedTheme === 'light' ? 2.5 : 1
                  }
                ]}
                onPress={() => {
                  setSelectedTheme('light');
                  setThemeMode('light');
                }}
              >
                <Text style={{ color: '#2C2A29', fontWeight: '700', fontSize: 16 }}>
                  🌤️ Warm Light Mode
                </Text>
                <Text style={{ color: '#5C5854', fontSize: 13, marginTop: 4 }}>
                  Soothing stone and parchment. Gentle on sensitive eyes.
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.themeCard,
                  {
                    backgroundColor: '#1C1C1E',
                    borderColor: selectedTheme === 'dark' ? '#9CAF88' : '#38383C',
                    borderWidth: selectedTheme === 'dark' ? 2.5 : 1
                  }
                ]}
                onPress={() => {
                  setSelectedTheme('dark');
                  setThemeMode('dark');
                }}
              >
                <Text style={{ color: '#E8E6E1', fontWeight: '700', fontSize: 16 }}>
                  🌙 Cozy Dark Mode
                </Text>
                <Text style={{ color: '#B0ACA5', fontSize: 13, marginTop: 4 }}>
                  Soft dark slate, avoiding stark black. Reduces bedtime eye fatigue.
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.themeCard,
                  {
                    backgroundColor: '#FFFFFF',
                    borderColor: selectedTheme === 'high_contrast' ? '#1D4A27' : '#DCD7CE',
                    borderWidth: selectedTheme === 'high_contrast' ? 3 : 1
                  }
                ]}
                onPress={() => {
                  setSelectedTheme('high_contrast');
                  setThemeMode('high_contrast');
                }}
              >
                <Text style={{ color: '#141414', fontWeight: '800', fontSize: 16 }}>
                  ☀️ High-Contrast (Outdoor)
                </Text>
                <Text style={{ color: '#33312E', fontSize: 13, marginTop: 4 }}>
                  Deep high-readability tones tailored for sunlight and visual clarity.
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Step 3: Capacity Metaphor */}
        {step === 3 && (
          <View style={styles.stepBox}>
            <Text style={styles.emojiHeading}>⚡</Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              How do you perceive your energy?
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Instead of watching rigid clock minutes, Cove tracks your finite cognitive energy.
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
          </View>
        )}

        {/* Step 4: Neutral 18+ Age Verification & Affirmative Privacy Consent */}
        {step === 4 && (
          <View style={styles.stepBox}>
            <Text style={styles.emojiHeading}>🛡️</Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Age Verification & Privacy Consent
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Cove is engineered for adult self-care and executive dysfunction management. Your data stays locally encrypted on your device.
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
                      Age Verification (Required)
                    </Text>
                    <Text style={[styles.consentDesc, { color: colors.textSecondary }]}>
                      I confirm that I am 18 years of age or older.
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>

              {/* Checkbox 2: GDPR Art 9 / DPDP Affirmative Consent */}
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
                      Cognitive Schedule Processing (Required)
                    </Text>
                    <Text style={[styles.consentDesc, { color: colors.textSecondary }]}>
                      I provide affirmative consent for Cove to process my daily task budgets, energy pacing, and focus routines strictly on-device in accordance with GDPR Art. 9 & India DPDP Act 2023.
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>

              {/* Notice 3: Offline-first transparency */}
              <View
                style={[
                  styles.consentCard,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    borderWidth: 1,
                    opacity: 0.95
                  }
                ]}
              >
                <View style={styles.checkboxRow}>
                  <Text style={{ fontSize: 20 }}>🔒</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.consentTitle, { color: colors.textPrimary }]}>
                      AES-256 Offline Storage
                    </Text>
                    <Text style={[styles.consentDesc, { color: colors.textSecondary }]}>
                      Your schedule is encrypted at rest using device keychain keys. No cloud synchronization or third-party telemetry occurs without your explicit opt-in.
                    </Text>
                  </View>
                </View>
              </View>

              {!isAdultConfirmed && (
                <View style={[styles.noticeBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
                    ℹ️ <Text style={{ fontWeight: '600' }}>Note for younger audiences:</Text> Cove is tailored for adults. If you are under 18, please consult parents or educational support counselors.
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Buttons Row */}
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
              {step === 4 ? "Enter Cove" : 'Continue'}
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
            {step < 4 && (
              <TouchableOpacity onPress={handleSkipToConsent}>
                <Text style={[styles.subActionText, { color: colors.textMuted }]}>
                  Skip Preferences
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
    maxWidth: 500,
    width: '100%',
    alignSelf: 'center',
    flexGrow: 1,
    justifyContent: 'center'
  },
  progressRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 28
  },
  progressBar: {
    height: 4,
    borderRadius: 2
  },
  stepBox: {
    marginBottom: 32
  },
  emojiHeading: {
    fontSize: 44,
    marginBottom: 12
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 8,
    letterSpacing: -0.3
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 24
  },
  inputGroup: {
    marginTop: 8
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8
  },
  textInput: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 16
  },
  themesCol: {
    gap: 12
  },
  themeCard: {
    padding: 16,
    borderRadius: 14
  },
  metaphorCard: {
    padding: 16,
    borderRadius: 14
  },
  metaphorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14
  },
  metaphorIcon: {
    fontSize: 28
  },
  metaphorTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2
  },
  metaphorDesc: {
    fontSize: 13,
    lineHeight: 18
  },
  consentCard: {
    padding: 16,
    borderRadius: 14
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14
  },
  checkboxBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2
  },
  checkmarkText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
    lineHeight: 16
  },
  consentTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4
  },
  consentDesc: {
    fontSize: 13,
    lineHeight: 18
  },
  noticeBox: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 4
  },
  noticeText: {
    fontSize: 12,
    lineHeight: 17
  },
  bottomActions: {
    gap: 16
  },
  primaryBtn: {
    height: 52,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700'
  },
  subActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8
  },
  subActionText: {
    fontSize: 14,
    fontWeight: '600'
  }
});
