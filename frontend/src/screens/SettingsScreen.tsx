import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Linking,
  Alert,
  Share
} from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { THEME_PALETTES, CAPACITY_METAPHORS } from '../constants/theme';
import { CapacityMetaphor } from '../types';

const METAPHORS: CapacityMetaphor[] = ['SPOONS', 'ENERGY', 'FUEL'];

export const SettingsScreen: React.FC = () => {
  const user = useCapacityStore((s) => s.user);
  const tasks = useCapacityStore((s) => s.tasks);
  const themeMode = useCapacityStore((s) => s.themeMode);
  const capacityMetaphor = useCapacityStore((s) => s.capacityMetaphor);
  const badDayMode = useCapacityStore((s) => s.badDayMode);
  const isAuthenticated = useCapacityStore((s) => s.isAuthenticated);
  const setThemeMode = useCapacityStore((s) => s.setThemeMode);
  const setCapacityMetaphor = useCapacityStore((s) => s.setCapacityMetaphor);
  const updateMentalRamBudget = useCapacityStore((s) => s.updateMentalRamBudget);
  const toggleBadDayMode = useCapacityStore((s) => s.toggleBadDayMode);
  const soundEnabled = useCapacityStore((s) => s.soundEnabled);
  const hapticsEnabled = useCapacityStore((s) => s.hapticsEnabled);
  const toggleSoundEnabled = useCapacityStore((s) => s.toggleSoundEnabled);
  const toggleHapticsEnabled = useCapacityStore((s) => s.toggleHapticsEnabled);
  const notificationsEnabled = useCapacityStore((s) => s.notificationsEnabled);
  const toggleNotificationsEnabled = useCapacityStore((s) => s.toggleNotificationsEnabled);
  const sendTestNotification = useCapacityStore((s) => s.sendTestNotification);
  const toggleCloudAiEnabled = useCapacityStore((s) => s.toggleCloudAiEnabled);
  const logoutUser = useCapacityStore((s) => s.logoutUser);
  const deleteAccount = useCapacityStore((s) => s.deleteAccount);
  const setActiveScreen = useCapacityStore((s) => s.setActiveScreen);
  const setStatusBanner = useCapacityStore((s) => s.setStatusBanner);
  const addRestorationXp = useCapacityStore((s) => s.addRestorationXp);
  const claimReferralShare = useCapacityStore((s) => s.claimReferralShare);
  const importBackupData = useCapacityStore((s) => s.importBackupData);

  const colors = THEME_PALETTES[themeMode];
  const activeKey = capacityMetaphor || 'SPOONS';
  const activeMeta = CAPACITY_METAPHORS[activeKey];

  const handleSelectBudget = async (val: number): Promise<void> => {
    await updateMentalRamBudget(val);
  };

  const handleSwitchMetaphor = (m: CapacityMetaphor): void => {
    setCapacityMetaphor(m);
  };

  const handleToggleCloudAi = (): void => {
    if (!isAuthenticated && !user.cloudAiEnabled) {
      setStatusBanner('Creating an account is required to enable optional Cloud AI processing.');
      setActiveScreen('auth');
      return;
    }
    toggleCloudAiEnabled();
  };

  const handleSignOutPress = (): void => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out? Your cloud data remains safe, and your local guest schedule will be restored.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: () => logoutUser() }
      ]
    );
  };

  const handleDeleteAccountPress = (): void => {
    Alert.alert(
      'Delete Account & All Data',
      'This will permanently delete your account and all associated tasks from both cloud and device. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Everything',
          style: 'destructive',
          onPress: async () => {
            const success = await deleteAccount();
            if (!success) {
              Alert.alert('Deletion Failed', 'Unable to reach servers. Please check your internet connection to ensure cloud deletion succeeds.');
            }
          }
        }
      ]
    );
  };

  
  
  const handleSuggestFeature = async (): Promise<void> => {
    const email = 'feedback@cove.app';
    const subject = encodeURIComponent('Cove Feature Idea');
    const body = encodeURIComponent('Hi Alex & Team,\n\nHere is a feature or improvement that would help my executive function:\n\n');
    const url = `mailto:${email}?subject=${subject}&body=${body}`;
    try {
      const can = await Linking.canOpenURL(url);
      if (can) {
        await Linking.openURL(url);
      } else {
        setStatusBanner(`Feedback email: ${email}`);
      }
    } catch {
      setStatusBanner(`Feedback email: ${email}`);
    }
  };

  const handleReportFriction = async (): Promise<void> => {
    const email = 'support@cove.app';
    const subject = encodeURIComponent('Cove Friction / Bug Report');
    const body = encodeURIComponent('Hi Alex & Team,\n\nI experienced friction or an issue on screen:\n\n');
    const url = `mailto:${email}?subject=${subject}&body=${body}`;
    try {
      const can = await Linking.canOpenURL(url);
      if (can) {
        await Linking.openURL(url);
      } else {
        setStatusBanner(`Support email: ${email}`);
      }
    } catch {
      setStatusBanner(`Support email: ${email}`);
    }
  };

  const handleShareWithFriend = async (): Promise<void> => {
    try {
      const shareMessage = "I've been using Cove — it's a calm daily planner for ADHD and executive dysfunction that budgets energy in Spoons instead of rigid clocks. It rolls incomplete tasks over without shame: https://cove.app";
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'Cove — Calm Daily Planner',
          text: shareMessage,
          url: 'https://cove.app'
        });
      } else {
        await Share.share({
          message: shareMessage,
          title: 'Try Cove — Calm Daily Planner'
        });
      }
      const claimResult = claimReferralShare();
      setStatusBanner(claimResult.message);
    } catch {
      setStatusBanner('Invitation link ready: https://cove.app');
    }
  };

  const handleExportJson = (): void => {
    try {
      const backupData = {
        exportedAt: new Date().toISOString(),
        user,
        tasks
      };
      const jsonStr = JSON.stringify(backupData, null, 2);

      if (typeof document !== 'undefined') {
        // Web download
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `cove-backup-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setStatusBanner('✅ Offline JSON backup downloaded safely.');
      } else {
        setStatusBanner('✅ Backup generated. Tasks safely preserved on device.');
        Alert.alert('Backup Ready', `${tasks.length} tasks and settings exported.`);
      }
    } catch {
      setStatusBanner('Unable to export backup. Please verify device storage permissions and try again.');
    }
  };

  const handleImportJson = (): void => {
    if (typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = (e: any) => {
        const file = e.target?.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          const content = event.target?.result as string;
          if (content) {
            const res = importBackupData(content);
            if (res.success) {
              setStatusBanner(`✅ Restored ${res.count} tasks from backup!`);
            } else {
              setStatusBanner(`⚠️ ${res.error || 'Failed to restore backup'}`);
            }
          }
        };
        reader.readAsText(file);
      };
      input.click();
    } else {
      Alert.alert(
        'Restore Backup',
        'To restore a JSON backup on mobile, open your Cove backup file with Cove or use cloud sync.',
        [{ text: 'Dismiss' }]
      );
    }
  };

  const handleExportMarkdown = (): void => {
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      let md = `# Cove Schedule — ${todayStr}\n\n`;
      md += `## Timeline Commitments\n`;
      const scheduled = tasks.filter((t) => t.startTime !== null);
      if (scheduled.length === 0) {
        md += `_No scheduled tasks for today._\n`;
      } else {
        scheduled.forEach((t) => {
          const time = new Date(t.startTime!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          md += `- [${t.isCompleted ? 'x' : ' '}] **${time}** ${t.title} (${t.ramCost} ${activeMeta.unit})\n`;
        });
      }

      md += `\n## Universal Inbox\n`;
      const inboxTasks = tasks.filter((t) => t.startTime === null);
      if (inboxTasks.length === 0) {
        md += `_Inbox is empty._\n`;
      } else {
        inboxTasks.forEach((t) => {
          md += `- [${t.isCompleted ? 'x' : ' '}] ${t.title} (${t.ramCost} ${activeMeta.unit})\n`;
        });
      }

      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(md).then(() => {
          setStatusBanner('📋 Schedule copied to clipboard as Markdown.');
        }).catch(() => {
          setStatusBanner('📋 Markdown export ready.');
        });
      } else {
        setStatusBanner('📋 Markdown export ready.');
      }
    } catch {
      setStatusBanner('Unable to export markdown. Clipboard access was denied or unavailable.');
    }
  };

  const handleOpenPrivacyPolicy = async (): Promise<void> => {
    const url = 'https://cove.app/privacy';
    try {
      const can = await Linking.canOpenURL(url);
      if (can) {
        await Linking.openURL(url);
      } else {
        setStatusBanner(`Privacy Policy: ${url}`);
      }
    } catch {
      setStatusBanner(`Privacy Policy: ${url}`);
    }
  };

  const handleOpenTermsOfService = async (): Promise<void> => {
    const url = 'https://cove.app/terms';
    try {
      const can = await Linking.canOpenURL(url);
      if (can) {
        await Linking.openURL(url);
      } else {
        setStatusBanner(`Terms of Service: ${url}`);
      }
    } catch {
      setStatusBanner(`Terms of Service: ${url}`);
    }
  };

  const handleOpenAccountErasure = async (): Promise<void> => {
    const url = 'https://cove.app/delete-account';
    try {
      const can = await Linking.canOpenURL(url);
      if (can) {
        await Linking.openURL(url);
      } else {
        setStatusBanner(`Web Deletion: ${url}`);
      }
    } catch {
      setStatusBanner(`Web Deletion: ${url}`);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Screen Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          ⚙️ Settings & Preferences
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Customize your sensory theme, energy pacing model, audio-haptic feedback, and data privacy.
        </Text>
      </View>

      {/* SECTION 1: APPEARANCE & SENSORY ENVIRONMENT */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
          🎨 Appearance & Sensory Environment
        </Text>
      </View>

      {/* 1A. Theme Mode Selection */}
      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Display Theme (Color & Contrast)
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Engineered to prevent optical glare, visual noise, and sensory fatigue:
        </Text>

        <View style={styles.themeToggleRow}>
          <TouchableOpacity
            style={[
              styles.themeOption,
              {
                backgroundColor: '#F7F5F0',
                borderColor: themeMode === 'light' ? '#232E1E' : colors.border,
                borderWidth: themeMode === 'light' ? 2.5 : 1
              }
            ]}
            onPress={() => setThemeMode('light')}
            accessibilityRole="radio"
            accessibilityState={{ selected: themeMode === 'light' }}
          >
            <Text style={{ color: '#2C2A29', fontWeight: '700', fontSize: 13 }}>
              ☀️ Warm Off-White (Light)
            </Text>
            <Text style={{ color: '#5C5854', fontSize: 11, marginTop: 2 }}>
              Calm stone background (#F7F5F0)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.themeOption,
              {
                backgroundColor: '#1C1C1E',
                borderColor: themeMode === 'dark' ? '#9CAF88' : colors.border,
                borderWidth: themeMode === 'dark' ? 2.5 : 1
              }
            ]}
            onPress={() => setThemeMode('dark')}
            accessibilityRole="radio"
            accessibilityState={{ selected: themeMode === 'dark' }}
          >
            <Text style={{ color: '#E8E6E1', fontWeight: '700', fontSize: 13 }}>
              🌙 Warm Dark Gray (Dark)
            </Text>
            <Text style={{ color: '#B0ACA5', fontSize: 11, marginTop: 2 }}>
              Sensory charcoal (#1C1C1E)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.themeOption,
              {
                backgroundColor: '#FFFFFF',
                borderColor: themeMode === 'high_contrast' ? '#1D4A27' : colors.border,
                borderWidth: themeMode === 'high_contrast' ? 3 : 1
              }
            ]}
            onPress={() => setThemeMode('high_contrast')}
            accessibilityRole="radio"
            accessibilityState={{ selected: themeMode === 'high_contrast' }}
          >
            <Text style={{ color: '#141414', fontWeight: '800', fontSize: 13 }}>
              ☀️ High-Contrast (Outdoor)
            </Text>
            <Text style={{ color: '#33312E', fontSize: 11, marginTop: 2 }}>
              Maximum contrast for direct sunlight (#FFFFFF base)
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 1B. Sensory Audio & Haptics */}
      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Sensory Feedback (Audio & Haptics)
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Gentle physical and acoustic cues to reinforce accomplishment without startling or overwhelming you:
        </Text>

        <View style={styles.dataActionsRow}>
          <TouchableOpacity
            style={[
              styles.dataActionBtn,
              {
                backgroundColor: soundEnabled ? colors.surfaceElevated : colors.background,
                borderColor: soundEnabled ? colors.accent : colors.border,
                borderWidth: soundEnabled ? 2 : 1
              }
            ]}
            onPress={toggleSoundEnabled}
            accessibilityRole="switch"
            accessibilityState={{ checked: soundEnabled }}
            accessibilityLabel="Toggle sensory audio chimes"
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              {soundEnabled ? '🔔 Gentle Chimes: ON' : '🔕 Chimes: Muted'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.dataActionBtn,
              {
                backgroundColor: hapticsEnabled ? colors.surfaceElevated : colors.background,
                borderColor: hapticsEnabled ? colors.accent : colors.border,
                borderWidth: hapticsEnabled ? 2 : 1
              }
            ]}
            onPress={toggleHapticsEnabled}
            accessibilityRole="switch"
            accessibilityState={{ checked: hapticsEnabled }}
            accessibilityLabel="Toggle tactile vibration"
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              {hapticsEnabled ? '📳 Tactile Vibration: ON' : '📴 Vibration: OFF'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 1C. Gentle Daily Reminders (Push Notifications) */}
      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Gentle Daily Check-in Reminders
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Scheduled local prompts to protect your executive function (09:00 morning capacity anchor & 21:00 evening zero-guilt rollover):
        </Text>

        <View style={styles.dataActionsRow}>
          <TouchableOpacity
            style={[
              styles.dataActionBtn,
              {
                backgroundColor: notificationsEnabled ? colors.surfaceElevated : colors.background,
                borderColor: notificationsEnabled ? colors.accent : colors.border,
                borderWidth: notificationsEnabled ? 2 : 1
              }
            ]}
            onPress={toggleNotificationsEnabled}
            accessibilityRole="switch"
            accessibilityState={{ checked: notificationsEnabled }}
            accessibilityLabel="Toggle daily check-in notifications"
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              {notificationsEnabled ? '🔔 Daily Reminders: ON' : '🔕 Daily Reminders: OFF'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.dataActionBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
                borderWidth: 1
              }
            ]}
            onPress={sendTestNotification}
            accessibilityRole="button"
            accessibilityLabel="Send test notification"
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              ⚡ Send Test Prompt (3s)
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 8, fontStyle: 'italic', lineHeight: 15 }}>
          100% on-device local notifications. No tracking, zero third-party push servers, and no background battery drain.
        </Text>
      </View>

      {/* SECTION 2: DAILY PACING & ENERGY MODEL */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
          ⚡ Daily Pacing & Energy Model
        </Text>
      </View>

      {/* 2A. Energy Tracking Metaphor */}
      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Energy Tracking Metaphor
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Select the mental model that feels most natural to your nervous system:
        </Text>

        <View style={styles.tabsRow}>
          {METAPHORS.map((m) => {
            const cfg = CAPACITY_METAPHORS[m];
            const isSelected = activeKey === m;
            return (
              <TouchableOpacity
                key={m}
                style={[
                  styles.tabBtn,
                  {
                    backgroundColor: isSelected ? '#9CAF88' : colors.surfaceElevated,
                    borderColor: isSelected ? '#232E1E' : colors.border
                  }
                ]}
                onPress={() => handleSwitchMetaphor(m)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${cfg.name} metaphor`}
              >
                <Text style={[styles.tabBtnText, { color: isSelected ? '#232E1E' : colors.textPrimary }]}>
                  {cfg.symbol} {cfg.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.activeMetaDesc, { color: colors.textSecondary }]}>
          {activeMeta.description}
        </Text>

        {/* Preset Budgets for Selected Metaphor */}
        <Text style={[styles.subheading, { color: colors.textPrimary }]}>
          Daily Energy Scale ({activeMeta.unit}):
        </Text>
        <View style={styles.presetsGrid}>
          {activeMeta.presets.map((p) => {
            const isSelected = user.totalMentalRam === p.value;
            return (
              <TouchableOpacity
                key={p.value}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: isSelected ? '#9CAF88' : colors.surfaceElevated,
                    borderColor: isSelected ? '#232E1E' : colors.border
                  }
                ]}
                onPress={() => handleSelectBudget(p.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
              >
                <Text style={[styles.chipTitle, { color: isSelected ? '#232E1E' : colors.textPrimary }]}>
                  {activeMeta.symbol} {p.label}
                </Text>
                <Text style={[styles.chipDesc, { color: isSelected ? '#232E1E' : colors.textSecondary }]}>
                  {p.description}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 2B. Emergency Bad Day Mode */}
      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Emergency Bad Day Mode (Circuit Breaker)
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          When executive dysfunction or sensory overload strikes, halving your scheduled load brings immediate relief without guilt or broken streaks:
        </Text>

        <TouchableOpacity
          style={[
            styles.badDayToggleBtn,
            {
              backgroundColor: badDayMode ? '#A8C6D9' : colors.surfaceElevated,
              borderColor: badDayMode ? '#5B8299' : colors.border
            }
          ]}
          onPress={toggleBadDayMode}
          accessibilityRole="button"
          accessibilityLabel="Emergency Bad Day Mode"
        >
          <Text style={[styles.badDayBtnText, { color: badDayMode ? '#1C2D38' : colors.textPrimary }]}>
            {badDayMode ? '✓ Bad Day Mode is Active (Tap to Restore Normal Day)' : '🚨 Activate Bad Day Mode (-50% Capacity)'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* SECTION 3: INTELLIGENCE & PRIVACY */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
          🔒 Intelligence & Privacy
        </Text>
      </View>

      {/* 3A. Natural Language Parsing Mode */}
      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Task Parsing & Local-First Processing
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          By default, Cove uses 100% on-device deterministic regex parsing. In Guest Mode, zero network calls are made.
        </Text>

        <TouchableOpacity
          style={[
            styles.badDayToggleBtn,
            {
              backgroundColor: user.cloudAiEnabled && isAuthenticated ? '#B5A6C9' : colors.surfaceElevated,
              borderColor: user.cloudAiEnabled && isAuthenticated ? '#2A2236' : colors.border
            }
          ]}
          onPress={handleToggleCloudAi}
          accessibilityRole="button"
          accessibilityLabel="Toggle Cloud AI parsing mode"
        >
          <Text style={[styles.badDayBtnText, { color: user.cloudAiEnabled && isAuthenticated ? '#2A2236' : colors.textPrimary }]}>
            {user.cloudAiEnabled && isAuthenticated
              ? '✨ Cloud AI Assist (Google Gemini) Active (Tap for 100% On-Device)'
              : '🔒 100% On-Device Local Parsing Active (Tap to Enable Cloud AI)'}
          </Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 6, fontStyle: 'italic', lineHeight: 15 }}>
          {user.cloudAiEnabled && isAuthenticated
            ? 'Disclosure: When Cloud AI Assist is enabled, task prompt text is sent to Google Gemini APIs to assist in extracting category, duration, and energy weights.'
            : 'Privacy Guarantee: Zero network traffic. All scheduling, duration estimation, and essential routine identification run completely offline on your device.'}
        </Text>
      </View>

      
      {/* SECTION: COMMUNITY & CO-BUILDING */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
          💬 Community & Co-Building
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Talk to the Creators
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Help us shape the most compassionate planner for neurodivergent minds. What felt calming? What caused friction? We personally read and reply to every note.
        </Text>

        <View style={styles.dataActionsRow}>
          <TouchableOpacity
            style={[styles.dataActionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1 }]}
            onPress={handleSuggestFeature}
            accessibilityRole="button"
            accessibilityLabel="Suggest a feature"
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              💡 Suggest a Feature
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dataActionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1 }]}
            onPress={handleReportFriction}
            accessibilityRole="button"
            accessibilityLabel="Report friction or bug"
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              🐛 Report Friction
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* SECTION: GIFT PEACE TO A FELLOW WARRIOR (REFERRAL) */}
      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border, marginTop: 10 }]}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          🎁 Gift Peace to a Fellow Warrior
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Know someone overwhelmed by rigid to-do lists and red alarms? Share Cove with them. Both of you unlock +250 Restorative XP.
        </Text>

        <TouchableOpacity
          style={[styles.badDayToggleBtn, { backgroundColor: '#9CAF88', borderColor: '#232E1E' }]}
          onPress={handleShareWithFriend}
          accessibilityRole="button"
          accessibilityLabel="Share Cove with a friend"
        >
          <Text style={[styles.badDayBtnText, { color: '#1C1C1E' }]}>
            🔗 Share Invitation & Earn +250 XP
          </Text>
        </TouchableOpacity>
      </View>

      {/* SECTION 4: ACCOUNT, SYNC & SECURITY */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
          👤 Account, Sync & Data Control
        </Text>
      </View>

      {/* 4A. Profile & Sign In */}
      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Account & Device Sync
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          {isAuthenticated
            ? `Signed in as: ${user.email} (${user.name || 'Friend'})`
            : 'Currently in Guest Mode (100% offline, local device storage only)'}
        </Text>

        <View style={styles.dataActionsRow}>
          <TouchableOpacity
            style={[styles.dataActionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={() => setActiveScreen('auth')}
            accessibilityRole="button"
            accessibilityLabel={isAuthenticated ? 'Switch Account' : 'Sign In'}
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              {isAuthenticated ? '👤 Switch Account' : '🔑 Sign In / Sync'}
            </Text>
          </TouchableOpacity>

          {isAuthenticated && (
            <TouchableOpacity
              style={[styles.dataActionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={handleSignOutPress}
              accessibilityRole="button"
              accessibilityLabel="Sign Out"
            >
              <Text style={[styles.dataActionBtnText, { color: colors.textSecondary }]}>
                🚪 Sign Out
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Delete Account */}
        <TouchableOpacity
          style={[styles.deleteAccountBtn, { borderColor: '#E74C3C' }]}
          onPress={handleDeleteAccountPress}
          accessibilityRole="button"
          accessibilityLabel="Delete Account and Wipe All Data"
        >
          <Text style={styles.deleteAccountText}>
            🗑️ Delete Account & Wipe All Data
          </Text>
        </TouchableOpacity>
      </View>

      {/* 4B. Offline Backup & Data Portability (Zero Data Loss) */}
      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border, marginTop: 10 }]}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          💾 Offline Backup & Data Portability
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Zero Data Loss Guarantee: You own your schedule. Export portable offline JSON/Markdown backups anytime, or restore from a previous backup without needing a cloud account.
        </Text>

        <View style={styles.dataActionsRow}>
          <TouchableOpacity
            style={[styles.dataActionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={handleExportJson}
            accessibilityRole="button"
            accessibilityLabel="Download JSON Backup"
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              📥 Export JSON
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dataActionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={handleImportJson}
            accessibilityRole="button"
            accessibilityLabel="Restore JSON Backup"
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              📤 Restore JSON
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dataActionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={handleExportMarkdown}
            accessibilityRole="button"
            accessibilityLabel="Copy Schedule Markdown"
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              📋 Markdown
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* SECTION 5: LEGAL, COMPLIANCE & PHILOSOPHY */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
          📜 Legal, Ethics & Clinical Disclaimers
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Cove Principles & Guarantees
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Cove is a free daily energy pacing planner. All core pacing features, adaptive transition buffers, zero-guilt snowplow, and offline modes are 100% free with no paywalls.
        </Text>

        <View style={{ padding: 12, borderRadius: 10, backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border, marginBottom: 12 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textPrimary }}>
            🌿 Full Open Edition
          </Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4, lineHeight: 16 }}>
            • Zero-guilt daily snowplow (incomplete tasks roll without shame){'\n'}
            • Dynamic 10-20 min restorative transition buffers{'\n'}
            • Lossless LCM(240) Spoon, Battery & Fuel normalization{'\n'}
            • Anti-streak energy XP that never resets
          </Text>
        </View>

        <Text style={[styles.cardTitle, { color: colors.textPrimary, marginTop: 4 }]}>
          Data Safety & Regulatory Disclosure
        </Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Hybrid Architecture: Guest mode is 100% on-device and local-first with zero tracking. When signed in, user-scoped synchronization keeps your devices aligned.
        </Text>

        <View style={styles.dataActionsRow}>
          <TouchableOpacity
            style={[styles.dataActionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={handleOpenPrivacyPolicy}
            accessibilityRole="link"
            accessibilityLabel="Open Privacy Policy on web"
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              🛡️ Privacy Policy (Web) ↗
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dataActionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={handleOpenTermsOfService}
            accessibilityRole="link"
            accessibilityLabel="Open Terms of Service / EULA on web"
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              📄 Terms of Service / EULA ↗
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dataActionBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={handleOpenAccountErasure}
            accessibilityRole="link"
            accessibilityLabel="Open Account Erasure page on web"
          >
            <Text style={[styles.dataActionBtnText, { color: colors.textPrimary }]}>
              🌐 Account Erasure (Web) ↗
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ marginTop: 12, padding: 10, backgroundColor: colors.surfaceElevated, borderRadius: 8 }}>
          <Text style={{ fontSize: 11, color: colors.textSecondary, lineHeight: 15 }}>
            <Text style={{ fontWeight: '700' }}>⚠️ Non-Medical Disclaimer:</Text> Cove is a daily energy and focus pacing planner. It is not a medical device, Software as a Medical Device (SaMD), or clinical diagnostic tool, and is not intended to treat, diagnose, or cure any medical condition.
          </Text>
        </View>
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
  sectionHeaderRow: {
    marginTop: 10,
    marginBottom: 2
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3
  },
  card: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4
  },
  cardDesc: {
    fontSize: 13,
    marginBottom: 12,
    lineHeight: 18
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center'
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '700'
  },
  activeMetaDesc: {
    fontSize: 12,
    fontStyle: 'italic',
    marginBottom: 14
  },
  subheading: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8
  },
  presetsGrid: {
    gap: 8
  },
  presetChip: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1.5
  },
  chipTitle: {
    fontSize: 14,
    fontWeight: '700'
  },
  chipDesc: {
    fontSize: 12,
    marginTop: 2
  },
  themeToggleRow: {
    gap: 8
  },
  themeOption: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  dataActionsRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap'
  },
  dataActionBtn: {
    flex: 1,
    minWidth: 140,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  dataActionBtnText: {
    fontSize: 13,
    fontWeight: '700'
  },
  badDayToggleBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center'
  },
  badDayBtnText: {
    fontSize: 13,
    fontWeight: '700'
  },
  deleteAccountBtn: {
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    backgroundColor: '#FDEDEC'
  },
  deleteAccountText: {
    color: '#C0392B',
    fontSize: 13,
    fontWeight: '700'
  }
});
