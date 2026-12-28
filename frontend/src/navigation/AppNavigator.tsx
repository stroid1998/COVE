import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet
} from 'react-native';
import { useCapacityStore } from '../store/useCapacityStore';
import { useFocusTimerStore } from '../store/useFocusTimerStore';
import { THEME_PALETTES, CAPACITY_METAPHORS } from '../constants/theme';
import { computeRamStats } from '../services/localParser';
import { useResponsive } from '../hooks/useResponsive';
import { AppScreen } from '../types';

import { HomeScreen } from '../screens/HomeScreen';
import { InboxScreen } from '../screens/InboxScreen';
import { FocusScreen } from '../screens/FocusScreen';
import { StatsScreen } from '../screens/StatsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { AuthScreen } from '../screens/AuthScreen';
import { VerifyEmailScreen } from '../screens/VerifyEmailScreen';

interface NavItem {
  id: AppScreen;
  label: string;
  icon: string;
  badge?: number;
}

const getNavItems = (
  tasks: Array<{ startTime: string | null }>,
  focusTimerRunning: boolean
): NavItem[] => {
  const inboxCount = tasks.filter((t) => t.startTime === null).length;

  return [
    { id: 'home', label: 'Timeline', icon: '📅' },
    {
      id: 'inbox',
      label: 'Inbox',
      icon: '📥',
      badge: inboxCount > 0 ? inboxCount : undefined
    },
    {
      id: 'focus',
      label: focusTimerRunning ? 'Flowing' : 'Focus',
      icon: focusTimerRunning ? '🔥' : '🎯'
    },
    { id: 'stats', label: 'Insights', icon: '📈' },
    { id: 'settings', label: 'Settings', icon: '⚙️' }
  ];
};

/**
 * Top Navigation Bar for Desktop and Tablet viewports.
 * Pinned permanently at the top of the viewport (outside the ScrollView).
 */
