import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { THEME_PALETTES, CAPACITY_METAPHORS } from '../constants/theme';
import { MICROCOPY } from '../constants/microcopy';
import { computeRamStats } from '../services/localParser';
import { useResponsive } from '../hooks/useResponsive';

export const RamBatteryHeader: React.FC = () => {
  const [inboxPillDismissed, setInboxPillDismissed] = React.useState(false);
  const {
    user,
    tasks,
    themeMode,
    badDayMode,
    isOffline,
    capacityMetaphor,
    setThemeMode,
    toggleBadDayMode,
    setShowRamModal,
    setShowPremiumModal,
    setActiveScreen
  } = useCapacityStore();

  const { isMobile } = useResponsive();
  const colors = THEME_PALETTES[themeMode];
  const meta = CAPACITY_METAPHORS[capacityMetaphor || 'SPOONS'];
  const ramStats = computeRamStats(tasks, user.totalMentalRam, badDayMode, capacityMetaphor || 'SPOONS');
  const inboxCount = tasks.filter((t) => t.startTime === null && !t.isCompleted).length;

  const batteryColor = ramStats.isExceeded
    ? colors.warningSoft
    : ramStats.usagePercentage > 80
    ? '#D99C78'
    : '#9CAF88';

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Top Row: Title, XP (Anti-Streak), Sparks, Theme Toggle */}
      <View style={[styles.topRow, isMobile && { flexDirection: 'column', alignItems: 'stretch' }]}>
        <View>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{MICROCOPY.APP_TITLE}</Text>
            {isOffline && (
              <View style={[styles.offlinePill, { backgroundColor: colors.surfaceElevated }]}>
                <Text style={[styles.offlineText, { color: colors.textSecondary }]}>Offline cached</Text>
              </View>
            )}
          </View>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {MICROCOPY.APP_SUBTITLE}
          </Text>
        </View>

        <View style={[styles.badgesRow, isMobile && { justifyContent: 'flex-start', width: '100%' }]}>
          {/* Restored Energy Badge (Replaces competitive Focus Points to eliminate comparison anxiety) */}
          <View style={[styles.badge, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }, isMobile && { flex: 1, minWidth: 75 }]}>
            <Text style={[styles.badgeValue, { color: colors.textPrimary }]}>+{user.xpPoints}</Text>
            <Text style={[styles.badgeLabel, { color: colors.textMuted }]}>Energy Restored</Text>
          </View>

          {/* Zero-Guilt Plan Tier Badge */}
          <TouchableOpacity
            style={[styles.badge, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }, isMobile && { flex: 1, minWidth: 75 }]}
            onPress={() => setShowPremiumModal(true)}
          >
            <Text style={[styles.badgeValue, { color: colors.textPrimary }]}>
              {user.subscriptionTier !== 'FREE' ? '⭐ Pro Pass' : '🏝️ Free Forever'}
            </Text>
            <Text style={[styles.badgeLabel, { color: colors.textMuted }]}>
              {user.subscriptionTier !== 'FREE' ? 'All Unlocked' : 'Zero Guilt'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Daily Capacity Battery Meter */}
      <View style={[styles.ramSection, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <View style={[styles.ramHeaderRow, isMobile && { flexDirection: 'column', alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Text style={[styles.ramTitle, { color: colors.textPrimary }]}>
                Daily Energy: {meta.symbol} {ramStats.usedRam} / {ramStats.totalBudget} {meta.unit}
              </Text>
              {ramStats.isGentleOverdrive && (
                <View style={styles.overdriveBadge}>
                  <Text style={styles.overdriveBadgeText}>
                    +{ramStats.overdriveDisplayUnits} Gentle Overdrive
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.ramSubtext, { color: colors.textSecondary }]}>
              {ramStats.isGentleOverdrive
                ? `Pace yourself mindfully — you are in gentle overdrive (+${ramStats.overdriveDisplayUnits} ${meta.unit})`
                : `${ramStats.remainingRam} ${meta.unit} energy available today`}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.adjustRamBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              isMobile && { marginTop: 8, alignSelf: 'flex-start' }
            ]}
            onPress={() => setShowRamModal(true)}
          >
            <Text style={[styles.adjustRamText, { color: colors.textPrimary }]}>
              {meta.symbol} Daily Check-in
            </Text>
          </TouchableOpacity>
        </View>

        {/* Visual Battery Container (Clamped 0..100% to prevent overflow) */}
        <View style={styles.batteryOuterRow}>
          <View style={[styles.batteryBody, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <View
              style={[
                styles.batteryFill,
                {
                  width: `${Math.min(100, Math.max(0, ramStats.usagePercentage))}%`,
                  backgroundColor: ramStats.isGentleOverdrive ? '#B5A6C9' : batteryColor
                }
              ]}
            />
          </View>
          <View style={[styles.batteryCap, { backgroundColor: colors.border }]} />
        </View>

        {/* Universal Inbox Drawer Pill (ADHD Anti-Graveyard, with dismiss option) */}
        {inboxCount > 0 && ramStats.usagePercentage <= 70 && !inboxPillDismissed && (
          <View style={[styles.inboxDrawerPill, { backgroundColor: colors.surfaceElevated, borderColor: '#B5A6C9', flexDirection: 'row', alignItems: 'center' }]}>
            <TouchableOpacity
              style={{ flex: 1 }}
              onPress={() => setActiveScreen('inbox')}
              activeOpacity={0.8}
            >
              <Text style={[styles.inboxDrawerPillText, { color: colors.textPrimary }]}>
                📦 {inboxCount} parked task{inboxCount > 1 ? 's' : ''} in Universal Inbox — pull 1 into today?
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setInboxPillDismissed(true)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ paddingLeft: 8, paddingRight: 4 }}
            >
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '700' }}>✕</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Emergency Bad Day Button Row */}
      <View style={styles.bottomActionsRow}>
        <TouchableOpacity
          style={[
            styles.badDayButton,
            {
              backgroundColor: badDayMode ? '#A8C6D9' : colors.surfaceElevated,
              borderColor: badDayMode ? '#5B8299' : colors.border
            }
          ]}
          onPress={toggleBadDayMode}
        >
          <Text
            style={[
              styles.badDayButtonText,
              { color: badDayMode ? '#1C2D38' : colors.textPrimary }
            ]}
          >
            {badDayMode ? MICROCOPY.BAD_DAY_RESTORE : `Emergency: ${MICROCOPY.BAD_DAY_BUTTON} (-50% ${meta.unit})`}
          </Text>
        </TouchableOpacity>
      </View>

      {badDayMode && (
        <View style={[styles.badDayBanner, { backgroundColor: '#A8C6D9' }]}>
          <Text style={styles.badDayBannerText}>{MICROCOPY.BAD_DAY_ACTIVE_BANNER}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2
  },
  offlinePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8
  },
  offlineText: {
    fontSize: 11,
    fontWeight: '600'
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap'
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center'
  },
  badgeValue: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums']
  },
  badgeLabel: {
    fontSize: 10,
    marginTop: 1
  },
  themeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1
  },
  themeBtnText: {
    fontSize: 12,
    fontWeight: '600'
  },
  ramSection: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12
  },
  ramHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8
  },
  ramTitle: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums']
  },
  ramSubtext: {
    fontSize: 12,
    marginTop: 2
  },
  adjustRamBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1
  },
  adjustRamText: {
    fontSize: 12,
    fontWeight: '600'
  },
  batteryOuterRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  batteryBody: {
    flex: 1,
    height: 22,
    borderRadius: 8,
    borderWidth: 1.5,
    padding: 2,
    overflow: 'hidden',
    justifyContent: 'center'
  },
  batteryFill: {
    height: '100%',
    borderRadius: 5
  },
  batteryCap: {
    width: 5,
    height: 10,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    marginLeft: 2
  },
  bottomActionsRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  badDayButton: {
    flex: 1,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center'
  },
  badDayButtonText: {
    fontSize: 13,
    fontWeight: '700'
  },
  badDayBanner: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10
  },
  badDayBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1C2D38',
    textAlign: 'center'
  },
  overdriveBadge: {
    backgroundColor: '#F4F1F8',
    borderWidth: 1,
    borderColor: '#B5A6C9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12
  },
  overdriveBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5B4E75'
  },
  inboxDrawerPill: {
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center'
  },
  inboxDrawerPillText: {
    fontSize: 12,
    fontWeight: '600'
  }
});