export const TopNavBar: React.FC = () => {
  const {
    activeScreen,
    setActiveScreen,
    themeMode,
    setThemeMode,
    tasks,
    user,
    capacityMetaphor,
    badDayMode,
    toggleBadDayMode,
    setShowRamModal,
    setShowPremiumModal
  } = useCapacityStore();
  const focusTimerRunning = useFocusTimerStore((state) => state.isRunning);

  const { maxContainerWidth } = useResponsive();
  const colors = THEME_PALETTES[themeMode];
  const meta = CAPACITY_METAPHORS[capacityMetaphor || 'SPOONS'];
  const ramStats = computeRamStats(tasks, user.totalMentalRam, badDayMode);
  const navItems = getNavItems(tasks, focusTimerRunning);

  return (
    <View style={[styles.desktopHeaderOuter, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <View style={[styles.desktopHeaderInner, { maxWidth: maxContainerWidth }]}>
        {/* Brand Group */}
        <TouchableOpacity
          style={styles.brandGroup}
          onPress={() => setActiveScreen('home')}
          activeOpacity={0.8}
        >
          <Text style={styles.brandLogo}>🏝️</Text>
          <View>
            <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>COVE</Text>
            <Text style={[styles.brandSubtitle, { color: colors.textSecondary }]}>
              Calm Daily Planner
            </Text>
          </View>
        </TouchableOpacity>

        {/* Center Nav Tabs */}
        <View style={styles.desktopTabs}>
          {navItems.map((item) => {
            const isSelected = activeScreen === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.desktopTabBtn,
                  {
                    backgroundColor: isSelected ? colors.accent : 'transparent',
                    borderColor: isSelected ? colors.borderActive : 'transparent'
                  }
                ]}
                onPress={() => setActiveScreen(item.id)}
                activeOpacity={0.7}
              >
                <Text style={styles.desktopTabIcon}>{item.icon}</Text>
                <Text
                  style={[
                    styles.desktopTabText,
                    { color: isSelected ? '#FFFFFF' : colors.textPrimary }
                  ]}
                >
                  {item.label}
                </Text>
                {typeof item.badge === 'number' && (
                  <View style={[styles.badgePill, { backgroundColor: isSelected ? '#FFFFFF' : colors.surfaceElevated }]}>
                    <Text style={[styles.badgeText, { color: isSelected ? colors.textPrimary : colors.textPrimary }]}>{item.badge}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Right Action Widgets */}
        <View style={styles.rightActionGroup}>
          {/* Quick Bad Day Toggle */}
          <TouchableOpacity
            style={[
              styles.actionPill,
              badDayMode
                ? { backgroundColor: colors.surfaceElevated, borderColor: colors.warningSoft }
                : { backgroundColor: colors.surfaceElevated, borderColor: colors.border }
            ]}
            onPress={toggleBadDayMode}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.actionPillText,
                { color: badDayMode ? colors.warningSoft : colors.textSecondary }
              ]}
            >
              {badDayMode ? '🛡️ Bad Day (50%)' : '⚡ Normal'}
            </Text>
          </TouchableOpacity>

          {/* Capacity Budget Pill */}
          <TouchableOpacity
            style={[
              styles.actionPill,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: ramStats.isExceeded ? colors.warningSoft : colors.border
              }
            ]}
            onPress={() => setShowRamModal(true)}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.actionPillText,
                { color: ramStats.isExceeded ? colors.warningSoft : colors.textPrimary }
              ]}
            >
              {meta.symbol} {ramStats.usedRam}/{ramStats.totalBudget} {meta.unit}
            </Text>
          </TouchableOpacity>

          {/* AI Sparks Pill */}
          <TouchableOpacity
            style={[styles.sparksPill, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={() => setShowPremiumModal(true)}
            activeOpacity={0.7}
          >
            <Text style={[styles.sparksPillText, { color: colors.textPrimary }]}>✨ {user.aiSparksRemaining}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

/**
 * Compact Top Header for Mobile viewports.
 * Pinned permanently at the top of the mobile screen.
 */
export const MobileTopBar: React.FC = () => {
  const {
    activeScreen,
    setActiveScreen,
    themeMode,
    setThemeMode,
    tasks,
    user,
    capacityMetaphor,
    badDayMode,
    setShowRamModal
  } = useCapacityStore();

  const colors = THEME_PALETTES[themeMode];
  const meta = CAPACITY_METAPHORS[capacityMetaphor || 'SPOONS'];
  const ramStats = computeRamStats(tasks, user.totalMentalRam, badDayMode);

  const getScreenTitle = (screen: AppScreen): string => {
    switch (screen) {
      case 'home':
        return '📅 Timeline';
      case 'inbox': {
        const count = tasks.filter((t) => t.startTime === null).length;
        return count > 0 ? `📥 Inbox (${count})` : '📥 Inbox';
      }
      case 'focus':
        return '🎯 Focus Mode';
      case 'stats':
        return '📈 Insights';
      case 'settings':
        return '⚙️ Settings';
      default:
        return '📅 Timeline';
    }
  };

  return (
    <View style={[styles.mobileTopBarOuter, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      {/* Brand */}
      <TouchableOpacity
        style={styles.mobileBrand}
        onPress={() => setActiveScreen('home')}
        activeOpacity={0.8}
      >
        <Text style={styles.mobileBrandLogo}>🏝️</Text>
        <Text style={[styles.mobileBrandTitle, { color: colors.textPrimary }]}>COVE</Text>
      </TouchableOpacity>

      {/* Current Screen Chip */}
      <View
        style={[styles.mobileScreenChip, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
      >
        <Text style={[styles.mobileScreenChipText, { color: colors.textPrimary }]}>
          {getScreenTitle(activeScreen)}
        </Text>
      </View>

      {/* Quick Capacity Pill */}
      <TouchableOpacity
        style={[
          styles.mobileCapacityPill,
          badDayMode
            ? { backgroundColor: '#FDF2E9', borderColor: '#D98880' }
            : { backgroundColor: colors.surfaceElevated, borderColor: colors.border }
        ]}
        onPress={() => setShowRamModal(true)}
        activeOpacity={0.7}
      >
        <Text
          style={[
            styles.mobileCapacityText,
            { color: badDayMode ? '#C0392B' : colors.textPrimary }
          ]}
        >
          {badDayMode ? '🛡️ Bad Day' : `${meta.symbol} ${ramStats.usedRam}/${ramStats.totalBudget}`}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

/**
 * Bottom Navigation Bar for Mobile viewports.
 * Pinned permanently at the bottom of the viewport (OUTSIDE the ScrollView).
 * Zero scrolling required to access all 5 primary application screens.
 */
export const BottomTabBar: React.FC = () => {
  const {
    activeScreen,
    setActiveScreen,
    themeMode,
    setThemeMode,
    tasks
  } = useCapacityStore();
  const focusTimerRunning = useFocusTimerStore((state) => state.isRunning);

  const colors = THEME_PALETTES[themeMode];
  const navItems = getNavItems(tasks, focusTimerRunning);

  return (
    <View style={[styles.mobileTabBarOuter, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      {navItems.map((item) => {
        const isSelected = activeScreen === item.id;
        return (
          <TouchableOpacity
            key={item.id}
            style={[
              styles.mobileTabItem,
              isSelected && {
                backgroundColor: colors.surfaceElevated,
                borderRadius: 12
              }
            ]}
            onPress={() => setActiveScreen(item.id)}
            activeOpacity={0.7}
          >
            <View style={styles.tabIconWrap}>
              <Text
                style={[
                  styles.mobileTabIcon,
                  isSelected && styles.mobileTabIconSelected
                ]}
              >
                {item.icon}
              </Text>
              {typeof item.badge === 'number' && (
                <View style={styles.mobileBadgePill}>
                  <Text style={styles.mobileBadgeText}>{item.badge}</Text>
                </View>
              )}
            </View>
            <Text
              style={[
                styles.mobileTabLabel,
                {
                  color: isSelected ? colors.accent : colors.textSecondary,
                  fontWeight: isSelected ? '700' : '500'
                }
              ]}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

/**
 * Screen Router component that displays the active screen.
 */
export const ScreenRouter: React.FC = () => {
  const { activeScreen } = useCapacityStore();

  switch (activeScreen) {
    case 'onboarding':
      return <OnboardingScreen />;
    case 'auth':
      return <AuthScreen />;
    case 'home':
      return <HomeScreen />;
    case 'inbox':
      return <InboxScreen />;
    case 'focus':
      return <FocusScreen />;
    case 'stats':
      return <StatsScreen />;
    case 'settings':
      return <SettingsScreen />;
    default:
      return <HomeScreen />;
  }
};

/**
 * Backwards compatibility export for AppNavigator.
 */
export const AppNavigator: React.FC = () => {
  const [verifyToken, setVerifyToken] = React.useState<string | null>(() => {
    if (typeof window !== 'undefined' && window.location?.pathname === '/verify-email') {
      return new URLSearchParams(window.location.search).get('token') || '';
    }
    return null;
  });
  if (verifyToken !== null) {
    return (
      <VerifyEmailScreen
        token={verifyToken}
        onDone={() => {
          if (typeof window !== 'undefined' && window.history?.replaceState) {
            window.history.replaceState({}, '', '/');
          }
          setVerifyToken(null);
        }}
      />
    );
  }
  return <ScreenRouter />;
};

const styles = StyleSheet.create({
  // Desktop Top Navigation Styles
  desktopHeaderOuter: {
    width: '100%',
    borderBottomWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
    zIndex: 100
  },
  desktopHeaderInner: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  brandLogo: {
    fontSize: 24
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3
  },
  brandSubtitle: {
    fontSize: 11,
    fontWeight: '500'
  },
  desktopTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  desktopTabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1
  },
  desktopTabIcon: {
    fontSize: 14
  },
  desktopTabText: {
    fontSize: 13,
    fontWeight: '700'
  },
  badgePill: {
    backgroundColor: '#B5A6C9',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
    marginLeft: 2
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#2A2236'
  },
  rightActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  actionPill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums']
  },
  sparksPill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1
  },
  sparksPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5B2C6F'
  },

  // Mobile Top Bar Styles
  mobileTopBarOuter: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    zIndex: 100
  },
  mobileBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  mobileBrandLogo: {
    fontSize: 18
  },
  mobileBrandTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2
  },
  mobileScreenChip: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1
  },
  mobileScreenChipText: {
    fontSize: 11,
    fontWeight: '700'
  },
  mobileCapacityPill: {
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1
  },
  mobileCapacityText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums']
  },

  // Mobile Bottom Tab Bar Styles
  mobileTabBarOuter: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    paddingBottom: 14,
    borderTopWidth: 1,
    zIndex: 999
  },
  mobileTabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    minHeight: 46
  },
  tabIconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center'
  },
  mobileTabIcon: {
    fontSize: 19
  },
  mobileTabIconSelected: {
    transform: [{ scale: 1.1 }]
  },
  mobileTabLabel: {
    fontSize: 10,
    marginTop: 2
  },
  mobileBadgePill: {
    position: 'absolute',
    top: -4,
    right: -10,
    backgroundColor: '#B5A6C9',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6
  },
  mobileBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#2A2236'
  }
});
